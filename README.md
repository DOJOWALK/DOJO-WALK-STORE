# DOJO WALK STORE

Official DOJO WALK application marketplace. This repository is a server-first monorepo: browser apps send API requests and render server responses. Business rules, authorization, release approval, APK validation, storage access and download decisions belong to backend services only.

## Repository layout

- `apps/store-web` — public responsive Store website (Next.js).
- `apps/admin-web` — private administration frontend boundary.
- `services/api-gateway` — public API entry point and request orchestration.
- `services/identity-service` — identity, sessions, roles and permissions.
- `services/catalog-service` — public app catalogue.
- `services/release-service` — release lifecycle and APK validation.
- `services/storage-service` — private file storage and signed object access.
- `services/download-service` — download authorization and audit trail.
- `services/analytics-service` — server-generated metrics.
- `services/notification-service` — release announcements.
- `packages/contracts`, `types`, `validation`, `security`, `config`, `ui` — shared contracts and presentation primitives.
- `supabase` — database, Auth, Storage and migration foundation.
- `infrastructure`, `docs`, `scripts` — operations and platform documentation.

## Local development

```bash
npm install
npm run dev:store
```

## Store API

Set `NEXT_PUBLIC_API_BASE_URL` to the public API base URL (for example, `https://api.example.com/v1`). The Store requests:
- `GET /catalog/apps?q=&category=`
- `GET /catalog/apps/:slug`

Expected responses are JSON envelopes containing `data`. The API Gateway and catalogue service are not deployed yet, so catalogue screens will show an unavailable state until the server endpoint is connected.

## Architecture rules

1. Frontends do not access the database directly.
2. Frontends do not decide authorization, release eligibility, pricing, APK validity or download permissions.
3. Server validates every request and returns a consistent response envelope.
4. APK objects remain private; downloads are handed off through short-lived server-authorized URLs.
5. Services own their data and communicate through APIs/events.
6. Begin as a modular low-cost deployment; split services into independent deployments only when operationally justified.

## Brand

- Classic Charcoal: #292B2F
- Orange: #F28C28
- White: #FFFFFF
