import "server-only";

const BUCKET = "dojo-apk-releases";
const MAX_BYTES = 536870912;

function config() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("RELEASE_UPLOAD_NOT_CONFIGURED");
  return { url, serviceKey };
}

export async function createReleaseUploadIntent(
  actorUserId: string, appId: string, expectedFileSizeBytes: number, changelog: string, requestId: string
) {
  const { url, serviceKey } = config();
  const created = await fetch(`${url}/rest/v1/rpc/admin_create_store_release_upload_intent`, {
    method: "POST",
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      p_actor_user_id: actorUserId, p_app_id: appId,
      p_expected_file_size_bytes: expectedFileSizeBytes, p_changelog: changelog, p_request_id: requestId
    }),
    cache: "no-store", signal: AbortSignal.timeout(12000)
  });
  if (!created.ok) {
    const detail = await created.text().catch(() => "");
    for (const code of ["ADMIN_ACCESS_DENIED", "ROLE_NOT_ALLOWED", "APP_NOT_FOUND", "ANDROID_IDENTITY_NOT_CONFIGURED", "INVALID_UPLOAD_REQUEST"]) {
      if (detail.includes(code)) throw new Error(code);
    }
    throw new Error("UPLOAD_INTENT_CREATE_FAILED");
  }
  const intent = await created.json() as {
    id: string; appId: string; storageKey: string; expectedFileSizeBytes: number;
    expiresAt: string; packageName: string; signingCertificateSha256: string;
  };

  // Supabase creates a single-object signed capability. The database intent expires earlier
  // (15 minutes); the signed token itself is managed and expires per Supabase Storage policy.
  const signed = await fetch(
    `${url}/storage/v1/object/upload/sign/${BUCKET}/${intent.storageKey.split("/").map(encodeURIComponent).join("/")}`,
    { method: "POST", headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({}), cache: "no-store", signal: AbortSignal.timeout(12000) }
  );
  if (!signed.ok) throw new Error("SIGNED_UPLOAD_URL_CREATE_FAILED");
  const signedData = await signed.json() as { token?: string };
  const token = signedData.token;
  if (!token) throw new Error("SIGNED_UPLOAD_URL_INVALID");
  const storageUrl = new URL(url);
  if (storageUrl.hostname.endsWith(".supabase.co")) {
    storageUrl.hostname = storageUrl.hostname.replace(/\.supabase\.co$/, ".storage.supabase.co");
  }
  const tusEndpoint = `${storageUrl.origin}/storage/v1/upload/resumable`;
  return {
    intentId: intent.id, bucket: BUCKET, storageKey: intent.storageKey,
    expectedFileSizeBytes: intent.expectedFileSizeBytes, expiresAt: intent.expiresAt,
    tusEndpoint, uploadToken: token, uploadMethod: "TUS" as const,
    chunkSizeBytes: 6291456,
    contentType: "application/vnd.android.package-archive"
  };
}

export async function finalizeReleaseUpload(actorUserId: string, intentId: string, requestId: string) {
  const { url, serviceKey } = config();
  const params = new URLSearchParams({
    select: "id,app_id,uploaded_by,storage_key,expected_file_size_bytes,changelog,status,expires_at",
    id: `eq.${intentId}`, uploaded_by: `eq.${actorUserId}`, status: "eq.issued", limit: "1"
  });
  const intentResponse = await fetch(`${url}/rest/v1/release_upload_intents?${params}`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, Accept: "application/json", "Accept-Profile": "catalog" },
    cache: "no-store", signal: AbortSignal.timeout(10000)
  });
  if (!intentResponse.ok) throw new Error("UPLOAD_INTENT_READ_FAILED");
  const intents = await intentResponse.json() as Array<{
    id: string; app_id: string; uploaded_by: string; storage_key: string;
    expected_file_size_bytes: number; changelog: string; status: string; expires_at: string;
  }>;
  const intent = intents[0];
  if (!intent) throw new Error("UPLOAD_INTENT_NOT_FOUND");
  if (Date.parse(intent.expires_at) <= Date.now()) throw new Error("UPLOAD_INTENT_EXPIRED");

  const appParams = new URLSearchParams({
    select: "android_package_name,android_signing_certificate_sha256",
    id: `eq.${intent.app_id}`, limit: "1"
  });
  const appResponse = await fetch(`${url}/rest/v1/apps?${appParams}`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, Accept: "application/json", "Accept-Profile": "catalog" },
    cache: "no-store", signal: AbortSignal.timeout(10000)
  });
  if (!appResponse.ok) throw new Error("ANDROID_IDENTITY_READ_FAILED");
  const apps = await appResponse.json() as Array<{ android_package_name: string | null; android_signing_certificate_sha256: string | null }>;
  const app = apps[0];
  if (!app?.android_package_name || !app.android_signing_certificate_sha256) throw new Error("ANDROID_IDENTITY_NOT_CONFIGURED");

  const objectResponse = await fetch(`${url}/storage/v1/object/${BUCKET}/${intent.storage_key.split("/").map(encodeURIComponent).join("/")}`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    cache: "no-store", signal: AbortSignal.timeout(10 * 60 * 1000)
  });
  if (!objectResponse.ok || !objectResponse.body) throw new Error("UPLOADED_APK_NOT_FOUND");
  const contentLength = Number(objectResponse.headers.get("content-length") ?? "0");
  if (!Number.isSafeInteger(contentLength) || contentLength !== Number(intent.expected_file_size_bytes) || contentLength > MAX_BYTES) {
    throw new Error("UPLOADED_APK_SIZE_MISMATCH");
  }

  const verifierUrl = process.env.APK_VERIFIER_URL?.replace(/\/$/, "");
  const verifierToken = process.env.APK_VERIFIER_TOKEN;
  if (!verifierUrl || !verifierToken || verifierToken.length < 32) throw new Error("APK_VERIFIER_NOT_CONFIGURED");
  const verifiedResponse = await fetch(`${verifierUrl}/v1/verify`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${verifierToken}`,
      "Content-Type": "application/vnd.android.package-archive",
      "Content-Length": String(contentLength),
      "X-Expected-Package-Name": app.android_package_name,
      "X-Expected-Signing-Certificate-SHA256": app.android_signing_certificate_sha256
    },
    body: objectResponse.body,
    cache: "no-store", signal: AbortSignal.timeout(10 * 60 * 1000), duplex: "half"
  } as RequestInit & { duplex: "half" });
  if (!verifiedResponse.ok) throw new Error("APK_VERIFICATION_FAILED");
  const verifiedPayload = await verifiedResponse.json() as { data?: {
    packageName?: string; version?: string; versionCode?: string; sha256?: string;
    signingCertificateSha256?: string; validationStatus?: string; fileSizeBytes?: number;
  } };
  const metadata = verifiedPayload.data;
  if (!metadata || metadata.validationStatus !== "verified"
    || metadata.packageName !== app.android_package_name
    || metadata.signingCertificateSha256 !== app.android_signing_certificate_sha256
    || !/^[a-f0-9]{64}$/.test(metadata.sha256 ?? "")
    || metadata.fileSizeBytes !== contentLength
    || typeof metadata.version !== "string" || !metadata.version
    || typeof metadata.versionCode !== "string" || !/^[1-9][0-9]{0,17}$/.test(metadata.versionCode)) {
    throw new Error("APK_VERIFIER_RESPONSE_INVALID");
  }

  const finalized = await fetch(`${url}/rest/v1/rpc/admin_finalize_store_release_upload`, {
    method: "POST",
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      p_actor_user_id: actorUserId, p_intent_id: intentId,
      p_verified_metadata: { ...metadata, fileSizeBytes: String(metadata.fileSizeBytes) },
      p_request_id: requestId
    }),
    cache: "no-store", signal: AbortSignal.timeout(15000)
  });
  if (!finalized.ok) {
    const detail = await finalized.text().catch(() => "");
    for (const code of ["ADMIN_ACCESS_DENIED", "ROLE_NOT_ALLOWED", "UPLOAD_INTENT_NOT_FOUND", "UPLOAD_INTENT_ACTOR_MISMATCH", "UPLOAD_INTENT_ALREADY_USED", "UPLOAD_INTENT_EXPIRED", "VERIFIED_IDENTITY_MISMATCH", "VERIFIED_APK_METADATA_INVALID"]) {
      if (detail.includes(code)) throw new Error(code);
    }
    if (detail.includes("duplicate key")) throw new Error("RELEASE_VERSION_CODE_CONFLICT");
    throw new Error("RELEASE_FINALIZE_FAILED");
  }
  return finalized.json();
}
