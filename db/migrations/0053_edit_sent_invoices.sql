-- Sent (incl. partially paid / overdue) invoices can be edited too; only cancelled (void) ones stay locked.
-- Guard: the new total can never fall below what has already been paid.
create or replace function public.save_invoice_draft(p_id uuid, p_header jsonb, p_lines jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  inv public.invoices;
  cust uuid := nullif(p_header->>'customer_id', '')::uuid;
  sub bigint; disc bigint; new_total bigint; paid bigint;
begin
  select * into inv from public.invoices where id = p_id for update;
  if not found or not public.has_role(inv.tenant_id, array['owner','admin','office_staff']) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if inv.status not in ('draft','sent') then raise exception 'cancelled invoices can not be edited' using errcode = '22023'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) > 100 then raise exception 'invalid lines' using errcode = '22023'; end if;
  if cust is not null and not exists (select 1 from public.customers c where c.id = cust and c.tenant_id = inv.tenant_id) then
    raise exception 'customer not found' using errcode = '22023';
  end if;

  if inv.status = 'sent' then
    if jsonb_array_length(p_lines) = 0 then raise exception 'no lines' using errcode = '22023'; end if;
    select coalesce(sum(round((e.value->>'quantity')::numeric * (e.value->>'unit_price_cents')::numeric)), 0)::bigint into sub
      from jsonb_array_elements(p_lines) as e(value);
    disc := least(coalesce((p_header->>'discount_cents')::bigint, 0), sub);
    new_total := (sub - disc) + round((sub - disc) * coalesce((p_header->>'tax_rate')::numeric, 0) / 100)::bigint;
    select coalesce(sum(amount_cents), 0)::bigint into paid from public.payments where invoice_id = p_id;
    if new_total < paid then raise exception 'total below payments' using errcode = '22023'; end if;
  end if;

  update public.invoices set
    customer_id     = coalesce(cust, customer_id),
    customer_name   = btrim(p_header->>'customer_name'),
    customer_email  = nullif(btrim(coalesce(p_header->>'customer_email', '')), ''),
    billing_address = nullif(btrim(coalesce(p_header->>'billing_address', '')), ''),
    issue_date      = (p_header->>'issue_date')::date,
    due_date        = (p_header->>'due_date')::date,
    discount_cents  = coalesce((p_header->>'discount_cents')::int, 0),
    tax_rate        = coalesce((p_header->>'tax_rate')::numeric, 0),
    notes           = nullif(btrim(coalesce(p_header->>'notes', '')), ''),
    terms           = nullif(btrim(coalesce(p_header->>'terms', '')), '')
  where id = p_id;

  delete from public.invoice_lines where invoice_id = p_id and tenant_id = inv.tenant_id;
  insert into public.invoice_lines (tenant_id, invoice_id, description, quantity, unit_price_cents, position)
  select inv.tenant_id, p_id, btrim(e.value->>'description'), (e.value->>'quantity')::numeric, (e.value->>'unit_price_cents')::int, (e.ord - 1)::int
  from jsonb_array_elements(p_lines) with ordinality as e(value, ord);
end;
$$;
revoke all on function public.save_invoice_draft(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_invoice_draft(uuid, jsonb, jsonb) to authenticated;
