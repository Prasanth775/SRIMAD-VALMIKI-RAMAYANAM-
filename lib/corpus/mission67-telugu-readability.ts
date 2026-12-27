import { polishTeluguNaturalness } from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";

export function refineTeluguReadability(
  currentTelugu: string,
  restorableSentences: string[],
  preservedAdditions: string[],
  maxWords = 90
): string {
  const sentences: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (sent: string) => {
    const clean = sent.trim();
    if (!clean) return;
    const norm = clean.replace(/[\s.।!?]+/g, "").slice(0, 28);
    if (seen.has(norm)) return;
    seen.add(norm);
    sentences.push(clean.endsWith(".") || clean.endsWith("।") ? clean : `${clean}.`);
  };

  // 1. Keep current direct sentences first, followed by restorable direct sentences
  const currentSents = (currentTelugu || "").split(/(?<=[.।!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const storySents: string[] = [];
  const isStory = (s: string) => /(?:కాండలోని|సర్గలో|కథాభాగంలో|సంభాషణ|వృత్తాంతం కొనసాగుతోంది)/.test(s);

  for (const s of currentSents) {
    if (isStory(s)) storySents.push(s);
    else pushUnique(s);
  }

  for (const s of restorableSentences) {
    if (countTeluguWords(sentences.join(" ")) >= maxWords - 12) break;
    if (isStory(s)) storySents.push(s);
    else pushUnique(s);
  }

  for (const s of preservedAdditions) {
    if (countTeluguWords(sentences.join(" ")) >= maxWords - 10) break;
    if (isStory(s)) storySents.push(s);
    else pushUnique(s);
  }

  // 2. Append story/dialogue context at the end for natural flow
  for (const s of storySents) {
    if (countTeluguWords(sentences.join(" ")) >= maxWords) break;
    pushUnique(s);
  }

  const polished = polishTeluguNaturalness(sentences);
  const finalSents = polished.split(/(?<=[.।!?])\s+/).filter(Boolean);
  const kept: string[] = [];
  let wc = 0;
  for (const s of finalSents) {
    const sw = countTeluguWords(s);
    if (kept.length === 0 || wc + sw <= maxWords) {
      kept.push(s);
      wc += sw;
    } else {
      break;
    }
  }

  return kept.join(" ").trim();
}
