# Release Service

Owns release lifecycle, version metadata, approval workflow, APK validation, checksums and publication state.

## Current database foundation

Migration `supabase/migrations/202701020002_release_lifecycle.sql` creates private `catalog.releases` metadata and the server-only `public.admin_transition_store_release(...)` RPC.

The RPC independently checks current active admin membership and enforces:
- owner/admin/release_manager may create a release record only after a trusted verifier has supplied verified metadata;
- uploader may submit their own draft for review;
- owner/admin may approve or reject a pending release;
- uploader cannot approve their own release (separation of duties);
- owner/admin may publish an approved release; the previous published release is archived atomically;
- owner/admin may archive the published release.

Every successful state transition writes an audit event in the same database transaction. No browser-supplied role, validation result, file hash or file size is authoritative.

## Protected Admin release operations (implemented)

- `GET /api/v1/admin/releases` lists private release metadata for active Admin roles.
- `PATCH /api/v1/admin/releases/:id` requests submit, approve, reject, publish or archive transitions.
- `/admin/releases` is a request-only Admin screen; it does not write to Supabase directly.
- Every mutation requires a same-origin request, a verified session and a database-side role/state check.
- Release list responses omit the private storage object key.

The release screen can operate on records created by a trusted verifier, but no upload/create endpoint is exposed yet.

## Required release upload pipeline (not yet implemented)

1. Authenticated admin requests an upload intent from the server.
2. Server validates role, target app, allowed APK size, file name and rate limits; creates a random, immutable object key.
3. APK is uploaded to a **private** storage bucket using a short-lived, single-object upload capability. The browser only transports bytes; it cannot choose the object key or mark a file verified.
4. Trusted server verifier reads the stored object, computes SHA-256, parses the APK manifest, verifies package/version/versionCode and validates the signing certificate against the app's registered signing identity.
5. Only after successful verification does the server create a draft release record using `admin_transition_store_release`.
6. Uploader submits for review; a different owner/admin approves; owner/admin publishes.

Never treat extension, MIME type, client-reported file size, client-reported hash, or successful upload as proof of APK integrity. Do not expose the service-role key or permanent object URLs to the browser.

## Status

Database lifecycle foundation, Admin release APIs/UI and an isolated APK verifier implementation are committed. Upload intents, private bucket provisioning, verifier deployment/integration and download delivery are not implemented yet. Do not enable a download CTA until a published, verified release has an authorized server download handoff.


## Android identity prerequisite

Before an APK upload pipeline is enabled, an active owner/admin must register the app's expected Android package name and signing certificate SHA-256 using `PUT /api/v1/admin/apps/:id/android-identity`. Both values are stored server-side on `catalog.apps` and changes are audited. Upload clients must not be allowed to override these expected values. The trusted verifier service now exists at `services/apk-verifier`. It uses Android SDK Build Tools `apksigner verify` and `aapt dump badging` against raw APK bytes, computes SHA-256 from those bytes, and compares the extracted package name and signer certificate fingerprint with server-provided expected identity. It rejects unsigned/invalid signatures, mismatched package/certificate, missing manifest metadata and multiple signers. Apps without a configured identity must be blocked from upload/finalization. The verifier is not deployed or connected to the Store yet; signed upload flow, private Storage bucket, finalization API and download handoff remain outstanding.
