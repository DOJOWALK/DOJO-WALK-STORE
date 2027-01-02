import { NextRequest, NextResponse } from "next/server";
import { getRequestAdminIdentity, hasAdminRole } from "@/lib/server/admin-access";
import { createReleaseUploadIntent } from "@/lib/server/release-uploads";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BYTES = 536870912;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  const identity = await getRequestAdminIdentity(request);
  if (!identity.ok) return NextResponse.json({ error: { code: identity.code, message: "Admin access is required." }, requestId }, { status: identity.status });
  if (!hasAdminRole(identity.role, ["owner", "admin", "release_manager"] as const)) {
    return NextResponse.json({ error: { code: "ROLE_NOT_ALLOWED", message: "Your role cannot upload releases." }, requestId }, { status: 403 });
  }
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return NextResponse.json({ error: { code: "INVALID_ORIGIN", message: "This request origin is not allowed." }, requestId }, { status: 403 });
  }
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: { code: "INVALID_APP_ID", message: "The application identifier is invalid." }, requestId }, { status: 400 });
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return NextResponse.json({ error: { code: "INVALID_CONTENT_TYPE", message: "A JSON request is required." }, requestId }, { status: 415 });
  }
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 4096) {
      return NextResponse.json({ error: { code: "REQUEST_TOO_LARGE", message: "The request is too large." }, requestId }, { status: 413 });
    }
    const body = JSON.parse(rawBody) as Record<string, unknown>;
    const size = body.fileSizeBytes;
    const changelog = typeof body.changelog === "string" ? body.changelog : "";
    if (!Number.isSafeInteger(size) || Number(size) < 1 || Number(size) > MAX_BYTES || changelog.length > 12000) {
      return NextResponse.json({ error: { code: "INVALID_UPLOAD_REQUEST", message: "Provide a valid APK file size and changelog." }, requestId }, { status: 400 });
    }
    const data = await createReleaseUploadIntent(identity.user.id, id, Number(size), changelog, requestId);
    return NextResponse.json({ data, requestId }, { status: 201, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const status = code === "ADMIN_ACCESS_DENIED" || code === "ROLE_NOT_ALLOWED" ? 403 : code === "APP_NOT_FOUND" ? 404 : code === "ANDROID_IDENTITY_NOT_CONFIGURED" || code === "INVALID_UPLOAD_REQUEST" ? 400 : 503;
    const message = status === 403 ? "Your role cannot upload releases." : status === 404 ? "The application was not found." : status === 400 ? "Configure Android identity and provide valid upload details first." : "A secure upload could not be created.";
    return NextResponse.json({ error: { code: code || "UPLOAD_INTENT_CREATE_FAILED", message }, requestId }, { status });
  }
}
