import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { getCoordinateSplit } from "../lib/offline-telugu-semantic-engine/expert-review-store";
import { setSanskritLearnerEnabled } from "../lib/offline-telugu-semantic-engine/sanskrit-model-runtime";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import type { BilingualSemanticRecord, ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const GOLD_PATH = path.join(ROOT, "data", "expert-reviews", "gold_benchmark_7kandas.json");
const OUT_DIR = path.join(ROOT, "reports", "phase3-deep-sanskrit");

function main() {
  fs.mkdirSync(path.dirname(GOLD_PATH), { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 1. Build leak-free Gold Benchmark strictly from human-verified COMPLETE_VERIFIED records
  const goldEntries: Array<{
    coordinate: string;
    kandaName: string;
    split: string;
    sourceSanskrit: string;
    goldEn: string | null;
    goldTe: string | null;
  }> = [];
  const seenSanskrit = new Set<string>();
  const splitCounts = { train: 0, validation: 0, test: 0 };

  const heldOutTestInputs: ValidatedShlokaInput[] = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const parsed = JSON.parse(fs.readFileSync(path.join(LIVE_DIR, spec.out), "utf-8"));
    const records = (parsed?.records || {}) as Record<string, BilingualSemanticRecord>;
    for (const rec of Object.values(records)) {
      const split = getCoordinateSplit(rec.coordinate);
      const isGoldEn = rec.englishCompleteTier === "COMPLETE_VERIFIED";
      const isGoldTe = rec.teluguCompleteTier === "COMPLETE_VERIFIED";
      const normText = rec.sourceSanskrit.replace(/\s+/g, " ").trim();

      if ((isGoldEn || isGoldTe) && !seenSanskrit.has(normText)) {
        seenSanskrit.add(normText);
        splitCounts[split]++;
        goldEntries.push({
          coordinate: rec.coordinate,
          kandaName: spec.name,
          split,
          sourceSanskrit: rec.sourceSanskrit,
          goldEn: isGoldEn ? rec.englishMeaning : null,
          goldTe: isGoldTe ? rec.teluguMeaning : null,
        });
      }

      if (split === "test" && heldOutTestInputs.length < 350) {
        heldOutTestInputs.push({
          kaanda: rec.kaanda,
          kandaName: spec.name,
          sarga: rec.sarga,
          shloka: rec.shloka,
          coordinate: rec.coordinate,
          sourceSanskrit: rec.sourceSanskrit,
        });
      }
    }
  }

  fs.writeFileSync(
    GOLD_PATH,
    JSON.stringify({ schemaVersion: 1, totalGold: goldEntries.length, splitCounts, entries: goldEntries }, null, 2),
    "utf-8"
  );

  // 2. CPU-friendly ML Ablation on 350 held-out test-split shlokas: Rule-only vs Rule+Learner Ensemble
  const evalMode = (learnerOn: boolean) => {
    setSanskritLearnerEnabled(learnerOn);
    let grammarAnchored = 0;
    let subjectResolved = 0;
    let predicateResolved = 0;
    let enMeaningful = 0;
    let teMeaningful = 0;
    for (const input of heldOutTestInputs) {
      const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
      if (bilingualRecord.grammarEvidence?.some((g) => g.includes("dhatu:") || g.includes("lakara:"))) {
        grammarAnchored++;
      }
      if (bilingualRecord.clauseCoverageChecklist?.essentialSubjectsRepresented) subjectResolved++;
      if (bilingualRecord.clauseCoverageChecklist?.essentialActionsRepresented) predicateResolved++;
      if (String(bilingualRecord.englishOutputType) !== "INSUFFICIENT_EVIDENCE") enMeaningful++;
      if (String(bilingualRecord.teluguOutputType) !== "INSUFFICIENT_EVIDENCE") teMeaningful++;
    }
    return { grammarAnchored, subjectResolved, predicateResolved, enMeaningful, teMeaningful };
  };

  const ruleOnly = evalMode(false);
  const ensemble = evalMode(true);
  setSanskritLearnerEnabled(true);

  const ablation = {
    generatedAt: new Date().toISOString(),
    goldBenchmarkCount: goldEntries.length,
    goldSplitCounts: splitCounts,
    heldOutSampleSize: heldOutTestInputs.length,
    ruleOnly,
    rulePlusLearnerEnsemble: ensemble,
  };

  fs.writeFileSync(path.join(OUT_DIR, "phase3_ml_ablation.json"), JSON.stringify(ablation, null, 2), "utf-8");
  console.log(`Gold Benchmark: ${goldEntries.length} (${JSON.stringify(splitCounts)})`);
  console.log("Ablation RuleOnly:", ruleOnly);
  console.log("Ablation Ensemble:", ensemble);
}

main();
