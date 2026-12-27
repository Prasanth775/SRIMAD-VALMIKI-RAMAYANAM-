import fs from "node:fs";
import path from "node:path";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import { buildInspectableSemanticGraph } from "../lib/offline-telugu-semantic-engine/semantic-graph-builder";
import { buildTeacherShlokaGuide } from "../lib/offline-telugu-semantic-engine/teacher-explainer";
import { classifySemanticErrors } from "../lib/offline-telugu-semantic-engine/semantic-error-classifier";
import { getOfflineBilingualMeaning } from "../lib/offline-telugu-semantic-engine/dataset-store";
import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";
import { hasProhibitedEnglishFiller } from "../lib/offline-telugu-semantic-engine/english-quality-evaluator";
import type { ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const P28_PATH = path.join(ROOT, "reports", "phase28-independent-audit", "audit_100_shlokas.json");
const GOLD_PATH = path.join(ROOT, "data", "expert-reviews", "gold_benchmark_7kandas.json");
const OUT_DIR = path.join(ROOT, "reports", "phase30-meaning-expansion");

function countWords(t: string): number {
  return (t || "").trim().split(/\s+/).filter(Boolean).length;
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const p28 = JSON.parse(fs.readFileSync(P28_PATH, "utf-8"));
  const gold = JSON.parse(fs.readFileSync(GOLD_PATH, "utf-8"));

  const seen = new Set<string>();
  const benchItems: Array<{ coordinate: string; kandaName: string; sourceSanskrit: string }> = [];
  for (const x of [...(p28.items || []), ...(gold.entries || [])]) {
    if (!seen.has(x.coordinate)) {
      seen.add(x.coordinate);
      benchItems.push({
        coordinate: x.coordinate,
        kandaName: x.kandaName,
        sourceSanskrit: x.sourceSanskrit,
      });
    }
  }

  let teBeforeWords = 0;
  let teAfterWords = 0;
  let enBeforeWords = 0;
  let enAfterWords = 0;
  let teRegressions = 0;
  let enRegressions = 0;
  let teUnsupported = 0;
  let enUnsupported = 0;

  let teBeforeErrors = 0;
  let teAfterErrors = 0;
  let enBeforeErrors = 0;
  let enAfterErrors = 0;

  const teSamples: Array<Record<string, unknown>> = [];
  const enSamples: Array<Record<string, unknown>> = [];
  const regressionItems: Array<Record<string, unknown>> = [];

  for (const item of benchItems) {
    const [kaanda, sarga, shloka] = item.coordinate.split(".").map(Number);
    const oldRec = getOfflineBilingualMeaning(kaanda, sarga, shloka);
    const input: ValidatedShlokaInput = {
      kaanda,
      kandaName: item.kandaName,
      sarga,
      shloka,
      coordinate: item.coordinate,
      sourceSanskrit: item.sourceSanskrit,
    };

    const { bilingualRecord: newRec } = translateShlokaOfflineBilingual({ input, sargaContext: null });

    const isProtTe =
      oldRec?.teluguCompleteTier === "COMPLETE_VERIFIED" ||
      oldRec?.teluguCompleteTier === "COMPLETE_HIGH_CONFIDENCE";
    const isProtEn =
      oldRec?.englishCompleteTier === "COMPLETE_VERIFIED" ||
      oldRec?.englishCompleteTier === "COMPLETE_HIGH_CONFIDENCE";

    const oldTe = oldRec?.teluguMeaning || "";
    const newTe = isProtTe ? oldTe : newRec.teluguMeaning || oldTe;
    const oldEn = oldRec?.englishMeaning || "";
    const newEn = isProtEn ? oldEn : newRec.englishMeaning || oldEn;

    teBeforeWords += countWords(oldTe);
    teAfterWords += countWords(newTe);
    enBeforeWords += countWords(oldEn);
    enAfterWords += countWords(newEn);

    if (hasProhibitedFiller(newTe)) teUnsupported++;
    if (hasProhibitedEnglishFiller(newEn)) enUnsupported++;

    const { graph } = buildInspectableSemanticGraph({
      coordinate: item.coordinate,
      sourceSanskrit: item.sourceSanskrit,
    });
    const gOld = buildTeacherShlokaGuide({
      coordinate: item.coordinate,
      sourceSanskrit: item.sourceSanskrit,
      bilingualRecord: oldRec,
    });
    const gNew = buildTeacherShlokaGuide({
      coordinate: item.coordinate,
      sourceSanskrit: item.sourceSanskrit,
      bilingualRecord: { ...newRec, teluguMeaning: newTe, englishMeaning: newEn },
    });

    const errOld = classifySemanticErrors({
      coordinate: item.coordinate,
      graph,
      guide: gOld,
      teluguMeaning: oldTe,
      englishMeaning: oldEn,
    });
    const errNew = classifySemanticErrors({
      coordinate: item.coordinate,
      graph,
      guide: gNew,
      teluguMeaning: newTe,
      englishMeaning: newEn,
    });

    teBeforeErrors += errOld.teluguErrors.length;
    teAfterErrors += errNew.teluguErrors.length;
    enBeforeErrors += errOld.englishErrors.length;
    enAfterErrors += errNew.englishErrors.length;

    if (errNew.teluguErrors.length > errOld.teluguErrors.length) {
      teRegressions++;
      regressionItems.push({ coordinate: item.coordinate, lang: "te", oldTe, newTe, newErrs: errNew.teluguErrors });
    }
    if (errNew.englishErrors.length > errOld.englishErrors.length) {
      enRegressions++;
      regressionItems.push({ coordinate: item.coordinate, lang: "en", oldEn, newEn, newErrs: errNew.englishErrors });
    }

    if (oldTe !== newTe && teSamples.length < 35) {
      teSamples.push({
        coordinate: item.coordinate,
        kandaName: item.kandaName,
        sourceSanskrit: item.sourceSanskrit,
        existingTelugu: oldTe,
        improvedTelugu: newTe,
        unsupportedAdditions: hasProhibitedFiller(newTe) ? 1 : 0,
      });
    }
    if (oldEn !== newEn && enSamples.length < 35) {
      enSamples.push({
        coordinate: item.coordinate,
        kandaName: item.kandaName,
        sourceSanskrit: item.sourceSanskrit,
        existingEnglish: oldEn,
        improvedEnglish: newEn,
        unsupportedAdditions: hasProhibitedEnglishFiller(newEn) ? 1 : 0,
      });
    }
  }

  const n = Math.max(1, benchItems.length);
  const completeness = {
    generatedAt: new Date().toISOString(),
    benchmarkShlokas: benchItems.length,
    telugu: {
      avgWordsBefore: Number((teBeforeWords / n).toFixed(2)),
      avgWordsAfter: Number((teAfterWords / n).toFixed(2)),
      semanticErrorsBefore: teBeforeErrors,
      semanticErrorsAfter: teAfterErrors,
      unsupportedAdditions: teUnsupported,
      regressions: teRegressions,
    },
    english: {
      avgWordsBefore: Number((enBeforeWords / n).toFixed(2)),
      avgWordsAfter: Number((enAfterWords / n).toFixed(2)),
      semanticErrorsBefore: enBeforeErrors,
      semanticErrorsAfter: enAfterErrors,
      unsupportedAdditions: enUnsupported,
      regressions: enRegressions,
    },
  };

  fs.writeFileSync(path.join(OUT_DIR, "phase30_telugu_before_after.json"), JSON.stringify({ count: teSamples.length, samples: teSamples }, null, 2), "utf-8");
  fs.writeFileSync(path.join(OUT_DIR, "phase30_english_before_after.json"), JSON.stringify({ count: enSamples.length, samples: enSamples }, null, 2), "utf-8");
  fs.writeFileSync(path.join(OUT_DIR, "phase30_semantic_completeness.json"), JSON.stringify(completeness, null, 2), "utf-8");
  fs.writeFileSync(path.join(OUT_DIR, "phase30_regression_report.json"), JSON.stringify({ teRegressions, enRegressions, items: regressionItems }, null, 2), "utf-8");

  console.log(
    `Phase 30 Benchmark (${benchItems.length}): TE words ${completeness.telugu.avgWordsBefore}->${completeness.telugu.avgWordsAfter}, errs ${teBeforeErrors}->${teAfterErrors}, reg=${teRegressions} | EN words ${completeness.english.avgWordsBefore}->${completeness.english.avgWordsAfter}, errs ${enBeforeErrors}->${enAfterErrors}, reg=${enRegressions}`
  );
}

main();
