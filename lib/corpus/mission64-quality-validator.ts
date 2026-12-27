import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";
import {
  verifyThreeSourceMatch,
  type ThreeSourceVerificationResult,
} from "./mission62-flexible-match-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";

export interface Mission64QualityScores {
  meaningCompleteness: number;
  sanskritEnglishTeluguAlignment: number;
  storyRelevance: number;
  characterAccuracy: number;
  dialogueAccuracy: number;
  naturalTelugu: number;
  repetitionFree: number;
  unsupportedFree: number;
  overallScore: number;
}

export interface Mission64QualityGateResult {
  passed: boolean;
  scores: Mission64QualityScores;
  issues: string[];
  verification: ThreeSourceVerificationResult;
}

export function validateMission64Quality(
  record: ShlokaInputRecord,
  candidateTelugu: string,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): Mission64QualityGateResult {
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const te = (candidateTelugu || "").trim();
  const issues: string[] = [];

  const verification = verifyThreeSourceMatch(sk, en, te, registry, record.matchType);
  if (!verification.valid) {
    issues.push(...verification.reasons);
  }

  const wc = countTeluguWords(te);
  const sents = te.split(/(?<=[.।!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const uniqueSents = new Set(sents.map((s) => s.replace(/[\s.।!?]+/g, "")));

  const repetitionFree = sents.length > 0 ? Number((uniqueSents.size / sents.length).toFixed(3)) : 0;
  if (repetitionFree < 1) issues.push("DUPLICATE_SENTENCE");

  const hasTelugu = /[\u0C00-\u0C7F]/.test(te);
  const hasEnglishLeak = /[a-zA-Z]{5,}/.test(te);
  if (!hasTelugu) issues.push("MISSING_TELUGU");
  if (hasEnglishLeak) issues.push("UNTRANSLATED_ENGLISH");

  const naturalTelugu = hasTelugu && !hasEnglishLeak ? 0.95 : hasTelugu ? 0.65 : 0;
  const meaningCompleteness = wc >= 50 ? 0.96 : wc >= 30 ? 0.85 : wc >= 15 ? 0.68 : 0.45;
  const sanskritEnglishTeluguAlignment = verification.supportScore;
  const characterAccuracy = verification.hallucinatedCharacters.length === 0 ? 1.0 : 0.0;
  const unsupportedFree = Number(Math.max(0, 1 - verification.unsupportedRatio).toFixed(3));

  const sargaNode = graph.sargas.get(`${record.kanda}.${record.sarga}`);
  const hasStoryMarker = /(?:కాండ|సర్గ|కథా|సందర్భం|సంభాషణ|ఘట్టం|వృత్తాంతం)/.test(te);
  const storyRelevance = sargaNode && hasStoryMarker ? 0.92 : sargaNode ? 0.72 : 0.6;
  const dialogueAccuracy = graph.coordToDialogue.has(record.coordinate)
    ? /సంభాషణ|వివరిస్తున్నారు|తెలియజేస్తున్నారు|వినండి|అడిగారు/.test(te)
      ? 0.95
      : 0.75
    : 0.9;

  const overallScore = Number(
    (
      0.2 * meaningCompleteness +
      0.2 * sanskritEnglishTeluguAlignment +
      0.15 * storyRelevance +
      0.15 * characterAccuracy +
      0.1 * dialogueAccuracy +
      0.1 * naturalTelugu +
      0.05 * repetitionFree +
      0.05 * unsupportedFree
    ).toFixed(3)
  );

  const passed =
    verification.valid &&
    verification.hallucinatedCharacters.length === 0 &&
    hasTelugu &&
    !hasEnglishLeak &&
    repetitionFree >= 0.99;

  return {
    passed,
    scores: {
      meaningCompleteness,
      sanskritEnglishTeluguAlignment,
      storyRelevance,
      characterAccuracy,
      dialogueAccuracy,
      naturalTelugu,
      repetitionFree,
      unsupportedFree,
      overallScore,
    },
    issues,
    verification,
  };
}
