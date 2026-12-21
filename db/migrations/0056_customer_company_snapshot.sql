-- Company name snapshot on jobs and invoices, so lists/calendar can show "Company · Contact"
-- (employees have no access to customers, hence a snapshot like customer_name).
alter table public.jobs     add column if not exists customer_company text not null default '';
alter table public.invoices add column if not exists customer_company text not null default '';

create or replace function public.set_customer_company() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select coalesce(btrim(c.company_name), '') into new.customer_company
  from public.customers c where c.id = new.customer_id and c.tenant_id = new.tenant_id;
  new.customer_company := coalesce(new.customer_company, '');
  return new;
end $$;

drop trigger if exists jobs_customer_company on public.jobs;
create trigger jobs_customer_company before insert or update of customer_id on public.jobs
  for each row execute function public.set_customer_company();
drop trigger if exists invoices_customer_company on public.invoices;
create trigger invoices_customer_company before insert or update of customer_id on public.invoices
  for each row execute function public.set_customer_company();

update public.jobs j set customer_company = btrim(c.company_name)
  from public.customers c where c.id = j.customer_id and c.tenant_id = j.tenant_id and btrim(c.company_name) <> '';
update public.invoices i set customer_company = btrim(c.company_name)
  from public.customers c where c.id = i.customer_id and c.tenant_id = i.tenant_id and btrim(c.company_name) <> '';

create or replace view public.invoices_overview with (security_invoker = true) as
select i.id, i.tenant_id, i.customer_id, i.job_id, i.number, i.status, i.issue_date, i.due_date, i.customer_name, i.created_at,
       t.total_cents, t.paid_cents, t.balance_cents,
       case
         when i.status in ('void','draft') then i.status
         when t.total_cents > 0 and t.balance_cents <= 0 then 'paid'
         when t.paid_cents > 0 and i.due_date >= current_date then 'partial'
         when t.balance_cents > 0 and i.due_date < current_date then 'overdue'
         when t.paid_cents > 0 then 'partial'
         else 'sent'
       end as display_status,
       i.customer_company
from public.invoices i
left join lateral public.invoice_totals(i.id) t on true;
