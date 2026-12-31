export type AppPublicationStatus = "draft" | "published" | "archived";
export type PublicAppSummary = {
  id: string;
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  latestVersion: string | null;
  publicationStatus: "published";
  iconUrl: string | null;
};
export type CatalogListResponse = {
  data: PublicAppSummary[];
  meta: { requestId: string; page: number; pageSize: number; total: number };
};
export type CatalogDetailResponse = { data: PublicAppSummary & { description: string; highlights: string[] } };
