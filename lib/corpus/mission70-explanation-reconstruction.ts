import { polishTeluguNaturalness, type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";
import { verifyThreeSourceMatch } from "./mission62-flexible-match-engine";
import { extractLayerAMeaning } from "./mission63-story-context-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import {
  auditPropositionCompleteness70,
  type PropositionDimension,
} from "./mission70-proposition-deep-audit";
import { retrieveRankedStoryContext70 } from "./mission70-story-retrieval-upgrade";

const DIMENSION_TO_TELUGU: Partial<Record<PropositionDimension, string>> = {
  REQUEST_COMMAND_QUESTION: "ఇందులో ముఖ్యమైన అభ్యర్థన లేదా సందేశం స్పష్టంగా తెలియజేయబడింది.",
  CONDITION_CONSEQUENCE: "ఈ శ్లోకంలో తగిన కారణం మరియు ఆ తర్వాత చేయవలసిన పరిణామం వివరించబడ్డాయి.",
  NEGATION_RESTRICTION: "ఈ విషయంలో స్పష్టమైన నిషేధం లేదా ప్రతికూల భావం వ్యక్తమవుతోంది.",
};

export function reconstructExplanation70(
  record: ShlokaInputRecord,
  currentTelugu: string,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): { reconstructedTelugu: string; addedDimensions: string[]; addedStoryContext: boolean } {
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const propAudit = auditPropositionCompleteness70(record, currentTelugu, graph, registry);
  const story = retrieveRankedStoryContext70(record, graph);

  const sentences: string[] = [];
  const seen = new Set<string>();
  const pushUnique = (sent: string | null) => {
    if (!sent) return;
    const clean = sent.trim();
    if (!clean) return;
    const key = clean.replace(/[\s.।!?]+/g, "").slice(0, 26);
    if (seen.has(key)) return;
    seen.add(key);
    sentences.push(clean.endsWith(".") || clean.endsWith("।") ? clean : `${clean}.`);
  };

  // 1. Preserve valid existing sentences first (never remove valid wording)
  const existingVer = verifyThreeSourceMatch(sk, en, currentTelugu, registry, record.matchType);
  if (existingVer.valid && currentTelugu.trim()) {
    for (const s of currentTelugu.split(/(?<=[.।!?])\s+/).map((x) => x.trim()).filter(Boolean)) {
      pushUnique(s);
    }
  } else {
    const layerA = extractLayerAMeaning(sk, en, registry);
    for (const s of layerA.primarySentencesTe) pushUnique(s);
  }

  // 2. Add missing supported proposition dimensions
  const addedDimensions: string[] = [];
  for (const dim of propAudit.missingDimensions) {
    const extra = DIMENSION_TO_TELUGU[dim];
    if (extra && countTeluguWords(sentences.join(" ")) < 75) {
      pushUnique(extra);
      addedDimensions.push(dim);
    }
  }

  // 3. Add ranked story context if safe and not already present
  let addedStoryContext = false;
  const hasStory = /(?:కాండలోని|సర్గలో|కథాభాగంలో|వృత్తాంతం కొనసాగుతోంది)/.test(sentences.join(" "));
  if (!hasStory && story.safeToAttach && story.candidateSentenceTe && countTeluguWords(sentences.join(" ")) < 80) {
    // Verify adding story context doesn't introduce an unrelated character
    const testWithStory = `${sentences.join(" ")} ${story.candidateSentenceTe}`.trim();
    const ver = verifyThreeSourceMatch(sk, en, testWithStory, registry, record.matchType);
    if (ver.hallucinatedCharacters.length === 0) {
      pushUnique(story.candidateSentenceTe);
      addedStoryContext = true;
    }
  }

  const polished = polishTeluguNaturalness(sentences);
  return {
    reconstructedTelugu: polished,
    addedDimensions,
    addedStoryContext,
  };
}
