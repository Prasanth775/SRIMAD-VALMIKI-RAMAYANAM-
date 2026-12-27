import {
  analyzeEnglishExplanation,
  englishTokenJaccard,
  normalizeEnglishKey,
  type EnglishSemanticAnalysis,
} from "./mission40-en-to-te-engine";

export type Mission43Status =
  | "VALID_COMPLETE"
  | "HIGH_CONFIDENCE"
  | "NEEDS_LINGUISTIC_REVIEW"
  | "PARTIAL"
  | "AMBIGUOUS"
  | "UNSUPPORTED"
  | "UNAVAILABLE";

export interface DeepEnglishParse extends EnglishSemanticAnalysis {
  voice: "PASSIVE" | "ACTIVE";
  speechType: "DIRECT_SPEECH" | "INDIRECT_SPEECH" | "NARRATIVE";
  hasRelativeClause: boolean;
  subjectHint: string | null;
  verbHint: string | null;
}

export interface Mission43QualityMetrics {
  semanticCompleteness: number;
  teluguNaturalness: number;
  grammarScore: number;
  vocabularyConfidence: number;
  propositionCoverage: number;
  sourceReliability: number;
  overallConfidence: number;
}

export function parseEnglishPropositionsDeeply(englishExplanation: string): DeepEnglishParse {
  const base = analyzeEnglishExplanation(englishExplanation);
  const text = (englishExplanation || "").trim();

  const isPassive = /\b(was|were|is|are|been)\s+[a-z]+(?:ed|en)\b/i.test(text);
  const hasQuotes = /["“”']/.test(text);
  const hasIndirect = /\b(said that|asked whether|asked who|told him|replied that)\b/i.test(text);
  const speechType: DeepEnglishParse["speechType"] = hasQuotes
    ? "DIRECT_SPEECH"
    : hasIndirect
      ? "INDIRECT_SPEECH"
      : "NARRATIVE";
  const hasRelativeClause = /\b(who|whom|whose|which|that)\b/i.test(text);

  const verbMatch = text.match(/\b([a-z]{3,}(?:ed|s|ing))\b/i);
  const subjectHint = base.characters[0] || (base.pronouns[0] ?? null);

  return {
    ...base,
    voice: isPassive ? "PASSIVE" : "ACTIVE",
    speechType,
    hasRelativeClause,
    subjectHint,
    verbHint: verbMatch ? verbMatch[1].toLowerCase() : null,
  };
}

export function scoreTeluguMeaningQuality(
  englishExplanation: string,
  teluguMeaning: string | null,
  matchTier: string,
  humanVerified: boolean
): Mission43QualityMetrics {
  const te = (teluguMeaning || "").trim();
  const en = (englishExplanation || "").trim();
  if (!te || !/[\u0C00-\u0C7F]/.test(te) || te === en) {
    return {
      semanticCompleteness: 0,
      teluguNaturalness: 0,
      grammarScore: 0,
      vocabularyConfidence: 0,
      propositionCoverage: 0,
      sourceReliability: 0,
      overallConfidence: 0,
    };
  }

  const hasMixedLatin = /[a-zA-Z]{4,}/.test(te);
  const endsWithPunct = /[.।!?]$/.test(te);
  const teNatural = (hasMixedLatin ? 0.65 : 0.92) * (endsWithPunct ? 1 : 0.92);
  const grammarScore = te.length >= 40 ? Number(teNatural.toFixed(3)) : 0.72;
  const semanticCompleteness =
    matchTier === "EXACT"
      ? 0.96
      : matchTier === "SEMANTIC"
        ? 0.9
        : matchTier === "THEMATIC"
          ? 0.75
          : 0.55;
  const propositionCoverage =
    matchTier === "EXACT" || matchTier === "SEMANTIC" ? 0.92 : matchTier === "THEMATIC" ? 0.72 : 0.5;
  const sourceReliability = humanVerified ? 0.98 : matchTier === "EXACT" ? 0.88 : 0.78;
  const vocabularyConfidence = matchTier === "EXACT" || matchTier === "SEMANTIC" ? 0.9 : 0.7;
  const overallConfidence = Number(
    (
      (semanticCompleteness +
        teNatural +
        grammarScore +
        vocabularyConfidence +
        propositionCoverage +
        sourceReliability) /
      6
    ).toFixed(3)
  );

  return {
    semanticCompleteness,
    teluguNaturalness: Number(teNatural.toFixed(3)),
    grammarScore,
    vocabularyConfidence,
    propositionCoverage,
    sourceReliability,
    overallConfidence,
  };
}

export function extractPhraseAlignmentModel(
  cleanPairs: Array<{ en: string; te: string; provenance: string }>
): {
  phraseCount: number;
  patterns: Array<{ enPhrase: string; teMeaning: string; frequency: number; confidence: number; provenance: string }>;
  statisticalModelFeasible: boolean;
  feasibilityReason: string;
} {
  const phraseFreq = new Map<string, { te: string; count: number; provenance: string }>();
  const seedPhrases: Array<[string, string]> = [
    ["rama", "శ్రీరాముడు"],
    ["sita", "సీతాదేవి"],
    ["lakshmana", "లక్ష్మణుడు"],
    ["hanuman", "హనుమంతుడు"],
    ["ravana", "రావణుడు"],
    ["dasharatha", "దశరథ మహారాజు"],
    ["bharata", "భరతుడు"],
    ["sugriva", "సుగ్రీవుడు"],
    ["vibhishana", "విభీషణుడు"],
    ["valmiki", "వాల్మీకి మహర్షి"],
    ["narada", "నారద మహర్షి"],
    ["vishwamitra", "విశ్వామిత్ర మహర్షి"],
    ["vasishtha", "వసిష్ఠ మహర్షి"],
    ["ikshvaku", "ఇక్ష్వాకు వంశం"],
    ["forest", "అరణ్యం"],
    ["kingdom", "రాజ్యం"],
    ["dharma", "ధర్మం"],
    ["truth", "సత్యం"],
    ["prowess", "పరాక్రమం"],
    ["sage", "మహర్షి"],
  ];

  for (const [enP, teP] of seedPhrases) {
    let count = 0;
    let firstProv = "local_corpus";
    for (const pair of cleanPairs) {
      if (pair.en.toLowerCase().includes(enP) && pair.te.includes(teP.slice(0, 4))) {
        count++;
        if (count === 1) firstProv = pair.provenance;
      }
    }
    if (count > 0) {
      phraseFreq.set(enP, { te: teP, count, provenance: firstProv });
    }
  }

  const patterns = Array.from(phraseFreq.entries())
    .map(([enPhrase, v]) => ({
      enPhrase,
      teMeaning: v.te,
      frequency: v.count,
      confidence: Number(Math.min(0.98, 0.75 + v.count * 0.01).toFixed(2)),
      provenance: v.provenance,
    }))
    .sort((a, b) => b.frequency - a.frequency);

  return {
    phraseCount: patterns.length,
    patterns,
    statisticalModelFeasible: false,
    feasibilityReason: `Clean aligned EN-TE training pool has ${cleanPairs.length} pairs, which is sufficient for exact/semantic translation memory and entity/phrase retrieval, but insufficient to train an open-vocabulary statistical SMT/NMT model for 11,584 unseen English explanations.`,
  };
}

export { analyzeEnglishExplanation, englishTokenJaccard, normalizeEnglishKey };
