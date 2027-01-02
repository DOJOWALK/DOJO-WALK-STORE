-- DOJO WALK STORE: release lifecycle foundation.
-- Release metadata is private. Only trusted server workflows may call the transition RPC.
-- APK bytes must be stored in a private bucket and validated by a trusted server-side
-- verifier before the metadata is submitted to this database workflow.

create table if not exists catalog.releases (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references catalog.apps(id) on delete restrict,
  version text not null check (length(trim(version)) between 1 and 40),
  version_code bigint not null check (version_code > 0),
  changelog text not null default '' check (length(changelog) <= 12000),
  package_name text not null check (package_name ~ '^[A-Za-z][A-Za-z0-9_]*(\\.[A-Za-z][A-Za-z0-9_]*)+$'),
  storage_key text not null unique check (length(storage_key) between 8 and 512),
  file_size_bytes bigint not null check (file_size_bytes between 1 and 2147483648),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  signing_certificate_sha256 text not null check (signing_certificate_sha256 ~ '^[a-f0-9]{64}$'),
  validation_status text not null default 'verified'
    check (validation_status in ('verified', 'failed')),
  status text not null default 'draft'
    check (status in ('draft', 'pending_review', 'approved', 'rejected', 'published', 'archived')),
  rejection_reason text,
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  reviewed_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  published_at timestamptz,
  archived_at timestamptz,
  constraint release_review_consistency check (
    (status not in ('approved', 'rejected', 'published', 'archived') or reviewed_by is not null)
  )
);

create unique index if not exists releases_app_version_code_unique
  on catalog.releases (app_id, version_code);
create unique index if not exists releases_one_published_per_app
  on catalog.releases (app_id) where status = 'published';
create index if not exists releases_app_history_idx
  on catalog.releases (app_id, created_at desc);
create index if not exists releases_review_queue_idx
  on catalog.releases (created_at asc) where status = 'pending_review';

alter table catalog.releases enable row level security;
alter table catalog.releases force row level security;
revoke all on catalog.releases from public, anon, authenticated;
grant all on catalog.releases to service_role;

drop trigger if exists releases_touch_updated_at on catalog.releases;
create trigger releases_touch_updated_at
  before update on catalog.releases
  for each row execute function catalog.touch_updated_at();

create or replace function public.admin_transition_store_release(
  p_actor_user_id uuid,
  p_action text,
  p_release jsonb,
  p_request_id text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, catalog, identity
as $$
declare
  v_role text;
  v_membership_status text;
  v_id uuid;
  v_app_id uuid;
  v_row catalog.releases%rowtype;
  v_action text := p_action;
  v_reason text := nullif(trim(coalesce(p_release->>'rejectionReason', '')), '');
begin
  select m.role, m.membership_status into v_role, v_membership_status
    from identity.admin_memberships m where m.user_id = p_actor_user_id;

  if v_membership_status is distinct from 'active' then
    raise exception using errcode = '42501', message = 'ADMIN_ACCESS_DENIED';
  end if;
  if v_action is null or v_action not in ('create', 'submit', 'approve', 'reject', 'publish', 'archive') then
    raise exception using errcode = '22023', message = 'INVALID_RELEASE_ACTION';
  end if;

  if v_action = 'create' then
    if v_role not in ('owner', 'admin', 'release_manager') then
      raise exception using errcode = '42501', message = 'ROLE_NOT_ALLOWED';
    end if;
    begin
      v_app_id := (p_release->>'appId')::uuid;
    exception when others then
      raise exception using errcode = '22023', message = 'INVALID_APP_ID';
    end;
    if not exists (select 1 from catalog.apps a where a.id = v_app_id) then
      raise exception using errcode = 'P0002', message = 'APP_NOT_FOUND';
    end if;
    if coalesce(p_release->>'validationStatus', '') <> 'verified'
       or coalesce(p_release->>'storageKey', '') !~ '^releases/[0-9a-f-]{36}/[A-Za-z0-9._-]+[.]apk$'
       or coalesce(p_release->>'sha256', '') !~ '^[a-f0-9]{64}$'
       or coalesce(p_release->>'signingCertificateSha256', '') !~ '^[a-f0-9]{64}$'
       or coalesce(p_release->>'packageName', '') !~ '^[A-Za-z][A-Za-z0-9_]*(\\.[A-Za-z][A-Za-z0-9_]*)+$'
       or coalesce(p_release->>'version', '') = ''
       or length(p_release->>'version') > 40
       or coalesce(p_release->>'versionCode', '') !~ '^[1-9][0-9]{0,17}$'
       or coalesce(p_release->>'fileSizeBytes', '') !~ '^[1-9][0-9]{0,9}$'
       or (p_release->>'fileSizeBytes')::bigint > 2147483648
       or length(coalesce(p_release->>'changelog', '')) > 12000 then
      raise exception using errcode = '22023', message = 'RELEASE_NOT_VERIFIED';
    end if;
    insert into catalog.releases (
      app_id, version, version_code, changelog, package_name, storage_key,
      file_size_bytes, sha256, signing_certificate_sha256, validation_status, uploaded_by
    ) values (
      v_app_id, trim(p_release->>'version'), (p_release->>'versionCode')::bigint,
      coalesce(p_release->>'changelog', ''), trim(p_release->>'packageName'),
      trim(p_release->>'storageKey'), (p_release->>'fileSizeBytes')::bigint,
      lower(p_release->>'sha256'), lower(p_release->>'signingCertificateSha256'),
      'verified', p_actor_user_id
    ) returning * into v_row;
  else
    begin
      v_id := (p_release->>'id')::uuid;
    exception when others then
      raise exception using errcode = '22023', message = 'INVALID_RELEASE_ID';
    end;
    select * into v_row from catalog.releases where id = v_id for update;
    if not found then
      raise exception using errcode = 'P0002', message = 'RELEASE_NOT_FOUND';
    end if;

    if v_action = 'submit' then
      if v_role not in ('owner', 'admin', 'release_manager') or v_row.uploaded_by <> p_actor_user_id
         or v_row.status <> 'draft' or v_row.validation_status <> 'verified' then
        raise exception using errcode = '42501', message = 'RELEASE_SUBMIT_NOT_ALLOWED';
      end if;
      update catalog.releases set status = 'pending_review', submitted_at = now()
       where id = v_id returning * into v_row;
    elsif v_action in ('approve', 'reject') then
      if v_role not in ('owner', 'admin') or v_row.uploaded_by = p_actor_user_id
         or v_row.status <> 'pending_review' then
        raise exception using errcode = '42501', message = 'RELEASE_REVIEW_NOT_ALLOWED';
      end if;
      if v_action = 'reject' and (v_reason is null or length(v_reason) < 5 or length(v_reason) > 1000) then
        raise exception using errcode = '22023', message = 'REJECTION_REASON_REQUIRED';
      end if;
      update catalog.releases
         set status = case when v_action = 'approve' then 'approved' else 'rejected' end,
             reviewed_by = p_actor_user_id, reviewed_at = now(),
             rejection_reason = case when v_action = 'reject' then v_reason else null end
       where id = v_id returning * into v_row;
    elsif v_action = 'publish' then
      if v_role not in ('owner', 'admin') or v_row.status <> 'approved'
         or v_row.validation_status <> 'verified' then
        raise exception using errcode = '42501', message = 'RELEASE_PUBLISH_NOT_ALLOWED';
      end if;
      update catalog.releases set status = 'archived', archived_at = now()
       where app_id = v_row.app_id and status = 'published';
      update catalog.releases set status = 'published', published_at = now()
       where id = v_id returning * into v_row;
      update catalog.apps set latest_version = v_row.version
       where id = v_row.app_id;
    elsif v_action = 'archive' then
      if v_role not in ('owner', 'admin') or v_row.status <> 'published' then
        raise exception using errcode = '42501', message = 'RELEASE_ARCHIVE_NOT_ALLOWED';
      end if;
      update catalog.releases set status = 'archived', archived_at = now()
       where id = v_id returning * into v_row;
    end if;
  end if;

  insert into identity.admin_audit_events (
    actor_user_id, action, target_type, target_id, outcome, request_id, metadata
  ) values (
    p_actor_user_id, 'release.' || v_action, 'store_release', v_row.id::text,
    'success', left(coalesce(p_request_id, ''), 128),
    jsonb_build_object('appId', v_row.app_id, 'version', v_row.version, 'status', v_row.status)
  );

  return to_jsonb(v_row);
end;
$$;

revoke all on function public.admin_transition_store_release(uuid, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.admin_transition_store_release(uuid, text, jsonb, text) to service_role;

comment on table catalog.releases is 'Private release records. APK bytes live in private object storage; only verified server metadata enters the approval workflow.';
comment on function public.admin_transition_store_release(uuid, text, jsonb, text)
  is 'Server-only release state machine with role checks, separation of duties and transactional audit.';
