# Storage Service

Owns private object storage, upload policies, integrity checks and short-lived signed object access.

## Release APK storage boundary

- Use a private Supabase Storage bucket (proposed name: `store-releases`); never enable public bucket access.
- Object keys are generated server-side and immutable, for example `releases/{release-uuid}/{safe-file-name}.apk`.
- Browser may receive only a short-lived capability for one pre-authorized upload object. It never receives the service-role key.
- The server must verify the uploaded object after transfer; client MIME, filename, size and checksum are untrusted.
- Only the trusted verifier may pass verified file metadata into the release lifecycle RPC.
- Public download URLs are prohibited. Downloads must be authorized by the Download Service and use short-lived signed handoff.

## Not yet implemented

Bucket provisioning, upload-intent API, signed upload creation, object inspection, cleanup of abandoned uploads and retention policy remain pending. The release lifecycle migration creates metadata only; it does not create storage objects or validate APK bytes.
