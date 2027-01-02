# Admin Web

Private Store administration frontend. The current Admin UI is hosted inside `apps/store-web` at `/admin`, `/admin/login` and `/admin/apps` so the first release can share one low-cost Next.js deployment and same-origin HttpOnly session cookies.

This directory remains the future extraction boundary for a separately deployed Admin Web app. When extracted, it must continue to call the server API only; it must never connect directly to Supabase or make authorization decisions.

## Current catalogue workflows

- List app records, including drafts and archived entries.
- Create app records through `POST /api/v1/admin/apps`.
- Edit app metadata and publication state through `PATCH /api/v1/admin/apps/:id`.
- Server and database enforce current admin membership and role permissions.
- Successful create/update operations write an audit event atomically with the catalogue mutation.

No release upload, APK validation or download administration controls are enabled yet.
