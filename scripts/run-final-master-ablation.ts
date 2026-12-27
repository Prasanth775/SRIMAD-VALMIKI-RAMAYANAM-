import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { getCoordinateSplit } from "../lib/offline-telugu-semantic-engine/expert-review-store";
import {
  setLearnerCalibration,
  setSanskritLearnerEnabled,
} from "../lib/offline-telugu-semantic-engine/sanskrit-model-runtime";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import type { BilingualSemanticRecord, ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const OUT_DIR = path.join(ROOT, "reports", "final-master-mission");

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const heldOut: ValidatedShlokaInput[] = [];
  for (const spec of KANDA_CORPUS_SPECS) {
    const parsed = JSON.parse(fs.readFileSync(path.join(LIVE_DIR, spec.out), "utf-8"));
    const records = (parsed?.records || {}) as Record<string, BilingualSemanticRecord>;
    for (const rec of Object.values(records)) {
      if (getCoordinateSplit(rec.coordinate) === "test" && heldOut.length < 350) {
        heldOut.push({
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

  const runConfig = (label: string, enabled: boolean, minConf: number, minSup: number) => {
    setSanskritLearnerEnabled(enabled);
    setLearnerCalibration(minConf, minSup);
    let grammarAnchored = 0;
    let subjectResolved = 0;
    let predicateResolved = 0;
    let enMeaningful = 0;
    let teMeaningful = 0;
    for (const input of heldOut) {
      const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
      if (bilingualRecord.grammarEvidence?.some((g) => g.includes("dhatu:") || g.includes("lakara:"))) {
        grammarAnchored++;
      }
      if (bilingualRecord.clauseCoverageChecklist?.essentialSubjectsRepresented) subjectResolved++;
      if (bilingualRecord.clauseCoverageChecklist?.essentialActionsRepresented) predicateResolved++;
      if (String(bilingualRecord.englishOutputType) !== "INSUFFICIENT_EVIDENCE") enMeaningful++;
      if (String(bilingualRecord.teluguOutputType) !== "INSUFFICIENT_EVIDENCE") teMeaningful++;
    }
    return { label, enabled, minConf, minSup, grammarAnchored, subjectResolved, predicateResolved, enMeaningful, teMeaningful };
  };

  const results = [
    runConfig("RuleOnly", false, 1.0, 9999),
    runConfig("UnfilteredEnsemble_0.60_5", true, 0.6, 5),
    runConfig("CalibratedEnsemble_0.80_15", true, 0.8, 15),
    runConfig("StrictCalibrated_0.90_25", true, 0.9, 25),
  ];

  // Restore default
  setSanskritLearnerEnabled(true);
  setLearnerCalibration(0.6, 5);

  fs.writeFileSync(
    path.join(OUT_DIR, "ml_ablation_calibrated.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), heldOutCount: heldOut.length, results }, null, 2),
    "utf-8"
  );
  for (const r of results) {
    console.log(
      `${r.label}: grammar=${r.grammarAnchored}, subj=${r.subjectResolved}, pred=${r.predicateResolved}, en=${r.enMeaningful}, te=${r.teMeaningful}`
    );
  }
}

main();
