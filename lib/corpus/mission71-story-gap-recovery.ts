import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { verifyThreeSourceMatch } from "./mission62-flexible-match-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { retrieveRankedStoryContext70 } from "./mission70-story-retrieval-upgrade";

export interface StoryGapRecoveryResult71 {
  recovered: boolean;
  storySentenceTe: string | null;
  sargaKey: string;
  evidenceStrength: number;
}

export function recoverStoryGap71(
  record: ShlokaInputRecord,
  currentTelugu: string,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): StoryGapRecoveryResult71 {
  const hasStory = /(?:కాండలోని|సర్గలో|కథాభాగంలో|వృత్తాంతం కొనసాగుతోంది)/.test(currentTelugu);
  const story = retrieveRankedStoryContext70(record, graph);

  if (hasStory || !story.safeToAttach || !story.candidateSentenceTe) {
    return {
      recovered: false,
      storySentenceTe: null,
      sargaKey: story.sargaKey,
      evidenceStrength: story.evidenceStrength,
    };
  }

  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const combined = `${currentTelugu.trim()} ${story.candidateSentenceTe}`.trim();
  const ver = verifyThreeSourceMatch(sk, en, combined, registry, record.matchType);

  if (ver.hallucinatedCharacters.length === 0) {
    return {
      recovered: true,
      storySentenceTe: story.candidateSentenceTe,
      sargaKey: story.sargaKey,
      evidenceStrength: story.evidenceStrength,
    };
  }

  return {
    recovered: false,
    storySentenceTe: null,
    sargaKey: story.sargaKey,
    evidenceStrength: story.evidenceStrength,
  };
}
