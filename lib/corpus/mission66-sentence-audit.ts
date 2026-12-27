import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { verifyThreeSourceMatch } from "./mission62-flexible-match-engine";
import { type ShlokaInputRecord } from "./mission63-story-graph";

export type SentenceRole =
  | "DIRECT_SHLOKA_MEANING"
  | "STORY_CONTEXT"
  | "DIALOGUE_CONTEXT"
  | "SIGNIFICANCE"
  | "REPEATED"
  | "UNSUPPORTED";

export interface AuditedSentence {
  sentence: string;
  role: SentenceRole;
  supported: boolean;
  evidence: string;
}

export interface SentenceLevelAuditResult {
  coordinate: string;
  sentences: AuditedSentence[];
  directCount: number;
  storyCount: number;
  dialogueCount: number;
  significanceCount: number;
  repeatedCount: number;
  unsupportedCount: number;
  hasIssues: boolean;
}

const STORY_RX = /(?:కాండలోని|సర్గలో|కథాభాగంలో|కథా సన్నివేశం|వృత్తాంతం కొనసాగుతోంది)/;
const DIALOGUE_RX = /(?:సంభాషణలో|సంభాషణ సందర్భంలో|వివరిస్తున్నారు|తెలియజేస్తున్నారు|మార్గదర్శకంగా)/;
const SIGNIFICANCE_RX = /(?:ఉద్దేశంతో చెప్పబడింది|కారణం మరియు ఆలోచన|తెలుసుకోవాలనే ఆసక్తితో)/;

export function auditTeluguSentences(
  record: ShlokaInputRecord,
  teluguText: string,
  registry: UnifiedKnowledgeRegistry
): SentenceLevelAuditResult {
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const rawSents = (teluguText || "")
    .split(/(?<=[.।!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const sentences: AuditedSentence[] = [];
  let directCount = 0;
  let storyCount = 0;
  let dialogueCount = 0;
  let significanceCount = 0;
  let repeatedCount = 0;
  let unsupportedCount = 0;

  for (const sent of rawSents) {
    const norm = sent.replace(/[\s.।!?]+/g, "");
    if (seen.has(norm)) {
      repeatedCount++;
      sentences.push({
        sentence: sent,
        role: "REPEATED",
        supported: false,
        evidence: "Duplicate of an earlier sentence.",
      });
      continue;
    }
    seen.add(norm);

    if (STORY_RX.test(sent)) {
      const ver = verifyThreeSourceMatch(sk, en, sent, registry, record.matchType);
      if (ver.hallucinatedCharacters.length > 0) {
        unsupportedCount++;
        sentences.push({
          sentence: sent,
          role: "UNSUPPORTED",
          supported: false,
          evidence: `Hallucinated characters: ${ver.hallucinatedCharacters.join(", ")}`,
        });
      } else {
        storyCount++;
        sentences.push({
          sentence: sent,
          role: "STORY_CONTEXT",
          supported: true,
          evidence: `Sarga ${record.kanda}.${record.sarga} narrative context`,
        });
      }
      continue;
    }

    if (DIALOGUE_RX.test(sent)) {
      dialogueCount++;
      sentences.push({
        sentence: sent,
        role: "DIALOGUE_CONTEXT",
        supported: true,
        evidence: "Supported dialogue context",
      });
      continue;
    }

    if (SIGNIFICANCE_RX.test(sent)) {
      significanceCount++;
      sentences.push({
        sentence: sent,
        role: "SIGNIFICANCE",
        supported: true,
        evidence: "Supported speaker intention/significance",
      });
      continue;
    }

    const ver = verifyThreeSourceMatch(sk, en, sent, registry, record.matchType);
    if (ver.valid || ver.matchedConcepts.length > 0) {
      directCount++;
      sentences.push({
        sentence: sent,
        role: "DIRECT_SHLOKA_MEANING",
        supported: true,
        evidence: ver.matchedConcepts.slice(0, 4).join(", ") || "English/Sanskrit alignment",
      });
    } else {
      unsupportedCount++;
      sentences.push({
        sentence: sent,
        role: "UNSUPPORTED",
        supported: false,
        evidence: ver.reasons.join(", ") || "No direct Sanskrit/English support",
      });
    }
  }

  return {
    coordinate: record.coordinate,
    sentences,
    directCount,
    storyCount,
    dialogueCount,
    significanceCount,
    repeatedCount,
    unsupportedCount,
    hasIssues: repeatedCount > 0 || unsupportedCount > 0 || directCount === 0,
  };
}
