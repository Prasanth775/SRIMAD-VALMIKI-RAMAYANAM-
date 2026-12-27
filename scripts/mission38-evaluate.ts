import fs from "node:fs";
import path from "node:path";
import {
  composeShlokaTeluguMeaning,
  type Mission37CompositionClass,
} from "../lib/corpus/mission37-compositional-telugu";

const QUEUE_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
const BENCHMARK_500_PATH = path.join(
  process.cwd(),
  "reports",
  "semantic-learning",
  "mission38-500-benchmark.json"
);

export function runMission38Evaluation() {
  const queueDoc = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8")) as {
    queue: Array<{
      coordinate: string;
      kanda: number;
      sarga: number;
      shloka: number;
      uploadedSanskrit: string;
      englishExplanation: string;
    }>;
  };

  const fullCounts: Record<Mission37CompositionClass, number> = {
    COMPLETE_COMPOSITIONAL: 0,
    PARTIAL_COMPOSITIONAL: 0,
    LEXICAL_ONLY: 0,
    AMBIGUOUS: 0,
    UNAVAILABLE: 0,
  };

  // Held-out 500-shloka sample across all 7 Kandas (different offsets from Mission 37)
  const heldOut500: typeof queueDoc.queue = [];
  for (let k = 1; k <= 7; k++) {
    const kItems = queueDoc.queue.filter((q) => q.kanda === k);
    const take = k === 7 ? 500 - heldOut500.length : 71;
    const step = kItems.length / take;
    for (let i = 0; i < take && i < kItems.length; i++) {
      const idx = Math.min(kItems.length - 1, Math.floor(i * step + 1));
      heldOut500.push(kItems[idx]);
    }
  }
  const heldOutCoords = new Set(heldOut500.map((h) => h.coordinate));

  let benchCompletenessSum = 0;
  let benchNaturalnessSum = 0;
  let benchFalsePositives = 0;
  const benchCounts: Record<Mission37CompositionClass, number> = {
    COMPLETE_COMPOSITIONAL: 0,
    PARTIAL_COMPOSITIONAL: 0,
    LEXICAL_ONLY: 0,
    AMBIGUOUS: 0,
    UNAVAILABLE: 0,
  };

  for (const item of queueDoc.queue) {
    const out = composeShlokaTeluguMeaning({
      kaanda: item.kanda,
      sarga: item.sarga,
      shloka: item.shloka,
      coordinate: item.coordinate,
      sourceSanskrit: item.uploadedSanskrit,
    });
    fullCounts[out.classification]++;

    if (heldOutCoords.has(item.coordinate)) {
      benchCounts[out.classification]++;
      benchCompletenessSum += out.completenessScore;
      benchNaturalnessSum += out.naturalnessScore;
      if (out.teluguMeaning && out.teluguMeaning === item.englishExplanation) {
        benchFalsePositives++;
      }
    }
  }

  const benchmark500 = {
    sampledTotal: heldOut500.length,
    byClassification: benchCounts,
    avgCompletenessScore: Number((benchCompletenessSum / Math.max(1, heldOut500.length)).toFixed(3)),
    avgNaturalnessScore: Number((benchNaturalnessSum / Math.max(1, heldOut500.length)).toFixed(3)),
    falsePositivesCount: benchFalsePositives,
  };

  fs.writeFileSync(BENCHMARK_500_PATH, JSON.stringify(benchmark500, null, 2) + "\n", "utf8");

  return {
    pendingAudited: queueDoc.queue.length,
    fullCounts,
    benchmark500,
    newlyPromotedCompleteCount: fullCounts.COMPLETE_COMPOSITIONAL,
  };
}

if (require.main === module) {
  console.log(JSON.stringify(runMission38Evaluation(), null, 2));
}
