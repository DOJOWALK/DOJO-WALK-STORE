import { NextRequest, NextResponse } from "next/server";
import { resolveAdminIdentity } from "@/lib/server/identity";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const token = request.cookies.get("dw_admin_access")?.value;
  const identity = await resolveAdminIdentity(token ? `Bearer ${token}` : null);
  if (!identity.ok) {
    return NextResponse.json({ error: { code: identity.code, message: identity.status === 403 ? "This account is not authorized to access Store administration." : identity.status === 503 ? "The identity service is temporarily unavailable." : "Sign in to continue." }, requestId }, {
      status: identity.status,
      headers: { "Cache-Control": "no-store", "X-Request-Id": requestId }
    });
  }
  return NextResponse.json({ data: { user: identity.user, role: identity.role }, requestId }, {
    headers: { "Cache-Control": "no-store", "X-Request-Id": requestId }
  });
}
