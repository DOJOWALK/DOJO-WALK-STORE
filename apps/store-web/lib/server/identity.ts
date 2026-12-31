import "server-only";

import type { StoreAdminRole } from "../../../../../../packages/contracts/src/identity";

const ROLE_SET = new Set<StoreAdminRole>(["owner", "admin", "release_manager", "support"]);

type SupabaseUser = { id: string; email?: string | null };
type Membership = { role: string; membership_status: string };

export type AdminIdentityResult =
  | { ok: true; user: { id: string; email: string | null }; role: StoreAdminRole }
  | { ok: false; status: 401 | 403 | 503; code: string };

function getConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey || !serviceKey) return null;
  return { url, anonKey, serviceKey };
}

export async function resolveAdminIdentity(authorization: string | null): Promise<AdminIdentityResult> {
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) {
    return { ok: false, status: 401, code: "AUTHENTICATION_REQUIRED" };
  }
  const token = authorization.replace(/^Bearer\s+/i, "").trim();
  if (token.length > 8192) return { ok: false, status: 401, code: "INVALID_CREDENTIALS" };

  const config = getConfig();
  if (!config) return { ok: false, status: 503, code: "IDENTITY_SERVICE_NOT_CONFIGURED" };

  try {
    const authResponse = await fetch(`${config.url}/auth/v1/user`, {
      method: "GET",
      headers: { apikey: config.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000)
    });
    if (!authResponse.ok) return { ok: false, status: 401, code: "INVALID_CREDENTIALS" };
    const user = await authResponse.json() as SupabaseUser;
    if (!user?.id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(user.id)) {
      return { ok: false, status: 401, code: "INVALID_CREDENTIALS" };
    }

    const membershipResponse = await fetch(`${config.url}/rest/v1/rpc/get_store_admin_membership`, {
      method: "POST",
      headers: {
        apikey: config.serviceKey,
        Authorization: `Bearer ${config.serviceKey}`,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({ p_user_id: user.id }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000)
    });
    if (!membershipResponse.ok) return { ok: false, status: 503, code: "IDENTITY_LOOKUP_FAILED" };
    const rows = await membershipResponse.json() as Membership[];
    const membership = rows[0];
    if (!membership || membership.membership_status !== "active" || !ROLE_SET.has(membership.role as StoreAdminRole)) {
      return { ok: false, status: 403, code: "ADMIN_ACCESS_DENIED" };
    }
    return { ok: true, user: { id: user.id, email: user.email ?? null }, role: membership.role as StoreAdminRole };
  } catch {
    return { ok: false, status: 503, code: "IDENTITY_SERVICE_UNAVAILABLE" };
  }
}
