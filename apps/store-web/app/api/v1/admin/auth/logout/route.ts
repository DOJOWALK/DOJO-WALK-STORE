import { NextRequest, NextResponse } from "next/server";
import { isSameOriginRequest, revokeRefreshSession } from "@/lib/server/auth-provider";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID();
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: { code: "ORIGIN_NOT_ALLOWED", message: "The request origin is not allowed." }, requestId }, { status: 403 });
  }
  const accessToken = request.cookies.get("dw_admin_access")?.value;
  if (accessToken) {
    try { await revokeRefreshSession(accessToken); } catch { /* Local cookie clearing remains authoritative for this browser. */ }
  }
  const response = NextResponse.json({ data: { signedOut: true }, requestId }, {
    headers: { "Cache-Control": "no-store", "X-Request-Id": requestId }
  });
  response.cookies.delete({ name: "dw_admin_access", path: "/api/v1/admin" });
  response.cookies.delete({ name: "dw_admin_refresh", path: "/api/v1/admin" });
  return response;
}
