import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { getSargaGroupedSplit } from "../lib/offline-telugu-semantic-engine/stage1-sanskrit-mastery";
import { loadStage8Model } from "../lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";
import { extractTrustedHumanGoldDataset } from "../lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";
import { reconstructCompositionalShlokaMeaning } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "reports", "critical-compositional-meaning-audit");
const GOLD_PATH = path.join(ROOT, "data", "expert-reviews", "gold_benchmark_7kandas.json");

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function tokenF1(pred: string, gold: string): number {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[.,!?;:'"()\-।॥]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 1);
  const p = new Set(norm(pred));
  const g = new Set(norm(gold));
  if (p.size === 0 || g.size === 0) return 0;
  let hits = 0;
  for (const w of Array.from(p)) if (g.has(w)) hits++;
  if (hits === 0) return 0;
  const prec = hits / p.size;
  const rec = hits / g.size;
  return Number(((2 * prec * rec) / (prec + rec)).toFixed(4));
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const initialHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    initialHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  const { shlokasByKanda } = loadAndValidateOriginalCorpus();
  const canonicalByCoord = new Map<string, { kaanda: number; sarga: number; shloka: number; sourceSanskrit: string; kandaName: string }>();
  for (const list of Array.from(shlokasByKanda.values())) {
    for (const s of list) canonicalByCoord.set(s.coordinate, s);
  }

  const model = loadStage8Model();
  const stage7Gold = extractTrustedHumanGoldDataset();

  // 1. Evaluate against gold_benchmark_7kandas.json (train/val/test isolated)
  const goldBench = JSON.parse(fs.readFileSync(GOLD_PATH, "utf-8"));
  const benchResults: Array<Record<string, unknown>> = [];
  const testEnScores: number[] = [];
  const testTeScores: number[] = [];
  let testEnCompleteSupported = 0;
  let testTeCompleteSupported = 0;
  let testEnCount = 0;
  let testTeCount = 0;

  for (const entry of goldBench.entries || []) {
    const [k, s, v] = String(entry.coordinate).split(".").map(Number);
    const res = reconstructCompositionalShlokaMeaning({
      kaanda: k,
      sarga: s,
      shloka: v,
      coordinate: entry.coordinate,
      sourceSanskrit: entry.sourceSanskrit,
      split: entry.split,
      model,
      goldRecords: stage7Gold.goldRecords,
    });
    const enF1 = entry.goldEn ? tokenF1(res.englishMeaning, entry.goldEn) : null;
    const teF1 = entry.goldTe ? tokenF1(res.teluguMeaning, entry.goldTe) : null;
    if (entry.split === "test") {
      if (enF1 !== null) {
        testEnScores.push(enF1);
        testEnCount++;
        if (res.englishStatus === "COMPLETE_SUPPORTED" || res.englishStatus === "COMPLETE_VERIFIED") {
          testEnCompleteSupported++;
        }
      }
      if (teF1 !== null) {
        testTeScores.push(teF1);
        testTeCount++;
        if (res.teluguStatus === "COMPLETE_SUPPORTED" || res.teluguStatus === "COMPLETE_VERIFIED") {
          testTeCompleteSupported++;
        }
      }
    }
    benchResults.push({
      coordinate: entry.coordinate,
      split: entry.split,
      englishStatus: res.englishStatus,
      teluguStatus: res.teluguStatus,
      enTokenF1: enF1,
      teTokenF1: teF1,
      englishMeaning: res.englishMeaning,
      teluguMeaning: res.teluguMeaning,
      unresolvedWords: res.unresolvedWords,
    });
  }

  const avg = (xs: number[]) =>
    xs.length === 0 ? null : Number((xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(4));

  // 2. Inspect 21 representative shlokas across all 7 Kandas (3 per Kanda)
  const sampleCoords = [
    "1.1.1", "1.1.2", "1.2.6",
    "2.2.2", "2.9.2", "2.19.1",
    "3.18.10", "3.31.21", "3.56.23",
    "4.2.23", "4.66.5", "4.66.7",
    "5.1.1", "5.1.22", "5.15.54",
    "6.1.1", "6.1.5", "6.18.27",
    "7.1.5", "7.2.19", "7.45.12",
  ];

  const samples21 = sampleCoords.map((coord) => {
    const src = canonicalByCoord.get(coord)!;
    const res = reconstructCompositionalShlokaMeaning({
      kaanda: src.kaanda,
      sarga: src.sarga,
      shloka: src.shloka,
      coordinate: coord,
      sourceSanskrit: src.sourceSanskrit,
      split: getSargaGroupedSplit(src.kaanda, src.sarga),
      model,
      goldRecords: stage7Gold.goldRecords,
    });
    return {
      coordinate: coord,
      kandaName: src.kandaName,
      sourceSanskrit: src.sourceSanskrit,
      wordMeanings: res.wordMeanings.map((w) => ({
        word: w.word,
        pos: w.pos,
        en: w.englishGloss,
        te: w.teluguGloss,
        grounded: w.grounded,
      })),
      semanticRepresentation: {
        subject: res.proposition.subject,
        predicate: res.proposition.predicate,
        object: res.proposition.object,
        recipient: res.proposition.recipient,
        location: res.proposition.location,
        negated: res.proposition.negated,
        conditional: res.proposition.conditional,
        groundedContentRatio: res.proposition.groundedContentRatio,
      },
      teluguMeaning: res.teluguMeaning,
      teluguStatus: res.teluguStatus,
      englishMeaning: res.englishMeaning,
      englishStatus: res.englishStatus,
      internalStatus: res.internalStatus,
      unresolvedNote: res.unresolvedNote,
    };
  });

  const finalHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    finalHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }
  const hashesUnchanged = JSON.stringify(initialHashes) === JSON.stringify(finalHashes);

  const report = {
    generatedAt: new Date().toISOString(),
    benchmarkSummary: {
      totalBenchmarkEntries: goldBench.totalGold,
      splitCounts: goldBench.splitCounts,
      heldoutTestEnglishCount: testEnCount,
      heldoutTestEnglishMeanTokenF1: avg(testEnScores),
      heldoutTestEnglishCompleteSupported: testEnCompleteSupported,
      heldoutTestTeluguCount: testTeCount,
      heldoutTestTeluguMeanTokenF1: avg(testTeScores),
      heldoutTestTeluguCompleteSupported: testTeCompleteSupported,
      stage7IndependentlyVerifiedCount: stage7Gold.independentlyVerifiedCount,
    },
    samples21Count: samples21.length,
    samples21,
    benchResults,
    originalKandaSha256Verified: hashesUnchanged,
  };

  fs.writeFileSync(path.join(OUT_DIR, "critical-meaning-audit.json"), JSON.stringify(report, null, 2), "utf-8");

  console.log(
    `Critical Audit Complete: Samples=${samples21.length} (7 Kandas) | TestEnF1=${avg(testEnScores)} (${testEnCount}) | TestTeF1=${avg(testTeScores)} (${testTeCount}) | HashesOK=${hashesUnchanged}`
  );
  for (const s of samples21) {
    console.log(`\n[${s.coordinate} | ${s.kandaName}] EN=${s.englishStatus} TE=${s.teluguStatus} (internal=${s.internalStatus})`);
    console.log(`  SA: ${s.sourceSanskrit}`);
    console.log(`  TE: ${s.teluguMeaning}`);
    console.log(`  EN: ${s.englishMeaning}`);
    if (s.unresolvedNote) console.log(`  UNRESOLVED: ${s.unresolvedNote}`);
  }
}

main();
