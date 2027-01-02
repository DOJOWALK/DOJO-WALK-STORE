# Release Service

Owns release lifecycle, version metadata, approval workflow, APK validation, checksums and publication state.

## Current database foundation

- `202701020002_release_lifecycle.sql` creates private `catalog.releases` and the server-only release state machine.
- `202701020003_android_app_identity.sql` registers the expected Android package name and signing certificate SHA-256 (owner/admin only).
- `202701020004_secure_apk_upload_intents.sql` provisions the private `dojo-apk-releases` bucket, actor-bound 15-minute upload intents and the atomic finalization RPC.

## Upload APIs

1. `POST /api/v1/admin/apps/:id/releases/upload-intent` — active owner/admin/release_manager requests an intent with expected file size and changelog. The server reads the registered Android identity, creates a random immutable object key and a signed upload capability. Maximum file size is 512 MiB.
2. The client uploads only APK bytes to that one private object using the returned signed TUS capability (6 MiB chunks, resumable). It cannot choose object path, package name, signer, hash, version or release state.
3. `POST /api/v1/admin/releases/:intentId/finalize` — the server resolves the intent using the authenticated actor, checks expiry, streams the private Storage object to the private APK verifier, and checks the verifier response.
4. `admin_finalize_store_release_upload` atomically inserts a verified draft release, consumes the upload intent and writes an audit event. It rejects replay, actor mismatch, expired intents, identity mismatch, invalid metadata and duplicate app version codes.
5. Uploader submits the draft; a different owner/admin approves or rejects; owner/admin publishes.

The database RPCs independently check active membership and role. Do not accept browser-supplied verification output or object keys as authoritative. The Storage bucket is private and no anon/authenticated object policies are created. The server's service-role key and verifier bearer token must never reach the browser.

## Verifier service

`services/apk-verifier` verifies APK signature with `apksigner`, extracts manifest package/version/versionCode with `aapt`, compares the package and signing certificate fingerprint with the server-provided app identity, and computes SHA-256 from actual APK bytes. The verifier must be deployed on a private network reachable only by trusted server workloads.

## Important operational limitations

- Supabase signed upload capabilities may remain valid longer than the 15-minute database intent. The intent cannot be finalized after expiry, but an unused capability may still upload an orphan object until Storage expires it. Do not log or share it; implement scheduled orphan cleanup.
- The server now returns a signed TUS resumable-upload capability for the private object. The Admin upload UI must use the returned TUS endpoint, `x-signature` token, fixed bucket/object metadata and 6 MiB chunk size; it must never create its own object path or token.
- Upload UI, orphan cleanup, deployment, live Supabase migration application, end-to-end APK verification, download authorization and signed download handoff remain outstanding.
- Do not enable download CTA until the download service validates published status, records an audit event and issues a short-lived download handoff.
