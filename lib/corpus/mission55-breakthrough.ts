import fs from "node:fs";
import path from "node:path";
import {
  analyzeEnglishLayer1,
  areCharactersRelated,
  englishTokenJaccard,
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
} from "./mission54-super-intelligence";

// Secondary Ramayana entities & neuter scene subjects missing in Missions 46-54
const SECONDARY_EPIC_ENTITIES: Array<[string, RegExp, RegExp]> = [
  ["Sagara", /\bSagara\b/i, /सगर/],
  ["Bhagiratha", /\bBhagiratha\b/i, /भगीरथ/],
  ["Raghu", /\bRaghu\b/i, /रघु/],
  ["Dilipa", /\bDilipa\b/i, /दिलीप/],
  ["Rishyashringa", /\bRishyashringa\b/i, /ऋष्यशृङ्ग/],
  ["Ahalya", /\bAhalya\b/i, /अहल्या/],
  ["Gautama", /\bGautama\b/i, /गौतम/],
  ["Parashurama", /\b(Parashurama|Bhargava|Jamadagnya)\b/i, /परशुराम|भार्गव|जामदग्न्य/],
  ["Tataka", /\bTataka\b/i, /ताटका/],
  ["Subahu", /\bSubahu\b/i, /सुबाहु/],
  ["Matali", /\bMatali\b/i, /मातलि/],
  ["Ganga", /\b(Ganga|Ganges|Bhagirathi|Jahnavi)\b/i, /गङ्गा|भागीरथ|जाह्नव/],
  ["Ayodhya", /\bAyodhya\b/i, /अयोध्या/],
  ["Lanka", /\bLanka\b/i, /लङ्का/],
  ["Chitrakuta", /\b(Chitrakuta|Chitrakoota)\b/i, /चित्रकूट/],
  ["Kishkindha", /\bKishkindha\b/i, /किष्किन्धा/],
  ["Dandaka", /\bDandaka\b/i, /दण्डक/],
  ["Sarayu", /\bSarayu\b/i, /सरयू/],
  ["Ramayana", /\b(Ramayana|Ramayanam)\b/i, /रामायण/],
  ["Rama", /\b(Kakutstha|Raghava|Raghunandana|Dasharathi)\b/i, /काकुत्स्थ|राघव|रघुनन्दन/],
];

// Root-Cause Fix 1: Properly load array-based mission35-sanskrit-telugu-vocab.json + mission38 groundedLexicon
export function loadGroundedSanskritTeluguLexicon(rootDir = process.cwd()): {
  vocabMap: Map<string, string>;
  m35Count: number;
  m38Count: number;
} {
  const vocabMap = new Map<string, string>();
  let m35Count = 0;
  let m38Count = 0;

  const m35Path = path.join(rootDir, "data", "knowledge-base", "mission35-sanskrit-telugu-vocab.json");
  if (fs.existsSync(m35Path)) {
    const doc = JSON.parse(fs.readFileSync(m35Path, "utf8")) as {
      entries?: Array<{ sanskritWord?: string; teluguMeaning?: string }>;
    };
    for (const e of Array.isArray(doc.entries) ? doc.entries : []) {
      if (e.sanskritWord && e.teluguMeaning) {
        vocabMap.set(e.sanskritWord.trim(), e.teluguMeaning.trim());
        m35Count++;
      }
    }
  }

  const m38Path = path.join(rootDir, "data", "knowledge-base", "mission38-telugu-grammar-and-lexicon.json");
  if (fs.existsSync(m38Path)) {
    const doc = JSON.parse(fs.readFileSync(m38Path, "utf8")) as {
      groundedLexicon?: Record<string, { te?: string }>;
    };
    for (const [k, v] of Object.entries(doc.groundedLexicon || {})) {
      if (v?.te && !vocabMap.has(k.trim())) {
        vocabMap.set(k.trim(), v.te.trim());
      }
      if (v?.te) m38Count++;
    }
  }

  return { vocabMap, m35Count, m38Count };
}

export interface Mission55BreakthroughSignals {
  secondaryEntities: string[];
  hasNeuterScenePronoun: boolean;
  hasDialoguePronoun: boolean;
  resolvedSceneLocations: string[];
  sanskritLexiconMatchedTokens: string[];
}

export function extractMission55BreakthroughSignals(
  rawSanskrit: string,
  normalizedSanskrit: string,
  e1: Engine1Output,
  vocabMap: Map<string, string>,
  lastLocation: string | undefined
): Mission55BreakthroughSignals {
  const s = rawSanskrit || "";
  const en = e1.cleanedEnglish;
  const secondaryEntities: string[] = [];

  for (const [name, enRx, skRx] of SECONDARY_EPIC_ENTITIES) {
    if (enRx.test(en) || skRx.test(s)) secondaryEntities.push(name);
  }

  const hasNeuterScenePronoun = /\b(it|its|itself)\b/i.test(en);
  const hasDialoguePronoun = /\b(i|my|me|we|our|you|your)\b/i.test(en);
  const resolvedSceneLocations = e1.locations.slice();
  if (resolvedSceneLocations.length === 0 && hasNeuterScenePronoun && lastLocation) {
    resolvedSceneLocations.push(lastLocation);
  }

  const sanskritLexiconMatchedTokens: string[] = [];
  for (const tok of (normalizedSanskrit || "").split(/\s+/)) {
    if (tok && vocabMap.has(tok)) sanskritLexiconMatchedTokens.push(tok);
  }

  return {
    secondaryEntities,
    hasNeuterScenePronoun,
    hasDialoguePronoun,
    resolvedSceneLocations,
    sanskritLexiconMatchedTokens,
  };
}

export {
  analyzeEnglishLayer1,
  areCharactersRelated,
  englishTokenJaccard,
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
