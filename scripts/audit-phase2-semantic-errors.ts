import fs from "node:fs";
import path from "node:path";
import { buildInspectableSemanticGraph } from "../lib/offline-telugu-semantic-engine/semantic-graph-builder";
import { buildTeacherShlokaGuide } from "../lib/offline-telugu-semantic-engine/teacher-explainer";
import { classifySemanticErrors, type ClassifiedSemanticError } from "../lib/offline-telugu-semantic-engine/semantic-error-classifier";
import { getOfflineBilingualMeaning } from "../lib/offline-telugu-semantic-engine/dataset-store";

const ROOT = process.cwd();
const AUDIT_SRC = path.join(ROOT, "reports", "teacher-ai", "teacher_ai_200_audit.json");
const OUT_DIR = path.join(ROOT, "reports", "semantic-accuracy");

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const src = JSON.parse(fs.readFileSync(AUDIT_SRC, "utf-8"));
  const samples = (src.examples || []) as Array<{
    coordinate: string;
    kandaName: string;
    sourceSanskrit: string;
  }>;

  const teCounts: Record<string, number> = {};
  const enCounts: Record<string, number> = {};
  const teErrorsAll: ClassifiedSemanticError[] = [];
  const enErrorsAll: ClassifiedSemanticError[] = [];

  for (const s of samples) {
    const [k, sg, sh] = s.coordinate.split(".").map(Number);
    const liveRec = getOfflineBilingualMeaning(k, sg, sh);
    const { graph } = buildInspectableSemanticGraph({
      coordinate: s.coordinate,
      sourceSanskrit: s.sourceSanskrit,
    });
    const guide = buildTeacherShlokaGuide({
      coordinate: s.coordinate,
      sourceSanskrit: s.sourceSanskrit,
      bilingualRecord: liveRec,
    });
    const { teluguErrors, englishErrors } = classifySemanticErrors({
      coordinate: s.coordinate,
      graph,
      guide,
      teluguMeaning: liveRec?.teluguMeaning || "",
      englishMeaning: liveRec?.englishMeaning || "",
    });
    for (const e of teluguErrors) {
      teCounts[e.code] = (teCounts[e.code] || 0) + 1;
      teErrorsAll.push(e);
    }
    for (const e of englishErrors) {
      enCounts[e.code] = (enCounts[e.code] || 0) + 1;
      enErrorsAll.push(e);
    }
  }

  fs.writeFileSync(
    path.join(OUT_DIR, "phase2_telugu_error_report.json"),
    JSON.stringify({ totalAudited: samples.length, counts: teCounts, errors: teErrorsAll }, null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(OUT_DIR, "phase2_english_error_report.json"),
    JSON.stringify({ totalAudited: samples.length, counts: enCounts, errors: enErrorsAll }, null, 2),
    "utf-8"
  );

  console.log(`Audited ${samples.length} shlokas.`);
  console.log("Telugu error counts:", teCounts);
  console.log("English error counts:", enCounts);
}

main();
