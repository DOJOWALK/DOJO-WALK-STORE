import { NextRequest, NextResponse } from "next/server";
import { listPublishedApps } from "@/lib/server/catalog";

export const dynamic = "force-dynamic";
const PUBLIC_CATEGORIES = new Set(["Management", "Customer", "Operations"]);

export async function GET(request: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    const query = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
    const rawCategory = (request.nextUrl.searchParams.get("category") ?? "").trim();
    if (rawCategory && !PUBLIC_CATEGORIES.has(rawCategory)) {
      return NextResponse.json({
        error: { code: "INVALID_CATEGORY", message: "The requested catalogue category is not supported." },
        requestId
      }, { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } });
    }
    const data = await listPublishedApps({ query, category: rawCategory });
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