import {
  analyzeEnglishLayer1,
  analyzeSanskritDeep56,
  runEngine1EnglishSemantic,
  type UnifiedKnowledgeRegistry,
} from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";

export interface ExtractedPropositions {
  clauses: string[];
  characters: string[];
  relationships: string[];
  actions: string[];
  descriptions: string[];
  hasNegation: boolean;
  hasConditionOrRequest: boolean;
  hasTimePlaceDirection: boolean;
  hasCauseOrConsequence: boolean;
  dialogueSpeaker: string | null;
  dialogueListener: string | null;
  skMatchedWords: string[];
}

const RELATIONSHIP_RX: Array<[string, RegExp]> = [
  ["father_son", /\b(?:father|sire|son|child|offspring)\b/i],
  ["mother_child", /\b(?:mother|daughter)\b/i],
  ["brother", /\b(?:brother|brothers|elder brother|younger brother)\b/i],
  ["spouse", /\b(?:wife|husband|consort|spouse|queen)\b/i],
  ["friend_ally", /\b(?:friend|ally|friendship|alliance)\b/i],
  ["enemy", /\b(?:enemy|foe|adversary|rival)\b/i],
  ["guru_disciple", /\b(?:guru|preceptor|teacher|sage|rishi|disciple)\b/i],
  ["king_minister", /\b(?:king|minister|counselor|envoy|messenger|servant)\b/i],
];

const DESCRIPTION_RX: Array<[string, RegExp]> = [
  ["valour_strength", /\b(?:valour|valor|manliness|fortitude|prowess|mighty|powerful|invincible|heroic)\b/i],
  ["virtue_dharma", /\b(?:virtuous|righteous|noble|truthful|charitable|self-controlled|grateful|pure)\b/i],
  ["beauty_splendor", /\b(?:splendid|radiant|brilliant|beautiful|lovely|auspicious|melodious|shining)\b/i],
  ["emotion_state", /\b(?:grief|sorrow|joy|delight|fear|anger|indignant|pleased|distressed)\b/i],
];

export function extractFullPropositions(
  record: ShlokaInputRecord,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): ExtractedPropositions {
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const sk = (record.uploadedSanskrit || "").trim();

  const l1 = analyzeEnglishLayer1(en);
  const e1 = runEngine1EnglishSemantic(en);
  const skDeep = analyzeSanskritDeep56(sk, registry);
  const turn = graph.coordToDialogue.get(record.coordinate);

  const clauses = en
    .split(/(?<=[.!?;])\s+|\b(?:and then|and|but|however|while|because|therefore)\b/i)
    .map((c) => c.trim())
    .filter((c) => c.length >= 6);

  const relationships = RELATIONSHIP_RX.filter(([, rx]) => rx.test(en)).map(([name]) => name);
  const descriptions = DESCRIPTION_RX.filter(([, rx]) => rx.test(en)).map(([name]) => name);

  const hasConditionOrRequest = /\b(?:if|unless|listen|hear|please|should be done|do what|request|beg|grant)\b/i.test(en);
  const hasTimePlaceDirection = /\b(?:then|thereafter|before|after|today|now|when|north|south|east|west|forest|mountain|city|palace|river|ocean|rishyamuka|ayodhya|lanka|kishkindha)\b/i.test(en);
  const hasCauseOrConsequence = /\b(?:because|since|therefore|thus|consequently|as a result|so that|in order to)\b/i.test(en);

  const skMatchedWords: string[] = [];
  for (const tok of skDeep.skTeMatched) {
    const mapped = registry.skTeVocab.get(tok);
    if (mapped && mapped.length >= 3 && !skMatchedWords.includes(mapped)) {
      skMatchedWords.push(mapped);
    }
    if (skMatchedWords.length >= 8) break;
  }

  return {
    clauses,
    characters: e1.characters,
    relationships,
    actions: e1.actions,
    descriptions,
    hasNegation: l1.hasNegation,
    hasConditionOrRequest,
    hasTimePlaceDirection,
    hasCauseOrConsequence,
    dialogueSpeaker: turn?.speaker || null,
    dialogueListener: turn?.listener || null,
    skMatchedWords,
  };
}
