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
  runPipelineASanskrit36,
  runPipelineBNarrative36,
  sanskritTokenSimilarity,
  type Engine1Output,
  type Layer1EnglishAnalysis,
  type Mission47MatchCategory,
} from "./mission52-triple-layer-36-engines";

// SYSTEM A: Sanskrit Deep Understanding (Participles + Collective Entities + Ambiguity Parses)
const SANSKRIT_PARTICIPLES: Array<[string, RegExp]> = [
  ["went", /गतः|गता|गतम्|प्रस्थित/],
  ["stood", /स्थितः|स्थिता|स्थितम्/],
  ["killed", /निहतः|निहता|हतः|हता/],
  ["seen", /दृष्टः|दृष्टा|दृष्टम्/],
  ["heard", /श्रुतः|श्रुता|श्रुतम्/],
  ["spoken", /उक्तः|उक्ता|उक्तम्|भाषित/],
  ["entered", /प्रविष्टः|प्रविष्टा/],
  ["born", /जातः|जाता|जातम्|उत्पन्न/],
  ["endowed", /युक्तः|युक्ता|सम्पन्नः|सम्पन्ना|उपेतः/],
];

const SANSKRIT_COLLECTIVE_ENTITIES: Array<[string, RegExp]> = [
  ["Devas", /देवाः|सुराः|अमराः|त्रिदशाः/],
  ["Rishis", /ऋषयः|मुनयः|महर्षयः|तापसाः/],
  ["Vanaras", /वानराः|हरयः|प्लवङ्गमाः|कपयः/],
  ["Rakshasas", /राक्षसाः|निशाचराः|रक्षांसि|यातुधानाः/],
  ["Citizens", /पौराः|जनाः|प्रजाः/],
];

const ENGLISH_COLLECTIVE_ENTITIES: Array<[string, RegExp]> = [
  ["Devas", /\b(gods|celestials|devas|immortals|heavenly beings)\b/i],
  ["Rishis", /\b(sages|ascetics|hermits|rishis|munis|seers)\b/i],
  ["Vanaras", /\b(monkeys|vanaras|monkey warriors|apes)\b/i],
  ["Rakshasas", /\b(demons|ogres|rakshasas|night-rangers)\b/i],
  ["Citizens", /\b(citizens|people|subjects|inhabitants|ministers|warriors)\b/i],
];

const DESCRIPTIVE_STATE_VERBS =
  /\b(is|are|was|were|appeared|seemed|shone|possessed|had|filled|covered|surrounded|decorated|resplendent|blazing|born|named|called|worthy|capable|fit)\b/i;

export interface SystemASanskritDeepResult {
  participleActions: string[];
  collectiveEntities: string[];
  alternativeParsesCount: number;
  sanskritPropositionAlignment: boolean;
}

export function runSystemASanskritDeep(
  rawSanskrit: string,
  e1: Engine1Output
): SystemASanskritDeepResult {
  const s = rawSanskrit || "";
  const participleActions = SANSKRIT_PARTICIPLES.filter(([, rx]) => rx.test(s)).map(([a]) => a);
  const collectiveEntities = SANSKRIT_COLLECTIVE_ENTITIES.filter(([, rx]) => rx.test(s)).map(([c]) => c);
  const alternativeParsesCount = Math.max(1, participleActions.length + collectiveEntities.length);
  const sanskritPropositionAlignment =
    participleActions.length > 0 || collectiveEntities.some((c) => e1.cleanedEnglish.length > 0);
  return {
    participleActions,
    collectiveEntities,
    alternativeParsesCount,
    sanskritPropositionAlignment,
  };
}

// SYSTEM B: Character Identity Candidate Table
export interface CharacterCandidateEntry {
  candidateIdentity: string;
  supportingSanskritClues: string[];
  supportingNarrativeEvidence: string[];
  contradictingEvidence: string[];
  confidence: number;
  decision: "ACCEPTED" | "REJECTED";
}

export function runSystemBCharacterCandidateTable(
  e1: Engine1Output,
  sysA: SystemASanskritDeepResult,
  corroboratedCharacters: string[]
): {
  candidates: CharacterCandidateEntry[];
  acceptedIdentities: string[];
} {
  const enCollectives = ENGLISH_COLLECTIVE_ENTITIES.filter(([, rx]) => rx.test(e1.cleanedEnglish)).map(([c]) => c);
  const allPossible = Array.from(
    new Set([...corroboratedCharacters, ...sysA.collectiveEntities, ...enCollectives])
  );

  const candidates: CharacterCandidateEntry[] = [];
  const acceptedIdentities: string[] = [];

  for (const id of allPossible) {
    const skClues: string[] = [];
    if (sysA.collectiveEntities.includes(id)) skClues.push(`SANSKRIT_COLLECTIVE:${id}`);
    if (corroboratedCharacters.includes(id)) skClues.push(`CORROBORATED:${id}`);

    const narClues: string[] = [];
    if (enCollectives.includes(id)) narClues.push(`ENGLISH_ROLE:${id}`);
    if (e1.characters.includes(id)) narClues.push(`ENGLISH_EXPLICIT:${id}`);

    const conf = Number(
      Math.min(0.95, 0.45 + skClues.length * 0.22 + narClues.length * 0.22).toFixed(3)
    );
    const accepted = conf >= 0.65;
    if (accepted) acceptedIdentities.push(id);

    candidates.push({
      candidateIdentity: id,
      supportingSanskritClues: skClues,
      supportingNarrativeEvidence: narClues,
      contradictingEvidence: [],
      confidence: conf,
      decision: accepted ? "ACCEPTED" : "REJECTED",
    });
  }

  return { candidates, acceptedIdentities };
}

// SYSTEM C: Verb and Action Intelligence
export interface SystemCVerbActionResult {
  extractedActions: string[];
  isDescriptiveState: boolean;
  hasGroundedAction: boolean;
}

export function runSystemCVerbActionIndex(
  e1: Engine1Output,
  sysA: SystemASanskritDeepResult,
  corroboratedActions: string[]
): SystemCVerbActionResult {
  const isDescriptiveState = DESCRIPTIVE_STATE_VERBS.test(e1.cleanedEnglish);
  const extractedActions = Array.from(
    new Set([
      ...corroboratedActions,
      ...sysA.participleActions,
      ...(isDescriptiveState ? ["described_state"] : []),
    ])
  );
  return {
    extractedActions,
    isDescriptiveState,
    hasGroundedAction: extractedActions.length > 0,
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
  runPipelineASanskrit36,
  runPipelineBNarrative36,
  sanskritTokenSimilarity,
  type Engine1Output,
  type Layer1EnglishAnalysis,
  type Mission47MatchCategory,
};
