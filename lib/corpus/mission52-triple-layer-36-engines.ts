import {
  analyzeEnglishLayer1,
  areCharactersRelated,
  englishTokenJaccard,
  FEMALE_CHARACTERS,
  polishTeluguNaturalness,
  runEngine10AdjacentSargaContinuity,
  runEngine1EnglishSemantic,
  runEngine2SanskritGrammar,
  runEngine3Narrative,
  runEngine4TranslationMemory,
  runEngine5MultiShlokaContext,
  runEngine6TeluguComposition,
  runEngine7CrossKandaSearch,
  runEngine7CrossValidation,
  runEngine8AdaptiveFusion,
  runEngine9MissingKnowledgeDiscovery,
  sanskritTokenSimilarity,
  type Engine1Output,
  type Engine2Output,
  type Engine3Output,
  type Layer1EnglishAnalysis,
  type Mission47MatchCategory,
} from "./mission51-ultimate-engines";

// Expanded Layer 1 (Engine 5 & 8) & Layer 2 (Engine 14) Patterns
const EXPANDED_EN_ACTIONS = [
  "spoke", "killed", "went", "saw", "heard", "gave", "took", "entered",
  "fought", "praised", "wept", "bowed", "protected", "sent", "brought",
  "asked", "ordered", "returned", "worshipped", "blessed", "cursed",
  "stood", "sat", "looked", "gazed", "shone", "cried", "lamented", "rejoiced",
  "feared", "fled", "crossed", "reached", "arrived", "approached", "embraced",
  "released", "shot", "pierced", "fell", "died", "burned", "ruled", "dwelt",
  "lived", "performed", "offered", "promised", "remembered", "thought", "knew",
  "became", "remained", "held", "carried", "honoured", "welcomed", "saluted",
  "commanded", "followed", "accompanied", "searched", "found", "told", "replied",
];

const EXPANDED_ROLE_ALIASES: Array<[RegExp, string]> = [
  [/\b(king of kosala|lord of ayodhya|old king|aged king)\b/i, "Dasharatha"],
  [/\b(prince of kosala|eldest prince|lotus-eyed|dark-hued)\b/i, "Rama"],
  [/\b(daughter of mithila|princess of videha|chaste wife)\b/i, "Sita"],
  [/\b(lord of lanka|ten-necked|king of rakshasas|demon king)\b/i, "Ravana"],
  [/\b(wind-god's son|mighty monkey|son of wind)\b/i, "Hanuman"],
  [/\b(monkey-king|lord of vanaras|king of vanaras)\b/i, "Sugriva"],
  [/\b(son of sumitra|younger brother)\b/i, "Lakshmana"],
];

const SANSKRIT_EXTRA_CHARS: Array<[string, RegExp]> = [
  ["Rama", /राम|राघव|काकुत्स्थ|दाशरथ|रघुनन्दन|रघुपत/],
  ["Sita", /सीत|वैदेह|जानक|मैथिल/],
  ["Lakshmana", /लक्ष्मण|सौमित्र/],
  ["Hanuman", /हनुम|मारुत|अञ्जन|पवनसुत|वायुपुत्र/],
  ["Ravana", /रावण|दशग्रीव|लङ्केश|दशानन/],
  ["Dasharatha", /दशरथ/],
  ["Bharata", /भरत/],
  ["Shatrughna", /शत्रुघ्न/],
  ["Sugriva", /सुग्रीव/],
  ["Vali", /वालि/],
  ["Vibhishana", /विभीषण/],
  ["Indrajit", /इन्द्रजित्|मेघनाद/],
  ["Kumbhakarna", /कुम्भकर्ण/],
  ["Vishwamitra", /विश्वामित्र|गाध|कौशिक/],
  ["Vasishtha", /वसिष्ठ/],
  ["Narada", /नारद/],
  ["Valmiki", /वाल्मीक/],
  ["Kaikeyi", /कैकेय/],
  ["Kausalya", /कौसल्य/],
  ["Jatayu", /जटायु/],
  ["Angada", /अङ्गद/],
  ["Jambavan", /जाम्बव/],
];

const SANSKRIT_EXTRA_VERBS: Array<[string, RegExp]> = [
  ["spoke", /उवाच|अभ्रवीत्|प्रोवाच|आह|बभाषे|जगाद/],
  ["went", /जगाम|गत्वा|प्रविवेश|अगच्छत्|ययौ|जग्मुः/],
  ["killed", /हत्वा|निजघान|जघान|वध|निषूदन/],
  ["saw", /ददर्श|अपश्यत्|दृष्ट्वा|वीक्ष्य|समीक्ष्य/],
  ["heard", /शुश्राव|श्रुत्वा|निशम्य/],
  ["gave", /ददौ|प्रददौ|दत्वा/],
  ["stood", /तस्थौ|स्थित्वा|अतिष्ठत्/],
  ["fell", /पपात|निपपात|पतित/],
  ["rejoiced", /मुमुदे|प्रहृष्ट|तुतोष/],
  ["wept", /रुरोद|विललाप|शोक/],
];

// PIPELINE A (Layer 1: Engines 1-12)
export interface PipelineAResult {
  e2: Engine2Output;
  sanskritNames: string[];
  sanskritVerbs: string[];
  dialogueMarker: boolean;
  ambiguityFlags: string[];
}

export function runPipelineASanskrit36(
  rawSanskrit: string,
  normalizedSanskrit: string,
  skTeVocab: Map<string, string>
): PipelineAResult {
  const e2 = runEngine2SanskritGrammar(rawSanskrit, normalizedSanskrit, skTeVocab);
  const sanskritNames = SANSKRIT_EXTRA_CHARS.filter(([, rx]) => rx.test(rawSanskrit || "")).map(([n]) => n);
  const sanskritVerbs = SANSKRIT_EXTRA_VERBS.filter(([, rx]) => rx.test(rawSanskrit || "")).map(([v]) => v);
  const dialogueMarker = /उवाच|अभ्रवीत्|प्रोवाच|आह|बभाषे|श्रूयताम्/.test(rawSanskrit || "");
  const ambiguityFlags: string[] = [];
  if (sanskritNames.length === 0) ambiguityFlags.push("NO_EXPLICIT_SANSKRIT_NAME");
  if (sanskritVerbs.length === 0) ambiguityFlags.push("NO_EXPLICIT_SANSKRIT_VERB");
  return { e2, sanskritNames, sanskritVerbs, dialogueMarker, ambiguityFlags };
}

// PIPELINE B (Layer 2: Engines 13-24)
export interface PipelineBResult {
  e3: Engine3Output;
  resolvedAliases: string[];
  corroboratedCharacters: string[];
  corroboratedActions: string[];
}

export function runPipelineBNarrative36(
  kanda: number,
  sarga: number,
  shloka: number,
  e1: Engine1Output,
  pipelineA: PipelineAResult,
  lastMale: string | undefined,
  lastFemale: string | undefined
): PipelineBResult {
  const e3 = runEngine3Narrative(kanda, sarga, shloka, e1, lastMale, lastFemale);
  const resolvedAliases: string[] = [];
  for (const [rx, canon] of EXPANDED_ROLE_ALIASES) {
    if (rx.test(e1.cleanedEnglish) && !resolvedAliases.includes(canon)) {
      resolvedAliases.push(canon);
    }
  }
  const corroboratedCharacters = Array.from(
    new Set([...e3.resolvedCharacters, ...resolvedAliases, ...pipelineA.sanskritNames])
  );
  const enExtraActions = EXPANDED_EN_ACTIONS.filter((a) => new RegExp(`\\b${a}\\b`, "i").test(e1.paraphraseKey));
  const corroboratedActions = Array.from(
    new Set([...e1.actions, ...enExtraActions, ...pipelineA.sanskritVerbs])
  );

  return {
    e3: { ...e3, resolvedCharacters: corroboratedCharacters },
    resolvedAliases,
    corroboratedCharacters,
    corroboratedActions,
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
  sanskritTokenSimilarity,
  type Engine1Output,
  type Layer1EnglishAnalysis,
  type Mission47MatchCategory,
};
