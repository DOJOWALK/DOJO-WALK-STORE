import "server-only";

export type SupabaseAuthSession = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  user: { id: string; email?: string | null };
};

export function getAuthConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function requestPasswordSession(email: string, password: string): Promise<SupabaseAuthSession | null> {
  const config = getAuthConfig();
  if (!config) throw new Error("AUTH_SERVICE_NOT_CONFIGURED");
  const response = await fetch(`${config.url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: config.anonKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
    signal: AbortSignal.timeout(10000)
  });
  if (response.status === 400 || response.status === 401) return null;
  if (!response.ok) throw new Error("AUTH_PROVIDER_UNAVAILABLE");
  return await response.json() as SupabaseAuthSession;
}

export async function refreshPasswordSession(refreshToken: string): Promise<SupabaseAuthSession | null> {
  const config = getAuthConfig();
  if (!config) throw new Error("AUTH_SERVICE_NOT_CONFIGURED");
  const response = await fetch(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { apikey: config.anonKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
    cache: "no-store",
    signal: AbortSignal.timeout(10000)
  });
  if (response.status === 400 || response.status === 401) return null;
  if (!response.ok) throw new Error("AUTH_PROVIDER_UNAVAILABLE");
  return await response.json() as SupabaseAuthSession;
}

export async function revokeRefreshSession(accessToken: string) {
  const config = getAuthConfig();
  if (!config) return;
  await fetch(`${config.url}/auth/v1/logout`, {
    method: "POST",
    headers: { apikey: config.anonKey, Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(8000)
  });
}
