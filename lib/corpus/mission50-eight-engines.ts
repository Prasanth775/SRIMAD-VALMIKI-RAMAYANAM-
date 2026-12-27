import {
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
} from "./mission48-hybrid-translator";
import { computeDynamicConfidence } from "./mission47-hybrid-translator";
import { scoreTeluguMeaningQuality } from "./mission43-en-to-te-intelligence";
import { sanskritTokenSimilarity } from "./mission49-triple-hybrid";

// ENGINE 1 — Advanced English Semantic Intelligence
export interface Engine1Output extends Layer1EnglishAnalysis {
  subject: string | null;
  predicate: string | null;
  objectHint: string | null;
  causeEffect: boolean;
  temporalHint: string | null;
}

export function runEngine1EnglishSemantic(rawEnglish: string): Engine1Output {
  const l1 = analyzeEnglishLayer1(rawEnglish);
  const text = l1.cleanedEnglish;
  const causeEffect = /\b(because|therefore|thus|since|so that|for that reason|consequently)\b/i.test(text);
  const temporalMatch = text.match(/\b(then|afterwards|meanwhile|previously|formerly|when|while)\b/i);
  const objMatch = text.match(/\b(?:to|unto|against|saw|killed|praised|asked|addressed)\s+([A-Z][a-z]+)\b/);
  return {
    ...l1,
    subject: l1.subjectHint,
    predicate: l1.verbHint,
    objectHint: objMatch ? objMatch[1] : null,
    causeEffect,
    temporalHint: temporalMatch ? temporalMatch[1].toLowerCase() : null,
  };
}

// ENGINE 2 — Deep Sanskrit Grammar Intelligence
export interface Engine2Output extends Layer4SanskritAnalysis {
  normalizedTokens: string[];
  hasImperative: boolean;
  vibhaktiClues: string[];
  lexiconHits: number;
  grammarConfidence: number;
}

export function runEngine2SanskritGrammar(
  rawSanskrit: string,
  normalizedSanskrit: string,
  sanskritTeluguVocab: Map<string, string>
): Engine2Output {
  const l4 = analyzeSanskritLayer4(rawSanskrit);
  const normalizedTokens = (normalizedSanskrit || "").split(/\s+/).filter((t) => t.length >= 2);
  const hasImperative = /(?:तु|हि|तम्|न्तु)(?:\s|$)/.test(rawSanskrit || "");
  const vibhaktiClues: string[] = [];
  if (normalizedTokens.some((t) => /(?:स्य|आयाः)$/.test(t))) vibhaktiClues.push("SHASHTHI_GENITIVE");
  if (normalizedTokens.some((t) => /(?:एन|एण|आभ्याम्|भिः)$/.test(t))) vibhaktiClues.push("TRITIYA_INSTRUMENTAL");
  if (normalizedTokens.some((t) => /(?:एषु|आसु|ईषु)$/.test(t))) vibhaktiClues.push("SAPTAMI_LOCATIVE");

  let lexiconHits = 0;
  for (const t of normalizedTokens) {
    if (sanskritTeluguVocab.has(t)) lexiconHits++;
  }
  const grammarConfidence =
    normalizedTokens.length > 0
      ? Number(Math.min(0.95, 0.4 + (lexiconHits / normalizedTokens.length) * 0.45 + (l4.characters.length > 0 ? 0.1 : 0)).toFixed(3))
      : 0;

  return {
    ...l4,
    normalizedTokens,
    hasImperative,
    vibhaktiClues,
    lexiconHits,
    grammarConfidence,
  };
}

// ENGINE 3 — Ramayana Narrative Intelligence
export interface Engine3Output extends Layer2CharacterAnalysis {
  kanda: number;
  sarga: number;
  shloka: number;
  locations: string[];
  weapons: string[];
  narrativeKey: string;
}

export function runEngine3Narrative(
  kanda: number,
  sarga: number,
  shloka: number,
  e1: Engine1Output,
  lastMale: string | undefined,
  lastFemale: string | undefined
): Engine3Output {
  const l2 = analyzeCharacterLayer2(e1, lastMale, lastFemale);
  return {
    ...l2,
    kanda,
    sarga,
    shloka,
    locations: e1.locations,
    weapons: e1.weapons,
    narrativeKey: `${kanda}.${sarga}`,
  };
}

// ENGINE 4 — Advanced Translation Memory Intelligence
export interface Engine4Candidate {
  engineId: "ENGINE_4_TM";
  provenanceDataset: string;
  matchCategory: Exclude<Mission47MatchCategory, "PENDING">;
  teluguMeaning: string;
  sourceCoordinates: string[];
  englishSim: number;
  sourceVerified: boolean;
  reason: string;
}

export function runEngine4TranslationMemory(
  e1: Engine1Output,
  exactEnMap: Map<string, { coordinate: string; te: string; matchType: string; verified: boolean; l1: Layer1EnglishAnalysis }>,
  semanticPool: Array<{ coordinate: string; te: string; matchType: string; verified: boolean; l1: Layer1EnglishAnalysis }>,
  tokenToPool: Map<string, number[]>
): Engine4Candidate | null {
  const exactHit = exactEnMap.get(e1.paraphraseKey);
  if (exactHit && exactHit.l1.hasNegation === e1.hasNegation) {
    const cat: Exclude<Mission47MatchCategory, "PENDING"> =
      exactHit.matchType === "EXACT" && e1.cleanedEnglish.toLowerCase() === exactHit.l1.cleanedEnglish.toLowerCase()
        ? "EXACT"
        : "SEMANTIC";
    return {
      engineId: "ENGINE_4_TM",
      provenanceDataset: `TM:${exactHit.coordinate}`,
      matchCategory: cat,
      teluguMeaning: exactHit.te,
      sourceCoordinates: [exactHit.coordinate],
      englishSim: 1.0,
      sourceVerified: exactHit.verified,
      reason: `Exact normalized English TM match with ${exactHit.coordinate}`,
    };
  }

  const hits = new Map<number, number>();
  for (const t of e1.contentTokens) {
    for (const idx of tokenToPool.get(t) || []) {
      hits.set(idx, (hits.get(idx) || 0) + 1);
    }
  }
  let bestSim = 0;
  let bestShared = 0;
  let bestCand: (typeof semanticPool)[number] | null = null;
  for (const [idx, sh] of Array.from(hits.entries())) {
    if (sh < 3) continue;
    const cand = semanticPool[idx];
    if (cand.l1.hasNegation !== e1.hasNegation) continue;
    const sim = englishTokenJaccard(e1.paraphraseKey, cand.l1.paraphraseKey);
    if (sim > bestSim) {
      bestSim = sim;
      bestShared = sh;
      bestCand = cand;
    }
  }
  if (!bestCand || bestSim < 0.3) return null;

  const cat: Exclude<Mission47MatchCategory, "PENDING"> =
    bestSim >= 0.68 && (bestCand.matchType === "EXACT" || bestCand.matchType === "SEMANTIC")
      ? "SEMANTIC"
      : bestSim >= 0.44 && bestShared >= 4
        ? "STRONG_PARTIAL"
        : "PARTIAL";

  return {
    engineId: "ENGINE_4_TM",
    provenanceDataset: `TM:${bestCand.coordinate}`,
    matchCategory: cat,
    teluguMeaning: bestCand.te,
    sourceCoordinates: [bestCand.coordinate],
    englishSim: bestSim,
    sourceVerified: bestCand.verified,
    reason: `TM similarity=${bestSim.toFixed(3)} (shared=${bestShared}) with ${bestCand.coordinate}`,
  };
}

// ENGINE 5 — Multi-Shloka Context and Composition Intelligence
export interface Engine5Candidate {
  engineId: "ENGINE_5_CONTEXT";
  provenanceDataset: string;
  matchCategory: "THEMATIC";
  teluguMeaning: string;
  sourceCoordinates: string[];
  englishSim: number;
  propositionOwnershipScore: number;
  sourceVerified: boolean;
  reason: string;
}

export function runEngine5MultiShlokaContext(
  kanda: number,
  sarga: number,
  shloka: number,
  e1: Engine1Output,
  e3: Engine3Output,
  sargaRecords: Array<{ shloka: number; rec: { coordinate: string; teluguMeaning: string }; l1: Layer1EnglishAnalysis }>,
  sargaIncidents: Array<{ id: string; refCoord: string; te: string; tokens: Set<string>; characters: string[] }>
): Engine5Candidate | null {
  const supporting: Array<{ coord: string; te: string; sim: number; shared: number }> = [];
  for (const cand of sargaRecords) {
    const dist = Math.abs(cand.shloka - shloka);
    if (dist === 0 || dist > 20) continue;
    if (cand.l1.hasNegation !== e1.hasNegation) continue;

    const charOverlap = e3.resolvedCharacters.some((c) => cand.l1.characters.includes(c));
    const related = areCharactersRelated(e3.resolvedCharacters, cand.l1.characters);
    const shared = e1.contentTokens.filter((t) => cand.l1.contentTokens.includes(t)).length;
    const actionOverlap = e1.actions.some((a) => cand.l1.actions.includes(a));
    const sim = englishTokenJaccard(e1.paraphraseKey, cand.l1.paraphraseKey);

    if ((charOverlap && (shared >= 1 || sim >= 0.1)) || (related && (shared >= 1 || actionOverlap)) || (dist <= 6 && shared >= 1)) {
      supporting.push({ coord: cand.rec.coordinate, te: cand.rec.teluguMeaning, sim, shared });
    }
  }

  if (supporting.length > 0) {
    supporting.sort((a, b) => b.sim - a.sim || b.shared - a.shared);
    const top = supporting.slice(0, 2);
    const composed = polishTeluguNaturalness(top.map((s) => s.te));
    if (composed.length >= 20) {
      return {
        engineId: "ENGINE_5_CONTEXT",
        provenanceDataset: `CONTEXT:${kanda}.${sarga}`,
        matchCategory: "THEMATIC",
        teluguMeaning: composed,
        sourceCoordinates: top.map((s) => s.coord),
        englishSim: Math.max(0.24, top[0].sim),
        propositionOwnershipScore: Number(Math.min(0.85, 0.5 + top[0].shared * 0.08).toFixed(3)),
        sourceVerified: false,
        reason: `Multi-shloka Sarga ±20 context reconstruction (${top.map((s) => s.coord).join(" + ")})`,
      };
    }
  }

  for (const inc of sargaIncidents) {
    const charOverlap = e3.resolvedCharacters.some((c) => inc.characters.includes(c));
    const overlap = e1.contentTokens.filter((t) => inc.tokens.has(t)).length;
    if (charOverlap || overlap >= 1) {
      return {
        engineId: "ENGINE_5_CONTEXT",
        provenanceDataset: `INCIDENT:${inc.id}`,
        matchCategory: "THEMATIC",
        teluguMeaning: inc.te,
        sourceCoordinates: [inc.refCoord],
        englishSim: Math.min(0.55, 0.24 + overlap * 0.06),
        propositionOwnershipScore: 0.6,
        sourceVerified: true,
        reason: `Sarga incident anchor ${inc.id} (${inc.refCoord}, overlap=${overlap})`,
      };
    }
  }
  return null;
}

// ENGINE 6 — Telugu Language and Meaning Composition Intelligence
export interface Engine6QualityReport {
  polishedTelugu: string;
  hasUntranslatedEnglish: boolean;
  naturalness: number;
  completeness: number;
  passesQuality: boolean;
}

export function runEngine6TeluguComposition(
  rawTelugu: string,
  englishExplanation: string,
  matchCategory: Exclude<Mission47MatchCategory, "PENDING">,
  sourceVerified: boolean
): Engine6QualityReport {
  const sents = (rawTelugu || "").split(/(?<=[.।!?])\s+/).filter(Boolean);
  const polishedTelugu = polishTeluguNaturalness(sents);
  const hasUntranslatedEnglish = /[a-zA-Z]{5,}/.test(polishedTelugu);
  const q = scoreTeluguMeaningQuality(englishExplanation, polishedTelugu, matchCategory, sourceVerified);
  return {
    polishedTelugu,
    hasUntranslatedEnglish,
    naturalness: q.teluguNaturalness,
    completeness: q.semanticCompleteness,
    passesQuality: Boolean(polishedTelugu && /[\u0C00-\u0C7F]/.test(polishedTelugu) && !hasUntranslatedEnglish && q.overallConfidence > 0),
  };
}

// ENGINE 7 — Independent Evidence and Cross-Validation Intelligence
export interface Engine7ValidationResult {
  valid: boolean;
  charOverlap: boolean;
  charConflict: boolean;
  sanskritCharMatch: boolean;
  sanskritConflict: boolean;
  rejectionReason: string | null;
}

export function runEngine7CrossValidation(
  e1: Engine1Output,
  e2: Engine2Output,
  e3: Engine3Output,
  candEnglishOrProps: Layer1EnglishAnalysis | null,
  matchCategory: Exclude<Mission47MatchCategory, "PENDING">,
  e6: Engine6QualityReport
): Engine7ValidationResult {
  if (!e6.passesQuality) {
    return {
      valid: false,
      charOverlap: false,
      charConflict: false,
      sanskritCharMatch: false,
      sanskritConflict: false,
      rejectionReason: e6.hasUntranslatedEnglish ? "Untranslated English phrase detected" : "Empty or invalid Telugu output",
    };
  }

  const candChars = candEnglishOrProps?.characters || [];
  const charOverlap = e3.resolvedCharacters.some((c) => candChars.includes(c));
  const charConflict =
    e3.resolvedCharacters.length > 0 &&
    candChars.length > 0 &&
    !areCharactersRelated(e3.resolvedCharacters, candChars);
  const sanskritCharMatch = e2.characters.some((c) => candChars.includes(c));
  const sanskritConflict =
    e2.characters.length > 0 &&
    candChars.length > 0 &&
    !areCharactersRelated(e2.characters, candChars);

  if (charConflict && matchCategory !== "THEMATIC") {
    return {
      valid: false,
      charOverlap,
      charConflict,
      sanskritCharMatch,
      sanskritConflict,
      rejectionReason: "Primary character conflict",
    };
  }
  if (sanskritConflict && matchCategory !== "THEMATIC") {
    return {
      valid: false,
      charOverlap,
      charConflict,
      sanskritCharMatch,
      sanskritConflict,
      rejectionReason: "Sanskrit character contradiction",
    };
  }

  return {
    valid: true,
    charOverlap,
    charConflict,
    sanskritCharMatch,
    sanskritConflict,
    rejectionReason: null,
  };
}

// ENGINE 8 — Adaptive Fusion, Ranking and Recovery Intelligence
export interface Engine8FusionDecision {
  accepted: boolean;
  matchCategory: Mission47MatchCategory;
  teluguMeaning: string | null;
  sourceCoordinates: string[];
  engineContributions: string[];
  provenanceClusters: string[];
  confidence: Mission47ConfidenceScores | null;
  fusedScore: number;
  rejectionReasons: string[];
}

export function runEngine8AdaptiveFusion(
  candidates: Array<{
    engineId: string;
    provenanceDataset: string;
    matchCategory: Exclude<Mission47MatchCategory, "PENDING">;
    teluguMeaning: string;
    sourceCoordinates: string[];
    englishSim: number;
    propCov: number;
    sourceVerified: boolean;
    validation: Engine7ValidationResult;
    e6: Engine6QualityReport;
    reason: string;
  }>
): Engine8FusionDecision {
  const rejectionReasons: string[] = [];
  const valid: Array<{
    cand: (typeof candidates)[number];
    conf: Mission47ConfidenceScores;
    rank: number;
  }> = [];

  const tierWeight: Record<Exclude<Mission47MatchCategory, "PENDING">, number> = {
    EXACT: 1.0,
    SEMANTIC: 0.92,
    STRONG_PARTIAL: 0.82,
    THEMATIC: 0.7,
    PARTIAL: 0.62,
  };

  for (const c of candidates) {
    if (!c.validation.valid) {
      rejectionReasons.push(`${c.engineId}(${c.sourceCoordinates[0]}): ${c.validation.rejectionReason}`);
      continue;
    }

    const conf = computeDynamicConfidence({
      englishSim: c.englishSim,
      propositionCoverage: c.propCov,
      charOverlap: c.validation.charOverlap,
      charConflict: c.validation.charConflict,
      incidentMatch: c.matchCategory === "THEMATIC",
      actionOverlap: true,
      negationMatch: true,
      sanskritCharMatch: c.validation.sanskritCharMatch,
      sanskritConflict: c.validation.sanskritConflict,
      teluguMeaning: c.e6.polishedTelugu,
      matchCategory: c.matchCategory,
      sourceVerified: c.sourceVerified,
    });

    const penalty = (c.validation.charConflict ? 0.2 : 0) + (c.validation.sanskritConflict ? 0.1 : 0);
    const rank = Number((tierWeight[c.matchCategory] * 0.45 + conf.overall * 0.55 - penalty).toFixed(4));
    if (rank >= 0.45 && conf.overall >= 0.48) {
      valid.push({ cand: c, conf, rank });
    } else {
      rejectionReasons.push(`${c.engineId}(${c.sourceCoordinates[0]}): below threshold (rank=${rank}, conf=${conf.overall})`);
    }
  }

  if (valid.length === 0) {
    return {
      accepted: false,
      matchCategory: "PENDING",
      teluguMeaning: null,
      sourceCoordinates: [],
      engineContributions: [],
      provenanceClusters: [],
      confidence: null,
      fusedScore: 0,
      rejectionReasons,
    };
  }

  valid.sort((a, b) => b.rank - a.rank);
  const top = valid[0];
  return {
    accepted: true,
    matchCategory: top.cand.matchCategory,
    teluguMeaning: top.cand.e6.polishedTelugu,
    sourceCoordinates: top.cand.sourceCoordinates,
    engineContributions: Array.from(new Set(valid.map((v) => v.cand.engineId))),
    provenanceClusters: Array.from(new Set(valid.map((v) => v.cand.provenanceDataset))),
    confidence: top.conf,
    fusedScore: top.rank,
    rejectionReasons,
  };
}

export {
  analyzeEnglishLayer1,
  FEMALE_CHARACTERS,
  sanskritTokenSimilarity,
  type Layer1EnglishAnalysis,
  type Mission47ConfidenceScores,
  type Mission47MatchCategory,
};
