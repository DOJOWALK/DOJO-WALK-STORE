# Identity Service

## Responsibility

Own server-side authentication verification, admin membership checks, role authorization, session lifecycle and security audit events for DOJO WALK STORE.

## Trust boundary

1. The browser submits an authentication credential to a server endpoint.
2. The server validates the credential against Supabase Auth; decoded-but-unverified JWT claims are not sufficient.
3. The server loads the user's current membership from the private `identity.admin_memberships` table.
4. The server authorizes each operation using the database role/status, not browser-supplied role data.
5. Privileged operations record an audit event in `identity.admin_audit_events`.

## Current state

The database foundation is versioned in `supabase/migrations/202612310002_identity_admin_foundation.sql`. Runtime authentication, membership lookup, login UI and admin APIs are not implemented yet. Do not treat this schema as a working login system.

## Initial role model

- `owner`: highest-level account and security administration.
- `admin`: general store administration.
- `release_manager`: catalogue and release workflow operations.
- `support`: limited customer/support operations.

All roles must be checked server-side on every protected request. Membership status must be `active`.
