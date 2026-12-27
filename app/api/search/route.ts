import { NextRequest, NextResponse } from "next/server";
import { searchGlobalContent } from "@/lib/search/global-search";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams.get("q") || "";
    const rawLimit = Number(req.nextUrl.searchParams.get("limit") || "18");
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(rawLimit, 30)) : 18;

    const { query, results } = searchGlobalContent(q, limit);
    return NextResponse.json({
      success: true,
      query,
      count: results.length,
      results,
    });
  } catch (err) {
    console.error("/api/search error:", err);
    return NextResponse.json(
      { success: false, error: "Unable to execute local search." },
      { status: 500 }
    );
  }
}
