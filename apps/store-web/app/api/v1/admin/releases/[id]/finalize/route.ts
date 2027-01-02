import { NextRequest, NextResponse } from "next/server";
import { getRequestAdminIdentity, hasAdminRole } from "@/lib/server/admin-access";
import { finalizeReleaseUpload } from "@/lib/server/release-uploads";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  const identity = await getRequestAdminIdentity(request);
  if (!identity.ok) return NextResponse.json({ error: { code: identity.code, message: "Admin access is required." }, requestId }, { status: identity.status });
  if (!hasAdminRole(identity.role, ["owner", "admin", "release_manager"] as const)) {
    return NextResponse.json({ error: { code: "ROLE_NOT_ALLOWED", message: "Your role cannot finalize uploads." }, requestId }, { status: 403 });
  }
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return NextResponse.json({ error: { code: "INVALID_ORIGIN", message: "This request origin is not allowed." }, requestId }, { status: 403 });
  }
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: { code: "INVALID_UPLOAD_INTENT_ID", message: "The upload intent identifier is invalid." }, requestId }, { status: 400 });
  try {
    const data = await finalizeReleaseUpload(identity.user.id, id, requestId);
    return NextResponse.json({ data, requestId }, { status: 201, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const status = code === "ADMIN_ACCESS_DENIED" || code === "ROLE_NOT_ALLOWED" || code === "UPLOAD_INTENT_ACTOR_MISMATCH" ? 403
      : code === "UPLOAD_INTENT_NOT_FOUND" ? 404
      : code === "UPLOAD_INTENT_EXPIRED" || code === "UPLOAD_INTENT_ALREADY_USED" || code === "RELEASE_VERSION_CODE_CONFLICT" ? 409
      : 503;
    const message = status === 403 ? "Your role cannot finalize this upload." : status === 404 ? "The upload intent was not found." : status === 409 ? "This upload has expired, was already used, or conflicts with an existing release." : "APK verification or finalization failed.";
    return NextResponse.json({ error: { code: code || "RELEASE_FINALIZE_FAILED", message }, requestId }, { status });
  }
}
