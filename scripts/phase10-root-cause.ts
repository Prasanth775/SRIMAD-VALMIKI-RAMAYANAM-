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

function main() {
  let enUnrec = 0;
  let teUnrec = 0;
  let verbRecognizedWithoutMeaning = 0;
  let noVerbRecognized = 0;
  let blockedByUnresolvedNominative = 0;
  let blockedByLowKnownRatio = 0;
  let blockedByMultiNominative = 0;
  let hasParticipleWithoutMainVerb = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const kData = JSON.parse(fs.readFileSync(path.join(biDir, spec.out), "utf-8"));
    for (const rec of Object.values(kData.records) as BilingualSemanticRecord[]) {
      const isEnUnrec = rec.englishOutputType === "UNRECOVERABLE";
      const isTeUnrec = rec.teluguOutputType === "UNRECOVERABLE";
      if (!isEnUnrec && !isTeUnrec) continue;
      if (isEnUnrec) enUnrec += 1;
      if (isTeUnrec) teUnrec += 1;

      const analyzed = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(rec.sourceSanskrit));
      const roles = assignSyntacticRoles(analyzed);
      const knownCount = analyzed.filter((t) => t.isKnown).length;
      const knownRatio = analyzed.length > 0 ? knownCount / analyzed.length : 0;

      if (roles.mainVerb && !roles.mainVerb.enMeaning && !roles.mainVerb.teMeaning) {
        verbRecognizedWithoutMeaning += 1;
      } else if (!roles.mainVerb) {
        noVerbRecognized += 1;
        if (roles.participles.length > 0) hasParticipleWithoutMainVerb += 1;
      }
      if (roles.hasUnresolvedNominative) blockedByUnresolvedNominative += 1;
      if (knownRatio < 0.45) blockedByLowKnownRatio += 1;
      if (roles.nominativeCount > 2) blockedByMultiNominative += 1;
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    baseline: {
      totalVerses: 22681,
      englishUnrecoverable: enUnrec,
      teluguUnrecoverable: teUnrec,
    },
    bottlenecksInUnrecoverableVerses: {
      verbRecognizedWithoutMeaning,
      noVerbRecognized,
      hasParticipleWithoutMainVerb,
      blockedByUnresolvedNominative,
      blockedByLowKnownRatio,
      blockedByMultiNominative,
    },
    topArchitecturalCauses: [
      "Finite verbs matched by morphological suffix (-ति/-न्ति/-ते/-तु) lack Dhatu/verb meanings, causing mainVerb to be non-null while actionEn/actionTe remain null.",
      "Strict hasUnresolvedNominative and knownRatio >= 0.45 gates suppress Sentence 1 even when a valid subject+verb or participle+object clause is present.",
      "Samasa analyzer only matches 19 prefixes x 15 heads (121 total compounds), missing productive Ramayana second-members (-सहितः, -युक्तः, -मयः, -गतः, -भूतः, -जितः, -करः, -धरः, -आदिः).",
      "No verse-level Semantic Graph or Phrase Knowledge Store exists to compose verb-argument frames and verified multi-word expressions.",
    ],
  };

  fs.writeFileSync(path.join(reportsDir, "phase10_root_cause_analysis.json"), JSON.stringify(report, null, 2), "utf-8");
  console.log("PHASE 10 ROOT CAUSE ANALYSIS COMPLETE");
  console.log(JSON.stringify(report.bottlenecksInUnrecoverableVerses));
}

main();
