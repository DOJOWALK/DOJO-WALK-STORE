import "server-only";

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
};

export type PublicStoreApp = {
  slug: string;
  name: string;
  category: string;
  description: string;
  longDescription: string;
  version: string;
  icon: string;
  status: "listed";
  highlights: string[];
};

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("CATALOG_BACKEND_NOT_CONFIGURED");
  return { url: url.replace(/\/$/, ""), key };
}

async function catalogRequest(path: string) {
  const { url, key } = getSupabaseConfig();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    method: "GET",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json",
      "Accept-Profile": "catalog"
    },
    cache: "no-store"
  });
  if (!response.ok) throw new Error("CATALOG_BACKEND_REQUEST_FAILED");
  return response.json() as Promise<DbApp[]>;
}

function toPublicApp(row: DbApp): PublicStoreApp {
  return {
    slug: row.slug,
    name: row.name,
    category: row.category,
    description: row.short_description,
    longDescription: row.description,
    version: row.latest_version ?? "Version pending",
    icon: row.icon_url ?? "DW",
    status: "listed",
    highlights: row.highlights ?? []
  };
}

export async function listPublishedApps(input: { query?: string; category?: string }) {
  const params = new URLSearchParams({
    select: "id,slug,name,category,short_description,description,latest_version,icon_url,publication_status,highlights",
    publication_status: "eq.published",
    order: "name.asc",
    limit: "100"
  });
  if (input.category) params.set("category", `eq.${input.category}`);
  if (input.query) {
    const safe = input.query.replace(/[^\\p{L}\\p{N}\\s._-]/gu, " ").trim();
    if (safe) params.set("or", `(name.ilike.*${safe}*,short_description.ilike.*${safe}*)`);
  }
  const rows = await catalogRequest(`apps?${params.toString()}`);
  return rows.map(toPublicApp);
}

export async function getPublishedApp(slug: string) {
  const params = new URLSearchParams({
    select: "id,slug,name,category,short_description,description,latest_version,icon_url,publication_status,highlights",
    publication_status: "eq.published",
    slug: `eq.${slug}`,
    limit: "1"
  });
  const rows = await catalogRequest(`apps?${params.toString()}`);
  return rows[0] ? toPublicApp(rows[0]) : null;
}
