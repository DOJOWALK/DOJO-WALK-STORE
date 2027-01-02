import "server-only";

export type AndroidIdentity = {
  appId: string;
  packageName: string | null;
  signingCertificateSha256: string | null;
  configured: boolean;
};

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
