# Download Service

Owns download authorization, rate limits, signed download handoff and immutable download audit records.

## Security contract

- Only a release with `status = 'published'` and `validation_status = 'verified'` can be downloaded.
- The server resolves the release and its private object key; the browser never supplies a storage key or object URL.
- Apply rate limits and abuse controls before issuing a short-lived signed download URL.
- Record download authorization and outcome in an immutable audit/event record without logging bearer tokens or signed URL query strings.
- Return generic unavailable responses for unpublished, archived or unauthorized releases where revealing existence would be undesirable.
- Never expose the Supabase service-role key or a permanent public APK URL.

## Not yet implemented

Download API routes, per-user/IP rate limiting, signed URL generation, download audit schema and client download UI remain pending. Keep the public download CTA disabled until this path is implemented and tested.
