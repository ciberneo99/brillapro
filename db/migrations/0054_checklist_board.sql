-- Checklist board: tasks can be "not included" (shown struck through, like a Standard Clean vs Deep Clean sheet),
-- and the whole layout (sections, order, text, deletions) is saved atomically from the drag-and-drop editor.
alter table public.checklist_template_items add column included boolean not null default true;
grant update (included) on public.checklist_template_items to authenticated;

-- Jobs only receive the tasks that are included.
create or replace function public.snapshot_job_checklist(p_job uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare j public.jobs; tpl uuid; n integer;
begin
  select * into j from public.jobs where id = p_job;
  if not found or not public.has_role(j.tenant_id, array['owner','admin','manager','office_staff']) then
    raise exception 'not found' using errcode = '42501';
  end if;
  if exists (select 1 from public.job_checklist_items where job_id = p_job) then return 0; end if;
  select id into tpl from public.checklist_templates where tenant_id = j.tenant_id and service_type_id = j.service_type_id and is_active;
  if tpl is null then return 0; end if;
  insert into public.job_checklist_items (tenant_id, job_id, category, title, instructions, position)
    select tenant_id, p_job, category, title, instructions, position from public.checklist_template_items where template_id = tpl and included;
  get diagnostics n = row_count;
  return n;
end $$;

-- p_layout: [{ "category": "Kitchen", "items": [{ "id": uuid|null, "title": "...", "instructions": "...", "included": true }] }]
-- Order of sections and items = order of the arrays. Items missing from the layout are deleted; items without an id are created.
create or replace function public.save_checklist_layout(p_template uuid, p_layout jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t public.checklist_templates;
  s jsonb; it jsonb; cat text; iid uuid; pos integer := 0; keep uuid[] := '{}';
begin
  select * into t from public.checklist_templates where id = p_template for update;
  if not found or not public.has_role(t.tenant_id, array['owner','admin','manager']) then
    raise exception 'not found' using errcode = '42501';
  end if;
  if jsonb_typeof(p_layout) <> 'array' or jsonb_array_length(p_layout) > 60 then
    raise exception 'invalid layout' using errcode = '22023';
  end if;

  for s in select value from jsonb_array_elements(p_layout) loop
    cat := left(btrim(coalesce(s->>'category', '')), 80);
    if jsonb_typeof(coalesce(s->'items', '[]'::jsonb)) <> 'array' then raise exception 'invalid layout' using errcode = '22023'; end if;
    for it in select value from jsonb_array_elements(coalesce(s->'items', '[]'::jsonb)) loop
      pos := pos + 1;
      if pos > 500 then raise exception 'too many tasks' using errcode = '22023'; end if;
      iid := nullif(it->>'id', '')::uuid;
      if iid is not null and exists (
        select 1 from public.checklist_template_items where id = iid and template_id = p_template and tenant_id = t.tenant_id
      ) then
        update public.checklist_template_items set
          category = cat,
          title = left(btrim(it->>'title'), 200),
          instructions = nullif(left(btrim(coalesce(it->>'instructions', '')), 1000), ''),
          included = coalesce((it->>'included')::boolean, true),
          position = pos
        where id = iid;
      else
        insert into public.checklist_template_items (tenant_id, template_id, category, title, instructions, included, position)
        values (t.tenant_id, p_template, cat, left(btrim(it->>'title'), 200), nullif(left(btrim(coalesce(it->>'instructions', '')), 1000), ''),
                coalesce((it->>'included')::boolean, true), pos)
        returning id into iid;
      end if;
      keep := keep || iid;
    end loop;
  end loop;

  delete from public.checklist_template_items where template_id = p_template and tenant_id = t.tenant_id and id <> all(keep);
end $$;

revoke all on function public.save_checklist_layout(uuid, jsonb) from public, anon;
grant execute on function public.save_checklist_layout(uuid, jsonb) to authenticated;
