import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, createTraceId, getClientKey } from "@/lib/security/api-guard";
import { getSargaTatparya, getShlokaTatparya, type TatparyaLanguage } from "@/lib/tatparya/tatparya-store";
import {
  getOfflineBilingualMeaning,
  getOfflineTeluguSemanticMeaning,
  getSargaOfflineBilingualMeanings,
  getSargaOfflineTeluguSemanticMeanings,
} from "@/lib/offline-telugu-semantic-engine/dataset-store";
import { buildTeacherShlokaGuide } from "@/lib/offline-telugu-semantic-engine/teacher-explainer";
import {
  reconstructCompositionalShlokaMeaning,
  reconstructSargaCompositionalMeanings,
} from "@/lib/offline-telugu-semantic-engine/compositional-meaning-engine";

export async function GET(req: NextRequest) {
  const traceId = createTraceId();
  const rl = checkRateLimit(`tatparya:${getClientKey(req.headers)}`);
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: "Rate limit exceeded.", traceId }, { status: 429 });
  }

  try {
    const sp = req.nextUrl.searchParams;
    const kanda = Number(sp.get("kanda") || "1");
    const sarga = Number(sp.get("sarga") || "1");
    const shlokaParam = sp.get("shloka");
    const lang: TatparyaLanguage = sp.get("lang") === "te" ? "te" : "en";

    if (!Number.isInteger(kanda) || kanda < 1 || kanda > 7 || !Number.isInteger(sarga) || sarga < 1) {
      return NextResponse.json(
        { success: false, error: "Kanda must be 1–7 and Sarga must be a positive integer.", traceId },
        { status: 400 }
      );
    }

    if (shlokaParam !== null && shlokaParam !== "") {
      const shlokaNum = Number(shlokaParam);
      if (!Number.isInteger(shlokaNum) || shlokaNum < 1) {
        return NextResponse.json({ success: false, error: "Invalid shloka number.", traceId }, { status: 400 });
      }
      const record = getShlokaTatparya(kanda, sarga, shlokaNum, lang);
      const offlineTeluguSemantic =
        lang === "te" ? getOfflineTeluguSemanticMeaning(kanda, sarga, shlokaNum) : null;
      const offlineBilingual = getOfflineBilingualMeaning(kanda, sarga, shlokaNum);
      const includeTeacher = sp.get("teacher") === "1";
      const teacherGuide =
        includeTeacher && offlineBilingual?.sourceSanskrit
          ? buildTeacherShlokaGuide({
              coordinate: `${kanda}.${sarga}.${shlokaNum}`,
              sourceSanskrit: offlineBilingual.sourceSanskrit,
              bilingualRecord: offlineBilingual,
            })
          : null;
      const compositionalMeaning =
        offlineBilingual?.sourceSanskrit
          ? reconstructCompositionalShlokaMeaning({
              kaanda: kanda,
              sarga,
              shloka: shlokaNum,
              coordinate: `${kanda}.${sarga}.${shlokaNum}`,
              sourceSanskrit: offlineBilingual.sourceSanskrit,
            })
          : null;
      return NextResponse.json({
        success: true,
        language: lang,
        record,
        offlineTeluguSemantic,
        offlineBilingual,
        compositionalMeaning: compositionalMeaning
          ? {
              englishMeaning: compositionalMeaning.englishMeaning,
              englishStatus: compositionalMeaning.englishStatus,
              teluguMeaning: compositionalMeaning.teluguMeaning,
              teluguStatus: compositionalMeaning.teluguStatus,
              internalStatus: compositionalMeaning.internalStatus,
              unresolvedWords: compositionalMeaning.unresolvedWords,
              unresolvedNote: compositionalMeaning.unresolvedNote,
              humanVerified: compositionalMeaning.humanVerified,
            }
          : null,
        teacherGuide,
        traceId,
      });
    }

    const records = getSargaTatparya(kanda, sarga, lang);
    const offlineTeluguSemanticMap =
      lang === "te" ? getSargaOfflineTeluguSemanticMeanings(kanda, sarga) : {};
    const offlineBilingualMap = getSargaOfflineBilingualMeanings(kanda, sarga);
    const compositionalMap: Record<
      string,
      {
        englishMeaning: string;
        englishStatus: string;
        teluguMeaning: string;
        teluguStatus: string;
        internalStatus: string;
        unresolvedNote: string | null;
        anvaya: string[];
        sargaContextUsed: string[];
        wordMeanings: Array<{ word: string; englishGloss: string | null; teluguGloss: string | null; grounded: boolean }>;
      }
    > = {};
    const sargaInputs = Object.entries(offlineBilingualMap)
      .filter(([, bi]) => Boolean(bi?.sourceSanskrit))
      .map(([coord, bi]) => ({
        kaanda: bi.kaanda,
        sarga: bi.sarga,
        shloka: bi.shloka,
        coordinate: coord,
        sourceSanskrit: bi.sourceSanskrit,
      }));
    const sargaComps = reconstructSargaCompositionalMeanings({ shlokas: sargaInputs });
    for (const comp of sargaComps) {
      compositionalMap[comp.coordinate] = {
        englishMeaning: comp.englishMeaning,
        englishStatus: comp.englishStatus,
        teluguMeaning: comp.teluguMeaning,
        teluguStatus: comp.teluguStatus,
        internalStatus: comp.internalStatus,
        unresolvedNote: comp.unresolvedNote,
        anvaya: comp.anvaya,
        sargaContextUsed: comp.sargaContextUsed,
        wordMeanings: comp.wordMeanings.map((w) => ({
          word: w.word,
          englishGloss: w.englishGloss,
          teluguGloss: w.teluguGloss,
          grounded: w.grounded,
        })),
      };
    }
    return NextResponse.json({
      success: true,
      kanda,
      sarga,
      language: lang,
      records,
      offlineTeluguSemanticMap,
      offlineBilingualMap,
      compositionalMap,
      traceId,
    });
  } catch (err) {
    console.error(`[${traceId}] /api/tatparya error:`, err);
    return NextResponse.json({ success: false, error: "Unable to load Tatparya.", traceId }, { status: 500 });
  }
}
