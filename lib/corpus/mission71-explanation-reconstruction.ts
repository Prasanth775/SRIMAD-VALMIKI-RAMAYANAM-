import { polishTeluguNaturalness, type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";
import { verifyThreeSourceMatch } from "./mission62-flexible-match-engine";
import { extractLayerAMeaning } from "./mission63-story-context-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { recoverDeepPropositions71 } from "./mission71-deep-proposition-recovery";
import { recoverStoryGap71 } from "./mission71-story-gap-recovery";

export function reconstructExplanation71(
  record: ShlokaInputRecord,
  currentTelugu: string,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): {
  reconstructedTelugu: string;
  addedPropositionsCount: number;
  addedStoryContext: boolean;
} {
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();

  const directSents: string[] = [];
  const storySents: string[] = [];
  const clarificationSents: string[] = [];
  const seen = new Set<string>();

  const pushTo = (arr: string[], sent: string | null) => {
    if (!sent) return;
    const clean = sent.trim();
    if (!clean) return;
    const key = clean.replace(/[\s.।!?]+/g, "").slice(0, 26);
    if (seen.has(key)) return;
    seen.add(key);
    arr.push(clean.endsWith(".") || clean.endsWith("।") ? clean : `${clean}.`);
  };

  const isStory = (s: string) => /(?:కాండలోని|సర్గలో|కథాభాగంలో|వృత్తాంతం కొనసాగుతోంది|సంభాషణ)/.test(s);

  // 1. Preserve valid existing sentences in proper buckets
  const existingVer = verifyThreeSourceMatch(sk, en, currentTelugu, registry, record.matchType);
  if (existingVer.valid && currentTelugu.trim()) {
    for (const s of currentTelugu.split(/(?<=[.।!?])\s+/).map((x) => x.trim()).filter(Boolean)) {
      if (isStory(s)) pushTo(storySents, s);
      else pushTo(directSents, s);
    }
  } else {
    const layerA = extractLayerAMeaning(sk, en, registry);
    for (const s of layerA.primarySentencesTe) pushTo(directSents, s);
  }

  // 2. Recover missing deep propositions
  const propRec = recoverDeepPropositions71(record, [...directSents, ...storySents].join(" "), graph, registry);
  let addedPropositionsCount = 0;
  for (const s of propRec.candidateSentences) {
    if (countTeluguWords([...directSents, ...clarificationSents].join(" ")) >= 72) break;
    pushTo(clarificationSents, s);
    addedPropositionsCount++;
  }

  // 3. Recover missing story context
  const storyGap = recoverStoryGap71(record, [...directSents, ...storySents].join(" "), graph, registry);
  if (storyGap.recovered && storyGap.storySentenceTe) {
    pushTo(storySents, storyGap.storySentenceTe);
  }

  // Order: 1. Complete direct Sanskrit meaning -> 2. Relevant story/dialogue context -> 3. Clarification
  const ordered = polishTeluguNaturalness([...directSents, ...storySents, ...clarificationSents]);
  const sents = ordered.split(/(?<=[.।!?])\s+/).filter(Boolean);
  const kept: string[] = [];
  let wc = 0;
  for (const s of sents) {
    const sw = countTeluguWords(s);
    if (kept.length === 0 || wc + sw <= 90) {
      kept.push(s);
      wc += sw;
    } else break;
  }

  return {
    reconstructedTelugu: kept.join(" ").trim(),
    addedPropositionsCount,
    addedStoryContext: storyGap.recovered,
  };
}
