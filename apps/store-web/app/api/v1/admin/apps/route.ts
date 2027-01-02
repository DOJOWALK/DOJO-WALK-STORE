import { NextRequest, NextResponse } from "next/server";
import { getRequestAdminIdentity, hasAdminRole } from "@/lib/server/admin-access";
import { listAdminApps, saveAdminApp, type AdminAppInput } from "@/lib/server/admin-catalog";

export const dynamic = "force-dynamic";
const CATEGORIES = new Set(["Management", "Customer", "Operations"]);
const ROLES = ["owner", "admin", "release_manager", "support"] as const;
const WRITERS = ["owner", "admin"] as const;

function parseApp(value: unknown): AdminAppInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  const slug = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const shortDescription = typeof body.shortDescription === "string" ? body.shortDescription.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const latestVersion = body.latestVersion === null || body.latestVersion === undefined || body.latestVersion === ""
    ? null : typeof body.latestVersion === "string" ? body.latestVersion.trim() : "__invalid__";
  const iconUrl = body.iconUrl === null || body.iconUrl === undefined || body.iconUrl === ""
    ? null : typeof body.iconUrl === "string" ? body.iconUrl.trim() : "__invalid__";
  const publicationStatus = body.publicationStatus === undefined ? "draft" : body.publicationStatus;
  const highlights = body.highlights === undefined ? [] : body.highlights;

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    || name.length < 2 || name.length > 100
    || !CATEGORIES.has(category)
    || shortDescription.length < 5 || shortDescription.length > 180
    || description.length > 12000
    || latestVersion === "__invalid__" || (latestVersion !== null && latestVersion.length > 40)
    || iconUrl === "__invalid__" || (iconUrl !== null && (!/^https:\/\//i.test(iconUrl) || iconUrl.length > 2048))
    || !["draft", "published", "archived"].includes(String(publicationStatus))
    || !Array.isArray(highlights) || highlights.length > 12
    || highlights.some((item) => typeof item !== "string" || item.trim().length < 2 || item.trim().length > 100)) return null;

  return {
    slug, name, category, shortDescription, description,
    latestVersion: latestVersion as string | null,
    iconUrl: iconUrl as string | null,
    publicationStatus: publicationStatus as AdminAppInput["publicationStatus"],
    highlights: (highlights as string[]).map((item) => item.trim())
  };
}

export async function GET(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const identity = await getRequestAdminIdentity(request);
  if (!identity.ok) return NextResponse.json({ error: { code: identity.code, message: "Admin access is required." }, requestId }, { status: identity.status });
  if (!hasAdminRole(identity.role, ROLES)) return NextResponse.json({ error: { code: "ROLE_NOT_ALLOWED", message: "Your role cannot view the app catalogue." }, requestId }, { status: 403 });
  try {
    const data = await listAdminApps();
    return NextResponse.json({ data, requestId }, { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
  } catch {
    return NextResponse.json({ error: { code: "ADMIN_CATALOG_UNAVAILABLE", message: "The admin catalogue could not be loaded." }, requestId }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const identity = await getRequestAdminIdentity(request);
  if (!identity.ok) return NextResponse.json({ error: { code: identity.code, message: "Admin access is required." }, requestId }, { status: identity.status });
  if (!hasAdminRole(identity.role, WRITERS)) return NextResponse.json({ error: { code: "ROLE_NOT_ALLOWED", message: "Your role cannot create applications." }, requestId }, { status: 403 });
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 16384) return NextResponse.json({ error: { code: "REQUEST_TOO_LARGE", message: "The app details are too large." }, requestId }, { status: 413 });
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return NextResponse.json({ error: { code: "INVALID_CONTENT_TYPE", message: "A JSON request is required." }, requestId }, { status: 415 });

  try {
    const app = parseApp(await request.json());
    if (!app) return NextResponse.json({ error: { code: "INVALID_APP_DATA", message: "Check the app name, slug, category, descriptions and highlights." }, requestId }, { status: 400 });
    const data = await saveAdminApp(identity.user.id, "create", app, requestId);
    return NextResponse.json({ data, requestId }, { status: 201, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const conflict = code === "APP_SLUG_CONFLICT";
    const denied = code === "ADMIN_ACCESS_DENIED";
    return NextResponse.json({ error: { code: conflict || denied ? code : "ADMIN_CATALOG_WRITE_FAILED", message: conflict ? "An application already uses this slug." : denied ? "Your admin role no longer permits this action." : "The application could not be created." }, requestId }, { status: conflict ? 409 : denied ? 403 : 503 });
  }
}
