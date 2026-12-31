import { NextRequest, NextResponse } from "next/server";
import { listPublishedApps } from "@/lib/server/catalog";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    const query = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
    const category = (request.nextUrl.searchParams.get("category") ?? "").trim().slice(0, 48);
    const data = await listPublishedApps({ query, category });
    return NextResponse.json({ data, requestId }, {
      headers: { "Cache-Control": "no-store", "X-Request-Id": requestId }
    });
  } catch (error) {
    const notConfigured = error instanceof Error && error.message === "CATALOG_BACKEND_NOT_CONFIGURED";
    return NextResponse.json({
      error: {
        code: notConfigured ? "CATALOG_UNAVAILABLE" : "INTERNAL_ERROR",
        message: notConfigured ? "The Store catalogue service is not configured yet." : "The catalogue request could not be completed."
      },
      requestId
    }, { status: notConfigured ? 503 : 502, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
  }
}
