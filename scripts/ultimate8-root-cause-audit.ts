import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";
import { reconstructShlokaMeaning } from "../lib/offline-telugu-semantic-engine/meaning-reconstructor";
import type { BilingualSemanticRecord } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const PHASE7_DIR = path.join(ROOT, "backups", "ultimate8-pre", "bilingual");
const REPORTS_DIR = path.join(ROOT, "reports");

type FailureCategory =
  | "A_TOKENIZATION_FAILURE"
  | "B_SANDHI_SPLITTING_FAILURE"
  | "C_SAMASA_INTERPRETATION_FAILURE"
  | "D_MORPHOLOGICAL_AMBIGUITY"
  | "E_VIBHAKTI_RELATIONSHIP_FAILURE"
  | "F_VERB_IDENTIFICATION_FAILURE"
  | "G_PARTICIPIAL_CONSTRUCTION_FAILURE"
  | "H_SUBJECT_IDENTIFICATION_FAILURE"
  | "I_OBJECT_IDENTIFICATION_FAILURE"
  | "J_CLAUSE_BOUNDARY_FAILURE"
  | "K_ANVAYA_RECONSTRUCTION_FAILURE"
  | "L_SEMANTIC_ROLE_FAILURE"
  | "M_MEANING_RECONSTRUCTION_FAILURE"
  | "N_ENGLISH_GENERATION_FAILURE"
  | "O_TELUGU_GENERATION_FAILURE";

function main() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const categoryCounts: Record<FailureCategory, number> = {
    A_TOKENIZATION_FAILURE: 0,
    B_SANDHI_SPLITTING_FAILURE: 0,
    C_SAMASA_INTERPRETATION_FAILURE: 0,
    D_MORPHOLOGICAL_AMBIGUITY: 0,
    E_VIBHAKTI_RELATIONSHIP_FAILURE: 0,
    F_VERB_IDENTIFICATION_FAILURE: 0,
    G_PARTICIPIAL_CONSTRUCTION_FAILURE: 0,
    H_SUBJECT_IDENTIFICATION_FAILURE: 0,
    I_OBJECT_IDENTIFICATION_FAILURE: 0,
    J_CLAUSE_BOUNDARY_FAILURE: 0,
    K_ANVAYA_RECONSTRUCTION_FAILURE: 0,
    L_SEMANTIC_ROLE_FAILURE: 0,
    M_MEANING_RECONSTRUCTION_FAILURE: 0,
    N_ENGLISH_GENERATION_FAILURE: 0,
    O_TELUGU_GENERATION_FAILURE: 0,
  };

  const auditedSamples: Array<Record<string, unknown>> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const records = Object.values(
      JSON.parse(fs.readFileSync(path.join(PHASE7_DIR, spec.out), "utf-8")).records
    ) as BilingualSemanticRecord[];

    const step = Math.max(1, Math.floor(records.length / 25));
    for (let i = 0; i < records.length && auditedSamples.length < spec.kaanda * 25; i += step) {
      const rec = records[i];
      const rawTokens = tokenizeSanskritShloka(rec.sourceSanskrit);
      const analyzed = analyzeTokensWithSandhiExpansion(rawTokens);
      const roles = assignSyntacticRoles(analyzed);
      const reconstructed = reconstructShlokaMeaning({ tokens: analyzed, roles, context: null });

      const failures: FailureCategory[] = [];
      const missingComponents: string[] = [];

      if (rawTokens.length === 0) failures.push("A_TOKENIZATION_FAILURE");
      if (analyzed.some((t) => !t.isKnown && t.normalized.length >= 10 && t.sandhi.sandhiType === "none")) {
        failures.push("B_SANDHI_SPLITTING_FAILURE");
        failures.push("C_SAMASA_INTERPRETATION_FAILURE");
      }
      if (analyzed.some((t) => t.morph.length > 1)) failures.push("D_MORPHOLOGICAL_AMBIGUITY");
      if (analyzed.some((t) => t.isKnown && !t.bestMorph?.vibhakti && t.bestMorph?.pos === "noun")) {
        failures.push("E_VIBHAKTI_RELATIONSHIP_FAILURE");
      }
      if (!roles.mainVerb) {
        failures.push("F_VERB_IDENTIFICATION_FAILURE");
        missingComponents.push("finite_verb");
      }
      if (roles.participles.length > 0 && !reconstructed.participleEn && !reconstructed.participleTe) {
        failures.push("G_PARTICIPIAL_CONSTRUCTION_FAILURE");
        missingComponents.push("participle_meaning");
      }
      if (!roles.subject && !roles.agent) {
        failures.push("H_SUBJECT_IDENTIFICATION_FAILURE");
        missingComponents.push("subject_or_agent");
      }
      if (!roles.object && analyzed.some((t) => t.bestMorph?.vibhakti === 2)) {
        failures.push("I_OBJECT_IDENTIFICATION_FAILURE");
        missingComponents.push("object_alignment");
      }
      if ((reconstructed.clauses?.length || 0) <= 1 && roles.participles.length > 0) {
        failures.push("J_CLAUSE_BOUNDARY_FAILURE");
      }
      if (reconstructed.anvayaOrder.length < Math.min(3, analyzed.length)) {
        failures.push("K_ANVAYA_RECONSTRUCTION_FAILURE");
      }
      if (roles.hasUnresolvedNominative) failures.push("L_SEMANTIC_ROLE_FAILURE");
      if (rec.uncertainWords.length > 0) {
        failures.push("M_MEANING_RECONSTRUCTION_FAILURE");
        missingComponents.push(...rec.uncertainWords.slice(0, 5).map((w) => `unresolved:${w}`));
      }
      if (rec.englishOutputType === "UNRECOVERABLE" && (rec.supportingTokens?.length || 0) >= 2) {
        failures.push("N_ENGLISH_GENERATION_FAILURE");
      }
      if (rec.teluguOutputType === "UNRECOVERABLE" && (rec.supportingTokens?.length || 0) >= 2) {
        failures.push("O_TELUGU_GENERATION_FAILURE");
      }

      for (const f of failures) categoryCounts[f]++;

      auditedSamples.push({
        coordinate: rec.coordinate,
        kanda: spec.name,
        originalSanskrit: rec.sourceSanskrit,
        intermediateParse: {
          tokenCount: analyzed.length,
          knownCount: analyzed.filter((t) => t.isKnown).length,
          verifiedCount: reconstructed.verifiedTokenCount ?? 0,
          subject: roles.subject?.normalized ?? null,
          mainVerb: roles.mainVerb?.normalized ?? null,
          object: roles.object?.normalized ?? null,
          participles: roles.participles.map((p) => p.normalized),
          clauseCount: reconstructed.clauses?.length ?? 0,
        },
        generatedMeanings: {
          english: rec.englishMeaning,
          englishCompleteTier: rec.englishCompleteTier,
          telugu: rec.teluguMeaning,
          teluguCompleteTier: rec.teluguCompleteTier,
        },
        missingSemanticComponents: missingComponents,
        rootCauseCategories: failures,
      });
    }
  }

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate8_root_cause_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        sampleCount: auditedSamples.length,
        failureCategoryCounts: categoryCounts,
        samples: auditedSamples,
      },
      null,
      2
    )
  );

  console.log("Root-cause audit sampleCount:", auditedSamples.length);
  console.log("Top failure categories:", Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]).slice(0, 8));
}

main();
