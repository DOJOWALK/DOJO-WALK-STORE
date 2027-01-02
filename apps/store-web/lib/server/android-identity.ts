import "server-only";

export type AndroidIdentity = {
  appId: string;
  packageName: string | null;
  signingCertificateSha256: string | null;
  configured: boolean;
};

export async function getAdminAndroidIdentity(appId: string): Promise<AndroidIdentity> {
  const url = process.env.SUPABASE_URL?.replace(/\\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("ANDROID_IDENTITY_NOT_CONFIGURED");
  const params = new URLSearchParams({
    select: "id,android_package_name,android_signing_certificate_sha256",
    id: `eq.${appId}`,
    limit: "1"
  });
  const response = await fetch(`${url}/rest/v1/apps?${params.toString()}`, {
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      Accept: "application/json",
      "Accept-Profile": "catalog"
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("ANDROID_IDENTITY_READ_FAILED");
  const rows = await response.json() as Array<{ id: string; android_package_name: string | null; android_signing_certificate_sha256: string | null }>;
  const row = rows[0];
  if (!row) throw new Error("APP_NOT_FOUND");
  return {
    appId: row.id,
    packageName: row.android_package_name,
    signingCertificateSha256: row.android_signing_certificate_sha256,
    configured: Boolean(row.android_package_name && row.android_signing_certificate_sha256)
  };
}

export async function setAdminAndroidIdentity(
  actorUserId: string,
  appId: string,
  packageName: string | null,
  signingCertificateSha256: string | null,
  requestId: string
): Promise<AndroidIdentity> {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("ANDROID_IDENTITY_NOT_CONFIGURED");

  const response = await fetch(`${url}/rest/v1/rpc/admin_set_store_app_android_identity`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({
      p_actor_user_id: actorUserId,
      p_app_id: appId,
      p_package_name: packageName,
      p_signing_certificate_sha256: signingCertificateSha256,
      p_request_id: requestId
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(12000)
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    for (const code of ["ADMIN_ACCESS_DENIED", "ANDROID_IDENTITY_ROLE_NOT_ALLOWED", "INVALID_ANDROID_IDENTITY", "APP_NOT_FOUND"]) {
      if (detail.includes(code)) throw new Error(code);
    }
    throw new Error("ANDROID_IDENTITY_SAVE_FAILED");
  }
  return await response.json() as AndroidIdentity;
}
