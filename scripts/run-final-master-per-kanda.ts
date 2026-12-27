import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import type { BilingualSemanticRecord } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const OUT_PATH = path.join(ROOT, "reports", "final-master-mission", "per_kanda_recalculated_counts.json");

function main() {
  const kandaStats: Array<Record<string, unknown>> = [];
  let grandTotal = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const parsed = JSON.parse(fs.readFileSync(path.join(LIVE_DIR, spec.out), "utf-8"));
    const records = Object.values((parsed?.records || {}) as Record<string, BilingualSemanticRecord>);
    grandTotal += records.length;

    const en: Record<string, number> = {};
    const te: Record<string, number> = {};
    for (const r of records) {
      const enTier =
        String(r.englishOutputType) === "INSUFFICIENT_EVIDENCE"
          ? "INSUFFICIENT_EVIDENCE"
          : r.englishCompleteTier || String(r.englishOutputType);
      const teTier =
        String(r.teluguOutputType) === "INSUFFICIENT_EVIDENCE"
          ? "INSUFFICIENT_EVIDENCE"
          : r.teluguCompleteTier || String(r.teluguOutputType);
      en[enTier] = (en[enTier] || 0) + 1;
      te[teTier] = (te[teTier] || 0) + 1;
    }

    const enMeaningful = records.length - (en.INSUFFICIENT_EVIDENCE || 0);
    const teMeaningful = records.length - (te.INSUFFICIENT_EVIDENCE || 0);
    kandaStats.push({
      kanda: spec.kaanda,
      name: spec.name,
      total: records.length,
      enMeaningful,
      enPercent: Number(((enMeaningful / Math.max(1, records.length)) * 100).toFixed(2)),
      teMeaningful,
      tePercent: Number(((teMeaningful / Math.max(1, records.length)) * 100).toFixed(2)),
      enCounts: en,
      teCounts: te,
    });
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify({ generatedAt: new Date().toISOString(), grandTotal, kandaStats }, null, 2), "utf-8");
  console.log(`Recalculated ${grandTotal} records across ${kandaStats.length} Kandas.`);
  for (const k of kandaStats) {
    console.log(`Kanda ${k.kanda} (${k.name}): ${k.total} | EN ${k.enMeaningful} (${k.enPercent}%) | TE ${k.teMeaningful} (${k.tePercent}%)`);
  }
}

main();
