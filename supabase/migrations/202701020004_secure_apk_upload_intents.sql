-- DOJO WALK STORE: private, single-use APK upload intents.
-- Signed upload URLs are issued only by the trusted server. APK bytes remain private.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dojo-apk-releases', 'dojo-apk-releases', false, 536870912, array['application/vnd.android.package-archive'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists catalog.release_upload_intents (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references catalog.apps(id) on delete restrict,
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  storage_key text not null unique,
  expected_file_size_bytes bigint not null check (expected_file_size_bytes between 1 and 536870912),
  changelog text not null default '' check (length(changelog) <= 12000),
  status text not null default 'issued' check (status in ('issued','consumed','expired','failed')),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  release_id uuid references catalog.releases(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint release_upload_intent_consistency check (
    (status = 'consumed' and consumed_at is not null and release_id is not null)
    or (status <> 'consumed' and consumed_at is null and release_id is null)
  )
);
create index if not exists release_upload_intents_expiry_idx
  on catalog.release_upload_intents (expires_at) where status = 'issued';
alter table catalog.release_upload_intents enable row level security;
alter table catalog.release_upload_intents force row level security;
revoke all on catalog.release_upload_intents from public, anon, authenticated;
grant all on catalog.release_upload_intents to service_role;

create or replace function public.admin_create_store_release_upload_intent(
  p_actor_user_id uuid,
  p_app_id uuid,
  p_expected_file_size_bytes bigint,
  p_changelog text,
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
  v_app catalog.apps%rowtype;
  v_intent catalog.release_upload_intents%rowtype;
begin
  select m.role, m.membership_status into v_role, v_membership_status
    from identity.admin_memberships m where m.user_id = p_actor_user_id;
  if v_membership_status is distinct from 'active' then
    raise exception using errcode = '42501', message = 'ADMIN_ACCESS_DENIED';
  end if;
  if v_role not in ('owner','admin','release_manager') then
    raise exception using errcode = '42501', message = 'ROLE_NOT_ALLOWED';
  end if;
  if p_expected_file_size_bytes is null or p_expected_file_size_bytes < 1
     or p_expected_file_size_bytes > 536870912
     or length(coalesce(p_changelog,'')) > 12000 then
    raise exception using errcode = '22023', message = 'INVALID_UPLOAD_REQUEST';
  end if;
  select * into v_app from catalog.apps where id = p_app_id for share;
  if not found then raise exception using errcode = 'P0002', message = 'APP_NOT_FOUND'; end if;
  if v_app.android_package_name is null or v_app.android_signing_certificate_sha256 is null then
    raise exception using errcode = '22023', message = 'ANDROID_IDENTITY_NOT_CONFIGURED';
  end if;

  insert into catalog.release_upload_intents (
    app_id, uploaded_by, storage_key, expected_file_size_bytes, changelog, expires_at
  ) values (
    p_app_id, p_actor_user_id,
    'releases/' || gen_random_uuid()::text || '/' || gen_random_uuid()::text || '.apk',
    p_expected_file_size_bytes, coalesce(p_changelog,''), now() + interval '15 minutes'
  ) returning * into v_intent;

  insert into identity.admin_audit_events (
    actor_user_id, action, target_type, target_id, outcome, request_id, metadata
  ) values (
    p_actor_user_id, 'release.upload_intent.created', 'release_upload_intent', v_intent.id::text,
    'success', left(coalesce(p_request_id,''),128),
    jsonb_build_object('appId', p_app_id, 'expectedFileSizeBytes', p_expected_file_size_bytes,
      'expiresAt', v_intent.expires_at)
  );
  return jsonb_build_object(
    'id', v_intent.id, 'appId', v_intent.app_id, 'storageKey', v_intent.storage_key,
    'expectedFileSizeBytes', v_intent.expected_file_size_bytes,
    'expiresAt', v_intent.expires_at,
    'packageName', v_app.android_package_name,
    'signingCertificateSha256', v_app.android_signing_certificate_sha256
  );
end;
$$;
revoke all on function public.admin_create_store_release_upload_intent(uuid,uuid,bigint,text,text)
  from public, anon, authenticated;
grant execute on function public.admin_create_store_release_upload_intent(uuid,uuid,bigint,text,text)
  to service_role;

create or replace function public.admin_finalize_store_release_upload(
  p_actor_user_id uuid,
  p_intent_id uuid,
  p_verified_metadata jsonb,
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
  v_intent catalog.release_upload_intents%rowtype;
  v_app catalog.apps%rowtype;
  v_release catalog.releases%rowtype;
  v_version text := p_verified_metadata->>'version';
  v_version_code text := p_verified_metadata->>'versionCode';
  v_package text := p_verified_metadata->>'packageName';
  v_fingerprint text := p_verified_metadata->>'signingCertificateSha256';
  v_sha text := p_verified_metadata->>'sha256';
  v_size text := p_verified_metadata->>'fileSizeBytes';
begin
  select m.role, m.membership_status into v_role, v_membership_status
    from identity.admin_memberships m where m.user_id = p_actor_user_id;
  if v_membership_status is distinct from 'active' then
    raise exception using errcode = '42501', message = 'ADMIN_ACCESS_DENIED';
  end if;
  if v_role not in ('owner','admin','release_manager') then
    raise exception using errcode = '42501', message = 'ROLE_NOT_ALLOWED';
  end if;

  select * into v_intent from catalog.release_upload_intents
    where id = p_intent_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'UPLOAD_INTENT_NOT_FOUND'; end if;
  if v_intent.uploaded_by <> p_actor_user_id then
    raise exception using errcode = '42501', message = 'UPLOAD_INTENT_ACTOR_MISMATCH';
  end if;
  if v_intent.status <> 'issued' then
    raise exception using errcode = '22023', message = 'UPLOAD_INTENT_ALREADY_USED';
  end if;
  if v_intent.expires_at <= now() then
    update catalog.release_upload_intents set status = 'expired' where id = p_intent_id;
    raise exception using errcode = '22023', message = 'UPLOAD_INTENT_EXPIRED';
  end if;

  select * into v_app from catalog.apps where id = v_intent.app_id for share;
  if not found or v_app.android_package_name is null
     or v_app.android_package_name <> v_package
     or v_app.android_signing_certificate_sha256 <> v_fingerprint then
    raise exception using errcode = '22023', message = 'VERIFIED_IDENTITY_MISMATCH';
  end if;
  if coalesce(p_verified_metadata->>'validationStatus','') <> 'verified'
     or v_package !~ '^[A-Za-z][A-Za-z0-9_]*([.][A-Za-z][A-Za-z0-9_]*)+$'
     or v_fingerprint !~ '^[a-f0-9]{64}$'
     or v_sha !~ '^[a-f0-9]{64}$'
     or v_version is null or length(v_version) < 1 or length(v_version) > 40
     or v_version_code !~ '^[1-9][0-9]{0,17}$'
     or v_size !~ '^[1-9][0-9]{0,9}$'
     or v_size::bigint <> v_intent.expected_file_size_bytes
     or v_size::bigint > 536870912 then
    raise exception using errcode = '22023', message = 'VERIFIED_APK_METADATA_INVALID';
  end if;

  insert into catalog.releases (
    app_id, version, version_code, changelog, package_name, storage_key,
    file_size_bytes, sha256, signing_certificate_sha256, validation_status, uploaded_by
  ) values (
    v_intent.app_id, v_version, v_version_code::bigint, v_intent.changelog,
    v_package, v_intent.storage_key, v_size::bigint, v_sha, v_fingerprint, 'verified', p_actor_user_id
  ) returning * into v_release;

  update catalog.release_upload_intents
    set status = 'consumed', consumed_at = now(), release_id = v_release.id
    where id = p_intent_id;

  insert into identity.admin_audit_events (
    actor_user_id, action, target_type, target_id, outcome, request_id, metadata
  ) values (
    p_actor_user_id, 'release.upload.finalized', 'store_release', v_release.id::text,
    'success', left(coalesce(p_request_id,''),128),
    jsonb_build_object('appId', v_release.app_id, 'version', v_release.version,
      'versionCode', v_release.version_code, 'sha256', v_release.sha256,
      'fileSizeBytes', v_release.file_size_bytes, 'uploadIntentId', p_intent_id)
  );
  return to_jsonb(v_release);
end;
$$;
revoke all on function public.admin_finalize_store_release_upload(uuid,uuid,jsonb,text)
  from public, anon, authenticated;
grant execute on function public.admin_finalize_store_release_upload(uuid,uuid,jsonb,text)
  to service_role;

comment on table catalog.release_upload_intents is
  'Private, actor-bound, short-lived, single-use upload intents. Signed upload URLs are issued only by trusted server code.';
