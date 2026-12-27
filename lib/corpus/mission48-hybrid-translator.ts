import {
  analyzeCharacterLayer2,
  analyzeEnglishLayer1,
  analyzeSanskritLayer4,
  computeDynamicConfidence,
  deduplicateTeluguSentences,
  englishTokenJaccard,
  FEMALE_CHARACTERS,
  type Layer1EnglishAnalysis,
  type Layer2CharacterAnalysis,
  type Layer4SanskritAnalysis,
  type Mission47ConfidenceScores,
  type Mission47MatchCategory,
} from "./mission47-hybrid-translator";
import { scoreTeluguMeaningQuality } from "./mission43-en-to-te-intelligence";

export type Mission48EngineId =
  | "ENGINE_A_ENGLISH_SEMANTIC"
  | "ENGINE_B_SANSKRIT_SUPPORT"
  | "ENGINE_C_CHARACTER_GRAPH"
  | "ENGINE_D_INCIDENT_RECONSTRUCTION"
  | "ENGINE_E_TELUGU_TM"
  | "ENGINE_F_CONTEXTUAL_THEMATIC";

export interface HybridCandidate {
  engine: Mission48EngineId;
  matchCategory: Exclude<Mission47MatchCategory, "PENDING">;
  teluguMeaning: string;
  sourceCoordinates: string[];
  englishSim: number;
  propositionCoverage: number;
  charOverlap: boolean;
  charConflict: boolean;
  incidentMatch: boolean;
  actionOverlap: boolean;
  negationMatch: boolean;
  sanskritCharMatch: boolean;
  sanskritConflict: boolean;
  sourceVerified: boolean;
  explanation: string;
}

export interface FusedDecision {
  accepted: boolean;
  chosen: HybridCandidate | null;
  confidence: Mission47ConfidenceScores | null;
  fusedScore: number;
  rejectedReasons: string[];
  decisionReason: string;
}

// Engine C: Character Relationship Graph (canonical family & alliance edges)
export const CHARACTER_RELATIONSHIPS: Record<string, string[]> = {
  Rama: ["Sita", "Lakshmana", "Dasharatha", "Kausalya", "Bharata", "Shatrughna", "Hanuman", "Sugriva", "Vibhishana", "Vishwamitra", "Vasishtha", "Guha"],
  Sita: ["Rama", "Lakshmana", "Janaka", "Hanuman", "Ravana", "Trijata"],
  Lakshmana: ["Rama", "Sita", "Sumitra", "Dasharatha", "Bharata", "Indrajit"],
  Hanuman: ["Rama", "Sita", "Sugriva", "Angada", "Jambavan", "Ravana"],
  Ravana: ["Indrajit", "Kumbhakarna", "Vibhishana", "Mandodari", "Shurpanakha", "Maricha", "Sita", "Rama"],
  Dasharatha: ["Rama", "Bharata", "Lakshmana", "Shatrughna", "Kausalya", "Kaikeyi", "Sumitra", "Vasishtha"],
  Bharata: ["Rama", "Dasharatha", "Kaikeyi", "Shatrughna", "Lakshmana"],
  Sugriva: ["Rama", "Hanuman", "Vali", "Angada", "Tara"],
  Vali: ["Sugriva", "Tara", "Angada", "Rama"],
  Vibhishana: ["Rama", "Ravana", "Kumbhakarna", "Hanuman"],
};

export function areCharactersRelated(charsA: string[], charsB: string[]): boolean {
  for (const a of charsA) {
    if (charsB.includes(a)) return true;
    const rels = CHARACTER_RELATIONSHIPS[a] || [];
    if (charsB.some((b) => rels.includes(b))) return true;
  }
  return false;
}

// Section 5: Advanced Telugu Naturalness & Cleanup Engine
export function polishTeluguNaturalness(sentences: string[]): string {
  const deduped = deduplicateTeluguSentences(sentences);
  if (!deduped) return "";
  return deduped
    .replace(/\s+([.।!?])/g, "$1")
    .replace(/\.{2,}/g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// Section 3: Multi-Engine Candidate Fusion with Contradiction Penalties
export function fuseHybridCandidates(
  candidates: HybridCandidate[],
  l1: Layer1EnglishAnalysis,
  l2: Layer2CharacterAnalysis,
  l4: Layer4SanskritAnalysis
): FusedDecision {
  if (candidates.length === 0) {
    return {
      accepted: false,
      chosen: null,
      confidence: null,
      fusedScore: 0,
      rejectedReasons: ["No candidate retrieved by Engines A-F."],
      decisionReason: "Remain PENDING: insufficient multi-engine evidence.",
    };
  }

  const rejectedReasons: string[] = [];
  const scored: Array<{ cand: HybridCandidate; conf: Mission47ConfidenceScores; rankScore: number }> = [];

  // Priority weight by category: EXACT > SEMANTIC > STRONG_PARTIAL > THEMATIC > PARTIAL
  const tierWeight: Record<Exclude<Mission47MatchCategory, "PENDING">, number> = {
    EXACT: 1.0,
    SEMANTIC: 0.92,
    STRONG_PARTIAL: 0.82,
    THEMATIC: 0.7,
    PARTIAL: 0.62,
  };

  for (const cand of candidates) {
    if (!cand.negationMatch) {
      rejectedReasons.push(`${cand.engine}(${cand.sourceCoordinates[0]}): negation polarity mismatch`);
      continue;
    }
    if (cand.charConflict && !cand.incidentMatch) {
      rejectedReasons.push(`${cand.engine}(${cand.sourceCoordinates[0]}): primary character conflict`);
      continue;
    }
    if (cand.sanskritConflict && cand.matchCategory !== "THEMATIC") {
      rejectedReasons.push(`${cand.engine}(${cand.sourceCoordinates[0]}): Sanskrit character contradiction`);
      continue;
    }
    const teQual = scoreTeluguMeaningQuality(l1.cleanedEnglish, cand.teluguMeaning, cand.matchCategory, cand.sourceVerified);
    if (teQual.overallConfidence === 0) {
      rejectedReasons.push(`${cand.engine}(${cand.sourceCoordinates[0]}): invalid or empty Telugu output`);
      continue;
    }

    const conf = computeDynamicConfidence({
      englishSim: cand.englishSim,
      propositionCoverage: cand.propositionCoverage,
      charOverlap: cand.charOverlap,
      charConflict: cand.charConflict,
      incidentMatch: cand.incidentMatch,
      actionOverlap: cand.actionOverlap,
      negationMatch: cand.negationMatch,
      sanskritCharMatch: cand.sanskritCharMatch,
      sanskritConflict: cand.sanskritConflict,
      teluguMeaning: cand.teluguMeaning,
      matchCategory: cand.matchCategory,
      sourceVerified: cand.sourceVerified,
    });

    // Contradiction penalty if character/Sanskrit conflict exists even in thematic
    let penalty = 0;
    if (cand.charConflict) penalty += 0.2;
    if (cand.sanskritConflict) penalty += 0.1;

    const rankScore = Number((tierWeight[cand.matchCategory] * 0.45 + conf.overall * 0.55 - penalty).toFixed(4));
    if (rankScore >= 0.48 && conf.overall >= 0.52) {
      scored.push({ cand, conf, rankScore });
    } else {
      rejectedReasons.push(`${cand.engine}(${cand.sourceCoordinates[0]}): below fusion threshold (rank=${rankScore}, conf=${conf.overall})`);
    }
  }

  if (scored.length === 0) {
    return {
      accepted: false,
      chosen: null,
      confidence: null,
      fusedScore: 0,
      rejectedReasons,
      decisionReason: "All candidates rejected by contradiction or confidence checks.",
    };
  }

  scored.sort((a, b) => b.rankScore - a.rankScore);
  const top = scored[0];
  return {
    accepted: true,
    chosen: top.cand,
    confidence: top.conf,
    fusedScore: top.rankScore,
    rejectedReasons,
    decisionReason: `Accepted ${top.cand.matchCategory} from ${top.cand.engine} (rank=${top.rankScore}, conf=${top.conf.overall}; ${top.cand.explanation}).`,
  };
}

export {
  analyzeCharacterLayer2,
  analyzeEnglishLayer1,
  analyzeSanskritLayer4,
  deduplicateTeluguSentences,
  englishTokenJaccard,
  FEMALE_CHARACTERS,
  type Layer1EnglishAnalysis,
  type Layer2CharacterAnalysis,
  type Layer4SanskritAnalysis,
  type Mission47ConfidenceScores,
  type Mission47MatchCategory,
};
