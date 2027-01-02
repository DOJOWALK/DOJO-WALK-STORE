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

## Store and Admin APIs

- `GET /api/v1/catalog/apps?q=&category=`
- `GET /api/v1/catalog/apps/:slug`
- `POST /api/v1/admin/auth/login`, `GET /api/v1/admin/session`, `POST /api/v1/admin/auth/refresh`, `POST /api/v1/admin/auth/logout`
- `GET /api/v1/admin/apps`, `POST /api/v1/admin/apps`, `PATCH /api/v1/admin/apps/:id`
- `GET/PUT /api/v1/admin/apps/:id/android-identity` — expected package/signing identity; owner/admin write only.
- `POST /api/v1/admin/apps/:id/releases/upload-intent` — creates an actor-bound, short-lived upload intent and one-object private Storage upload capability.
- `POST /api/v1/admin/releases/:id/finalize` — server reads private APK bytes, calls the private verifier, then atomically creates a verified draft release and consumes the upload intent.
- `GET /api/v1/admin/releases`, `PATCH /api/v1/admin/releases/:id`
- `/admin/login`, `/admin`, `/admin/apps`, `/admin/releases`

The Next.js route handlers are the initial same-origin API Gateway. Browser code never connects directly to Supabase or supplies authoritative package identity, hash, version, signer or release status.

## Environment

Copy `apps/store-web/.env.example` into the deployment environment:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only)
- `NEXT_PUBLIC_SITE_URL`
- `APK_VERIFIER_URL` (private-network endpoint)
- `APK_VERIFIER_TOKEN` (server-only bearer secret)

Never expose the service-role key or verifier token through a `NEXT_PUBLIC_` variable. The custom `catalog` schema must be exposed to PostgREST for the server adapter and its private server role queries. Configure the verifier endpoint on a private network, not as a public service.

## Database and release setup

Apply migrations in order from `supabase/migrations`. The latest migration creates a private `dojo-apk-releases` bucket (512 MiB object limit), actor-bound 15-minute upload intents, database RPCs for intent creation and atomic verified-release finalization, and a signed TUS resumable-upload capability (6 MiB chunks). No Storage object policies are granted to browser roles; signed upload capabilities are minted only by the trusted server.

Before upload, an owner/admin must register each app's expected Android package name and signing certificate SHA-256. The verifier compares the real APK manifest and signing certificate against that registry and computes the file hash from actual bytes. Finalization checks the intent owner, expiry, single-use state, registered identity, exact file size and verifier response before creating a draft release. The subsequent review workflow still requires uploader submission, a different owner/admin reviewer, and owner/admin publication.

The signed upload URL is a capability: do not log it, persist it in analytics, or expose it beyond the authorized uploader. Supabase Storage controls the signed URL's own expiry; the database intent expires earlier. Unfinalized uploaded objects need a scheduled orphan cleanup policy before production scale.

## Architecture rules

1. Frontends send requests and render responses only.
2. Frontends do not access the database directly.
3. Frontends do not decide authorization, release eligibility, pricing, APK validity or download permissions.
4. Server validates every request and returns a consistent response envelope.
5. APK objects remain private; downloads require a separate authorized server handoff.
6. Services own their data and communicate through APIs/events.
7. Begin as a modular low-cost deployment; split services only when operationally justified.

## Current implementation status

Implemented in GitHub: public Store and Admin foundations, Android identity registry, release state machine, isolated APK verifier, private upload-intent migration, protected intent/finalize APIs and server-side verification orchestration.

Not yet configured or verified live: Supabase project/migrations, deployed private verifier, real Storage upload/finalization, Admin upload UI, orphan cleanup, download authorization/handoff, end-to-end tests and deployment. The download CTA must remain disabled until download authorization and audit are implemented.

## Brand

- Classic Charcoal: #292B2F
- Orange: #F28C28
- White: #FFFFFF
