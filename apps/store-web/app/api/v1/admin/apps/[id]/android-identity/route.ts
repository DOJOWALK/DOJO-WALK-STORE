import { NextRequest, NextResponse } from "next/server";
import { getRequestAdminIdentity, hasAdminRole } from "@/lib/server/admin-access";
import { getAdminAndroidIdentity, setAdminAndroidIdentity } from "@/lib/server/android-identity";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PACKAGE = /^[A-Za-z][A-Za-z0-9_]*([.][A-Za-z][A-Za-z0-9_]*)+$/;
const FINGERPRINT = /^[a-f0-9]{64}$/;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  const identity = await getRequestAdminIdentity(request);
  if (!identity.ok) return NextResponse.json({ error: { code: identity.code, message: "Admin access is required." }, requestId }, { status: identity.status });
  if (!hasAdminRole(identity.role, ["owner", "admin", "release_manager", "support"] as const)) {
    return NextResponse.json({ error: { code: "ROLE_NOT_ALLOWED", message: "Your role cannot view Android identity." }, requestId }, { status: 403 });
  }
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: { code: "INVALID_APP_ID", message: "The application identifier is invalid." }, requestId }, { status: 400 });
  try {
    const data = await getAdminAndroidIdentity(id);
    return NextResponse.json({ data: { ...data, canEdit: hasAdminRole(identity.role, ["owner", "admin"] as const) }, requestId }, { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const status = code === "APP_NOT_FOUND" ? 404 : 503;
    return NextResponse.json({ error: { code: code || "ANDROID_IDENTITY_READ_FAILED", message: status === 404 ? "The application was not found." : "Android identity could not be loaded." }, requestId }, { status });
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  const identity = await getRequestAdminIdentity(request);
  if (!identity.ok) return NextResponse.json({ error: { code: identity.code, message: "Admin access is required." }, requestId }, { status: identity.status });
  if (!hasAdminRole(identity.role, ["owner", "admin"] as const)) {
    return NextResponse.json({ error: { code: "ROLE_NOT_ALLOWED", message: "Only owner/admin can change Android signing identity." }, requestId }, { status: 403 });
  }
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return NextResponse.json({ error: { code: "INVALID_ORIGIN", message: "This request origin is not allowed." }, requestId }, { status: 403 });
  }
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: { code: "INVALID_APP_ID", message: "The application identifier is invalid." }, requestId }, { status: 400 });
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return NextResponse.json({ error: { code: "INVALID_CONTENT_TYPE", message: "A JSON request is required." }, requestId }, { status: 415 });
  }
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > 4096) return NextResponse.json({ error: { code: "REQUEST_TOO_LARGE", message: "The request is too large." }, requestId }, { status: 413 });

  try {
    const body = await request.json() as Record<string, unknown>;
    const packageName = body.packageName === "" || body.packageName === null ? null : typeof body.packageName === "string" ? body.packageName.trim() : "__invalid__";
    const fingerprint = body.signingCertificateSha256 === "" || body.signingCertificateSha256 === null
      ? null : typeof body.signingCertificateSha256 === "string" ? body.signingCertificateSha256.trim().toLowerCase() : "__invalid__";
    if (packageName === "__invalid__" || fingerprint === "__invalid__"
      || ((packageName === null) !== (fingerprint === null))
      || (packageName !== null && !PACKAGE.test(packageName))
      || (fingerprint !== null && !FINGERPRINT.test(fingerprint))) {
      return NextResponse.json({ error: { code: "INVALID_ANDROID_IDENTITY", message: "Enter a valid Android package name and 64-character SHA-256 signing certificate fingerprint together, or clear both." }, requestId }, { status: 400 });
    }
    const data = await setAdminAndroidIdentity(identity.user.id, id, packageName, fingerprint, requestId);
    return NextResponse.json({ data, requestId }, { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const status = code === "ADMIN_ACCESS_DENIED" || code === "ANDROID_IDENTITY_ROLE_NOT_ALLOWED" ? 403 : code === "APP_NOT_FOUND" ? 404 : code === "INVALID_ANDROID_IDENTITY" ? 400 : 503;
    const message = status === 403 ? "Only an active owner/admin can change Android identity." : status === 404 ? "The application was not found." : status === 400 ? "The Android identity is invalid." : "Android identity could not be saved.";
    return NextResponse.json({ error: { code: code || "ANDROID_IDENTITY_SAVE_FAILED", message }, requestId }, { status });
  }
}
