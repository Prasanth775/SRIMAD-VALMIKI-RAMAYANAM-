import fs from "node:fs";
import path from "node:path";
import {
  analyzeEnglishLayer1,
  areCharactersRelated,
  englishTokenJaccard,
  extractMission55BreakthroughSignals,
  FEMALE_CHARACTERS,
  loadGroundedSanskritTeluguLexicon,
  polishTeluguNaturalness,
  runEngine10AdjacentSargaContinuity,
  runEngine1EnglishSemantic,
  runEngine4TranslationMemory,
  runEngine5MultiShlokaContext,
  runEngine6TeluguComposition,
  runEngine7CrossKandaSearch,
  runEngine7CrossValidation,
  runEngine8AdaptiveFusion,
  runEngine9MissingKnowledgeDiscovery,
  runMission54DeepSanskritAndEntityParse,
  runPipelineASanskrit36,
  runPipelineBNarrative36,
  runSystemASanskritDeep,
  runSystemBCharacterCandidateTable,
  runSystemCVerbActionIndex,
  type Engine1Output,
  type Layer1EnglishAnalysis,
  type Mission47MatchCategory,
} from "./mission55-breakthrough";

export function normalizeSanskritStem(tok: string): string {
  return (tok || "")
    .replace(/[।॥\d\s.,;:!?'"()]+/g, "")
    .replace(/[ः:म्ं]$/, "")
    .trim();
}

export interface UnifiedKnowledgeRegistry {
  skTeVocab: Map<string, string>;
  skEnLexicon: Map<string, { en: string; role: string; confidence: number }>;
  dhatuFormMap: Map<string, string>;
  dhatuFamiliesCount: number;
  resourceAudit: {
    m35Entries: number;
    m38Entries: number;
    sanskritLexiconEntries: number;
    dhatuFamilies: number;
    dhatuAttestedForms: number;
    mergedSkTeCount: number;
    duplicatesDetected: number;
    conflictsDetected: number;
  };
}

export function buildUnifiedKnowledgeRegistry(rootDir = process.cwd()): UnifiedKnowledgeRegistry {
  const { vocabMap, m35Count, m38Count } = loadGroundedSanskritTeluguLexicon(rootDir);
  const skTeVocab = new Map<string, string>();
  let duplicatesDetected = 0;
  let conflictsDetected = 0;

  for (const [k, v] of Array.from(vocabMap.entries())) {
    const stem = normalizeSanskritStem(k);
    if (!stem) continue;
    if (skTeVocab.has(stem)) {
      duplicatesDetected++;
      if (skTeVocab.get(stem) !== v) conflictsDetected++;
    } else {
      skTeVocab.set(stem, v);
    }
  }

  const skEnLexicon = new Map<string, { en: string; role: string; confidence: number }>();
  let sanskritLexiconEntries = 0;
  const skLexPath = path.join(rootDir, "data", "knowledge-base", "sanskrit_lexicon.json");
  if (fs.existsSync(skLexPath)) {
    const doc = JSON.parse(fs.readFileSync(skLexPath, "utf8")) as {
      entries?: Array<{ token?: string; role?: string; en?: string | null; te?: string | null; confidence?: number }>;
    };
    for (const e of Array.isArray(doc.entries) ? doc.entries : []) {
      if (!e.token) continue;
      sanskritLexiconEntries++;
      const stem = normalizeSanskritStem(e.token);
      if (stem && e.en) {
        skEnLexicon.set(stem, { en: e.en, role: e.role || "unknown", confidence: e.confidence || 0.7 });
      }
      if (stem && e.te && !skTeVocab.has(stem)) {
        skTeVocab.set(stem, e.te);
      }
    }
  }

  const dhatuFormMap = new Map<string, string>();
  let dhatuFamilies = 0;
  let dhatuAttestedForms = 0;
  const dhatuPath = path.join(rootDir, "data", "knowledge-base", "ultimate2_dhatu_families.json");
  if (fs.existsSync(dhatuPath)) {
    const doc = JSON.parse(fs.readFileSync(dhatuPath, "utf8")) as {
      families?: Array<{ dhatu?: string; attestedForms?: string[] }>;
    };
    for (const fam of Array.isArray(doc.families) ? doc.families : []) {
      if (!fam.dhatu) continue;
      dhatuFamilies++;
      for (const f of Array.isArray(fam.attestedForms) ? fam.attestedForms : []) {
        const stem = normalizeSanskritStem(f);
        if (stem) {
          dhatuFormMap.set(stem, fam.dhatu);
          dhatuAttestedForms++;
        }
      }
    }
  }

  return {
    skTeVocab,
    skEnLexicon,
    dhatuFormMap,
    dhatuFamiliesCount: dhatuFamilies,
    resourceAudit: {
      m35Entries: m35Count,
      m38Entries: m38Count,
      sanskritLexiconEntries,
      dhatuFamilies,
      dhatuAttestedForms,
      mergedSkTeCount: skTeVocab.size,
      duplicatesDetected,
      conflictsDetected,
    },
  };
}

export interface SanskritDeep56Analysis {
  tokens: string[];
  dhatusFound: string[];
  skTeMatched: string[];
  skEnMatched: string[];
  hasNegation: boolean;
  parseConfidence: number;
}

export function analyzeSanskritDeep56(
  rawSanskrit: string,
  registry: UnifiedKnowledgeRegistry
): SanskritDeep56Analysis {
  const rawTokens = (rawSanskrit || "").split(/\s+/).map(normalizeSanskritStem).filter((t) => t.length >= 1);
  const dhatusFound: string[] = [];
  const skTeMatched: string[] = [];
  const skEnMatched: string[] = [];

  for (const t of rawTokens) {
    if (registry.dhatuFormMap.has(t)) dhatusFound.push(registry.dhatuFormMap.get(t)!);
    if (registry.skTeVocab.has(t)) skTeMatched.push(t);
    if (registry.skEnLexicon.has(t)) skEnMatched.push(t);
  }

  const hasNegation = rawTokens.some((t) => t === "न" || t === "मा" || t === "नहि" || t === "नैव");
  const groundedCount = new Set([...skTeMatched, ...skEnMatched]).size + dhatusFound.length;
  const parseConfidence = rawTokens.length > 0 ? Number(Math.min(0.95, 0.35 + (groundedCount / rawTokens.length) * 0.6).toFixed(3)) : 0;

  return {
    tokens: rawTokens,
    dhatusFound: Array.from(new Set(dhatusFound)),
    skTeMatched: Array.from(new Set(skTeMatched)),
    skEnMatched: Array.from(new Set(skEnMatched)),
    hasNegation,
    parseConfidence,
  };
}

// Phase E: Context Without Meaning Leakage Check
export function detectNeighbourLeakage(
  targetEnglish: string,
  sourceEnglish: string,
  matchCategory: Mission47MatchCategory
): { hasLeakage: boolean; reason: string | null } {
  if (matchCategory === "THEMATIC" || matchCategory === "PARTIAL") {
    return { hasLeakage: false, reason: null };
  }
  const tL1 = analyzeEnglishLayer1(targetEnglish);
  const sL1 = analyzeEnglishLayer1(sourceEnglish);
  if (tL1.hasNegation !== sL1.hasNegation) {
    return { hasLeakage: true, reason: "Negation mismatch between target and source" };
  }
  if (tL1.characters.length > 0 && sL1.characters.length > 0 && !areCharactersRelated(tL1.characters, sL1.characters)) {
    return { hasLeakage: true, reason: "Unrelated primary characters" };
  }
  return { hasLeakage: false, reason: null };
}

export {
  analyzeEnglishLayer1,
  areCharactersRelated,
  englishTokenJaccard,
  extractMission55BreakthroughSignals,
  FEMALE_CHARACTERS,
  polishTeluguNaturalness,
  runEngine10AdjacentSargaContinuity,
  runEngine1EnglishSemantic,
  runEngine4TranslationMemory,
  runEngine5MultiShlokaContext,
  runEngine6TeluguComposition,
  runEngine7CrossKandaSearch,
  runEngine7CrossValidation,
  runEngine8AdaptiveFusion,
  runEngine9MissingKnowledgeDiscovery,
  runMission54DeepSanskritAndEntityParse,
  runPipelineASanskrit36,
  runPipelineBNarrative36,
  runSystemASanskritDeep,
  runSystemBCharacterCandidateTable,
  runSystemCVerbActionIndex,
  type Engine1Output,
  type Layer1EnglishAnalysis,
  type Mission47MatchCategory,
};
