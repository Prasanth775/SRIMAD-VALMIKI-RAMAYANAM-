import fs from "node:fs";
import path from "node:path";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import { buildInspectableSemanticGraph } from "../lib/offline-telugu-semantic-engine/semantic-graph-builder";
import { buildTeacherShlokaGuide } from "../lib/offline-telugu-semantic-engine/teacher-explainer";
import { classifySemanticErrors } from "../lib/offline-telugu-semantic-engine/semantic-error-classifier";
import { getOfflineBilingualMeaning } from "../lib/offline-telugu-semantic-engine/dataset-store";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { getCoordinateSplit } from "../lib/offline-telugu-semantic-engine/expert-review-store";

const ROOT = process.cwd();
const AUDIT_SRC = path.join(ROOT, "reports", "teacher-ai", "teacher_ai_200_audit.json");
const OUT_DIR = path.join(ROOT, "reports", "semantic-accuracy");

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const src = JSON.parse(fs.readFileSync(AUDIT_SRC, "utf-8"));
  const base210 = (src.examples || []) as Array<{
    coordinate: string;
    kandaName: string;
    sourceSanskrit: string;
  }>;

  // Add 35 difficult unseen test-split shlokas (5 per Kanda)
  const { shlokasByKanda } = loadAndValidateOriginalCorpus(ROOT);
  const seenCoords = new Set(base210.map((x) => x.coordinate));
  const unseen35: Array<{ coordinate: string; kandaName: string; sourceSanskrit: string }> = [];
  for (const spec of KANDA_CORPUS_SPECS) {
    const kList = shlokasByKanda.get(spec.kaanda) || [];
    let added = 0;
    for (const s of kList) {
      if (added >= 5) break;
      if (!seenCoords.has(s.coordinate) && getCoordinateSplit(s.coordinate) === "test" && s.sourceSanskrit.length > 85) {
        unseen35.push({ coordinate: s.coordinate, kandaName: spec.name, sourceSanskrit: s.sourceSanskrit });
        added++;
      }
    }
  }

  const allBench = [...base210, ...unseen35];
  const oldTeCounts: Record<string, number> = {};
  const newTeCounts: Record<string, number> = {};
  const oldEnCounts: Record<string, number> = {};
  const newEnCounts: Record<string, number> = {};
  let oldTeTotalErr = 0;
  let newTeTotalErr = 0;
  let oldEnTotalErr = 0;
  let newEnTotalErr = 0;

  const beforeAfterSamples: Array<{
    coordinate: string;
    kandaName: string;
    sourceSanskrit: string;
    oldTe: string;
    newTe: string;
    oldEn: string;
    newEn: string;
  }> = [];

  for (const item of allBench) {
    const [kaanda, sarga, shloka] = item.coordinate.split(".").map(Number);
    const oldRec = getOfflineBilingualMeaning(kaanda, sarga, shloka);
    const { bilingualRecord: newRec } = translateShlokaOfflineBilingual({
      input: {
        kaanda,
        kandaName: item.kandaName,
        sarga,
        shloka,
        coordinate: item.coordinate,
        sourceSanskrit: item.sourceSanskrit,
      },
      sargaContext: null,
    });

    const isProtectedTe =
      oldRec?.teluguCompleteTier === "COMPLETE_VERIFIED" ||
      oldRec?.teluguCompleteTier === "COMPLETE_HIGH_CONFIDENCE";
    const isProtectedEn =
      oldRec?.englishCompleteTier === "COMPLETE_VERIFIED" ||
      oldRec?.englishCompleteTier === "COMPLETE_HIGH_CONFIDENCE";

    const finalNewTe = isProtectedTe ? oldRec!.teluguMeaning : newRec.teluguMeaning || oldRec?.teluguMeaning || "";
    const finalNewEn = isProtectedEn ? oldRec!.englishMeaning : newRec.englishMeaning || oldRec?.englishMeaning || "";

    const { graph } = buildInspectableSemanticGraph({
      coordinate: item.coordinate,
      sourceSanskrit: item.sourceSanskrit,
    });
    const guideOld = buildTeacherShlokaGuide({
      coordinate: item.coordinate,
      sourceSanskrit: item.sourceSanskrit,
      bilingualRecord: oldRec,
    });
    const guideNew = buildTeacherShlokaGuide({
      coordinate: item.coordinate,
      sourceSanskrit: item.sourceSanskrit,
      bilingualRecord: { ...newRec, teluguMeaning: finalNewTe, englishMeaning: finalNewEn },
    });

    const errOld = classifySemanticErrors({
      coordinate: item.coordinate,
      graph,
      guide: guideOld,
      teluguMeaning: oldRec?.teluguMeaning || "",
      englishMeaning: oldRec?.englishMeaning || "",
    });
    const errNew = classifySemanticErrors({
      coordinate: item.coordinate,
      graph,
      guide: guideNew,
      teluguMeaning: finalNewTe,
      englishMeaning: finalNewEn,
    });

    for (const e of errOld.teluguErrors) {
      oldTeCounts[e.code] = (oldTeCounts[e.code] || 0) + 1;
      oldTeTotalErr++;
    }
    for (const e of errNew.teluguErrors) {
      newTeCounts[e.code] = (newTeCounts[e.code] || 0) + 1;
      newTeTotalErr++;
    }
    for (const e of errOld.englishErrors) {
      oldEnCounts[e.code] = (oldEnCounts[e.code] || 0) + 1;
      oldEnTotalErr++;
    }
    for (const e of errNew.englishErrors) {
      newEnCounts[e.code] = (newEnCounts[e.code] || 0) + 1;
      newEnTotalErr++;
    }

    if (
      beforeAfterSamples.length < 40 &&
      ((oldRec?.teluguMeaning || "") !== finalNewTe || (oldRec?.englishMeaning || "") !== finalNewEn)
    ) {
      beforeAfterSamples.push({
        coordinate: item.coordinate,
        kandaName: item.kandaName,
        sourceSanskrit: item.sourceSanskrit,
        oldTe: oldRec?.teluguMeaning || "",
        newTe: finalNewTe,
        oldEn: oldRec?.englishMeaning || "",
        newEn: finalNewEn,
      });
    }
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    benchmarkCount: allBench.length,
    base210Count: base210.length,
    unseen35Count: unseen35.length,
    teluguErrors: { oldTotal: oldTeTotalErr, newTotal: newTeTotalErr, oldCounts: oldTeCounts, newCounts: newTeCounts },
    englishErrors: { oldTotal: oldEnTotalErr, newTotal: newEnTotalErr, oldCounts: oldEnCounts, newCounts: newEnCounts },
    beforeAfterSamples,
  };

  fs.writeFileSync(path.join(OUT_DIR, "phase2_benchmark_comparison.json"), JSON.stringify(summary, null, 2), "utf-8");
  console.log(
    `Benchmark (${allBench.length}): TE errors ${oldTeTotalErr}->${newTeTotalErr} | EN errors ${oldEnTotalErr}->${newEnTotalErr}`
  );
  console.log("TE newCounts:", newTeCounts);
  console.log("EN newCounts:", newEnCounts);
}

main();
