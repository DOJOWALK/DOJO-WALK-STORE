import "server-only";

export type AdminAppInput = {
  id?: string;
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  description: string;
  latestVersion: string | null;
  iconUrl: string | null;
  publicationStatus: "draft" | "published" | "archived";
  highlights: string[];
};

export type AdminApp = AdminAppInput & {
  id: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

type DbApp = {
  id: string;
  slug: string;
  name: string;
  category: string;
  short_description: string;
  description: string;
  latest_version: string | null;
  icon_url: string | null;
  publication_status: "draft" | "published" | "archived";
  highlights: string[] | null;
  created_at: string;
  updated_at: string;
  published_at: string | null;
};

function getConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey || !serviceKey) throw new Error("ADMIN_CATALOG_NOT_CONFIGURED");
  return { url, anonKey, serviceKey };
}

function mapApp(row: DbApp): AdminApp {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    shortDescription: row.short_description,
    description: row.description,
    latestVersion: row.latest_version,
    iconUrl: row.icon_url,
    publicationStatus: row.publication_status,
    highlights: row.highlights ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at
  };
}

export async function listAdminApps() {
  const { url, serviceKey } = getConfig();
  const params = new URLSearchParams({
    select: "id,slug,name,category,short_description,description,latest_version,icon_url,publication_status,highlights,created_at,updated_at,published_at",
    order: "updated_at.desc",
    limit: "200"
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
  if (!response.ok) throw new Error("ADMIN_CATALOG_READ_FAILED");
  const rows = await response.json() as DbApp[];
  return rows.map(mapApp);
}

export async function saveAdminApp(actorUserId: string, action: "create" | "update", app: AdminAppInput, requestId: string) {
  const { url, serviceKey } = getConfig();
  const response = await fetch(`${url}/rest/v1/rpc/admin_upsert_store_app`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({
      p_actor_user_id: actorUserId,
      p_action: action,
      p_app: app,
      p_request_id: requestId
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    if (response.status === 409 || detail.includes("duplicate key")) throw new Error("APP_SLUG_CONFLICT");
    if (detail.includes("APP_NOT_FOUND")) throw new Error("APP_NOT_FOUND");
    if (detail.includes("ROLE_NOT_ALLOWED") || detail.includes("ADMIN_ACCESS_DENIED")) throw new Error("ADMIN_ACCESS_DENIED");
    if (detail.includes("INVALID_APP_DATA") || detail.includes("INVALID_ICON_URL") || detail.includes("INVALID_APP_HIGHLIGHTS") || detail.includes("INVALID_APP_ID")) {
      throw new Error("INVALID_APP_DATA");
    }
    throw new Error("ADMIN_CATALOG_WRITE_FAILED");
  }
  const row = await response.json() as DbApp;
  return mapApp(row);
}
