import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";
import { reconstructShlokaMeaning } from "../lib/offline-telugu-semantic-engine/meaning-reconstructor";
import type { BilingualSemanticRecord } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const PHASE9_DIR = path.join(ROOT, "backups", "ultimate10-pre", "bilingual");
const REPORTS_DIR = path.join(ROOT, "reports");

type FailureStage =
  | "LEXICAL"
  | "TOKENIZATION"
  | "SANDHI"
  | "SAMASA"
  | "MORPHOLOGY"
  | "VIBHAKTI"
  | "VERB_ANALYSIS"
  | "PARTICIPLE_ANALYSIS"
  | "ANVAYA"
  | "CLAUSE_RECONSTRUCTION"
  | "SEMANTIC_ROLE"
  | "ENGLISH_REALIZATION"
  | "TELUGU_REALIZATION"
  | "QUALITY_EVALUATION";

function main() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const stageCounts: Record<FailureStage, number> = {
    LEXICAL: 0,
    TOKENIZATION: 0,
    SANDHI: 0,
    SAMASA: 0,
    MORPHOLOGY: 0,
    VIBHAKTI: 0,
    VERB_ANALYSIS: 0,
    PARTICIPLE_ANALYSIS: 0,
    ANVAYA: 0,
    CLAUSE_RECONSTRUCTION: 0,
    SEMANTIC_ROLE: 0,
    ENGLISH_REALIZATION: 0,
    TELUGU_REALIZATION: 0,
    QUALITY_EVALUATION: 0,
  };

  const samples: Array<Record<string, unknown>> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const records = Object.values(
      JSON.parse(fs.readFileSync(path.join(PHASE9_DIR, spec.out), "utf-8")).records
    ) as BilingualSemanticRecord[];
    const step = Math.max(1, Math.floor(records.length / 30));
    for (let i = 0; i < records.length && samples.length < spec.kaanda * 30; i += step) {
      const rec = records[i];
      const rawTokens = tokenizeSanskritShloka(rec.sourceSanskrit);
      const analyzed = analyzeTokensWithSandhiExpansion(rawTokens);
      const roles = assignSyntacticRoles(analyzed);
      const reconstructed = reconstructShlokaMeaning({ tokens: analyzed, roles, context: null });

      const stages: FailureStage[] = [];
      if (rawTokens.length === 0) stages.push("TOKENIZATION");
      if (rec.uncertainWords.length > 0) stages.push("LEXICAL");
      if (analyzed.some((t) => !t.isKnown && t.normalized.length >= 10 && t.sandhi.sandhiType === "none")) {
        stages.push("SANDHI", "SAMASA");
      }
      if (analyzed.some((t) => t.morph.length > 1)) stages.push("MORPHOLOGY");
      if (analyzed.some((t) => t.isKnown && t.bestMorph?.pos === "noun" && !t.bestMorph.vibhakti)) stages.push("VIBHAKTI");
      if (!roles.mainVerb) stages.push("VERB_ANALYSIS");
      if (roles.participles.length > 0 && !reconstructed.participleEn && !reconstructed.participleTe) {
        stages.push("PARTICIPLE_ANALYSIS");
      }
      if (reconstructed.anvayaOrder.length < Math.min(3, analyzed.length)) stages.push("ANVAYA");
      if ((reconstructed.clauses?.length || 0) <= 1 && roles.participles.length > 0) stages.push("CLAUSE_RECONSTRUCTION");
      if (roles.hasUnresolvedNominative) stages.push("SEMANTIC_ROLE");
      if (rec.englishOutputType === "UNRECOVERABLE" && (rec.supportingTokens?.length || 0) >= 2) stages.push("ENGLISH_REALIZATION");
      if (rec.teluguOutputType === "UNRECOVERABLE" && (rec.supportingTokens?.length || 0) >= 2) stages.push("TELUGU_REALIZATION");
      if (rec.englishCompleteTier === "COMPLETE_REVIEW_REQUIRED" || rec.teluguCompleteTier === "COMPLETE_REVIEW_REQUIRED") {
        stages.push("QUALITY_EVALUATION");
      }

      for (const s of stages) stageCounts[s]++;

      samples.push({
        coordinate: rec.coordinate,
        kanda: spec.name,
        originalSanskrit: rec.sourceSanskrit,
        tokenCount: rawTokens.length,
        sandhiCandidates: analyzed.filter((t) => t.sandhi.sandhiType !== "none").map((t) => t.sandhi),
        samasaCandidates: analyzed.filter((t) => t.samasa.isCompound).map((t) => t.samasa),
        finiteVerb: roles.mainVerb?.normalized ?? null,
        participles: roles.participles.map((p) => p.normalized),
        anvaya: reconstructed.anvayaOrder,
        clauseCount: reconstructed.clauses?.length ?? 0,
        englishOutput: rec.englishMeaning,
        teluguOutput: rec.teluguMeaning,
        missingComponents: rec.uncertainWords,
        failureStages: stages,
      });
    }
  }

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_architecture_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        existingEngineModules: [
          "tokenizer.ts",
          "sandhi-analyzer.ts",
          "samasa-analyzer.ts",
          "morphology-analyzer.ts",
          "vibhakti-analyzer.ts",
          "verb-analyzer.ts",
          "syntactic-roles.ts",
          "negation-detector.ts",
          "pronoun-resolver.ts",
          "anvaya-reconstructor.ts",
          "semantic-roles.ts",
          "sarga-context.ts",
          "meaning-reconstructor.ts",
          "english-generator.ts",
          "telugu-generator.ts",
          "quality-evaluator.ts",
          "english-quality-evaluator.ts",
          "pipeline.ts",
          "dataset-store.ts",
        ],
        targetArchitecture:
          "Shared Sanskrit token lattice + morphology cache + Sandhi/Samasa + clause dependency graph -> independent EN/TE realization + 12-point completeness validator",
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_root_cause_audit.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), sampleCount: samples.length, stageCounts, samples }, null, 2)
  );

  console.log("Phase 10 root-cause audit sampleCount:", samples.length);
  console.log("Top stages:", Object.entries(stageCounts).sort((a, b) => b[1] - a[1]).slice(0, 8));
}

main();
