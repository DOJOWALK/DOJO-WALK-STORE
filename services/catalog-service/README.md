# Catalog Service

Owns public app catalogue records and serves read-only public catalogue queries.

## Current implementation boundary

The initial deployment is modular: the Store Web Next.js server route handlers are the public API Gateway boundary, and `apps/store-web/lib/server/catalog.ts` is the server-only catalogue adapter. The adapter queries the Supabase `catalog` schema through PostgREST. This keeps browser code away from the database while avoiding a separately billed service deployment at the start.

## Public operations

- `GET /api/v1/catalog/apps?q=&category=` — published app list, search and category filtering.
- `GET /api/v1/catalog/apps/:slug` — published app detail.

## Data and security

- Table: `catalog.apps`.
- Public API role can select published rows only (RLS).
- Browser cannot insert, update, publish or archive catalogue records.
- Admin publishing endpoints must be implemented as trusted server operations with identity/role checks and audit records.
- Never put Supabase service-role keys in Store Web environment variables or browser bundles.

The service can be extracted to an independent Worker/Edge Function later without changing the public response contract.
