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
  runSystemASanskritDeep,
  runSystemBCharacterCandidateTable,
  runSystemCVerbActionIndex,
  type Engine1Output,
  type Layer1EnglishAnalysis,
  type Mission47MatchCategory,
} from "./mission53-intelligence-systems";

// Phase 2 & 3: Extended Ramayana Proper Names (Devas, Sages, Vanaras, Rakshasas)
const EXTENDED_EPIC_ENTITIES: Array<[string, RegExp, RegExp]> = [
  ["Indra", /\b(Indra|Shakra|Devendra|Purandara|Maghavan)\b/i, /इन्द्र|शक्र|पुरन्दर|मघव/],
  ["Brahma", /\b(Brahma|Pitamaha|Creator|Grandfather)\b/i, /ब्रह्म|पितामह/],
  ["Shiva", /\b(Shiva|Rudra|Mahadeva|Shankara|Tryambaka)\b/i, /शिव|रुद्र|महादेव|शङ्कर/],
  ["Vishnu", /\b(Vishnu|Narayana|Hari|Madhusudana)\b/i, /विष्णु|नारायण|हरि/],
  ["Agastya", /\bAgastya\b/i, /अगस्त्य/],
  ["Sumantra", /\bSumantra\b/i, /सुमन्त्र/],
  ["Manthara", /\bManthara\b/i, /मन्थरा/],
  ["Khara", /\bKhara\b/i, /खरः|खरम्|खरेण/],
  ["Dushana", /\bDushana\b/i, /दूषण/],
  ["Kabandha", /\bKabandha\b/i, /कबन्ध/],
  ["Sampati", /\bSampati\b/i, /सम्पाति/],
  ["Nala", /\bNala\b/i, /नलः|नलम्/],
  ["Prahasta", /\bPrahasta\b/i, /प्रहस्त/],
  ["Trijata", /\bTrijata\b/i, /त्रिजटा/],
  ["Surya", /\b(Surya|Sun-god|Aditya)\b/i, /सूर्य|आदित्य|भास्कर/],
  ["Vayu", /\b(Vayu|Wind-god|Marut)\b/i, /वायु|पवन|मारुत/],
  ["Agni", /\b(Agni|Fire-god)\b/i, /अग्नि|पावक|हुताशन/],
];

const EXTENDED_EPIC_ACTIONS: Array<[string, RegExp, RegExp]> = [
  ["created", /\b(created|fashioned|built|constructed)\b/i, /निर्ममे|ससर्ज|चकार/],
  ["bathed", /\b(bathed|washed|purified)\b/i, /सस्नौ|स्नात्वा/],
  ["roared", /\b(roared|shouted|thundered)\b/i, /ननाद|गर्ज|चुक्रोश/],
  ["trembled", /\b(trembled|shook|quaked)\b/i, /चकम्पे|प्रकम्पित/],
  ["vanished", /\b(vanished|disappeared)\b/i, /अन्तर्दधे|तिरोबभूव/],
  ["descended", /\b(descended|alighted|came down)\b/i, /अवतार|अवरुह्य/],
  ["ascended", /\b(ascended|rose|mounted)\b/i, /आरुरोह|उत्पपात/],
];

export interface Mission54DeepParse {
  extendedCharacters: string[];
  extendedActions: string[];
  samasaCompoundClues: string[];
  numberClue: "SINGULAR" | "DUAL" | "PLURAL";
  candidateParsesCount: number;
}

export function runMission54DeepSanskritAndEntityParse(
  rawSanskrit: string,
  normalizedSanskrit: string,
  e1: Engine1Output
): Mission54DeepParse {
  const s = rawSanskrit || "";
  const en = e1.cleanedEnglish;
  const extendedCharacters: string[] = [];
  for (const [name, enRx, skRx] of EXTENDED_EPIC_ENTITIES) {
    if (enRx.test(en) || skRx.test(s)) extendedCharacters.push(name);
  }
  const extendedActions: string[] = [];
  for (const [act, enRx, skRx] of EXTENDED_EPIC_ACTIONS) {
    if (enRx.test(en) || skRx.test(s)) extendedActions.push(act);
  }

  const samasaCompoundClues: string[] = [];
  if (/पुत्र|सुत|नन्दन|आत्मज/.test(s)) samasaCompoundClues.push("TATPURUSHA_PATRONYMIC");
  if (/राज|अधिप|ईश|पति/.test(s)) samasaCompoundClues.push("TATPURUSHA_RULER");
  if (/महा|परम|सु/.test(s)) samasaCompoundClues.push("KARMADHARAYA_QUALIFIER");

  const numberClue: Mission54DeepParse["numberClue"] =
    /(?:आभ्याम्|औ|एते)(?:\s|$)/.test(normalizedSanskrit || "")
      ? "DUAL"
      : /(?:आः|भिः|एषु|आनाम्|न्ति)(?:\s|$)/.test(normalizedSanskrit || "")
        ? "PLURAL"
        : "SINGULAR";

  const candidateParsesCount = Math.max(
    1,
    extendedCharacters.length + extendedActions.length + samasaCompoundClues.length
  );

  return {
    extendedCharacters,
    extendedActions,
    samasaCompoundClues,
    numberClue,
    candidateParsesCount,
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
  runSystemASanskritDeep,
  runSystemBCharacterCandidateTable,
  runSystemCVerbActionIndex,
  type Engine1Output,
  type Layer1EnglishAnalysis,
  type Mission47MatchCategory,
};
