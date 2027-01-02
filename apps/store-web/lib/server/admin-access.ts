import "server-only";

import type { NextRequest } from "next/server";
import { resolveAdminIdentity, type AdminIdentityResult } from "@/lib/server/identity";

export async function getRequestAdminIdentity(request: NextRequest): Promise<AdminIdentityResult> {
  const token = request.cookies.get("dw_admin_access")?.value;
  return resolveAdminIdentity(token ? `Bearer ${token}` : null);
}

export function hasAdminRole(role: string, allowed: readonly string[]) {
  return allowed.includes(role);
}
