import { NextRequest, NextResponse } from "next/server";
import { resolveAdminIdentity } from "@/lib/server/identity";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const identity = await resolveAdminIdentity(request.headers.get("authorization"));
  if (!identity.ok) {
    const message = identity.status === 401
      ? "A valid sign-in session is required."
      : identity.status === 403
        ? "This account is not authorized to access Store administration."
        : "The identity service is temporarily unavailable.";
    return NextResponse.json({
      error: { code: identity.code, message },
      requestId
    }, {
      status: identity.status,
      headers: { "Cache-Control": "no-store", "X-Request-Id": requestId, "Vary": "Authorization" }
    });
  }

  return NextResponse.json({
    data: { user: identity.user, role: identity.role },
    requestId
  }, {
    headers: { "Cache-Control": "no-store", "X-Request-Id": requestId, "Vary": "Authorization" }
  });
}
