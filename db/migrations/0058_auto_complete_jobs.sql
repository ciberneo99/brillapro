-- Jobs finish by themselves: a scheduled / in-progress job becomes "completed" once its day is over, i.e. after 7 PM
-- (the company's time zone) on its own day, or at any time on a later day. Called by staff when the calendar or the jobs list loads.
-- Cancelled jobs are never touched. Returns how many jobs were completed.
create or replace function public.auto_complete_past_jobs(p_tenant uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare tz text; local_now timestamp; n integer;
begin
  if not public.has_role(p_tenant, array['owner','admin','manager','office_staff']) then return 0; end if;
  select coalesce(nullif(btrim(timezone), ''), 'America/New_York') into tz from public.tenant_settings where tenant_id = p_tenant;
  local_now := now() at time zone coalesce(tz, 'America/New_York');
  update public.jobs set status = 'completed', completed_at = now()
   where tenant_id = p_tenant and status in ('scheduled', 'in_progress')
     and (scheduled_date < local_now::date or (scheduled_date = local_now::date and local_now::time >= time '19:00'));
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.auto_complete_past_jobs(uuid) from public, anon;
grant execute on function public.auto_complete_past_jobs(uuid) to authenticated;
