# Supabase Foundation

Supabase provides managed PostgreSQL, Auth and (later) private Storage. Public and admin web clients communicate with server API routes only. Keep privileged credentials in server runtime secrets; never expose the service-role key to either web app.

## Migration order

1. `202612310001_catalog_foundation.sql` creates the public catalogue.
2. `202612310002_identity_admin_foundation.sql` creates the private admin membership registry and audit trail.
3. `202701020001_catalog_admin_workflows.sql` adds service-role-only atomic catalogue create/update operations with database role checks and audit events.
4. `202701020002_release_lifecycle.sql` adds private release metadata and a service-role-only release state machine with audit events and separation of duties.\n5. `202701020003_android_app_identity.sql` adds owner/admin-controlled expected Android package and signing-certificate identity.

Apply migrations through the Supabase SQL migration workflow. Do not apply them from the browser.

## API schema configuration

Expose the `catalog` schema for the public read adapter. Do not expose the `identity` schema through the Data API. The identity schema intentionally has no browser policies or browser grants. Narrowly scoped public-schema RPCs are executable only by `service_role`.

## Admin identity security model

- Supabase Auth establishes the user identity; the server validates the bearer/session token with Supabase Auth.
- The server then checks `identity.admin_memberships` using a server-only privileged database credential.
- Only an active membership grants admin access. Role and permission values supplied by the browser, URL, local storage, or user-editable auth metadata are never authoritative.
- Every privileged mutation must re-check authorization server-side and append an audit event with actor, action, target, outcome and request ID.
- The existing catalogue mutation RPC and release transition RPC independently re-check membership and role inside PostgreSQL.
- The first owner membership must be provisioned manually by a trusted operator after the corresponding Supabase Auth user exists. Never create the first owner from a public signup request.

The service-role key must remain server-only. Admin authentication and catalogue workflows require `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`; they are not operational until the project and migrations are configured.

## Release lifecycle

Release metadata is stored in private `catalog.releases`. APK bytes must be stored separately in a private Supabase Storage bucket; do not make the bucket public and do not grant browser read access. The migration deliberately does not create a bucket or signed upload endpoint yet.

Each app's expected Android package name and signing-certificate SHA-256 are registered by an active owner/admin through `PUT /api/v1/admin/apps/:id/android-identity`. Both values must be supplied together or cleared together. They are stored on the app record and are never accepted from an APK upload request as authoritative metadata. Changes are audited.\n\nThe server-side upload verifier must:
- enforce an explicit maximum APK size and stream the uploaded bytes to private storage;
- compute SHA-256 from the actual bytes (never trust browser-supplied hash or size);
- inspect the APK package name, version name and version code from the APK manifest;
- verify APK signing certificate identity against the app's registered signing identity;
- reject malformed, unsigned, mismatched or unexpected APKs;
- only then call `admin_transition_store_release` with the verified metadata.

The release state machine is:
- `draft → pending_review`: uploader submits a server-verified release;
- `pending_review → approved/rejected`: owner/admin reviews; uploader cannot review their own release;
- `approved → published`: owner/admin publishes; the previously published release is archived in the same transaction;
- `published → archived`: owner/admin archives.

The database transition and its audit event are atomic. Release-manager can create and submit releases but cannot approve or publish. The migration does not claim APK verification is implemented: storage bucket setup, byte upload, APK parser/signature verifier, download authorization and upload UI/API routes remain follow-on work. An app without a registered Android identity must not be eligible for APK upload or release creation.
