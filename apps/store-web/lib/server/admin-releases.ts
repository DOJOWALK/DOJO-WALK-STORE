import "server-only";

export type ReleaseStatus = "draft" | "pending_review" | "approved" | "rejected" | "published" | "archived";
export type AdminRelease = {
  id: string;
  appId: string;
  appName: string;
  appSlug: string;
  version: string;
  versionCode: number;
  changelog: string;
  packageName: string;
  fileSizeBytes: number;
  sha256: string;
  signingCertificateSha256: string;
  validationStatus: "verified" | "failed";
  status: ReleaseStatus;
  rejectionReason: string | null;
  uploadedBy: string;
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  publishedAt: string | null;
  archivedAt: string | null;
};

type DbRelease = {
  id: string;
  app_id: string;
  version: string;
  version_code: number | string;
  changelog: string;
  package_name: string;
  file_size_bytes: number | string;
  sha256: string;
  signing_certificate_sha256: string;
  validation_status: "verified" | "failed";
  status: ReleaseStatus;
  rejection_reason: string | null;
  uploaded_by: string;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  published_at: string | null;
  archived_at: string | null;
  app?: { name: string; slug: string } | null;
};

function config() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("ADMIN_RELEASES_NOT_CONFIGURED");
  return { url, serviceKey };
}

function mapRelease(row: DbRelease): AdminRelease {
  return {
    id: row.id, appId: row.app_id, appName: row.app?.name ?? "Unknown application",
    appSlug: row.app?.slug ?? "", version: row.version, versionCode: Number(row.version_code),
    changelog: row.changelog, packageName: row.package_name,
    fileSizeBytes: Number(row.file_size_bytes), sha256: row.sha256,
    signingCertificateSha256: row.signing_certificate_sha256,
    validationStatus: row.validation_status, status: row.status,
    rejectionReason: row.rejection_reason, uploadedBy: row.uploaded_by,
    reviewedBy: row.reviewed_by, createdAt: row.created_at, updatedAt: row.updated_at,
    submittedAt: row.submitted_at, reviewedAt: row.reviewed_at,
    publishedAt: row.published_at, archivedAt: row.archived_at
  };
}

export async function listAdminReleases() {
  const { url, serviceKey } = config();
  const params = new URLSearchParams({
    select: "id,app_id,version,version_code,changelog,package_name,file_size_bytes,sha256,signing_certificate_sha256,validation_status,status,rejection_reason,uploaded_by,reviewed_by,created_at,updated_at,submitted_at,reviewed_at,published_at,archived_at,app:apps(name,slug)",
    order: "created_at.desc",
    limit: "200"
  });
  const response = await fetch(`${url}/rest/v1/releases?${params.toString()}`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, Accept: "application/json", "Accept-Profile": "catalog" },
    cache: "no-store", signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("ADMIN_RELEASE_LIST_FAILED");
  return (await response.json() as DbRelease[]).map(mapRelease);
}

export async function transitionAdminRelease(actorUserId: string, action: "submit" | "approve" | "reject" | "publish" | "archive", releaseId: string, rejectionReason: string | null, requestId: string) {
  const { url, serviceKey } = config();
  const response = await fetch(`${url}/rest/v1/rpc/admin_transition_store_release`, {
    method: "POST",
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      p_actor_user_id: actorUserId, p_action: action,
      p_release: { id: releaseId, rejectionReason }, p_request_id: requestId
    }),
    cache: "no-store", signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    for (const code of ["ADMIN_ACCESS_DENIED", "ROLE_NOT_ALLOWED", "RELEASE_SUBMIT_NOT_ALLOWED", "RELEASE_REVIEW_NOT_ALLOWED", "RELEASE_PUBLISH_NOT_ALLOWED", "RELEASE_ARCHIVE_NOT_ALLOWED", "RELEASE_NOT_FOUND", "REJECTION_REASON_REQUIRED"]) {
      if (detail.includes(code)) throw new Error(code);
    }
    throw new Error("RELEASE_TRANSITION_FAILED");
  }
  return response.json();
}
