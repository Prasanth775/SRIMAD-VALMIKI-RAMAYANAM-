import { NextRequest, NextResponse } from "next/server";
import { translateLocally } from "@/lib/translation/translation-engine";
import { evaluateTranslationQuality } from "@/lib/translation/translation-quality";
import type { TranslationContentType } from "@/lib/translation/translation-cache";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sourceText = typeof body?.sourceText === "string" ? body.sourceText : "";
    const targetLanguage = body?.targetLanguage === "te" ? "te" : body?.targetLanguage === "en" ? "en" : null;

    if (!targetLanguage) {
      return NextResponse.json(
        { success: false, error: "targetLanguage must be 'en' or 'te'." },
        { status: 400 }
      );
    }

    if (!sourceText.trim() && !body?.coordinate) {
      return NextResponse.json(
        { success: false, error: "Provide sourceText or coordinate." },
        { status: 400 }
      );
    }

    const contentType: TranslationContentType = body?.contentType || "general";
    const result = await translateLocally({
      sourceText,
      sourceLanguage: body?.sourceLanguage || "auto",
      targetLanguage,
      contentType,
      coordinate: body?.coordinate,
      incidentId: body?.incidentId,
      bypassCache: Boolean(body?.bypassCache),
    });

    const quality = evaluateTranslationQuality({
      translatedText: result.translatedText,
      targetLanguage: result.targetLanguage,
      status: result.status,
      unresolvedTerms: result.unresolvedTerms,
    });

    return NextResponse.json({
      success: true,
      translation: result,
      quality,
    });
  } catch (err) {
    console.error("/api/translate error:", err);
    return NextResponse.json(
      { success: false, error: "Unable to process local translation request." },
      { status: 500 }
    );
  }
}
