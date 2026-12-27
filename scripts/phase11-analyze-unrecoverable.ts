import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { splitShlokaIntoHalves, tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";
import type { BilingualSemanticRecord } from "../lib/offline-telugu-semantic-engine/types";

const root = process.cwd();
const biDir = path.join(root, "data", "valmiki-bilingual-semantic");
const reportsDir = path.join(root, "reports");
fs.mkdirSync(reportsDir, { recursive: true });

type Phase11FailureCategory =
  | "unknown_dhatu_or_verb_root"
  | "unresolved_verb_conjugation"
  | "participial_construction"
  | "compound_word_samasa"
  | "sandhi_splitting"
  | "vibhakti_interpretation"
  | "pronoun_resolution"
  | "multiple_clauses"
  | "missing_subject_or_object"
  | "unresolved_adjective_or_adverb"
  | "unsupported_vocabulary"
  | "complex_sanskrit_syntax"
  | "insufficient_source_evidence";

function main() {
  const enCats: Record<Phase11FailureCategory, number> = {
    unknown_dhatu_or_verb_root: 0,
    unresolved_verb_conjugation: 0,
    participial_construction: 0,
    compound_word_samasa: 0,
    sandhi_splitting: 0,
    vibhakti_interpretation: 0,
    pronoun_resolution: 0,
    multiple_clauses: 0,
    missing_subject_or_object: 0,
    unresolved_adjective_or_adverb: 0,
    unsupported_vocabulary: 0,
    complex_sanskrit_syntax: 0,
    insufficient_source_evidence: 0,
  };
  const teCats: Record<Phase11FailureCategory, number> = { ...enCats };

  const unresolvedVerbFreq = new Map<string, number>();
  const unresolvedParticipleFreq = new Map<string, number>();
  const unresolvedTokenFreq = new Map<string, number>();
  let enUnrec = 0;
  let teUnrec = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const kData = JSON.parse(fs.readFileSync(path.join(biDir, spec.out), "utf-8"));
    for (const rec of Object.values(kData.records) as BilingualSemanticRecord[]) {
      const needEn = rec.englishOutputType === "UNRECOVERABLE";
      const needTe = rec.teluguOutputType === "UNRECOVERABLE";
      if (!needEn && !needTe) continue;

      const analyzed = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(rec.sourceSanskrit));
      const roles = assignSyntacticRoles(analyzed);
      const halves = splitShlokaIntoHalves(rec.sourceSanskrit);
      const unknown = analyzed.filter((t) => !t.isKnown);

      for (const u of unknown) {
        unresolvedTokenFreq.set(u.normalized, (unresolvedTokenFreq.get(u.normalized) || 0) + 1);
        if (/(ति|न्ति|ते|न्ते|तु|न्तु|त्|यात्|आमि|असि|स्यति|ष्यति)$/.test(u.normalized)) {
          unresolvedVerbFreq.set(u.normalized, (unresolvedVerbFreq.get(u.normalized) || 0) + 1);
        }
        if (/(त्वा|य|तः|ता|तम्|मानः|न्तः)$/.test(u.normalized)) {
          unresolvedParticipleFreq.set(u.normalized, (unresolvedParticipleFreq.get(u.normalized) || 0) + 1);
        }
      }

      let cat: Phase11FailureCategory = "insufficient_source_evidence";
      if (roles.mainVerb && !roles.mainVerb.enMeaning && !roles.mainVerb.teMeaning) {
        cat = "unknown_dhatu_or_verb_root";
      } else if (unknown.some((t) => /(यात्|स्यति|ष्यति|अथ|आम्|इव|त्)$/.test(t.normalized))) {
        cat = "unresolved_verb_conjugation";
      } else if (roles.participles.length > 0 || unknown.some((t) => /(त्वा|मानः|तः)$/.test(t.normalized))) {
        cat = "participial_construction";
      } else if (analyzed.some((t) => t.normalized.includes("ऽ") || t.normalized.length > 15)) {
        cat = t.normalizedCheck(analyzed) ? "sandhi_splitting" : "compound_word_samasa";
      } else if (roles.nominativeCount > 2) {
        cat = "complex_sanskrit_syntax";
      } else if (analyzed.some((t) => t.isPronoun) && !roles.agent) {
        cat = "pronoun_resolution";
      } else if (!roles.agent && !roles.object) {
        cat = "missing_subject_or_object";
      } else if (unknown.some((t) => t.bestMorph?.pos === "adjective")) {
        cat = "unresolved_adjective_or_adverb";
      } else if (roles.participles.length > 0 && halves.secondHalf) {
        cat = "multiple_clauses";
      } else if (unknown.some((t) => t.bestMorph?.vibhakti)) {
        cat = "vibhakti_interpretation";
      } else {
        cat = "unsupported_vocabulary";
      }

      if (needEn) {
        enUnrec += 1;
        enCats[cat] += 1;
      }
      if (needTe) {
        teUnrec += 1;
        teCats[cat] += 1;
      }
    }
  }

  function topMap(m: Map<string, number>, n = 35) {
    return Array.from(m.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([token, count]) => ({ token, count }));
  }

  fs.writeFileSync(
    path.join(reportsDir, "phase11_unrecoverable_analysis.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        englishUnrecoverable: enUnrec,
        teluguUnrecoverable: teUnrec,
        englishByCategory: enCats,
        teluguByCategory: teCats,
        topUnresolvedVerbs: topMap(unresolvedVerbFreq, 40),
        topUnresolvedParticiples: topMap(unresolvedParticipleFreq, 40),
        topUnresolvedTokens: topMap(unresolvedTokenFreq, 40),
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log("PHASE 11 UNRECOVERABLE ANALYSIS COMPLETE");
  console.log("EN:", enUnrec, enCats);
  console.log("TE:", teUnrec, teCats);
  console.log("Top 10 verbs:", topMap(unresolvedVerbFreq, 10));
  console.log("Top 10 participles:", topMap(unresolvedParticipleFreq, 10));
}

const t = {
  normalizedCheck: (arr: any[]) => arr.some((x) => x.normalized.includes("ऽ")),
};

main();
