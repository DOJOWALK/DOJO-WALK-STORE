import { NextRequest, NextResponse } from "next/server";
import { getRequestAdminIdentity } from "@/lib/server/admin-access";
import { transitionAdminRelease } from "@/lib/server/admin-releases";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ACTIONS = new Set(["submit", "approve", "reject", "publish", "archive"]);

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  const identity = await getRequestAdminIdentity(request);
  if (!identity.ok) return NextResponse.json({ error: { code: identity.code, message: "Admin access is required." }, requestId }, { status: identity.status });
  const origin = request.headers.get("origin");
  if (!origin || origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: { code: "INVALID_ORIGIN", message: "This request origin is not allowed." }, requestId }, { status: 403 });
  }
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: { code: "INVALID_RELEASE_ID", message: "The release identifier is invalid." }, requestId }, { status: 400 });
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return NextResponse.json({ error: { code: "INVALID_CONTENT_TYPE", message: "A JSON request is required." }, requestId }, { status: 415 });
  }
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > 4096) return NextResponse.json({ error: { code: "REQUEST_TOO_LARGE", message: "The request is too large." }, requestId }, { status: 413 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action : "";
    const rejectionReason = body.rejectionReason === undefined || body.rejectionReason === null ? null : typeof body.rejectionReason === "string" ? body.rejectionReason.trim() : "__invalid__";
    if (!ACTIONS.has(action) || rejectionReason === "__invalid__" || (rejectionReason !== null && rejectionReason.length > 1000)) {
      return NextResponse.json({ error: { code: "INVALID_RELEASE_ACTION", message: "Choose a valid release action." }, requestId }, { status: 400 });
    }
    if (action === "reject" && (!rejectionReason || rejectionReason.length < 5)) {
      return NextResponse.json({ error: { code: "REJECTION_REASON_REQUIRED", message: "Add a reason of at least 5 characters." }, requestId }, { status: 400 });
    }
    const data = await transitionAdminRelease(identity.user.id, action as "submit" | "approve" | "reject" | "publish" | "archive", id, rejectionReason, requestId);
    return NextResponse.json({ data, requestId }, { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const status = code === "ADMIN_ACCESS_DENIED" || code === "ROLE_NOT_ALLOWED" || code.endsWith("_NOT_ALLOWED") ? 403 : code === "RELEASE_NOT_FOUND" ? 404 : code === "REJECTION_REASON_REQUIRED" ? 400 : 503;
    const message = status === 403 ? "Your current admin role cannot perform this transition." : status === 404 ? "The release was not found." : status === 400 ? "A rejection reason is required." : "The release could not be updated.";
    return NextResponse.json({ error: { code: code || "RELEASE_TRANSITION_FAILED", message }, requestId }, { status });
  }
}
