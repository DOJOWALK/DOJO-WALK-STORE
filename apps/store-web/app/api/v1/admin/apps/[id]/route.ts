import { NextRequest, NextResponse } from "next/server";
import { getRequestAdminIdentity, hasAdminRole } from "@/lib/server/admin-access";
import { saveAdminApp, type AdminAppInput } from "@/lib/server/admin-catalog";

export const dynamic = "force-dynamic";
const WRITERS = ["owner", "admin", "release_manager"] as const;
const CATEGORIES = new Set(["Management", "Customer", "Operations"]);

function parseApp(value: unknown, id: string): AdminAppInput | null {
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
  const publicationStatus = body.publicationStatus;
  const highlights = body.highlights;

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
    id, slug, name, category, shortDescription, description,
    latestVersion: latestVersion as string | null,
    iconUrl: iconUrl as string | null,
    publicationStatus: publicationStatus as AdminAppInput["publicationStatus"],
    highlights: (highlights as string[]).map((item) => item.trim())
  };
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  const identity = await getRequestAdminIdentity(request);
  if (!identity.ok) return NextResponse.json({ error: { code: identity.code, message: "Admin access is required." }, requestId }, { status: identity.status });
  if (!hasAdminRole(identity.role, WRITERS)) return NextResponse.json({ error: { code: "ROLE_NOT_ALLOWED", message: "Your role cannot update applications." }, requestId }, { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: { code: "INVALID_APP_ID", message: "The application identifier is invalid." }, requestId }, { status: 400 });
  }
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 16384) return NextResponse.json({ error: { code: "REQUEST_TOO_LARGE", message: "The app details are too large." }, requestId }, { status: 413 });
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return NextResponse.json({ error: { code: "INVALID_CONTENT_TYPE", message: "A JSON request is required." }, requestId }, { status: 415 });

  try {
    const app = parseApp(await request.json(), id);
    if (!app) return NextResponse.json({ error: { code: "INVALID_APP_DATA", message: "Check the app details and publication status." }, requestId }, { status: 400 });
    const data = await saveAdminApp(identity.user.id, "update", app, requestId);
    return NextResponse.json({ data, requestId }, { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const status = code === "APP_NOT_FOUND" ? 404 : code === "APP_SLUG_CONFLICT" ? 409 : code === "ADMIN_ACCESS_DENIED" ? 403 : 503;
    const message = code === "APP_NOT_FOUND" ? "The application was not found." : code === "APP_SLUG_CONFLICT" ? "An application already uses this slug." : code === "ADMIN_ACCESS_DENIED" ? "Your admin role no longer permits this action." : "The application could not be updated.";
    return NextResponse.json({ error: { code: code || "ADMIN_CATALOG_WRITE_FAILED", message }, requestId }, { status });
  }
}
