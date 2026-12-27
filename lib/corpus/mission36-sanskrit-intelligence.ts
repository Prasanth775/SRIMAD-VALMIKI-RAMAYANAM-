import { analyzeMorphology, getDynamicTeluguLexicon } from "../offline-telugu-semantic-engine/morphology-analyzer";
import { analyzeSandhi } from "../offline-telugu-semantic-engine/sandhi-analyzer";
import { analyzeSamasa } from "../offline-telugu-semantic-engine/samasa-analyzer";

export interface DeepMorphTokenAnalysis {
  surface: string;
  normalized: string;
  sandhiParts: string[];
  samasaType: string | null;
  samasaParts: string[];
  pos: string;
  vibhakti: number | null;
  number: string | null;
  gender: string | null;
  dhatuOrStem: string | null;
  negation: boolean;
  teluguGloss: string | null;
  englishGloss: string | null;
  confidence: number;
  alternatives: Array<{ pos: string; vibhakti: number | null; confidence: number }>;
}

export interface DeepSanskritAnalysis {
  tokens: DeepMorphTokenAnalysis[];
  stemSet: string[];
  hasNegation: boolean;
  sandhiSplitCount: number;
  samasaCount: number;
  groundedTeluguTokens: number;
  totalTokens: number;
  lexicalCoverageRatio: number;
}

export interface IndependentQualityScores {
  sanskritCorrespondence: number;
  teluguSourceReliability: number;
  semanticRelevance: number;
  narrativeConsistency: number;
  completeness: number;
  teluguLinguisticQuality: number;
}

const NEGATION_TOKENS = new Set(["न", "मा", "नहि", "नो", "नैव", "नास्ति"]);

export function tokenizeSanskritForDeepAnalysis(shlokaText: string): string[] {
  return (shlokaText || "")
    .normalize("NFC")
    .replace(/[।॥0-9०-९.,;:!?'"()\[\]\-]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0 && /[\u0900-\u097F]/.test(t));
}

export function analyzeSanskritDeeply(shlokaText: string): DeepSanskritAnalysis {
  const rawTokens = tokenizeSanskritForDeepAnalysis(shlokaText);
  const dynamicTeLex = getDynamicTeluguLexicon();
  const tokens: DeepMorphTokenAnalysis[] = [];
  const stems = new Set<string>();

  let hasNegation = false;
  let sandhiSplitCount = 0;
  let samasaCount = 0;
  let groundedTeluguTokens = 0;

  for (const surface of rawTokens) {
    const sandhi = analyzeSandhi(surface);
    const parts = sandhi.parts && sandhi.parts.length > 1 ? sandhi.parts : [surface];
    if (parts.length > 1) sandhiSplitCount++;

    const samasa = analyzeSamasa(surface);
    const isSamasa = Boolean(samasa.isCompound && samasa.components && samasa.components.length > 1);
    if (isSamasa) samasaCount++;

    const analyzed = analyzeMorphology(surface, sandhi.parts?.[0] || surface);
    const morphList = Array.isArray(analyzed.morph) ? analyzed.morph : [];
    const mf = morphList[0];
    const teGloss = analyzed.teMeaning || mf?.teMeaning || dynamicTeLex.get(surface) || null;
    if (teGloss) groundedTeluguTokens++;

    const isNeg = NEGATION_TOKENS.has(surface) || parts.some((p) => NEGATION_TOKENS.has(p));
    if (isNeg) hasNegation = true;

    const stem = mf?.stem || parts[0] || surface;
    stems.add(stem);
    for (const p of parts) stems.add(p);

    const alternatives: DeepMorphTokenAnalysis["alternatives"] = morphList.map((m) => ({
      pos: m.pos || "noun",
      vibhakti: m.vibhakti ?? null,
      confidence: m.confidence || 0.7,
    }));

    tokens.push({
      surface,
      normalized: stem,
      sandhiParts: parts,
      samasaType: isSamasa ? samasa.samasaType || "compound" : null,
      samasaParts: isSamasa ? samasa.components || [] : [],
      pos: mf?.pos || "unknown",
      vibhakti: mf?.vibhakti || null,
      number: mf?.number || null,
      gender: mf?.gender || null,
      dhatuOrStem: mf?.dhatu || mf?.stem || null,
      negation: isNeg,
      teluguGloss: teGloss,
      englishGloss: mf?.enMeaning || null,
      confidence: mf?.confidence || (teGloss ? 0.8 : 0.35),
      alternatives,
    });
  }

  return {
    tokens,
    stemSet: Array.from(stems),
    hasNegation,
    sandhiSplitCount,
    samasaCount,
    groundedTeluguTokens,
    totalTokens: rawTokens.length,
    lexicalCoverageRatio:
      rawTokens.length > 0 ? Number((groundedTeluguTokens / rawTokens.length).toFixed(3)) : 0,
  };
}

export function computeIndependentQualityScores(rec: {
  matchType: string;
  teluguMeaning: string;
  englishExplanation: string;
  sourceSanskritCorrespondence: boolean;
  humanVerified?: boolean;
  partialCoverageNote?: string | null;
}): IndependentQualityScores {
  const te = (rec.teluguMeaning || "").trim();
  const hasTeScript = /[\u0C00-\u0C7F]/.test(te);
  const notFallback = te !== (rec.englishExplanation || "").trim();

  const sanskritCorrespondence = rec.sourceSanskritCorrespondence ? 0.95 : 0.45;
  const teluguSourceReliability = rec.humanVerified
    ? 0.98
    : rec.matchType === "EXACT"
      ? 0.9
      : rec.matchType === "SEMANTIC"
        ? 0.85
        : rec.matchType === "THEMATIC"
          ? 0.78
          : rec.matchType === "STRONG_PARTIAL"
            ? 0.65
            : 0.5;
  const semanticRelevance =
    rec.matchType === "EXACT" || rec.matchType === "SEMANTIC"
      ? 0.92
      : rec.matchType === "THEMATIC"
        ? 0.8
        : 0.62;
  const narrativeConsistency = rec.sourceSanskritCorrespondence ? 0.88 : 0.7;
  const completeness =
    rec.matchType === "EXACT" || rec.matchType === "SEMANTIC"
      ? 0.95
      : rec.matchType === "THEMATIC"
        ? 0.82
        : rec.matchType === "STRONG_PARTIAL"
          ? 0.65
          : 0.45;
  const teluguLinguisticQuality =
    hasTeScript && notFallback && te.length >= 40
      ? 0.9
      : hasTeScript && notFallback && te.length >= 25
        ? 0.75
        : 0.3;

  return {
    sanskritCorrespondence,
    teluguSourceReliability,
    semanticRelevance,
    narrativeConsistency,
    completeness,
    teluguLinguisticQuality,
  };
}
