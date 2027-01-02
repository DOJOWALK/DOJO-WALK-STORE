export type AdminReleaseStatus = "draft" | "pending_review" | "approved" | "rejected" | "published" | "archived";

export type AdminReleaseRecord = {
  id: string;
  appId: string;
  appName: string;
  appSlug: string;
  version: string;
  versionCode: string;
  changelog: string;
  packageName: string;
  fileSizeBytes: number;
  sha256: string;
  signingCertificateSha256: string;
  validationStatus: "verified" | "failed";
  status: AdminReleaseStatus;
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

export type AdminReleasesListResponse = { data: AdminReleaseRecord[]; requestId: string };
