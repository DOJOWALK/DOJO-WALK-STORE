import { NextRequest, NextResponse } from "next/server";
import { requestPasswordSession, isSameOriginRequest } from "@/lib/server/auth-provider";
import { resolveAdminIdentity } from "@/lib/server/identity";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 4096) {
    return NextResponse.json({ error: { code: "REQUEST_TOO_LARGE", message: "The sign-in request is too large." }, requestId }, { status: 413 });
  }
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: { code: "ORIGIN_NOT_ALLOWED", message: "The request origin is not allowed." }, requestId }, { status: 403 });
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return NextResponse.json({ error: { code: "INVALID_CONTENT_TYPE", message: "A JSON request is required." }, requestId }, { status: 415 });
  }

  try {
    const body = await request.json() as { email?: unknown; password?: unknown };
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 1 || password.length > 1024) {
      return NextResponse.json({ error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." }, requestId }, { status: 400 });
    }

    const session = await requestPasswordSession(email, password);
    if (!session?.access_token || !session.refresh_token || !Number.isFinite(session.expires_in)) {
      return NextResponse.json({ error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." }, requestId }, { status: 401 });
    }
    const identity = await resolveAdminIdentity(`Bearer ${session.access_token}`);
    if (!identity.ok) {
      const status = identity.status === 401 ? 401 : identity.status === 403 ? 403 : 503;
      return NextResponse.json({ error: { code: identity.code, message: status === 403 ? "This account is not authorized to access Store administration." : status === 503 ? "The identity service is temporarily unavailable." : "Sign-in could not be verified." }, requestId }, { status });
    }

    const response = NextResponse.json({ data: { user: identity.user, role: identity.role }, requestId }, {
      headers: { "Cache-Control": "no-store", "X-Request-Id": requestId }
    });
    const secure = process.env.NODE_ENV === "production";
    response.cookies.set("dw_admin_access", session.access_token, { httpOnly: true, secure, sameSite: "lax", path: "/api/v1/admin", maxAge: Math.max(60, Math.min(session.expires_in, 3600)) });
    response.cookies.set("dw_admin_refresh", session.refresh_token, { httpOnly: true, secure, sameSite: "lax", path: "/api/v1/admin", maxAge: 60 * 60 * 24 * 30 });
    return response;
  } catch (error) {
    const unavailable = error instanceof Error && ["AUTH_SERVICE_NOT_CONFIGURED", "AUTH_PROVIDER_UNAVAILABLE"].includes(error.message);
    return NextResponse.json({
      error: { code: unavailable ? "AUTH_SERVICE_UNAVAILABLE" : "SIGN_IN_FAILED", message: unavailable ? "The sign-in service is temporarily unavailable." : "Sign-in could not be completed." },
      requestId
    }, { status: 503, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
  }
}
