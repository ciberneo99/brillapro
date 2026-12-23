-- Default price per service type (cents). Used to pre-fill invoice lines when a service is picked.
alter table public.service_types
  add column if not exists default_price_cents integer check (default_price_cents is null or default_price_cents >= 0);
grant update (default_price_cents) on public.service_types to authenticated;
