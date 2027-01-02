# DOJO WALK STORE

Official DOJO WALK application marketplace. This repository is a server-first monorepo: browser apps send API requests and render server responses. Business rules, authorization, release approval, APK validation, storage access and download decisions belong to backend services only.

## Repository layout

- `apps/store-web` — public responsive Store website (Next.js).
- `apps/admin-web` — private administration frontend boundary.
- `services/api-gateway` — public API entry point and request orchestration.
- `services/identity-service` — identity, sessions, roles and permissions.
- `services/catalog-service` — public app catalogue.
- `services/release-service` — release lifecycle and APK validation.
- `services/apk-verifier` — isolated Android SDK Build Tools service for APK signature, manifest and checksum verification.
- `services/storage-service` — private file storage and signed object access.
- `services/download-service` — download authorization and audit trail.
- `services/analytics-service` — server-generated metrics.
- `services/notification-service` — release announcements.
- `packages/contracts`, `types`, `validation`, `security`, `config`, `ui` — shared contracts and presentation primitives.
- `supabase/migrations` — versioned database schema.
- `infrastructure`, `docs`, `scripts` — operations and platform documentation.

## Local development

```bash
npm install
npm run dev:store
```

## Store catalogue API

The Store browser calls same-origin server endpoints:
- `GET /api/v1/catalog/apps?q=&category=`
- `GET /api/v1/catalog/apps/:slug`
- `POST /api/v1/admin/auth/login`, `GET /api/v1/admin/session`, `POST /api/v1/admin/auth/refresh`, `POST /api/v1/admin/auth/logout` — server-managed Admin authentication and session lifecycle.
- `GET /api/v1/admin/apps` — protected catalogue listing.
- `POST /api/v1/admin/apps` — create an app (owner/admin).
- `PATCH /api/v1/admin/apps/:id` — update metadata/publication state (owner/admin/release_manager).
- `PUT /api/v1/admin/apps/:id/android-identity` — register/clear expected Android package name and signing certificate SHA-256 (owner/admin only).
- `GET /api/v1/admin/releases` — protected release listing.
- `PATCH /api/v1/admin/releases/:id` — request a server-authorized release lifecycle transition.
- `/admin/releases` — Admin release review and publication workspace.
- `/admin/login`, `/admin`, `/admin/apps` — request-only Admin UI.

The Next.js route handlers act as the initial API Gateway boundary and call the server-only catalogue data adapter. The browser never connects to Supabase. The adapter uses only server environment variables and the public Supabase anon key; PostgreSQL RLS limits reads to published catalogue rows.

Copy `apps/store-web/.env.example` to the deployment environment and configure:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL` (for canonical sitemap URLs)

Never expose the Supabase service-role key or any signing secret to the browser. The custom `catalog` schema must be added to Supabase API exposed schemas before the PostgREST adapter can query it. Apply the migration in `supabase/migrations` first.

Until a Supabase project is configured and catalogue records are published by a trusted server workflow, the Store API safely returns an unavailable/empty state. This is intentional; no client-side mock catalogue or privileged fallback is used.

Release transitions are backed by `admin_transition_store_release`, which re-checks active membership and role in PostgreSQL and writes the audit event transactionally. The isolated APK verifier service is now implemented as a private-network service using Android SDK Build Tools (`apksigner` and `aapt`) to validate real APK bytes against the registered app identity. It is not deployed or connected to an upload/finalization API yet. The APK upload-intent endpoint, private bucket provisioning and download handoff are not implemented yet. Android package name and signing certificate fingerprint can now be registered through a protected owner/admin API; these values are the expected identity for a future verifier. Run `npm run test:apk-verifier` for the verifier's parser and identity regression tests. The release UI does not allow arbitrary file metadata creation.

## Architecture rules

1. Frontends send requests and render responses only.
2. Frontends do not access the database directly.
3. Frontends do not decide authorization, release eligibility, pricing, APK validity or download permissions.
4. Server validates every request and returns a consistent response envelope.
5. APK objects remain private; downloads are handed off through short-lived server-authorized URLs.
6. Services own their data and communicate through APIs/events.
7. Begin as a modular low-cost deployment; split services into independent deployments only when operationally justified.

## Brand

- Classic Charcoal: #292B2F
- Orange: #F28C28
- White: #FFFFFF
