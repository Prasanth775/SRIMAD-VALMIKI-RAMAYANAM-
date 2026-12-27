import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, createTraceId, getClientKey } from "@/lib/security/api-guard";
import {
  exportApprovedExpertCorrections,
  loadExpertReviews,
  saveExpertReview,
  type ExpertErrorCategory,
} from "@/lib/offline-telugu-semantic-engine/expert-review-store";

const VALID_CATEGORIES = new Set<ExpertErrorCategory>([
  "lexicon",
  "sandhi",
  "samasa",
  "karaka_vibhakti",
  "verb_lakara",
  "subject_attribution",
  "realization",
  "other",
]);

export async function GET(req: NextRequest) {
  const traceId = createTraceId();
  const rl = checkRateLimit(`expert-review:${getClientKey(req.headers)}`);
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: "Rate limit exceeded.", traceId }, { status: 429 });
  }
  const coordinate = req.nextUrl.searchParams.get("coordinate");
  if (req.nextUrl.searchParams.get("export") === "approved") {
    const approved = exportApprovedExpertCorrections();
    return NextResponse.json({ success: true, count: approved.length, approved, traceId });
  }
  const all = loadExpertReviews();
  if (coordinate) {
    return NextResponse.json({ success: true, review: all[coordinate] || null, traceId });
  }
  return NextResponse.json({ success: true, count: Object.keys(all).length, reviews: all, traceId });
}

export async function POST(req: NextRequest) {
  const traceId = createTraceId();
  const rl = checkRateLimit(`expert-review-post:${getClientKey(req.headers)}`);
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: "Rate limit exceeded.", traceId }, { status: 429 });
  }
  try {
    const body = await req.json();
    const coordinate = String(body?.coordinate || "").trim();
    const sourceSanskrit = String(body?.sourceSanskrit || "").trim();
    const correctedTe = String(body?.correctedTe || "").trim();
    const correctedEn = String(body?.correctedEn || "").trim();
    const grammaticalNotes = String(body?.grammaticalNotes || "").trim();
    const reviewer = String(body?.reviewer || "Sanskrit Expert").trim();
    const errorCategory: ExpertErrorCategory = VALID_CATEGORIES.has(body?.errorCategory)
      ? body.errorCategory
      : "other";
    const approvalStatus =
      body?.approvalStatus === "approved" || body?.approvalStatus === "rejected"
        ? body.approvalStatus
        : "pending";
    const approvalStatusTe =
      body?.approvalStatusTe === "approved" || body?.approvalStatusTe === "rejected"
        ? body.approvalStatusTe
        : approvalStatus;
    const approvalStatusEn =
      body?.approvalStatusEn === "approved" || body?.approvalStatusEn === "rejected"
        ? body.approvalStatusEn
        : approvalStatus;

    if (!/^\d+\.\d+\.\d+$/.test(coordinate) || !sourceSanskrit) {
      return NextResponse.json(
        { success: false, error: "Valid coordinate and sourceSanskrit are required.", traceId },
        { status: 400 }
      );
    }

    const saved = saveExpertReview({
      coordinate,
      sourceSanskrit,
      originalAiTe: String(body?.originalAiTe || ""),
      originalAiEn: String(body?.originalAiEn || ""),
      correctedTe,
      correctedEn,
      grammaticalNotes,
      uncertainNotes: String(body?.uncertainNotes || ""),
      errorCategory,
      approvalStatus,
      approvalStatusTe,
      approvalStatusEn,
      reviewer,
    });
    return NextResponse.json({ success: true, review: saved, traceId });
  } catch (err) {
    console.error(`[${traceId}] /api/expert-review POST error:`, err);
    return NextResponse.json({ success: false, error: "Unable to save expert review.", traceId }, { status: 500 });
  }
}
