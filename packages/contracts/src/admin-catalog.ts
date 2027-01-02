export type AdminAppPublicationStatus = "draft" | "published" | "archived";

export type AdminAppRecord = {
  id: string;
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  description: string;
  latestVersion: string | null;
  iconUrl: string | null;
  publicationStatus: AdminAppPublicationStatus;
  highlights: string[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

export type AdminAppsListResponse = {
  data: AdminAppRecord[];
  requestId: string;
};

export type AdminAppMutationResponse = {
  data: AdminAppRecord;
  requestId: string;
};
