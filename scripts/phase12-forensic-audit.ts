import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";
import { reconstructShlokaMeaning } from "../lib/offline-telugu-semantic-engine/meaning-reconstructor";
import type { BilingualSemanticRecord, ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const PHASE10_DIR = path.join(ROOT, "backups", "ultimate11-pre", "bilingual");
const PHASE11_DIR = path.join(ROOT, "backups", "ultimate12-pre", "bilingual");
const REPORTS_DIR = path.join(ROOT, "reports");

function main() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const enRejectedExact: Array<Record<string, unknown>> = [];
  const teRejectedExact: Array<Record<string, unknown>> = [];
  const enNewComplete: Array<Record<string, unknown>> = [];
  const teNewComplete: Array<Record<string, unknown>> = [];
  const enRegressedCoords: string[] = [];
  const teRegressedCoords: string[] = [];
  const pipelineTrace100: Array<Record<string, unknown>> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const p10 = JSON.parse(fs.readFileSync(path.join(PHASE10_DIR, spec.out), "utf-8")).records as Record<
      string,
      BilingualSemanticRecord
    >;
    const p11 = JSON.parse(fs.readFileSync(path.join(PHASE11_DIR, spec.out), "utf-8")).records as Record<
      string,
      BilingualSemanticRecord
    >;

    const coords = Object.keys(p11);
    const step = Math.max(1, Math.floor(coords.length / 15));

    for (let idx = 0; idx < coords.length; idx++) {
      const c = coords[idx];
      const r10 = p10[c];
      const r11 = p11[c];

      // Inspect EXACT_SEMANTIC that were NOT certified COMPLETE_VERIFIED / COMPLETE_HIGH_CONFIDENCE
      if (
        r11.englishOutputType === "EXACT_SEMANTIC" &&
        r11.englishCompleteTier !== "COMPLETE_VERIFIED" &&
        r11.englishCompleteTier !== "COMPLETE_HIGH_CONFIDENCE"
      ) {
        enRejectedExact.push({
          coordinate: c,
          tier: r11.englishCompleteTier,
          status: r11.englishStatus,
          uncertainWords: r11.uncertainWords,
          checklist: r11.clauseCoverageChecklist,
          sourceSanskrit: r11.sourceSanskrit,
          englishMeaning: r11.englishMeaning,
        });
      }

      if (
        r11.teluguOutputType === "EXACT_SEMANTIC" &&
        r11.teluguCompleteTier !== "COMPLETE_VERIFIED" &&
        r11.teluguCompleteTier !== "COMPLETE_HIGH_CONFIDENCE"
      ) {
        teRejectedExact.push({
          coordinate: c,
          tier: r11.teluguCompleteTier,
          status: r11.teluguStatus,
          uncertainWords: r11.uncertainWords,
          checklist: r11.clauseCoverageChecklist,
          sourceSanskrit: r11.sourceSanskrit,
          teluguMeaning: r11.teluguMeaning,
        });
      }

      // Inspect newly promoted COMPLETE_HIGH_CONFIDENCE
      if (
        r11.englishCompleteTier === "COMPLETE_HIGH_CONFIDENCE" &&
        r10?.englishCompleteTier !== "COMPLETE_HIGH_CONFIDENCE"
      ) {
        enNewComplete.push({
          coordinate: c,
          prevTier: r10?.englishCompleteTier,
          prevType: r10?.englishOutputType,
          sourceSanskrit: r11.sourceSanskrit,
          englishMeaning: r11.englishMeaning,
        });
      }
      if (
        r11.teluguCompleteTier === "COMPLETE_HIGH_CONFIDENCE" &&
        r10?.teluguCompleteTier !== "COMPLETE_HIGH_CONFIDENCE"
      ) {
        teNewComplete.push({
          coordinate: c,
          prevTier: r10?.teluguCompleteTier,
          prevType: r10?.teluguOutputType,
          sourceSanskrit: r11.sourceSanskrit,
          teluguMeaning: r11.teluguMeaning,
        });
      }

      // 100-record end-to-end trace
      if (idx % step === 0 && pipelineTrace100.length < 100) {
        const input: ValidatedShlokaInput = {
          kaanda: r11.kaanda,
          kandaName: spec.name,
          sarga: r11.sarga,
          shloka: r11.shloka,
          coordinate: c,
          sourceSanskrit: r11.sourceSanskrit,
        };
        const tokens = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(r11.sourceSanskrit));
        const roles = assignSyntacticRoles(tokens);
        const recMeaning = reconstructShlokaMeaning({ tokens, roles, context: null });
        const fresh = translateShlokaOfflineBilingual({ input, sargaContext: null }).bilingualRecord;

        if (r10 && r10.englishOutputType !== "UNRECOVERABLE" && fresh.englishOutputType === "UNRECOVERABLE") {
          enRegressedCoords.push(c);
        }
        if (r10 && r10.teluguOutputType !== "UNRECOVERABLE" && fresh.teluguOutputType === "UNRECOVERABLE") {
          teRegressedCoords.push(c);
        }

        pipelineTrace100.push({
          coordinate: c,
          kanda: spec.name,
          tokenCount: tokens.length,
          verifiedTokens: recMeaning.verifiedTokenCount ?? 0,
          weakTokens: recMeaning.weakInferenceTokenCount ?? 0,
          unresolvedTokens: tokens.filter((t) => !t.isKnown).length,
          sandhiSplits: tokens.filter((t) => t.sandhi.sandhiType !== "none").length,
          samasaCount: tokens.filter((t) => t.samasa.isCompound).length,
          mainVerb: roles.mainVerb?.normalized ?? null,
          subject: roles.subject?.normalized ?? null,
          object: roles.object?.normalized ?? null,
          clauseCount: recMeaning.dependencyGraph?.clauses.length ?? 0,
          enTier: r11.englishCompleteTier,
          teTier: r11.teluguCompleteTier,
        });
      }
    }
  }

  const audit = {
    generatedAt: new Date().toISOString(),
    enExactRejectedCount: enRejectedExact.length,
    enRejectedExact,
    teExactRejectedCount: teRejectedExact.length,
    teRejectedExact,
    enNewComplete,
    teNewComplete,
    sampleTrace100Count: pipelineTrace100.length,
    pipelineTrace100,
  };

  fs.writeFileSync(path.join(REPORTS_DIR, "phase12_forensic_audit.json"), JSON.stringify(audit, null, 2));
  console.log("EN EXACT rejected:", enRejectedExact.length, enRejectedExact.map((x) => x.coordinate));
  console.log("TE EXACT rejected:", teRejectedExact.length, teRejectedExact.map((x) => x.coordinate));
  console.log("EN new complete:", enNewComplete.map((x) => `${x.coordinate}(${x.prevTier})`));
  console.log("TE new complete:", teNewComplete.map((x) => `${x.coordinate}(${x.prevTier})`));
}

main();
