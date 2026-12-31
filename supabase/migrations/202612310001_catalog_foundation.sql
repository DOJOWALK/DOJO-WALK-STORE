-- DOJO WALK STORE: catalogue foundation
-- Public clients may read published records only. Writes are reserved for trusted server workflows.

create schema if not exists catalog;
grant usage on schema catalog to anon, authenticated, service_role;

create table if not exists catalog.apps (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) between 2 and 100),
  category text not null check (length(trim(category)) between 2 and 48),
  short_description text not null check (length(trim(short_description)) between 5 and 180),
  description text not null default '',
  latest_version text,
  icon_url text,
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'archived')),
  highlights text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  constraint published_app_requires_date check (
    publication_status <> 'published' or published_at is not null
  )
);

create index if not exists apps_public_catalog_order_idx
  on catalog.apps (name) where publication_status = 'published';
create index if not exists apps_public_catalog_category_idx
  on catalog.apps (category, name) where publication_status = 'published';

alter table catalog.apps enable row level security;
alter table catalog.apps force row level security;

drop policy if exists "Public can read published apps" on catalog.apps;
create policy "Public can read published apps"
  on catalog.apps for select to anon, authenticated
  using (publication_status = 'published');

revoke all on catalog.apps from public, anon, authenticated;
grant select on catalog.apps to anon, authenticated;
grant all on catalog.apps to service_role;

comment on schema catalog is 'Owned by the DOJO WALK Store Catalog Service.';
comment on table catalog.apps is 'Public app catalogue. Only published rows are visible to browser-facing API roles.';

create or replace function catalog.touch_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, catalog
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists apps_touch_updated_at on catalog.apps;
create trigger apps_touch_updated_at
  before update on catalog.apps
  for each row execute function catalog.touch_updated_at();
