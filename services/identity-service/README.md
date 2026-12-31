# Identity Service

## Responsibility

Own server-side authentication verification, admin membership checks, role authorization, session lifecycle and security audit events for DOJO WALK STORE.

## Implemented runtime boundary

- `GET /api/v1/admin/session` accepts a Supabase access token in the `Authorization: Bearer` header.
- The server validates the token by calling Supabase Auth `/auth/v1/user`. It does not trust decoded JWT claims.
- The server calls the restricted `public.get_store_admin_membership(uuid)` RPC using the server-only service-role key.
- The RPC reads the private `identity.admin_memberships` table. The `identity` schema itself is not exposed through PostgREST.
- Only a membership with status `active` and a known role is accepted.
- Responses are non-cacheable and include a request ID.

## Initial role model

- `owner`: highest-level account and security administration.
- `admin`: general store administration.
- `release_manager`: catalogue and release workflow operations.
- `support`: limited customer/support operations.

All roles must be checked server-side on every protected request. Membership status must be `active`.

## Required server environment

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

The service-role key must exist only in server runtime secrets. Never use a `NEXT_PUBLIC_` prefix and never send it to the browser.

## Not yet implemented

Admin sign-in UI, session persistence/cookie handling, CSRF/origin protection for cookie sessions, rate limiting, admin mutation endpoints and audit-event writing are not implemented. The current endpoint verifies a supplied bearer access token; it does not create a login session.
