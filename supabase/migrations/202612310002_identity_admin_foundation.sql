-- DOJO WALK STORE: server-owned admin identity foundation
-- Browser roles cannot read or mutate admin membership or audit records.
-- All membership checks and writes must run in a trusted server environment.

create schema if not exists identity;
grant usage on schema identity to service_role;

create table if not exists identity.admin_memberships (
  user_id uuid primary key references auth.users(id) on delete restrict,
  role text not null check (role in ('owner', 'admin', 'release_manager', 'support')),
  membership_status text not null default 'active'
    check (membership_status in ('active', 'suspended', 'revoked')),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists admin_memberships_active_role_idx
  on identity.admin_memberships (role, user_id)
  where membership_status = 'active';

create table if not exists identity.admin_audit_events (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null check (length(trim(action)) between 3 and 120),
  target_type text not null check (length(trim(target_type)) between 2 and 80),
  target_id text,
  outcome text not null check (outcome in ('success', 'denied', 'failure')),
  request_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_events_created_idx
  on identity.admin_audit_events (created_at desc);
create index if not exists admin_audit_events_actor_created_idx
  on identity.admin_audit_events (actor_user_id, created_at desc);

alter table identity.admin_memberships enable row level security;
alter table identity.admin_memberships force row level security;
alter table identity.admin_audit_events enable row level security;
alter table identity.admin_audit_events force row level security;

-- Deliberately no policies for anon/authenticated. The browser must never
-- discover the admin roster or write audit records directly.
revoke all on schema identity from public, anon, authenticated;
revoke all on all tables in schema identity from public, anon, authenticated;
grant usage on schema identity to service_role;
grant select, insert, update, delete on identity.admin_memberships to service_role;
grant select, insert on identity.admin_audit_events to service_role;
grant usage, select on all sequences in schema identity to service_role;

create or replace function identity.touch_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, identity
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists admin_memberships_touch_updated_at on identity.admin_memberships;
create trigger admin_memberships_touch_updated_at
  before update on identity.admin_memberships
  for each row execute function identity.touch_updated_at();

comment on schema identity is 'Private identity and authorization records for DOJO WALK Store administration.';
comment on table identity.admin_memberships is 'Server-only admin allowlist. Never accept roles from browser input or user-editable metadata.';
comment on table identity.admin_audit_events is 'Append-only administrative security and business action audit trail.';

-- Narrow server-only lookup bridge. The identity schema remains unexposed
-- through PostgREST; only service_role may execute this public-schema RPC.
create or replace function public.get_store_admin_membership(p_user_id uuid)
returns table (role text, membership_status text)
language sql
security definer
stable
set search_path = pg_catalog, identity
as $$
  select m.role, m.membership_status
  from identity.admin_memberships as m
  where m.user_id = p_user_id
  limit 1;
$$;

revoke all on function public.get_store_admin_membership(uuid) from public, anon, authenticated;
grant execute on function public.get_store_admin_membership(uuid) to service_role;
