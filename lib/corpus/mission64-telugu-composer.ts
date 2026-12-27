import { polishTeluguNaturalness } from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";
import {
  extractLayerBStoryContext,
  extractLayerCConversationContext,
} from "./mission63-story-context-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import {
  type ExistingExplanationAnalysis,
  type SanskritEnglishMeaningAnalysis,
} from "./mission64-meaning-analyzer";

export function composeExpandedTelugu(
  record: ShlokaInputRecord,
  existing: ExistingExplanationAnalysis,
  meaning: SanskritEnglishMeaningAnalysis,
  graph: RamayanaStoryGraph
): string {
  const teOrig = (record.teluguExplanation || "").trim();
  const layerB = extractLayerBStoryContext(record, graph);
  const layerC = extractLayerCConversationContext(record, graph);

  const sentences: string[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (sent: string) => {
    const clean = sent.trim();
    if (!clean) return;
    const key = clean.replace(/[\s.।!?]+/g, "").slice(0, 28);
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    sentences.push(clean.endsWith(".") || clean.endsWith("।") ? clean : `${clean}.`);
  };

  // 1. Start from valid existing sentences if existing explanation is not invalid/broken
  const existingValid = !existing.missingComponents.includes("VALID_MEANING") && existing.hallucinatedCharacters.length === 0;
  if (existingValid && teOrig) {
    const origSents = teOrig
      .split(/(?<=[.।!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const s of origSents) {
      pushUnique(s);
    }
  } else {
    // Use primary Sanskrit-English meaning sentences
    for (const s of meaning.primarySentencesTe) {
      pushUnique(s);
    }
  }

  // 2. Add missing primary meaning components if still below 50 words
  if (countTeluguWords(sentences.join(" ")) < 50) {
    for (const s of meaning.primarySentencesTe) {
      if (countTeluguWords(sentences.join(" ")) >= 68) break;
      pushUnique(s);
    }
  }

  // 3. Add intention/purpose only when supported by source and within target budget
  if (meaning.intentionTe && countTeluguWords(sentences.join(" ")) < 62) {
    pushUnique(meaning.intentionTe);
  }

  // 4. Add grounded Layer B story context (if not already present)
  if (layerB.storySentenceTe && countTeluguWords(sentences.join(" ")) < 65) {
    pushUnique(layerB.storySentenceTe);
  }

  // 5. Add grounded Layer C dialogue context (if dialogue & within budget)
  if (layerC.isDialogue && layerC.conversationSentenceTe && countTeluguWords(sentences.join(" ")) < 72) {
    pushUnique(layerC.conversationSentenceTe);
  }

  const polished = polishTeluguNaturalness(sentences);
  const finalSents = polished.split(/(?<=[.।!?])\s+/).filter(Boolean);

  // Respect 50-80 ideal ceiling without cutting off the first essential sentence
  const kept: string[] = [];
  let totalWc = 0;
  for (const s of finalSents) {
    const sw = countTeluguWords(s);
    if (kept.length === 0 || totalWc + sw <= 80) {
      kept.push(s);
      totalWc += sw;
    } else {
      break;
    }
  }

  return kept.join(" ").trim();
}
