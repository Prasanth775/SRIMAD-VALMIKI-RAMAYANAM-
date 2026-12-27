import {
  analyzeCharacterLayer2,
  analyzeEnglishLayer1,
  analyzeSanskritLayer4,
  areCharactersRelated,
  englishTokenJaccard,
  FEMALE_CHARACTERS,
  polishTeluguNaturalness,
  type HybridCandidate,
  type Layer1EnglishAnalysis,
  type Layer2CharacterAnalysis,
  type Layer4SanskritAnalysis,
  type Mission47ConfidenceScores,
  type Mission47MatchCategory,
} from "./mission48-hybrid-translator";
import { computeDynamicConfidence } from "./mission47-hybrid-translator";
import { scoreTeluguMeaningQuality } from "./mission43-en-to-te-intelligence";

export interface TripleEngineCandidate extends HybridCandidate {
  engineSource: "ENGINE_1_ENGLISH" | "ENGINE_2_SANSKRIT" | "ENGINE_3_NARRATIVE";
  provenanceCluster: string;
}

export interface Mission49FusionResult {
  accepted: boolean;
  chosen: TripleEngineCandidate | null;
  confidence: Mission47ConfidenceScores | null;
  fusedScore: number;
  independentClusters: number;
  rejectedReasons: string[];
  decisionReason: string;
}

// Engine Two: Sanskrit Token & Stem Similarity (Jaccard over normalized Sanskrit Devanagari tokens)
export function sanskritTokenSimilarity(skA: string, skB: string): number {
  const toksA = new Set((skA || "").split(/\s+/).filter((w) => w.length >= 2));
  const toksB = new Set((skB || "").split(/\s+/).filter((w) => w.length >= 2));
  if (toksA.size === 0 || toksB.size === 0) return 0;
  let inter = 0;
  for (const t of Array.from(toksA)) if (toksB.has(t)) inter++;
  const union = toksA.size + toksB.size - inter;
  return union === 0 ? 0 : inter / union;
}

// Engine Four: Central Telugu Fusion Engine (with provenance deduplication & contradiction penalties)
export function runEngineFourTeluguFusion(
  candidates: TripleEngineCandidate[],
  l1: Layer1EnglishAnalysis,
  l2: Layer2CharacterAnalysis,
  l4: Layer4SanskritAnalysis
): Mission49FusionResult {
  if (candidates.length === 0) {
    return {
      accepted: false,
      chosen: null,
      confidence: null,
      fusedScore: 0,
      independentClusters: 0,
      rejectedReasons: ["No candidates produced by Engines 1-3."],
      decisionReason: "Remain PENDING: insufficient multi-engine evidence.",
    };
  }

  const rejectedReasons: string[] = [];
  const deduped = new Map<string, TripleEngineCandidate>();

  for (const c of candidates) {
    const key = `${c.matchCategory}:${c.sourceCoordinates.join(",")}`;
    const prev = deduped.get(key);
    if (!prev || c.englishSim > prev.englishSim) {
      deduped.set(key, c);
    }
  }

  const tierWeight: Record<Exclude<Mission47MatchCategory, "PENDING">, number> = {
    EXACT: 1.0,
    SEMANTIC: 0.92,
    STRONG_PARTIAL: 0.82,
    THEMATIC: 0.7,
    PARTIAL: 0.62,
  };

  const valid: Array<{ cand: TripleEngineCandidate; conf: Mission47ConfidenceScores; rankScore: number }> = [];
  const distinctClusters = new Set<string>();

  for (const cand of Array.from(deduped.values())) {
    if (!cand.negationMatch) {
      rejectedReasons.push(`${cand.engineSource}(${cand.sourceCoordinates[0]}): negation contradiction`);
      continue;
    }
    if (cand.charConflict && !cand.incidentMatch) {
      rejectedReasons.push(`${cand.engineSource}(${cand.sourceCoordinates[0]}): character mismatch`);
      continue;
    }
    if (cand.sanskritConflict && cand.matchCategory !== "THEMATIC") {
      rejectedReasons.push(`${cand.engineSource}(${cand.sourceCoordinates[0]}): Sanskrit character contradiction`);
      continue;
    }

    const teQual = scoreTeluguMeaningQuality(l1.cleanedEnglish, cand.teluguMeaning, cand.matchCategory, cand.sourceVerified);
    if (teQual.overallConfidence === 0) {
      rejectedReasons.push(`${cand.engineSource}(${cand.sourceCoordinates[0]}): invalid Telugu output`);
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

    let penalty = 0;
    if (cand.charConflict) penalty += 0.22;
    if (cand.sanskritConflict) penalty += 0.12;

    const rankScore = Number((tierWeight[cand.matchCategory] * 0.45 + conf.overall * 0.55 - penalty).toFixed(4));
    if (rankScore >= 0.46 && conf.overall >= 0.5) {
      distinctClusters.add(cand.provenanceCluster);
      valid.push({ cand, conf, rankScore });
    } else {
      rejectedReasons.push(`${cand.engineSource}(${cand.sourceCoordinates[0]}): below fusion threshold (rank=${rankScore}, conf=${conf.overall})`);
    }
  }

  if (valid.length === 0) {
    return {
      accepted: false,
      chosen: null,
      confidence: null,
      fusedScore: 0,
      independentClusters: 0,
      rejectedReasons,
      decisionReason: "All candidates rejected by quality/contradiction checks.",
    };
  }

  valid.sort((a, b) => b.rankScore - a.rankScore);
  const top = valid[0];
  return {
    accepted: true,
    chosen: top.cand,
    confidence: top.conf,
    fusedScore: top.rankScore,
    independentClusters: distinctClusters.size,
    rejectedReasons,
    decisionReason: `Fusion accepted ${top.cand.matchCategory} from ${top.cand.engineSource} (rank=${top.rankScore}, conf=${top.conf.overall}, clusters=${distinctClusters.size}; ${top.cand.explanation}).`,
  };
}

export {
  analyzeCharacterLayer2,
  analyzeEnglishLayer1,
  analyzeSanskritLayer4,
  areCharactersRelated,
  englishTokenJaccard,
  FEMALE_CHARACTERS,
  polishTeluguNaturalness,
  type Layer1EnglishAnalysis,
  type Layer2CharacterAnalysis,
  type Layer4SanskritAnalysis,
  type Mission47ConfidenceScores,
  type Mission47MatchCategory,
};
