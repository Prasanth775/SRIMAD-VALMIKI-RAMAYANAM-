import teAuthoringData from "../../data/translations/te_authoring.json";
import daily365LifeLessonsTe from "../../data/translations/daily_365_life_lessons_te.json";
import { detectTextLanguage, type DetectedLanguageCode } from "./language-detection";
import { translateSingleShlokaOnDemand } from "./hybrid-translator";
import { translateSanskritOfflineNlp } from "./local-sanskrit-nlp";
import type { HybridTranslationStatus } from "./shloka-cache";
import {
  buildUniversalCacheKey,
  computeTextSourceHash,
  getUniversalCachedTranslation,
  setUniversalCachedTranslation,
  UNIVERSAL_ENGINE_VERSION,
  type TranslationContentType,
  type UniversalTranslationStatus,
} from "./translation-cache";

export interface UniversalTranslationRequest {
  sourceText: string;
  sourceLanguage?: DetectedLanguageCode | "auto";
  targetLanguage: "en" | "te";
  contentType?: TranslationContentType;
  coordinate?: { kanda: number; sarga: number; shloka: number };
  incidentId?: string;
  bypassCache?: boolean;
}

export interface UniversalWordMeaning {
  devanagari: string;
  iast: string;
  grammaticalRole: string;
  meaning: string;
}

export interface UniversalTranslationResponse {
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: "en" | "te";
  contentType: TranslationContentType;
  status: UniversalTranslationStatus;
  availableWordMeanings: UniversalWordMeaning[];
  unresolvedTerms: string[];
  confidence: number;
  qualityNote: string;
  engineVersion: string;
  fromCache: boolean;
  latencyMs: number;
}

function mapHybridStatusToUniversal(status: HybridTranslationStatus): UniversalTranslationStatus {
  switch (status) {
    case "approved":
      return "APPROVED";
    case "generated":
      return "GENERATED";
    case "pending_review":
      return "PENDING_REVIEW";
    case "partial":
      return "PARTIAL";
    case "unavailable":
    default:
      return "UNAVAILABLE";
  }
}

interface ParallelTextIndex {
  enToTe: Map<string, { text: string; status: UniversalTranslationStatus }>;
  teToEn: Map<string, { text: string; status: UniversalTranslationStatus }>;
}

let cachedParallelIndex: ParallelTextIndex | null = null;

function normalizeKey(text: string): string {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}

function getParallelTextIndex(): ParallelTextIndex {
  if (cachedParallelIndex) return cachedParallelIndex;

  const enToTe = new Map<string, { text: string; status: UniversalTranslationStatus }>();
  const teToEn = new Map<string, { text: string; status: UniversalTranslationStatus }>();

  const registerPair = (
    enText: string | undefined,
    teText: string | undefined,
    reviewStatus: string | undefined
  ) => {
    const en = (enText || "").trim();
    const te = (teText || "").trim();
    if (!en || !te) return;
    const status: UniversalTranslationStatus =
      reviewStatus === "approved" || reviewStatus === "verified" ? "APPROVED" : "PENDING_REVIEW";
    const enKey = normalizeKey(en);
    const teKey = normalizeKey(te);
    if (!enToTe.has(enKey)) enToTe.set(enKey, { text: te, status });
    if (!teToEn.has(teKey)) teToEn.set(teKey, { text: en, status });
  };

  // 1. Index all 102 incident records from te_authoring.json
  const incidents = ((teAuthoringData as Record<string, any>)?.incidents || {}) as Record<string, any>;
  for (const inc of Object.values(incidents)) {
    for (const fieldName of [
      "incidentTitle",
      "completeStory",
      "scripturalPrinciple",
      "shlokaMeaning",
      "limitationNote",
    ]) {
      const f = inc?.[fieldName];
      if (f && typeof f.en === "string" && typeof f.te === "string") {
        registerPair(f.en, f.te, f.reviewStatus);
      }
    }
    for (const listName of [
      "characterActions",
      "decisions",
      "modernPracticalSteps",
      "practicalSolutionsAndModernSteps",
      "modernLifeApplication",
    ]) {
      const f = inc?.[listName];
      if (f && Array.isArray(f.en) && Array.isArray(f.te)) {
        const len = Math.min(f.en.length, f.te.length);
        for (let i = 0; i < len; i++) {
          registerPair(f.en[i], f.te[i], f.reviewStatus);
        }
      }
    }
    const fg = inc?.finalGuidance;
    if (fg) {
      for (const fgField of ["mostImportantLesson", "separationNotice"]) {
        const f = fg?.[fgField];
        if (f && typeof f.en === "string" && typeof f.te === "string") {
          registerPair(f.en, f.te, f.reviewStatus);
        }
      }
      for (const fgList of ["modernPracticalSuggestions", "combinedLimitations"]) {
        const f = fg?.[fgList];
        if (f && Array.isArray(f.en) && Array.isArray(f.te)) {
          const len = Math.min(f.en.length, f.te.length);
          for (let i = 0; i < len; i++) {
            registerPair(f.en[i], f.te[i], f.reviewStatus);
          }
        }
      }
    }
  }

  // 2. Index all 365 Daily Life Lessons from daily_365_life_lessons_te.json
  const dailyEntries = ((daily365LifeLessonsTe as Record<string, any>)?.entries || {}) as Record<
    string,
    any
  >;
  for (const rec of Object.values(dailyEntries)) {
    registerPair(rec?.enLifeLesson, rec?.teLifeLesson, rec?.reviewStatus);
  }

  cachedParallelIndex = { enToTe, teToEn };
  return cachedParallelIndex;
}

export async function translateLocally(
  req: UniversalTranslationRequest
): Promise<UniversalTranslationResponse> {
  const start = Date.now();
  const contentType: TranslationContentType = req.contentType || "general";
  const targetLanguage = req.targetLanguage;
  const detected =
    !req.sourceLanguage || req.sourceLanguage === "auto"
      ? detectTextLanguage(req.sourceText).language
      : req.sourceLanguage;

  const coordStr = req.coordinate
    ? `${req.coordinate.kanda}.${req.coordinate.sarga}.${req.coordinate.shloka}`
    : undefined;
  const sourceHash = computeTextSourceHash(req.sourceText);
  const cacheKey = buildUniversalCacheKey({
    sourceHash,
    sourceLanguage: detected,
    targetLanguage,
    contentType,
    coordinate: coordStr,
  });

  if (!req.bypassCache) {
    const cached = getUniversalCachedTranslation<UniversalTranslationResponse>(cacheKey);
    if (cached) {
      return { ...cached, fromCache: true, latencyMs: Date.now() - start };
    }
  }

  // 1. Same-language passthrough
  if (detected === targetLanguage) {
    const res: UniversalTranslationResponse = {
      translatedText: req.sourceText,
      sourceLanguage: detected,
      targetLanguage,
      contentType,
      status: "APPROVED",
      availableWordMeanings: [],
      unresolvedTerms: [],
      confidence: 1,
      qualityNote: "Source text is already in the selected target language.",
      engineVersion: UNIVERSAL_ENGINE_VERSION,
      fromCache: false,
      latencyMs: Date.now() - start,
    };
    setUniversalCachedTranslation({
      key: cacheKey,
      sourceHash,
      sourceLanguage: detected,
      targetLanguage,
      contentType,
      coordinate: coordStr,
      value: res,
    });
    return res;
  }

  // 2. Sanskrit Shloka translation (with or without coordinates)
  if (contentType === "shloka" || detected === "sa") {
    if (req.coordinate) {
      const out = await translateSingleShlokaOnDemand({
        kanda: req.coordinate.kanda,
        sarga: req.coordinate.sarga,
        shloka: req.coordinate.shloka,
        targetLang: targetLanguage,
        bypassCache: req.bypassCache,
      });
      if (out.ok && out.record) {
        const uStatus = mapHybridStatusToUniversal(out.record.status);
        const wordMeanings: UniversalWordMeaning[] = (out.record.nlpDetails?.resolvedWords || [])
          .map((w) => ({
            devanagari: w.devanagari,
            iast: w.iast,
            grammaticalRole: w.grammaticalRole,
            meaning:
              (targetLanguage === "te" ? w.teluguMeaning : w.englishMeaning) ||
              w.englishMeaning,
          }))
          .filter((w) => Boolean(w.meaning));

        const res: UniversalTranslationResponse = {
          translatedText: out.record.translationText,
          sourceLanguage: "sa",
          targetLanguage,
          contentType: "shloka",
          status: uStatus,
          availableWordMeanings: wordMeanings,
          unresolvedTerms: out.record.nlpDetails?.unresolvedWords || [],
          confidence:
            uStatus === "APPROVED"
              ? 1
              : uStatus === "GENERATED"
                ? 0.85
                : uStatus === "PENDING_REVIEW"
                  ? 0.75
                  : (out.record.nlpDetails?.coveragePercent || 0) / 100,
          qualityNote: out.record.reviewInfo.note,
          engineVersion: UNIVERSAL_ENGINE_VERSION,
          fromCache: out.fromCache,
          latencyMs: Date.now() - start,
        };
        setUniversalCachedTranslation({
          key: cacheKey,
          sourceHash,
          sourceLanguage: "sa",
          targetLanguage,
          contentType: "shloka",
          coordinate: coordStr,
          value: res,
        });
        return res;
      }
    }

    // Raw Sanskrit without coordinate
    const nlp = translateSanskritOfflineNlp(req.sourceText, targetLanguage);
    const uStatus = mapHybridStatusToUniversal(nlp.status);
    const res: UniversalTranslationResponse = {
      translatedText:
        nlp.status === "unavailable"
          ? targetLanguage === "te"
            ? "స్థానిక సంస్కృత నిఘంటువులో ఈ శ్లోక పదాలకు అనువాదం అందుబాటులో లేదు."
            : "Local Sanskrit lexicon coverage is insufficient to translate this shloka."
          : nlp.translationText,
      sourceLanguage: "sa",
      targetLanguage,
      contentType: "shloka",
      status: uStatus,
      availableWordMeanings: nlp.resolvedWords.map((w) => ({
        devanagari: w.devanagari,
        iast: w.iast,
        grammaticalRole: w.grammaticalRole,
        meaning:
          (targetLanguage === "te" ? w.teluguMeaning : w.englishMeaning) || w.englishMeaning,
      })),
      unresolvedTerms: nlp.unresolvedWords,
      confidence: uStatus === "GENERATED" ? 0.85 : nlp.coveragePercent / 100,
      qualityNote: `Local Sanskrit NLP (${nlp.coveragePercent}% coverage).`,
      engineVersion: UNIVERSAL_ENGINE_VERSION,
      fromCache: false,
      latencyMs: Date.now() - start,
    };
    setUniversalCachedTranslation({
      key: cacheKey,
      sourceHash,
      sourceLanguage: "sa",
      targetLanguage,
      contentType: "shloka",
      value: res,
    });
    return res;
  }

  // 3. English <-> Telugu local parallel corpus lookup (stories, explanations, life lessons, answers)
  const index = getParallelTextIndex();
  const norm = normalizeKey(req.sourceText);
  const directHit =
    detected === "en" && targetLanguage === "te"
      ? index.enToTe.get(norm)
      : detected === "te" && targetLanguage === "en"
        ? index.teToEn.get(norm)
        : undefined;

  if (directHit) {
    const res: UniversalTranslationResponse = {
      translatedText: directHit.text,
      sourceLanguage: detected,
      targetLanguage,
      contentType,
      status: directHit.status,
      availableWordMeanings: [],
      unresolvedTerms: [],
      confidence: directHit.status === "APPROVED" ? 1 : 0.8,
      qualityNote: "Exact match from verified local Ramayana translation dataset.",
      engineVersion: UNIVERSAL_ENGINE_VERSION,
      fromCache: false,
      latencyMs: Date.now() - start,
    };
    setUniversalCachedTranslation({
      key: cacheKey,
      sourceHash,
      sourceLanguage: detected,
      targetLanguage,
      contentType,
      coordinate: coordStr,
      value: res,
    });
    return res;
  }

  // 4. Honest UNAVAILABLE when no local neural model or parallel match exists
  const unavailableMsg =
    targetLanguage === "te"
      ? "ఈ పాఠ్యానికి స్థానిక తెలుగు అనువాదం అందుబాటులో లేదు."
      : "Local English translation is not available for this text.";

  const res: UniversalTranslationResponse = {
    translatedText: unavailableMsg,
    sourceLanguage: detected,
    targetLanguage,
    contentType,
    status: "UNAVAILABLE",
    availableWordMeanings: [],
    unresolvedTerms: req.sourceText.trim() ? [req.sourceText.trim().slice(0, 120)] : [],
    confidence: 0,
    qualityNote:
      "No local NMT model or verified parallel translation exists for this unseen prose; refusing to fabricate.",
    engineVersion: UNIVERSAL_ENGINE_VERSION,
    fromCache: false,
    latencyMs: Date.now() - start,
  };
  setUniversalCachedTranslation({
    key: cacheKey,
    sourceHash,
    sourceLanguage: detected,
    targetLanguage,
    contentType,
    coordinate: coordStr,
    value: res,
  });
  return res;
}
