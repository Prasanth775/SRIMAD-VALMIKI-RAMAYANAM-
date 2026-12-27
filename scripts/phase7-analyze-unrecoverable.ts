import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { splitShlokaIntoHalves, tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";
import type { BilingualSemanticRecord } from "../lib/offline-telugu-semantic-engine/types";

const root = process.cwd();
const biDir = path.join(root, "data", "valmiki-bilingual-semantic");
const teDir = path.join(root, "data", "valmiki-telugu-semantic");
const backupDir = path.join(root, "backups", "phase7-pre-upgrade");
const reportsDir = path.join(root, "reports");

function snapshotPhase6() {
  fs.mkdirSync(path.join(backupDir, "bilingual"), { recursive: true });
  fs.mkdirSync(path.join(backupDir, "telugu"), { recursive: true });
  if (fs.existsSync(biDir)) {
    for (const f of fs.readdirSync(biDir)) {
      if (f.endsWith(".json")) fs.copyFileSync(path.join(biDir, f), path.join(backupDir, "bilingual", f));
    }
  }
  if (fs.existsSync(teDir)) {
    for (const f of fs.readdirSync(teDir)) {
      if (f.endsWith(".json")) fs.copyFileSync(path.join(teDir, f), path.join(backupDir, "telugu", f));
    }
  }
}

type FailureCategory =
  | "unknown_vocabulary"
  | "unresolved_sanskrit_inflections"
  | "sandhi_splitting_failures"
  | "samasa_compound_failures"
  | "verb_root_tense_person_failures"
  | "vibhakti_grammatical_relationship_failures"
  | "subject_object_identification_failures"
  | "pronoun_resolution_failures"
  | "sentence_structure_word_order_failures"
  | "multiple_clause_interpretation_failures"
  | "insufficient_evidence";

function main() {
  snapshotPhase6();
  fs.mkdirSync(reportsDir, { recursive: true });

  const enCategories: Record<FailureCategory, number> = {
    unknown_vocabulary: 0,
    unresolved_sanskrit_inflections: 0,
    sandhi_splitting_failures: 0,
    samasa_compound_failures: 0,
    verb_root_tense_person_failures: 0,
    vibhakti_grammatical_relationship_failures: 0,
    subject_object_identification_failures: 0,
    pronoun_resolution_failures: 0,
    sentence_structure_word_order_failures: 0,
    multiple_clause_interpretation_failures: 0,
    insufficient_evidence: 0,
  };
  const teCategories: Record<FailureCategory, number> = { ...enCategories };

  const unknownTokenFreq = new Map<string, number>();
  const unresolvedVerbLikeFreq = new Map<string, number>();
  let enUnrecTotal = 0;
  let teUnrecTotal = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const kData = JSON.parse(fs.readFileSync(path.join(biDir, spec.out), "utf-8"));
    for (const rec of Object.values(kData.records) as BilingualSemanticRecord[]) {
      const needEn = rec.englishOutputType === "UNRECOVERABLE";
      const needTe = rec.teluguOutputType === "UNRECOVERABLE";
      if (!needEn && !needTe) continue;

      const rawTokens = tokenizeSanskritShloka(rec.sourceSanskrit);
      const analyzed = analyzeTokensWithSandhiExpansion(rawTokens);
      const roles = assignSyntacticRoles(analyzed);
      const halves = splitShlokaIntoHalves(rec.sourceSanskrit);

      const unknownToks = analyzed.filter((t) => !t.isKnown);
      const knownRatio = analyzed.length > 0 ? (analyzed.length - unknownToks.length) / analyzed.length : 0;

      for (const u of unknownToks) {
        unknownTokenFreq.set(u.normalized, (unknownTokenFreq.get(u.normalized) || 0) + 1);
        if (/(ति|न्ति|ते|न्ते|तु|न्तु|त्|यात्|ता|तवान्|आमि|असि|अति)$/.test(u.normalized)) {
          unresolvedVerbLikeFreq.set(u.normalized, (unresolvedVerbLikeFreq.get(u.normalized) || 0) + 1);
        }
      }

      let cat: FailureCategory = "insufficient_evidence";
      if (analyzed.some((t) => t.normalized.includes("ऽ") || (t.normalized.length > 14 && !t.sandhi.parts.length))) {
        cat = "sandhi_splitting_failures";
      } else if (analyzed.some((t) => t.normalized.length >= 16 && !t.isKnown)) {
        cat = "samasa_compound_failures";
      } else if (!roles.mainVerb && unknownToks.some((t) => /(ति|न्ति|ते|न्ते|तु|न्तु|त्|आमि|असि)$/.test(t.normalized))) {
        cat = "verb_root_tense_person_failures";
      } else if (unknownToks.some((t) => t.bestMorph !== null && !t.teMeaning && !t.enMeaning)) {
        cat = "unresolved_sanskrit_inflections";
      } else if (knownRatio < 0.35) {
        cat = "unknown_vocabulary";
      } else if (roles.hasUnresolvedNominative && roles.nominativeCount > 0) {
        cat = "subject_object_identification_failures";
      } else if (analyzed.some((t) => t.isPronoun) && !roles.agent) {
        cat = "pronoun_resolution_failures";
      } else if (roles.participles.length >= 1 && halves.secondHalf) {
        cat = "multiple_clause_interpretation_failures";
      } else if (roles.mainVerb && !roles.agent && !roles.object) {
        cat = "vibhakti_grammatical_relationship_failures";
      } else if (knownRatio >= 0.35) {
        cat = "sentence_structure_word_order_failures";
      }

      if (needEn) {
        enUnrecTotal += 1;
        enCategories[cat] += 1;
      }
      if (needTe) {
        teUnrecTotal += 1;
        teCategories[cat] += 1;
      }
    }
  }

  const topUnknownTokens = Array.from(unknownTokenFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 60)
    .map(([token, count]) => ({ token, count }));

  const topUnresolvedVerbLike = Array.from(unresolvedVerbLikeFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 60)
    .map(([token, count]) => ({ token, count }));

  fs.writeFileSync(
    path.join(reportsDir, "phase7_unrecoverable_analysis.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        englishUnrecoverableTotal: enUnrecTotal,
        teluguUnrecoverableTotal: teUnrecTotal,
        englishByCategory: enCategories,
        teluguByCategory: teCategories,
        topUnknownTokens,
        topUnresolvedVerbLike,
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log("PHASE 7 UNRECOVERABLE ANALYSIS COMPLETE");
  console.log("EN unrecoverable:", enUnrecTotal, enCategories);
  console.log("TE unrecoverable:", teUnrecTotal, teCategories);
  console.log("Top 15 unknown:", topUnknownTokens.slice(0, 15));
  console.log("Top 15 verb-like:", topUnresolvedVerbLike.slice(0, 15));
}

main();
