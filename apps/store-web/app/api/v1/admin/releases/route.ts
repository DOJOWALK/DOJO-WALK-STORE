import { NextRequest, NextResponse } from "next/server";
import { getRequestAdminIdentity, hasAdminRole } from "@/lib/server/admin-access";
import { listAdminReleases } from "@/lib/server/admin-releases";

export const dynamic = "force-dynamic";
const VIEWERS = ["owner", "admin", "release_manager", "support"] as const;

export async function GET(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const identity = await getRequestAdminIdentity(request);
  if (!identity.ok) return NextResponse.json({ error: { code: identity.code, message: "Admin access is required." }, requestId }, { status: identity.status });
  if (!hasAdminRole(identity.role, VIEWERS)) return NextResponse.json({ error: { code: "ROLE_NOT_ALLOWED", message: "Your role cannot view releases." }, requestId }, { status: 403 });
  try {
    const data = await listAdminReleases();
    return NextResponse.json({ data, requestId }, { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
  } catch {
    return NextResponse.json({ error: { code: "ADMIN_RELEASES_UNAVAILABLE", message: "Release records could not be loaded." }, requestId }, { status: 503 });
  }
}
