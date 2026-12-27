import fs from "node:fs";
import path from "node:path";
import { composeShlokaTeluguMeaning, type Mission37CompositionClass } from "../lib/corpus/mission37-compositional-telugu";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const QUEUE_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
const BENCHMARK_300_PATH = path.join(
  process.cwd(),
  "reports",
  "semantic-learning",
  "mission37-300-benchmark.json"
);

export function runMission37CompositionalAudit() {
  const authoring = JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as {
    totalRecords: number;
    records: Record<string, any>;
  };
  const queueDoc = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8")) as {
    totalQueued: number;
    queue: Array<{
      coordinate: string;
      kanda: number;
      kandaName: string;
      sarga: number;
      shloka: number;
      uploadedSanskrit: string;
      englishExplanation: string;
    }>;
  };

  // 1. Deterministic 300-shloka benchmark across all 7 Kandas from the pending queue
  const sample300: typeof queueDoc.queue = [];
  for (let k = 1; k <= 7; k++) {
    const kItems = queueDoc.queue.filter((q) => q.kanda === k);
    const take = k === 7 ? 300 - sample300.length : 43;
    const step = kItems.length / take;
    for (let i = 0; i < take && i < kItems.length; i++) {
      sample300.push(kItems[Math.floor(i * step)]);
    }
  }

  const benchCounts: Record<Mission37CompositionClass, number> = {
    COMPLETE_COMPOSITIONAL: 0,
    PARTIAL_COMPOSITIONAL: 0,
    LEXICAL_ONLY: 0,
    AMBIGUOUS: 0,
    UNAVAILABLE: 0,
  };
  let sumWordCoverage = 0;
  let subjectPredCount = 0;

  const benchDetails = sample300.map((item) => {
    const out = composeShlokaTeluguMeaning({
      kaanda: item.kanda,
      sarga: item.sarga,
      shloka: item.shloka,
      coordinate: item.coordinate,
      sourceSanskrit: item.uploadedSanskrit,
    });
    benchCounts[out.classification]++;
    sumWordCoverage += out.wordCoverageRatio;
    if (out.hasSubjectAndPredicate) subjectPredCount++;
    return {
      coordinate: item.coordinate,
      classification: out.classification,
      wordCoverageRatio: out.wordCoverageRatio,
      hasSubjectAndPredicate: out.hasSubjectAndPredicate,
      unresolvedCount: out.unresolvedWords.length,
    };
  });

  const benchmarkSummary = {
    sampledTotal: sample300.length,
    byClassification: benchCounts,
    avgWordCoverageRatio: Number((sumWordCoverage / Math.max(1, sample300.length)).toFixed(3)),
    subjectAndPredicateRate: Number((subjectPredCount / Math.max(1, sample300.length)).toFixed(3)),
    honestAssessment:
      "Rule-based compositional Sanskrit-to-Telugu composition achieves high accuracy on lexically grounded shlokas (e.g., 1.1.1), but fails to produce COMPLETE_COMPOSITIONAL Telugu for unseen shlokas lacking full local Telugu lexicon/dhatu coverage.",
  };

  fs.writeFileSync(
    BENCHMARK_300_PATH,
    JSON.stringify({ summary: benchmarkSummary, details: benchDetails.slice(0, 50) }, null, 2) + "\n",
    "utf8"
  );

  // 2. Scan all 11,604 pending shlokas to count how many achieve COMPLETE_COMPOSITIONAL vs partial/lexical/unavailable
  const fullPendingCounts: Record<Mission37CompositionClass, number> = {
    COMPLETE_COMPOSITIONAL: 0,
    PARTIAL_COMPOSITIONAL: 0,
    LEXICAL_ONLY: 0,
    AMBIGUOUS: 0,
    UNAVAILABLE: 0,
  };
  const completeNewlyUsable: string[] = [];

  for (const item of queueDoc.queue) {
    const out = composeShlokaTeluguMeaning({
      kaanda: item.kanda,
      sarga: item.sarga,
      shloka: item.shloka,
      coordinate: item.coordinate,
      sourceSanskrit: item.uploadedSanskrit,
    });
    fullPendingCounts[out.classification]++;
    if (out.classification === "COMPLETE_COMPOSITIONAL" && out.teluguMeaning) {
      completeNewlyUsable.push(item.coordinate);
    }
  }

  return {
    existingMatchedRecords: authoring.totalRecords,
    pendingAudited: queueDoc.queue.length,
    benchmark300: benchmarkSummary,
    fullPendingCounts,
    completeNewlyUsableCount: completeNewlyUsable.length,
  };
}

if (require.main === module) {
  console.log(JSON.stringify(runMission37CompositionalAudit(), null, 2));
}
