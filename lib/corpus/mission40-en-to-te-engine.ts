export type Mission40QualityStatus =
  | "EXACT_MEANING"
  | "HIGH_CONFIDENCE"
  | "NEEDS_REVIEW"
  | "PARTIAL"
  | "AMBIGUOUS"
  | "UNAVAILABLE";

export interface EnglishSemanticAnalysis {
  sentenceCount: number;
  wordCount: number;
  characters: string[];
  hasNegation: boolean;
  tense: "PAST" | "PRESENT" | "FUTURE" | "IMPERATIVE" | "MIXED";
  pronouns: string[];
  hasConditionalOrCause: boolean;
  hasComparison: boolean;
  propositions: string[];
}

export interface Mission40ConversionResult {
  coordinate: string;
  englishExplanation: string;
  teluguMeaning: string | null;
  status: Mission40QualityStatus;
  semanticCompleteness: number;
  teluguNaturalness: number;
  grammarQuality: number;
  vocabularyCoverage: number;
  namePreservation: number;
  sourceReliability: number;
  provenance: string | null;
  humanVerified: false;
  analysis: EnglishSemanticAnalysis;
}

const KNOWN_CHARACTERS = [
  "Rama",
  "Sita",
  "Lakshmana",
  "Hanuman",
  "Ravana",
  "Dasharatha",
  "Bharata",
  "Shatrughna",
  "Kaikeyi",
  "Kausalya",
  "Sumitra",
  "Sugriva",
  "Vali",
  "Vibhishana",
  "Jambavan",
  "Vishwamitra",
  "Vasishtha",
  "Narada",
  "Valmiki",
  "Indrajit",
  "Kumbhakarna",
  "Jatayu",
  "Maricha",
  "Shurpanakha",
  "Angada",
  "Tara",
  "Mandodari",
  "Janaka",
  "Guha",
  "Shabari",
  "Ikshvaku",
];

const PRONOUN_LIST = ["he", "she", "they", "his", "her", "their", "him", "them", "who", "whom", "which"];

export function analyzeEnglishExplanation(englishExplanation: string): EnglishSemanticAnalysis {
  const text = (englishExplanation || "").trim();
  const propositions = text
    .split(/(?<=[.!?])\s+|,\s+(?=(?:who|which|while|when|because|and\s+(?:he|she|they))\b)/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const words = text.split(/\s+/).filter(Boolean);
  const characters = KNOWN_CHARACTERS.filter((c) => new RegExp(`\\b${c}\\b`, "i").test(text));
  const hasNegation = /\b(not|never|no|none|neither|nor|without|cannot|unable)\b/i.test(text);
  const pronouns = PRONOUN_LIST.filter((p) => new RegExp(`\\b${p}\\b`, "i").test(text));
  const hasConditionalOrCause = /\b(if|unless|because|since|therefore|thus|so that)\b/i.test(text);
  const hasComparison = /\b(like|as|similar to|equal to|resembling|surpassing)\b/i.test(text);

  let tense: EnglishSemanticAnalysis["tense"] = "PAST";
  if (/\b(will|shall)\b/i.test(text)) tense = "FUTURE";
  else if (/\b(is|are|has|have|speaks|says)\b/i.test(text) && !/\b(was|were|had|said|spoke)\b/i.test(text)) {
    tense = "PRESENT";
  }

  return {
    sentenceCount: text ? text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length : 0,
    wordCount: words.length,
    characters,
    hasNegation,
    tense,
    pronouns,
    hasConditionalOrCause,
    hasComparison,
    propositions,
  };
}

export function normalizeEnglishKey(text: string): string {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function englishTokenJaccard(aNorm: string, bNorm: string): number {
  const aSet = new Set(aNorm.split(" ").filter((w) => w.length >= 3));
  const bSet = new Set(bNorm.split(" ").filter((w) => w.length >= 3));
  if (aSet.size === 0 || bSet.size === 0) return 0;
  let inter = 0;
  for (const w of Array.from(aSet)) {
    if (bSet.has(w)) inter++;
  }
  const union = aSet.size + bSet.size - inter;
  return union > 0 ? inter / union : 0;
}

export function convertEnglishExplanationMultiPass(params: {
  coordinate: string;
  englishExplanation: string;
  exactParallelMap: Map<string, { te: string; provenance: string; isExact: boolean }>;
  kbEntries: Array<{ enNorm: string; te: string; characters: string[]; hasNegation: boolean; provenance: string }>;
}): Mission40ConversionResult {
  const analysis = analyzeEnglishExplanation(params.englishExplanation);
  const enNorm = normalizeEnglishKey(params.englishExplanation);

  // Pass 2 & 3: Exact parallel lookup
  const exactHit = params.exactParallelMap.get(enNorm);
  if (exactHit) {
    return {
      coordinate: params.coordinate,
      englishExplanation: params.englishExplanation,
      teluguMeaning: exactHit.te,
      status: exactHit.isExact ? "EXACT_MEANING" : "HIGH_CONFIDENCE",
      semanticCompleteness: 0.96,
      teluguNaturalness: 0.94,
      grammarQuality: 0.94,
      vocabularyCoverage: 1.0,
      namePreservation: 1.0,
      sourceReliability: 0.95,
      provenance: exactHit.provenance,
      humanVerified: false,
      analysis,
    };
  }

  // Pass 2 & 3: High-similarity aligned parallel lookup (>= 0.85 Jaccard + same character & negation polarity)
  let bestSim = 0;
  let bestEntry: (typeof params.kbEntries)[number] | null = null;
  for (const entry of params.kbEntries) {
    if (entry.hasNegation !== analysis.hasNegation) continue;
    if (analysis.characters.length > 0 && !analysis.characters.every((c) => entry.characters.includes(c))) {
      continue;
    }
    const sim = englishTokenJaccard(enNorm, entry.enNorm);
    if (sim >= 0.85 && sim > bestSim) {
      bestSim = sim;
      bestEntry = entry;
    }
  }

  if (bestEntry) {
    return {
      coordinate: params.coordinate,
      englishExplanation: params.englishExplanation,
      teluguMeaning: bestEntry.te,
      status: bestSim >= 0.92 ? "HIGH_CONFIDENCE" : "NEEDS_REVIEW",
      semanticCompleteness: Number(bestSim.toFixed(3)),
      teluguNaturalness: 0.88,
      grammarQuality: 0.88,
      vocabularyCoverage: Number(bestSim.toFixed(3)),
      namePreservation: 1.0,
      sourceReliability: 0.82,
      provenance: bestEntry.provenance,
      humanVerified: false,
      analysis,
    };
  }

  // Pass 7: Honest UNAVAILABLE when no local NMT/LLM engine or aligned English-Telugu prose match exists
  return {
    coordinate: params.coordinate,
    englishExplanation: params.englishExplanation,
    teluguMeaning: null,
    status: "UNAVAILABLE",
    semanticCompleteness: 0,
    teluguNaturalness: 0,
    grammarQuality: 0,
    vocabularyCoverage: 0,
    namePreservation: 0,
    sourceReliability: 0,
    provenance: null,
    humanVerified: false,
    analysis,
  };
}
