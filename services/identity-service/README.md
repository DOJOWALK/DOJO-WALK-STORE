# Identity Service

## Responsibility

Own server-side authentication verification, admin membership checks, role authorization, session lifecycle and security audit events for DOJO WALK STORE.

## Implemented runtime boundary

- `POST /api/v1/admin/auth/login` exchanges credentials with Supabase Auth from the server, verifies active admin membership, and sets access/refresh tokens as HttpOnly cookies.
- `GET /api/v1/admin/session` validates the access cookie with Supabase Auth and resolves the current membership.
- `POST /api/v1/admin/auth/refresh` rotates the session using the refresh cookie and re-checks current admin membership before setting new cookies.
- `POST /api/v1/admin/auth/logout` requests Supabase sign-out and clears local auth cookies.
- Mutating auth requests require a matching same-origin `Origin` header.
- The server uses the restricted `public.get_store_admin_membership(uuid)` RPC with its server-only service-role credential. The private `identity` schema is not exposed through PostgREST.
- Tokens are HttpOnly, SameSite=Lax cookies, scoped to `/api/v1/admin`; Secure is enabled in production.
- Responses are non-cacheable and include request IDs.

## Admin frontend

The Store Web app contains `/admin/login` and `/admin`. The login page only submits credentials to the server endpoint. The workspace obtains identity from the session endpoint and refreshes an expired access session through the refresh endpoint. It does not make authorization decisions or access the database.

## Initial role model

- `owner`: highest-level account and security administration.
- `admin`: general store administration.
- `release_manager`: catalogue and release workflow operations.
- `support`: limited customer/support operations.

All protected APIs must check current role and active membership server-side on every request.

## Required server environment

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

The service-role key must exist only in server runtime secrets. Never use a `NEXT_PUBLIC_` prefix and never send it to the browser.

## Remaining security work

Distributed rate limiting / abuse controls, CSRF hardening beyond strict same-origin checks, audit-event writing, role-specific authorization helpers, recovery flows, MFA policy and automated integration tests remain to be implemented. The login UI and endpoints are not live until the Supabase project, migrations and server secrets are configured.
