# Supabase Foundation

Supabase provides managed PostgreSQL, Auth and (later) private Storage. Public and admin web clients communicate with server API routes only. Keep privileged credentials in server runtime secrets; never expose the service-role key to either web app.

## Migration order

1. `202612310001_catalog_foundation.sql` creates the public catalogue.
2. `202612310002_identity_admin_foundation.sql` creates the private admin membership registry and audit trail.
3. `202701020001_catalog_admin_workflows.sql` adds service-role-only atomic catalogue create/update operations with database role checks and audit events.

Apply migrations through the Supabase SQL migration workflow. Do not apply them from the browser.

## API schema configuration

Expose the `catalog` schema for the public read adapter. Do not expose the `identity` schema through the Data API. The identity schema intentionally has no browser policies or browser grants. The migration adds a narrowly scoped `public.get_store_admin_membership(uuid)` RPC that is executable only by `service_role`; the server uses it to check current admin membership without exposing the identity schema.

## Admin identity security model

- Supabase Auth establishes the user identity; the server validates the bearer/session token with Supabase Auth.
- The server then checks `identity.admin_memberships` using a server-only privileged database credential.
- Only an active membership grants admin access. Role and permission values supplied by the browser, URL, local storage, or user-editable auth metadata are never authoritative.
- Every privileged mutation must re-check authorization server-side and append an audit event with actor, action, target, outcome and request ID.
- Do not build admin write endpoints until token validation, membership lookup, CSRF/origin strategy for cookie sessions, rate limits and audit handling are implemented.
- The first owner membership must be provisioned manually by a trusted operator after the corresponding Supabase Auth user exists. Never create the first owner from a public signup request.

The service-role key must remain server-only. The Store API now includes a bearer-token verification endpoint at `GET /api/v1/admin/session`. It requires `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`; it is not operational until the project and migration are configured. It does not create login sessions, and no admin write API is enabled.
