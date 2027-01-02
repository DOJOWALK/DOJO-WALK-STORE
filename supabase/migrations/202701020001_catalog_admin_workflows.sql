-- DOJO WALK STORE: atomic server-side catalogue administration.
-- Only service_role can execute the RPCs. Each mutation re-checks current membership
-- and writes its audit event in the same database transaction.

create or replace function public.admin_upsert_store_app(
  p_actor_user_id uuid,
  p_action text,
  p_app jsonb,
  p_request_id text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, catalog, identity
as $$
declare
  v_role text;
  v_status text;
  v_id uuid;
  v_row catalog.apps%rowtype;
  v_slug text;
  v_name text;
  v_category text;
  v_short_description text;
  v_description text;
  v_latest_version text;
  v_icon_url text;
  v_publication_status text;
  v_highlights text[];
begin
  select m.role, m.membership_status
    into v_role, v_status
    from identity.admin_memberships as m
   where m.user_id = p_actor_user_id;

  if v_status is distinct from 'active' then
    raise exception using errcode = '42501', message = 'ADMIN_ACCESS_DENIED';
  end if;
  if p_action is null or p_action not in ('create', 'update') then
    raise exception using errcode = '22023', message = 'INVALID_CATALOG_ACTION';
  end if;
  if p_action = 'create' and v_role not in ('owner', 'admin') then
    raise exception using errcode = '42501', message = 'ROLE_NOT_ALLOWED';
  end if;
  if p_action = 'update' and v_role not in ('owner', 'admin', 'release_manager') then
    raise exception using errcode = '42501', message = 'ROLE_NOT_ALLOWED';
  end if;

  v_slug := lower(trim(coalesce(p_app->>'slug', '')));
  v_name := trim(coalesce(p_app->>'name', ''));
  v_category := trim(coalesce(p_app->>'category', ''));
  v_short_description := trim(coalesce(p_app->>'shortDescription', ''));
  v_description := trim(coalesce(p_app->>'description', ''));
  v_latest_version := nullif(trim(coalesce(p_app->>'latestVersion', '')), '');
  v_icon_url := nullif(trim(coalesce(p_app->>'iconUrl', '')), '');
  v_publication_status := coalesce(p_app->>'publicationStatus', 'draft');

  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or length(v_name) not between 2 and 100
     or length(v_category) not between 2 and 48
     or length(v_short_description) not between 5 and 180
     or length(v_description) > 12000
     or (v_latest_version is not null and length(v_latest_version) > 40)
     or (v_icon_url is not null and length(v_icon_url) > 2048)
     or v_publication_status not in ('draft', 'published', 'archived') then
    raise exception using errcode = '22023', message = 'INVALID_APP_DATA';
  end if;

  if v_icon_url is not null and v_icon_url !~ '^https://[^[:space:]]+$' then
    raise exception using errcode = '22023', message = 'INVALID_ICON_URL';
  end if;

  select coalesce(array_agg(value), '{}'::text[])
    into v_highlights
    from jsonb_array_elements_text(
      case when jsonb_typeof(p_app->'highlights') = 'array' then p_app->'highlights' else '[]'::jsonb end
    ) as h(value);

  if cardinality(v_highlights) > 12
     or exists (select 1 from unnest(v_highlights) as x(value) where length(trim(value)) not between 2 and 100) then
    raise exception using errcode = '22023', message = 'INVALID_APP_HIGHLIGHTS';
  end if;

  if p_action = 'create' then
    insert into catalog.apps (
      slug, name, category, short_description, description, latest_version,
      icon_url, publication_status, highlights, published_at
    ) values (
      v_slug, v_name, v_category, v_short_description, v_description, v_latest_version,
      v_icon_url, v_publication_status, v_highlights,
      case when v_publication_status = 'published' then now() else null end
    ) returning * into v_row;
  else
    begin
      v_id := (p_app->>'id')::uuid;
    exception when others then
      raise exception using errcode = '22023', message = 'INVALID_APP_ID';
    end;

    update catalog.apps
       set slug = v_slug,
           name = v_name,
           category = v_category,
           short_description = v_short_description,
           description = v_description,
           latest_version = v_latest_version,
           icon_url = v_icon_url,
           publication_status = v_publication_status,
           highlights = v_highlights,
           published_at = case
             when v_publication_status = 'published' then coalesce(published_at, now())
             else published_at
           end
     where id = v_id
     returning * into v_row;

    if not found then
      raise exception using errcode = 'P0002', message = 'APP_NOT_FOUND';
    end if;
  end if;

  insert into identity.admin_audit_events (
    actor_user_id, action, target_type, target_id, outcome, request_id, metadata
  ) values (
    p_actor_user_id,
    case when p_action = 'create' then 'catalog.app.created' else 'catalog.app.updated' end,
    'catalog_app',
    v_row.id::text,
    'success',
    left(coalesce(p_request_id, ''), 128),
    jsonb_build_object('slug', v_row.slug, 'publicationStatus', v_row.publication_status)
  );

  return to_jsonb(v_row);
end;
$$;

revoke all on function public.admin_upsert_store_app(uuid, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.admin_upsert_store_app(uuid, text, jsonb, text) to service_role;

comment on function public.admin_upsert_store_app(uuid, text, jsonb, text)
  is 'Server-only atomic catalogue create/update with current membership authorization and audit event.';
