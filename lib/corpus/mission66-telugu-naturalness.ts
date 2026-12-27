import { polishTeluguNaturalness } from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";
import { type SeparatedMeaningEvidence } from "./mission66-meaning-gap-engine";
import { type SentenceLevelAuditResult } from "./mission66-sentence-audit";

export function composeNaturalMission66Telugu(
  existingAudit: SentenceLevelAuditResult,
  gaps: SeparatedMeaningEvidence
): string {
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

  // A. Keep supported direct meaning sentences first
  for (const s of existingAudit.sentences) {
    if (s.role === "DIRECT_SHLOKA_MEANING" && s.supported) {
      pushUnique(s.sentence);
    }
  }

  // Add missing direct meaning parts
  for (const s of gaps.directMeaningParts) {
    if (countTeluguWords(sentences.join(" ")) >= 75) break;
    pushUnique(s);
  }

  // B. Preserve or add supported story context
  for (const s of existingAudit.sentences) {
    if (s.role === "STORY_CONTEXT" && s.supported) {
      pushUnique(s.sentence);
    }
  }
  if (countTeluguWords(sentences.join(" ")) < 72) {
    pushUnique(gaps.storyContextPart);
  }

  // C. Preserve or add supported dialogue context
  for (const s of existingAudit.sentences) {
    if (s.role === "DIALOGUE_CONTEXT" && s.supported) {
      pushUnique(s.sentence);
    }
  }
  if (countTeluguWords(sentences.join(" ")) < 80) {
    pushUnique(gaps.dialogueContextPart);
  }

  // D. Preserve or add supported significance
  for (const s of existingAudit.sentences) {
    if (s.role === "SIGNIFICANCE" && s.supported) {
      pushUnique(s.sentence);
    }
  }
  if (countTeluguWords(sentences.join(" ")) < 85) {
    pushUnique(gaps.significancePart);
  }

  const polished = polishTeluguNaturalness(sentences);
  const sents = polished.split(/(?<=[.।!?])\s+/).filter(Boolean);
  const kept: string[] = [];
  let wc = 0;
  for (const s of sents) {
    const sw = countTeluguWords(s);
    if (kept.length === 0 || wc + sw <= 90) {
      kept.push(s);
      wc += sw;
    } else {
      break;
    }
  }

  return kept.join(" ").trim();
}
