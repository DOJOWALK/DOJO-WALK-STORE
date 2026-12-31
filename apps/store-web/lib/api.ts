export type StoreApp = {
  slug: string; name: string; category: string; description: string;
  version: string; icon: string; status: "listed" | "coming-soon";
};
export type StoreAppDetail = StoreApp & { longDescription: string; highlights: string[] };
export type ApiEnvelope<T> = { data: T; requestId?: string };
export class ApiRequestError extends Error {
  constructor(public readonly status: number) {
    super(`Store API request failed (${status})`);
    this.name = "ApiRequestError";
  }
}
const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1").replace(/\/$/, "");
async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "GET", headers: { Accept: "application/json" }, cache: "no-store", signal
  });
  if (!response.ok) throw new ApiRequestError(response.status);
  const payload = await response.json() as ApiEnvelope<T> | T;
  return typeof payload === "object" && payload !== null && "data" in payload
    ? (payload as ApiEnvelope<T>).data : payload as T;
}
export function getStoreApps(params: { query?: string; category?: string }, signal?: AbortSignal) {
  const search = new URLSearchParams();
  if (params.query?.trim()) search.set("q", params.query.trim());
  if (params.category && params.category !== "All apps") search.set("category", params.category);
  const suffix = search.size ? `?${search.toString()}` : "";
  return request<StoreApp[]>(`/catalog/apps${suffix}`, signal);
}
export function getStoreApp(slug: string, signal?: AbortSignal) {
  return request<StoreAppDetail>(`/catalog/apps/${encodeURIComponent(slug)}`, signal);
}