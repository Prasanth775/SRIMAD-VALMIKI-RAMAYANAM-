import fs from "node:fs";
import path from "node:path";
import { getUploadedKandaIndexes, getUploadedSargaShlokas } from "../lib/corpus/uploaded-ramayana-dataset";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const BENCHMARK_OUT = path.join(process.cwd(), "reports", "semantic-learning", "mission30-quality-benchmark.json");

function deterministicPick<T>(arr: T[], count: number): T[] {
  if (arr.length <= count) return arr.slice();
  const out: T[] = [];
  const step = arr.length / count;
  for (let i = 0; i < count; i++) {
    out.push(arr[Math.floor(i * step)]);
  }
  return out;
}

export function generateMission30Benchmark() {
  const authoring = JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as {
    records: Record<string, any>;
  };

  const buckets: Record<"THEMATIC" | "PARTIAL" | "STRONG_PARTIAL" | "SEMANTIC", any[]> = {
    THEMATIC: [],
    PARTIAL: [],
    STRONG_PARTIAL: [],
    SEMANTIC: [],
  };

  for (const r of Object.values(authoring.records)) {
    if (r.matchType in buckets) {
      buckets[r.matchType as keyof typeof buckets].push(r);
    }
  }

  const pendingAll: Array<{ coordinate: string; kanda: number; sarga: number; shloka: number; englishExplanation: string }> = [];
  for (const k of getUploadedKandaIndexes()) {
    for (const s of k.sargas) {
      const items = getUploadedSargaShlokas(k.kandaNumber, s.sargaNumber) || [];
      for (const item of items) {
        if (!authoring.records[item.recordId]) {
          pendingAll.push({
            coordinate: item.recordId,
            kanda: item.kandaNumber,
            sarga: item.sargaNumber,
            shloka: item.shlokaNumber,
            englishExplanation: item.explanation || "",
          });
        }
      }
    }
  }

  const hasTeluguScript = (s: string) => /[\u0C00-\u0C7F]/.test(s || "");

  const samples = {
    THEMATIC: deterministicPick(buckets.THEMATIC, 100),
    PARTIAL: deterministicPick(buckets.PARTIAL, 100),
    STRONG_PARTIAL: deterministicPick(buckets.STRONG_PARTIAL, 100),
    SEMANTIC: deterministicPick(buckets.SEMANTIC, 100),
    PENDING: deterministicPick(pendingAll, 100),
  };

  const summary = {
    THEMATIC: {
      sampled: samples.THEMATIC.length,
      withTeluguScript: samples.THEMATIC.filter((r) => hasTeluguScript(r.teluguMeaning)).length,
      withSanskritCorrespondence: samples.THEMATIC.filter((r) => r.sourceSanskritCorrespondence).length,
      englishFallbackCount: samples.THEMATIC.filter((r) => r.teluguMeaning === r.englishExplanation).length,
    },
    PARTIAL: {
      sampled: samples.PARTIAL.length,
      withTeluguScript: samples.PARTIAL.filter((r) => hasTeluguScript(r.teluguMeaning)).length,
      withSanskritCorrespondence: samples.PARTIAL.filter((r) => r.sourceSanskritCorrespondence).length,
      withPartialNote: samples.PARTIAL.filter((r) => Boolean(r.partialCoverageNote)).length,
    },
    STRONG_PARTIAL: {
      sampled: samples.STRONG_PARTIAL.length,
      withTeluguScript: samples.STRONG_PARTIAL.filter((r) => hasTeluguScript(r.teluguMeaning)).length,
      withSanskritCorrespondence: samples.STRONG_PARTIAL.filter((r) => r.sourceSanskritCorrespondence).length,
    },
    SEMANTIC: {
      sampled: samples.SEMANTIC.length,
      availableTotal: buckets.SEMANTIC.length,
      withTeluguScript: samples.SEMANTIC.filter((r) => hasTeluguScript(r.teluguMeaning)).length,
      withSanskritCorrespondence: samples.SEMANTIC.filter((r) => r.sourceSanskritCorrespondence).length,
    },
    PENDING: {
      sampled: samples.PENDING.length,
      withEnglishExplanation: samples.PENDING.filter((r) => r.englishExplanation.trim().length > 0).length,
    },
  };

  fs.writeFileSync(
    BENCHMARK_OUT,
    JSON.stringify({ summary, samples }, null, 2) + "\n",
    "utf8"
  );
  return summary;
}

if (require.main === module) {
  console.log(JSON.stringify(generateMission30Benchmark(), null, 2));
}
