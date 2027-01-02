-- DOJO WALK STORE: trusted Android application identity.
-- These values are registered by owner/admin only. Upload requests never supply them.

alter table catalog.apps
  add column if not exists android_package_name text,
  add column if not exists android_signing_certificate_sha256 text;

alter table catalog.apps
  drop constraint if exists apps_android_identity_pair_check;
alter table catalog.apps
  add constraint apps_android_identity_pair_check check (
    (android_package_name is null and android_signing_certificate_sha256 is null)
    or (
      android_package_name ~ '^[A-Za-z][A-Za-z0-9_]*([.][A-Za-z][A-Za-z0-9_]*)+$'
      and android_signing_certificate_sha256 ~ '^[a-f0-9]{64}$'
    )
  );

create or replace function public.admin_set_store_app_android_identity(
  p_actor_user_id uuid,
  p_app_id uuid,
  p_package_name text,
  p_signing_certificate_sha256 text,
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
  v_row catalog.apps%rowtype;
  v_package text := nullif(trim(coalesce(p_package_name, '')), '');
  v_fingerprint text := nullif(lower(trim(coalesce(p_signing_certificate_sha256, ''))), '');
begin
  select m.role, m.membership_status into v_role, v_membership_status
    from identity.admin_memberships m where m.user_id = p_actor_user_id;

  if v_membership_status is distinct from 'active' then
    raise exception using errcode = '42501', message = 'ADMIN_ACCESS_DENIED';
  end if;
  if v_role not in ('owner', 'admin') then
    raise exception using errcode = '42501', message = 'ANDROID_IDENTITY_ROLE_NOT_ALLOWED';
  end if;
  if (v_package is null) <> (v_fingerprint is null)
     or (v_package is not null and v_package !~ '^[A-Za-z][A-Za-z0-9_]*([.][A-Za-z][A-Za-z0-9_]*)+$')
     or (v_fingerprint is not null and v_fingerprint !~ '^[a-f0-9]{64}$') then
    raise exception using errcode = '22023', message = 'INVALID_ANDROID_IDENTITY';
  end if;

  update catalog.apps
     set android_package_name = v_package,
         android_signing_certificate_sha256 = v_fingerprint
   where id = p_app_id
   returning * into v_row;
  if not found then
    raise exception using errcode = 'P0002', message = 'APP_NOT_FOUND';
  end if;

  insert into identity.admin_audit_events (
    actor_user_id, action, target_type, target_id, outcome, request_id, metadata
  ) values (
    p_actor_user_id, 'catalog.android_identity.updated', 'catalog_app', v_row.id::text,
    'success', left(coalesce(p_request_id, ''), 128),
    jsonb_build_object('packageName', v_row.android_package_name,
      'signingCertificateSha256', v_row.android_signing_certificate_sha256,
      'configured', v_row.android_package_name is not null)
  );

  return jsonb_build_object(
    'appId', v_row.id,
    'packageName', v_row.android_package_name,
    'signingCertificateSha256', v_row.android_signing_certificate_sha256,
    'configured', v_row.android_package_name is not null
  );
end;
$$;

revoke all on function public.admin_set_store_app_android_identity(uuid, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.admin_set_store_app_android_identity(uuid, uuid, text, text, text)
  to service_role;

comment on column catalog.apps.android_package_name is
  'Owner/admin-registered expected Android package name; never sourced from upload request.';
comment on column catalog.apps.android_signing_certificate_sha256 is
  'Owner/admin-registered lowercase SHA-256 signing certificate fingerprint; verified against APK bytes by trusted verifier.';
