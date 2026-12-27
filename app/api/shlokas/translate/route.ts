import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, createTraceId, getClientKey } from "@/lib/security/api-guard";
import { translateSingleShlokaOnDemand } from "@/lib/translation/hybrid-translator";
import { evaluateTranslationQuality } from "@/lib/translation/translation-quality";

export async function POST(req: NextRequest) {
  const traceId = createTraceId();
  const rl = checkRateLimit(`shloka-translate:${getClientKey(req.headers)}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many translation requests. Please wait a moment.", traceId },
      { status: 429 }
    );
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request body.", traceId },
        { status: 400 }
      );
    }

    const kanda = Number(body.kanda);
    const sarga = Number(body.sarga);
    const shloka = Number(body.shloka);
    const targetLang = body.targetLang === "en" || body.targetLang === "te" ? body.targetLang : null;
    const bypassCache = Boolean(body.bypassCache);

    if (!targetLang) {
      return NextResponse.json(
        { success: false, error: "targetLang must be 'en' or 'te'.", traceId },
        { status: 400 }
      );
    }

    const result = await translateSingleShlokaOnDemand({
      kanda,
      sarga,
      shloka,
      targetLang,
      bypassCache,
    });

    if (!result.ok || !result.record) {
      return NextResponse.json(
        { success: false, error: result.error || "Translation failed.", traceId },
        { status: result.statusCode || 400 }
      );
    }

    const quality = evaluateTranslationQuality({
      translatedText: result.record.translationText,
      targetLanguage: targetLang,
      status:
        result.record.status === "approved"
          ? "APPROVED"
          : result.record.status === "generated"
            ? "GENERATED"
            : result.record.status === "pending_review"
              ? "PENDING_REVIEW"
              : result.record.status === "partial"
                ? "PARTIAL"
                : "UNAVAILABLE",
      unresolvedTerms: result.record.nlpDetails?.unresolvedWords || [],
    });

    return NextResponse.json({
      success: true,
      fromCache: result.fromCache,
      translation: result.record,
      quality,
      traceId,
    });
  } catch (err) {
    console.error(`[${traceId}] /api/shlokas/translate error:`, err);
    return NextResponse.json(
      { success: false, error: "Unable to process translation request.", traceId },
      { status: 500 }
    );
  }
}
