import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";
import type { BilingualSemanticRecord } from "../lib/offline-telugu-semantic-engine/types";

const root = process.cwd();
const biDir = path.join(root, "data", "valmiki-bilingual-semantic");
const reportsDir = path.join(root, "reports");
fs.mkdirSync(reportsDir, { recursive: true });

type Phase16Category =
  | "unknown_dhatu_root"
  | "unresolved_sandhi"
  | "samasa_decomposition"
  | "vibhakti_case_ambiguity"
  | "participial_construction"
  | "finite_verb_tense_mood"
  | "passive_active_voice"
  | "pronoun_subject_resolution"
  | "clause_sentence_structure"
  | "missing_semantic_relationships"
  | "insufficient_local_bilingual_evidence";

function main() {
  const enCounts: Record<Phase16Category, number> = {
    unknown_dhatu_root: 0,
    unresolved_sandhi: 0,
    samasa_decomposition: 0,
    vibhakti_case_ambiguity: 0,
    participial_construction: 0,
    finite_verb_tense_mood: 0,
    passive_active_voice: 0,
    pronoun_subject_resolution: 0,
    clause_sentence_structure: 0,
    missing_semantic_relationships: 0,
    insufficient_local_bilingual_evidence: 0,
  };
  const teCounts: Record<Phase16Category, number> = { ...enCounts };
  const examples: Record<string, Array<{ coordinate: string; sourceSanskrit: string }>> = {};

  for (const spec of KANDA_CORPUS_SPECS) {
    const kData = JSON.parse(fs.readFileSync(path.join(biDir, spec.out), "utf-8"));
    for (const rec of Object.values(kData.records) as BilingualSemanticRecord[]) {
      const needEn = rec.englishOutputType === "UNRECOVERABLE";
      const needTe = rec.teluguOutputType === "UNRECOVERABLE";
      if (!needEn && !needTe) continue;

      const analyzed = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(rec.sourceSanskrit));
      const roles = assignSyntacticRoles(analyzed);
      const unknown = analyzed.filter((t) => !t.isKnown);

      let cat: Phase16Category = "insufficient_local_bilingual_evidence";
      if (roles.mainVerb && !roles.mainVerb.enMeaning && !roles.mainVerb.teMeaning) {
        cat = "unknown_dhatu_root";
      } else if (unknown.some((t) => t.normalized.endsWith("यते") || t.normalized.endsWith("यन्ते"))) {
        cat = "passive_active_voice";
      } else if (unknown.some((t) => /(यात्|स्यति|ष्यति|तु|न्तु)$/.test(t.normalized))) {
        cat = "finite_verb_tense_mood";
      } else if (roles.participles.length > 0 || unknown.some((t) => /(त्वा|मानः|तः)$/.test(t.normalized))) {
        cat = "participial_construction";
      } else if (analyzed.some((t) => t.normalized.includes("ऽ"))) {
        cat = "unresolved_sandhi";
      } else if (analyzed.some((t) => t.normalized.length >= 16 && !t.isKnown)) {
        cat = "samasa_decomposition";
      } else if (roles.nominativeCount > 2) {
        cat = "vibhakti_case_ambiguity";
      } else if (analyzed.some((t) => t.isPronoun) && !roles.agent) {
        cat = "pronoun_subject_resolution";
      } else if (roles.mainVerb && !roles.object) {
        cat = "missing_semantic_relationships";
      } else if (analyzed.filter((t) => t.isKnown).length >= 3) {
        cat = "clause_sentence_structure";
      }

      if (needEn) enCounts[cat] += 1;
      if (needTe) teCounts[cat] += 1;
      if (!examples[cat]) examples[cat] = [];
      if (examples[cat].length < 3) {
        examples[cat].push({ coordinate: rec.coordinate, sourceSanskrit: rec.sourceSanskrit });
      }
    }
  }

  fs.writeFileSync(
    path.join(reportsDir, "phase16_root_cause_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        englishUnrecoverableTotal: Object.values(enCounts).reduce((a, b) => a + b, 0),
        teluguUnrecoverableTotal: Object.values(teCounts).reduce((a, b) => a + b, 0),
        englishByCategory: enCounts,
        teluguByCategory: teCounts,
        representativeExamples: examples,
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log("PHASE 16 ROOT CAUSE AUDIT COMPLETE");
  console.log("EN:", enCounts);
  console.log("TE:", teCounts);
}

main();
