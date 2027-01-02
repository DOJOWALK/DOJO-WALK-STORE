# APK Verifier Service

Isolated server-side APK inspection service for DOJO WALK STORE. It uses Android SDK Build Tools (apksigner and aapt) against the actual uploaded bytes. It does not trust package/version/hash metadata supplied by a browser.

## Endpoint

POST /v1/verify
- Authorization: Bearer APK_VERIFIER_TOKEN
- Content-Type: application/vnd.android.package-archive
- X-Expected-Package-Name: registered package name
- X-Expected-Signing-Certificate-SHA256: registered 64-character fingerprint
- Request body: raw APK bytes

Success returns actual manifest package name, version name, version code, byte count, SHA-256 and signing certificate SHA-256. The verifier rejects signature verification errors, missing/malformed manifest data, mismatched package name, mismatched signing certificate, multiple signers and files over the configured limit.

GET /healthz is a basic liveness endpoint and does not expose configuration or secrets.

## Runtime configuration

- APK_VERIFIER_TOKEN: required shared secret, at least 32 characters. Set independently in the verifier runtime and trusted Store server environment. Never expose it to browser code.
- APK_VERIFIER_MAX_BYTES: optional maximum upload size, default 536870912 (512 MiB), allowed 1 MiB to 2 GiB.
- PORT: optional listen port, default 8788.

Build and run locally:
- docker build -t dojo-walk-apk-verifier services/apk-verifier
- docker run --rm -p 8788:8788 -e APK_VERIFIER_TOKEN='strong-random-secret' dojo-walk-apk-verifier

## Security and integration boundary

- Deploy only on a private service network. Do not publish this endpoint as a public browser API.
- The caller must load the expected package name and certificate fingerprint from trusted catalog.apps server-side data and send them in the authenticated headers. Never forward browser-supplied expected identity values.
- Send bytes from the private object store, not from a browser-provided URL. The verifier accepts a raw byte stream and does not fetch arbitrary URLs.
- The verifier computes SHA-256 from the received APK bytes and independently checks the APK signature using apksigner verify.
- aapt dump badging extracts package/version metadata from the APK manifest. Package and certificate must match the registered app identity.
- The verifier returns verified metadata only; the caller remains responsible for matching the response to the upload intent, checking object key ownership and calling the database release-create RPC.
- This service has not been deployed. A signed upload-intent flow, private bucket, finalization API, and caller integration are still required before any release can be created from an APK.
