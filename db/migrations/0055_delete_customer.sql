-- Permanently delete a customer. Owner/admin only. Customers that have quotes, jobs, recurring schedules or invoices are never erased
-- (financial/work history must stay intact): those are archived or marked inactive instead. Private notes attached to the customer
-- go with it; the history events cascade. The deletion is recorded in audit_log.
create or replace function public.delete_customer(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.customers;
begin
  select * into c from public.customers where id = p_id for update;
  if not found or not public.has_role(c.tenant_id, array['owner','admin']) then
    raise exception 'not found' using errcode = '42501';
  end if;
  if exists (select 1 from public.invoices where customer_id = p_id)
     or exists (select 1 from public.quotes where customer_id = p_id)
     or exists (select 1 from public.jobs where customer_id = p_id)
     or exists (select 1 from public.recurring_schedules where customer_id = p_id) then
    raise exception 'customer has records' using errcode = '23503';
  end if;
  delete from public.user_notes where customer_id = p_id;
  delete from public.customers where id = p_id;
  insert into public.audit_log (tenant_id, actor_id, action, entity, entity_id, metadata)
  values (c.tenant_id, auth.uid(), 'customer.deleted', 'customer', p_id::text,
          jsonb_build_object('name', coalesce(nullif(btrim(c.first_name || ' ' || c.last_name), ''), c.company_name)));
end $$;

revoke all on function public.delete_customer(uuid) from public, anon;
grant execute on function public.delete_customer(uuid) to authenticated;
