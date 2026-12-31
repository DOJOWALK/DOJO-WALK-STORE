import { NextResponse } from "next/server";
import { getPublishedApp } from "@/lib/server/catalog";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const requestId = crypto.randomUUID();
  try {
    const { slug } = await params;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return NextResponse.json({ error: { code: "INVALID_APP_SLUG", message: "The requested app identifier is invalid." }, requestId }, { status: 400 });
    }
    const data = await getPublishedApp(slug);
    if (!data) return NextResponse.json({ error: { code: "APP_NOT_FOUND", message: "This application is not available." }, requestId }, { status: 404 });
    return NextResponse.json({ data, requestId }, {
      headers: { "Cache-Control": "no-store", "X-Request-Id": requestId }
    });
  } catch (error) {
    const notConfigured = error instanceof Error && error.message === "CATALOG_BACKEND_NOT_CONFIGURED";
    return NextResponse.json({
      error: {
        code: notConfigured ? "CATALOG_UNAVAILABLE" : "INTERNAL_ERROR",
        message: notConfigured ? "The Store catalogue service is not configured yet." : "The app details request could not be completed."
      },
      requestId
    }, { status: notConfigured ? 503 : 502, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
  }
}
