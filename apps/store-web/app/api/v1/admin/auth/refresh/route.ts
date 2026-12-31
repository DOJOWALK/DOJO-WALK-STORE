import { NextRequest, NextResponse } from "next/server";
import { refreshPasswordSession, isSameOriginRequest } from "@/lib/server/auth-provider";
import { resolveAdminIdentity } from "@/lib/server/identity";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID();
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: { code: "ORIGIN_NOT_ALLOWED", message: "The request origin is not allowed." }, requestId }, { status: 403 });
  }
  const refreshToken = request.cookies.get("dw_admin_refresh")?.value;
  if (!refreshToken) {
    const response = NextResponse.json({ error: { code: "SESSION_EXPIRED", message: "Sign in again to continue." }, requestId }, { status: 401 });
    response.cookies.delete({ name: "dw_admin_access", path: "/api/v1/admin" });
    response.cookies.delete({ name: "dw_admin_refresh", path: "/api/v1/admin" });
    return response;
  }

  try {
    const session = await refreshPasswordSession(refreshToken);
    if (!session?.access_token || !session.refresh_token) {
      const response = NextResponse.json({ error: { code: "SESSION_EXPIRED", message: "Sign in again to continue." }, requestId }, { status: 401 });
      response.cookies.delete({ name: "dw_admin_access", path: "/api/v1/admin" });
      response.cookies.delete({ name: "dw_admin_refresh", path: "/api/v1/admin" });
      return response;
    }
    const identity = await resolveAdminIdentity(`Bearer ${session.access_token}`);
    if (!identity.ok) {
      const response = NextResponse.json({ error: { code: identity.code, message: "The admin session could not be verified." }, requestId }, { status: identity.status });
      response.cookies.delete({ name: "dw_admin_access", path: "/api/v1/admin" });
      response.cookies.delete({ name: "dw_admin_refresh", path: "/api/v1/admin" });
      return response;
    }
    const response = NextResponse.json({ data: { user: identity.user, role: identity.role }, requestId }, {
      headers: { "Cache-Control": "no-store", "X-Request-Id": requestId }
    });
    const secure = process.env.NODE_ENV === "production";
    response.cookies.set("dw_admin_access", session.access_token, { httpOnly: true, secure, sameSite: "lax", path: "/api/v1/admin", maxAge: Math.max(60, Math.min(session.expires_in, 3600)) });
    response.cookies.set("dw_admin_refresh", session.refresh_token, { httpOnly: true, secure, sameSite: "lax", path: "/api/v1/admin", maxAge: 60 * 60 * 24 * 30 });
    return response;
  } catch {
    return NextResponse.json({ error: { code: "SESSION_REFRESH_UNAVAILABLE", message: "The session could not be refreshed. Try again shortly." }, requestId }, { status: 503, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
  }
}
