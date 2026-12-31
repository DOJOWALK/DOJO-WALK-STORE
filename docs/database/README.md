# Database Design

Service-owned schemas and migrations. Services communicate through APIs/events rather than directly mutating another service's tables.

## Catalogue foundation

Migration: `supabase/migrations/202612310001_catalog_foundation.sql`

Before enabling the catalogue adapter in a Supabase project:

1. Apply the migration.
2. In Supabase API settings, add the `catalog` schema to the exposed schemas.
3. Keep `catalog.apps` RLS enabled. The migration permits `anon` and `authenticated` to SELECT only rows with `publication_status = 'published'`.
4. Do not grant browser roles insert, update or delete access.
5. Configure `SUPABASE_URL` and `SUPABASE_ANON_KEY` only in the Store Web server environment.

The service-role key is not required by the public catalogue read adapter and must never be placed in frontend environment variables.
