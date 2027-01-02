# Catalog Service

Owns public app catalogue records and serves read-only public catalogue queries plus protected administration operations.

## Current implementation boundary

The initial deployment is modular: Store Web Next.js server route handlers are the API Gateway boundary, and server-only modules under `apps/store-web/lib/server` are the catalogue adapters. This keeps browser code away from the database while avoiding a separately billed service deployment at the start.

## Public operations

- `GET /api/v1/catalog/apps?q=&category=` — published app list, search and category filtering.
- `GET /api/v1/catalog/apps/:slug` — published app detail.

## Protected admin operations

- `GET /api/v1/admin/apps` — list catalogue entries including drafts and archived records.
- `POST /api/v1/admin/apps` — create an app (owner/admin only).
- `PATCH /api/v1/admin/apps/:id` — update app metadata and publication state (owner/admin/release_manager).

The server resolves the HttpOnly admin session, verifies the Supabase user, and checks the current active database membership before any operation. The database RPC independently re-checks membership and role. Browser-supplied roles are never accepted.

## Atomic mutation and audit

Migration `202701020001_catalog_admin_workflows.sql` adds `public.admin_upsert_store_app`, executable only by `service_role`. The RPC performs the create/update and inserts its successful audit event in the same database transaction. If the audit insert fails, the catalogue mutation rolls back.

The initial role policy is:
- `owner` and `admin`: list, create and update.
- `release_manager`: list and update.
- `support`: list only.

## Data and security

- Table: `catalog.apps`.
- Public API role can select published rows only (RLS).
- Browser cannot insert, update, publish or archive catalogue records.
- The service-role key is server-only and must never be sent to the browser.
- Input validation is performed in the API route and again by database constraints/RPC validation.

The service can be extracted to an independent Worker/Edge Function later without changing the public response contract.
