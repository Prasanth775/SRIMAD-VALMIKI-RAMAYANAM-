import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";
import { hasProhibitedEnglishFiller } from "../lib/offline-telugu-semantic-engine/english-quality-evaluator";
import type { BilingualSemanticRecord } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const OUT_DIR = path.join(ROOT, "reports", "phase30-meaning-expansion");

export function computeLengthStats(counts: number[]) {
  if (counts.length === 0) return { avg: 0, median: 0, min: 0, max: 0 };
  const sorted = [...counts].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return {
    avg: Number((sum / sorted.length).toFixed(2)),
    median,
    min: sorted[0],
    max: sorted[sorted.length - 1],
  };
}

function hasDuplicateSentence(text: string): boolean {
  const sents = text
    .split(".")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 5);
  return new Set(sents).size < sents.length;
}

function hasRepeatedPhrase(text: string): boolean {
  return /\b(\w{4,})\s+\1\b/i.test(text);
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const enWordCounts: number[] = [];
  const teWordCounts: number[] = [];
  const enTiers: Record<string, number> = {};
  const teTiers: Record<string, number> = {};
  let enVeryShort = 0;
  let teVeryShort = 0;
  let enDupSent = 0;
  let teDupSent = 0;
  let enRepPhrase = 0;
  let teRepPhrase = 0;
  let enUnsupported = 0;
  let teUnsupported = 0;

  const perKanda: Array<Record<string, unknown>> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const parsed = JSON.parse(fs.readFileSync(path.join(LIVE_DIR, spec.out), "utf-8"));
    const records = Object.values((parsed?.records || {}) as Record<string, BilingualSemanticRecord>);
    const kEn: number[] = [];
    const kTe: number[] = [];

    for (const r of records) {
      const enT =
        String(r.englishOutputType) === "INSUFFICIENT_EVIDENCE"
          ? "INSUFFICIENT_EVIDENCE"
          : r.englishCompleteTier || String(r.englishOutputType);
      const teT =
        String(r.teluguOutputType) === "INSUFFICIENT_EVIDENCE"
          ? "INSUFFICIENT_EVIDENCE"
          : r.teluguCompleteTier || String(r.teluguOutputType);
      enTiers[enT] = (enTiers[enT] || 0) + 1;
      teTiers[teT] = (teTiers[teT] || 0) + 1;

      const enW = (r.englishMeaning || "").trim().split(/\s+/).filter(Boolean).length;
      const teW = (r.teluguMeaning || "").trim().split(/\s+/).filter(Boolean).length;
      enWordCounts.push(enW);
      teWordCounts.push(teW);
      kEn.push(enW);
      kTe.push(teW);

      if (enW > 0 && enW < 5) enVeryShort++;
      if (teW > 0 && teW < 5) teVeryShort++;
      if (hasDuplicateSentence(r.englishMeaning || "")) enDupSent++;
      if (hasDuplicateSentence(r.teluguMeaning || "")) teDupSent++;
      if (hasRepeatedPhrase(r.englishMeaning || "")) enRepPhrase++;
      if (hasRepeatedPhrase(r.teluguMeaning || "")) teRepPhrase++;
      if (hasProhibitedEnglishFiller(r.englishMeaning || "")) enUnsupported++;
      if (hasProhibitedFiller(r.teluguMeaning || "")) teUnsupported++;
    }

    perKanda.push({
      kanda: spec.kaanda,
      name: spec.name,
      total: records.length,
      englishLength: computeLengthStats(kEn),
      teluguLength: computeLengthStats(kTe),
    });
  }

  const report = {
    generatedAt: new Date().toISOString(),
    totalRecords: enWordCounts.length,
    english: {
      ...computeLengthStats(enWordCounts),
      tiers: enTiers,
      veryShortUnder5Words: enVeryShort,
      duplicateSentenceCount: enDupSent,
      repeatedPhraseCount: enRepPhrase,
      unsupportedDetailCount: enUnsupported,
    },
    telugu: {
      ...computeLengthStats(teWordCounts),
      tiers: teTiers,
      veryShortUnder5Words: teVeryShort,
      duplicateSentenceCount: teDupSent,
      repeatedPhraseCount: teRepPhrase,
      unsupportedDetailCount: teUnsupported,
    },
    perKanda,
  };

  fs.writeFileSync(path.join(OUT_DIR, "phase30_length_distribution.json"), JSON.stringify(report, null, 2), "utf-8");
  console.log(
    `Baseline 22,681: EN avg=${report.english.avg} (med=${report.english.median}, short=${enVeryShort}) | TE avg=${report.telugu.avg} (med=${report.telugu.median}, short=${teVeryShort})`
  );
}

main();
