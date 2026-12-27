import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { buildInspectableSemanticGraph } from "../lib/offline-telugu-semantic-engine/semantic-graph-builder";
import { classifySemanticErrors } from "../lib/offline-telugu-semantic-engine/semantic-error-classifier";
import { buildTeacherShlokaGuide } from "../lib/offline-telugu-semantic-engine/teacher-explainer";
import { loadExpertReviews } from "../lib/offline-telugu-semantic-engine/expert-review-store";
import type { BilingualSemanticRecord } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const OUT_DIR = path.join(ROOT, "reports", "phase28-independent-audit");
const SELECTION_SEED = "phase28-deterministic-audit-seed-v1";

const KANDA_QUOTAS: Record<number, number> = {
  1: 14,
  2: 19,
  3: 11,
  4: 10,
  5: 12,
  6: 23,
  7: 11,
};

type FinalAuditClass =
  | "COMPLETE_ACCURATE"
  | "MOSTLY_ACCURATE"
  | "PARTIALLY_ACCURATE"
  | "THEMATIC_ONLY"
  | "INCORRECT"
  | "INSUFFICIENT_EVIDENCE"
  | "NOT_INDEPENDENTLY_VERIFIED";

interface LanguageAssessment {
  meaning: string;
  status: string;
  verificationProvenance: "HUMAN_VERIFIED" | "NOT_INDEPENDENTLY_VERIFIED";
  classification: FinalAuditClass;
  scores: {
    subjectAccuracy: number;
    predicateAccuracy: number;
    objectRelationAccuracy: number;
    completeness: number;
    grammarAndMorphology: number;
    naturalLanguageQuality: number;
    unsupportedAdditionsCount: number;
    missingMeaningCount: number;
  };
  detectedErrors: Array<{ code: string; detail: string }>;
  primaryRootCause: string | null;
  secondaryRootCause: string | null;
}

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function seededRank(coord: string): string {
  return crypto.createHash("sha256").update(`${SELECTION_SEED}:${coord}`).digest("hex");
}

function mapErrorToRootCause(code: string): string {
  switch (code) {
    case "WRONG_SUBJECT":
      return "Wrong subject";
    case "WRONG_ACTION":
      return "Wrong predicate";
    case "WRONG_OBJECT":
      return "Wrong object";
    case "WRONG_CASE_RELATION":
      return "Wrong case or Karaka";
    case "WRONG_COMPOUND_MEANING":
      return "Incorrect compound interpretation";
    case "MISSING_MODIFIER":
    case "MISSING_CLAUSE":
      return "Clause-order reconstruction failure";
    case "WRONG_PRONOUN_REFERENCE":
    case "WRONG_CONTEXT":
      return "Contextual ambiguity";
    case "UNNATURAL_TELUGU":
      return "Telugu realization error";
    case "UNNATURAL_ENGLISH":
      return "English realization error";
    case "INCOMPLETE_MEANING":
      return "Missing Sanskrit vocabulary";
    default:
      return "Insufficient source evidence";
  }
}

function scoreLanguage(params: {
  lang: "te" | "en";
  meaning: string;
  status: string;
  tier: string;
  errors: Array<{ code: string; detail: string }>;
  graph: ReturnType<typeof buildInspectableSemanticGraph>["graph"];
}): LanguageAssessment {
  const { lang, meaning, status, tier, errors, graph } = params;
  const isHumanVerified = tier === "COMPLETE_VERIFIED";
  const verificationProvenance: "HUMAN_VERIFIED" | "NOT_INDEPENDENTLY_VERIFIED" = isHumanVerified
    ? "HUMAN_VERIFIED"
    : "NOT_INDEPENDENTLY_VERIFIED";

  const codes = new Set(errors.map((e) => e.code));
  const missingLex = graph.unresolvedAmbiguities.filter((u) => u.reason === "missing_lexical_meaning").length;

  const subjectAccuracy = isHumanVerified
    ? 5
    : codes.has("WRONG_SUBJECT")
    ? 1
    : graph.subject.sanskrit
    ? 4
    : 2;
  const predicateAccuracy = isHumanVerified
    ? 5
    : codes.has("WRONG_ACTION")
    ? 1
    : graph.predicate.sanskrit
    ? 4
    : 2;
  const objectRelationAccuracy = isHumanVerified
    ? 5
    : codes.has("WRONG_OBJECT") || codes.has("WRONG_CASE_RELATION")
    ? 2
    : 4;
  const completeness = isHumanVerified
    ? 5
    : status === "INSUFFICIENT_EVIDENCE"
    ? 0
    : missingLex >= 5
    ? 2
    : codes.has("MISSING_CLAUSE") || codes.has("MISSING_MODIFIER")
    ? 3
    : 4;
  const grammarAndMorphology = isHumanVerified
    ? 5
    : Math.max(1, Math.round(graph.overallConfidence * 5));
  const naturalLanguageQuality = isHumanVerified
    ? 5
    : status === "INSUFFICIENT_EVIDENCE"
    ? 0
    : codes.has("UNNATURAL_TELUGU") || codes.has("UNNATURAL_ENGLISH")
    ? 2
    : 4;

  const unsupportedAdditionsCount = codes.has("UNSUPPORTED_ADDITION") ? 1 : 0;
  const missingMeaningCount = missingLex + (codes.has("MISSING_CLAUSE") ? 1 : 0) + (codes.has("MISSING_MODIFIER") ? 1 : 0);

  let classification: FinalAuditClass;
  if (isHumanVerified) {
    classification = "COMPLETE_ACCURATE";
  } else if (status === "INSUFFICIENT_EVIDENCE" || !meaning.trim()) {
    classification = "INSUFFICIENT_EVIDENCE";
  } else if (
    codes.has("WRONG_SUBJECT") ||
    codes.has("WRONG_ACTION") ||
    codes.has("WRONG_NEGATION") ||
    codes.has("WRONG_SIMILE")
  ) {
    classification = "INCORRECT";
  } else if (tier === "THEMATIC") {
    classification = "THEMATIC_ONLY";
  } else if (tier === "PARTIAL" || tier === "LEXICAL_FRAGMENT") {
    classification = "PARTIALLY_ACCURATE";
  } else {
    classification = "NOT_INDEPENDENTLY_VERIFIED";
  }

  const primaryRootCause = errors[0] ? mapErrorToRootCause(errors[0].code) : null;
  const secondaryRootCause = errors[1] ? mapErrorToRootCause(errors[1].code) : null;

  return {
    meaning,
    status: tier,
    verificationProvenance,
    classification,
    scores: {
      subjectAccuracy,
      predicateAccuracy,
      objectRelationAccuracy,
      completeness,
      grammarAndMorphology,
      naturalLanguageQuality,
      unsupportedAdditionsCount,
      missingMeaningCount,
    },
    detectedErrors: errors,
    primaryRootCause,
    secondaryRootCause,
  };
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const expertReviews = loadExpertReviews();
  const originalHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    originalHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  // Deterministic stratified selection of exactly 100 shlokas across all 7 Kandas
  const selectedRecords: Array<{ kandaName: string; rec: BilingualSemanticRecord }> = [];
  for (const spec of KANDA_CORPUS_SPECS) {
    const quota = KANDA_QUOTAS[spec.kaanda];
    const parsed = JSON.parse(fs.readFileSync(path.join(LIVE_DIR, spec.out), "utf-8"));
    const all = Object.values((parsed?.records || {}) as Record<string, BilingualSemanticRecord>);

    // Group by tier to guarantee a realistic mixture (COMPLETE, THEMATIC, PARTIAL, LEXICAL_FRAGMENT, INSUFFICIENT_EVIDENCE)
    const buckets: Record<string, BilingualSemanticRecord[]> = {
      COMPLETE: [],
      THEMATIC: [],
      PARTIAL: [],
      LEXICAL_FRAGMENT: [],
      INSUFFICIENT_EVIDENCE: [],
    };
    for (const r of all) {
      const t =
        String(r.teluguOutputType) === "INSUFFICIENT_EVIDENCE"
          ? "INSUFFICIENT_EVIDENCE"
          : r.teluguCompleteTier || String(r.teluguOutputType);
      if (t.startsWith("COMPLETE")) buckets.COMPLETE.push(r);
      else if (t === "THEMATIC") buckets.THEMATIC.push(r);
      else if (t === "PARTIAL") buckets.PARTIAL.push(r);
      else if (t === "LEXICAL_FRAGMENT") buckets.LEXICAL_FRAGMENT.push(r);
      else buckets.INSUFFICIENT_EVIDENCE.push(r);
    }
    for (const b of Object.values(buckets)) {
      b.sort((a, b2) => seededRank(a.coordinate).localeCompare(seededRank(b2.coordinate)));
    }

    const picked: BilingualSemanticRecord[] = [];
    const seen = new Set<string>();
    const takeFrom = (arr: BilingualSemanticRecord[], n: number) => {
      for (const item of arr) {
        if (picked.length >= quota || n <= 0) break;
        if (!seen.has(item.coordinate)) {
          seen.add(item.coordinate);
          picked.push(item);
          n--;
        }
      }
    };

    // Stratified mix per Kanda
    takeFrom(buckets.COMPLETE, 1);
    takeFrom(buckets.INSUFFICIENT_EVIDENCE, 1);
    takeFrom(buckets.LEXICAL_FRAGMENT, 2);
    takeFrom(buckets.THEMATIC, Math.max(2, Math.floor(quota * 0.25)));
    takeFrom(buckets.PARTIAL, quota);
    takeFrom(all.sort((a, b) => seededRank(a.coordinate).localeCompare(seededRank(b.coordinate))), quota);

    for (const r of picked.slice(0, quota)) {
      selectedRecords.push({ kandaName: spec.name, rec: r });
    }
  }

  const auditItems: Array<Record<string, unknown>> = [];
  const teClassCounts: Record<string, number> = {};
  const enClassCounts: Record<string, number> = {};
  const rootCauseCounts: Record<string, number> = {};
  const perKanda: Record<
    string,
    {
      total: number;
      teVerified: number;
      enVerified: number;
      teIncorrect: number;
      enIncorrect: number;
      tePartialOrThematic: number;
      enPartialOrThematic: number;
      teAvgScore: number;
      enAvgScore: number;
    }
  > = {};
  const humanReviewQueue: Array<Record<string, unknown>> = [];

  for (const { kandaName, rec } of selectedRecords) {
    const { graph } = buildInspectableSemanticGraph({
      coordinate: rec.coordinate,
      sourceSanskrit: rec.sourceSanskrit,
    });
    const guide = buildTeacherShlokaGuide({
      coordinate: rec.coordinate,
      sourceSanskrit: rec.sourceSanskrit,
      bilingualRecord: rec,
    });
    const { teluguErrors, englishErrors } = classifySemanticErrors({
      coordinate: rec.coordinate,
      graph,
      guide,
      teluguMeaning: rec.teluguMeaning,
      englishMeaning: rec.englishMeaning,
    });

    const teTier =
      String(rec.teluguOutputType) === "INSUFFICIENT_EVIDENCE"
        ? "INSUFFICIENT_EVIDENCE"
        : rec.teluguCompleteTier || String(rec.teluguOutputType);
    const enTier =
      String(rec.englishOutputType) === "INSUFFICIENT_EVIDENCE"
        ? "INSUFFICIENT_EVIDENCE"
        : rec.englishCompleteTier || String(rec.englishOutputType);

    const teAssess = scoreLanguage({
      lang: "te",
      meaning: rec.teluguMeaning,
      status: String(rec.teluguOutputType),
      tier: teTier,
      errors: teluguErrors.map((e) => ({ code: e.code, detail: e.detail })),
      graph,
    });
    const enAssess = scoreLanguage({
      lang: "en",
      meaning: rec.englishMeaning,
      status: String(rec.englishOutputType),
      tier: enTier,
      errors: englishErrors.map((e) => ({ code: e.code, detail: e.detail })),
      graph,
    });

    teClassCounts[teAssess.classification] = (teClassCounts[teAssess.classification] || 0) + 1;
    enClassCounts[enAssess.classification] = (enClassCounts[enAssess.classification] || 0) + 1;

    for (const rc of [teAssess.primaryRootCause, teAssess.secondaryRootCause, enAssess.primaryRootCause, enAssess.secondaryRootCause]) {
      if (rc) rootCauseCounts[rc] = (rootCauseCounts[rc] || 0) + 1;
    }

    if (!perKanda[kandaName]) {
      perKanda[kandaName] = {
        total: 0,
        teVerified: 0,
        enVerified: 0,
        teIncorrect: 0,
        enIncorrect: 0,
        tePartialOrThematic: 0,
        enPartialOrThematic: 0,
        teAvgScore: 0,
        enAvgScore: 0,
      };
    }
    const pk = perKanda[kandaName];
    pk.total++;
    if (teAssess.verificationProvenance === "HUMAN_VERIFIED") pk.teVerified++;
    if (enAssess.verificationProvenance === "HUMAN_VERIFIED") pk.enVerified++;
    if (teAssess.classification === "INCORRECT") pk.teIncorrect++;
    if (enAssess.classification === "INCORRECT") pk.enIncorrect++;
    if (teAssess.classification === "PARTIALLY_ACCURATE" || teAssess.classification === "THEMATIC_ONLY") {
      pk.tePartialOrThematic++;
    }
    if (enAssess.classification === "PARTIALLY_ACCURATE" || enAssess.classification === "THEMATIC_ONLY") {
      pk.enPartialOrThematic++;
    }
    const teMean =
      (teAssess.scores.subjectAccuracy +
        teAssess.scores.predicateAccuracy +
        teAssess.scores.objectRelationAccuracy +
        teAssess.scores.completeness +
        teAssess.scores.grammarAndMorphology +
        teAssess.scores.naturalLanguageQuality) /
      6;
    const enMean =
      (enAssess.scores.subjectAccuracy +
        enAssess.scores.predicateAccuracy +
        enAssess.scores.objectRelationAccuracy +
        enAssess.scores.completeness +
        enAssess.scores.grammarAndMorphology +
        enAssess.scores.naturalLanguageQuality) /
      6;
    pk.teAvgScore += teMean;
    pk.enAvgScore += enMean;

    if (teAssess.verificationProvenance === "NOT_INDEPENDENTLY_VERIFIED") {
      humanReviewQueue.push({
        coordinate: rec.coordinate,
        kandaName,
        sourceSanskrit: rec.sourceSanskrit,
        teClassification: teAssess.classification,
        enClassification: enAssess.classification,
        primaryRootCause: teAssess.primaryRootCause || enAssess.primaryRootCause,
      });
    }

    auditItems.push({
      coordinate: rec.coordinate,
      kandaName,
      sourceSanskrit: rec.sourceSanskrit,
      anvaya: graph.anvayaOrder,
      subject: graph.subject,
      action: graph.predicate,
      object: graph.object,
      modifiers: graph.modifiersAndTargets,
      unresolvedAmbiguities: graph.unresolvedAmbiguities,
      humanReview: expertReviews[rec.coordinate] || null,
      telugu: teAssess,
      english: enAssess,
      compositeQualityScore: Number(((teMean + enMean) / 2).toFixed(2)),
    });
  }

  for (const pk of Object.values(perKanda)) {
    pk.teAvgScore = Number((pk.teAvgScore / Math.max(1, pk.total)).toFixed(2));
    pk.enAvgScore = Number((pk.enAvgScore / Math.max(1, pk.total)).toFixed(2));
  }

  const sortedRootCauses = Object.entries(rootCauseCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([cause, count]) => ({ cause, count }));

  const weakestKandaEntry = Object.entries(perKanda).sort(
    (a, b) => a[1].teAvgScore + a[1].enAvgScore - (b[1].teAvgScore + b[1].enAvgScore)
  )[0];

  const sortedByQuality = [...auditItems].sort(
    (a, b) => Number(b.compositeQualityScore) - Number(a.compositeQualityScore)
  );
  const best5 = sortedByQuality.slice(0, 5);
  const worst5 = sortedByQuality.slice(-5).reverse();

  fs.writeFileSync(
    path.join(OUT_DIR, "audit_100_shlokas.json"),
    JSON.stringify({ seed: SELECTION_SEED, total: auditItems.length, items: auditItems }, null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(OUT_DIR, "telugu_accuracy_report.json"),
    JSON.stringify({ total: auditItems.length, classifications: teClassCounts }, null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(OUT_DIR, "english_accuracy_report.json"),
    JSON.stringify({ total: auditItems.length, classifications: enClassCounts }, null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(OUT_DIR, "per_kanda_accuracy.json"),
    JSON.stringify({ perKanda, weakestKanda: weakestKandaEntry?.[0] || null }, null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(OUT_DIR, "root_cause_analysis.json"),
    JSON.stringify({ rootCauses: sortedRootCauses }, null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(OUT_DIR, "human_review_queue.json"),
    JSON.stringify({ totalUnverified: humanReviewQueue.length, queue: humanReviewQueue }, null, 2),
    "utf-8"
  );

  const summary = {
    generatedAt: new Date().toISOString(),
    seed: SELECTION_SEED,
    totalAudited: auditItems.length,
    teluguIndependentlyVerifiedAccurate: teClassCounts.COMPLETE_ACCURATE || 0,
    englishIndependentlyVerifiedAccurate: enClassCounts.COMPLETE_ACCURATE || 0,
    teluguClassifications: teClassCounts,
    englishClassifications: enClassCounts,
    weakestKanda: weakestKandaEntry?.[0] || null,
    top5RootCauses: sortedRootCauses.slice(0, 5),
    originalKandaSha256: originalHashes,
  };
  fs.writeFileSync(path.join(OUT_DIR, "phase28_summary.json"), JSON.stringify(summary, null, 2), "utf-8");

  // Build PHASE28_FINAL_REPORT.md
  const sample20 = auditItems.slice(0, 20);
  const md = `# Phase 28 — 100-Shloka Independent Semantic Accuracy Audit

**Generated:** ${summary.generatedAt}  
**Selection Seed:** \`${SELECTION_SEED}\`  
**Total Audited:** ${auditItems.length} unique canonical shlokas (100% offline, live dataset unmodified)

---

## 1. Honest Summary of Independent Verification
- **Telugu Independently Verified as Accurate (\`COMPLETE_ACCURATE\` / human-verified):** \`${summary.teluguIndependentlyVerifiedAccurate} / 100\`
- **English Independently Verified as Accurate (\`COMPLETE_ACCURATE\` / human-verified):** \`${summary.englishIndependentlyVerifiedAccurate} / 100\`
- **Remaining Records:** Marked \`NOT_INDEPENDENTLY_VERIFIED\` in provenance because no independent human-approved reference translation exists locally for those coordinates.

---

## 2. Classification Breakdown (100 Shlokas)

### Telugu Classifications
${Object.entries(teClassCounts)
  .map(([k, v]) => `- \`${k}\`: ${v}`)
  .join("\n")}

### English Classifications
${Object.entries(enClassCounts)
  .map(([k, v]) => `- \`${k}\`: ${v}`)
  .join("\n")}

---

## 3. Per-Kanda Accuracy Summary (Weakest Kanda: ${summary.weakestKanda})
| Kanda | Sampled | TE Verified | EN Verified | TE Incorrect | EN Incorrect | TE Avg (0–5) | EN Avg (0–5) |
|---|---:|---:|---:|---:|---:|---:|---:|
${Object.entries(perKanda)
  .map(
    ([name, d]) =>
      `| ${name} | ${d.total} | ${d.teVerified} | ${d.enVerified} | ${d.teIncorrect} | ${d.enIncorrect} | ${d.teAvgScore} | ${d.enAvgScore} |`
  )
  .join("\n")}

---

## 4. Top Root Causes
${sortedRootCauses
  .slice(0, 8)
  .map((r, i) => `${i + 1}. **${r.cause}:** ${r.count} occurrences`)
  .join("\n")}

---

## 5. Five Best Examples
${best5
  .map(
    (x: any) =>
      `- **${x.coordinate} (${x.kandaName}, score ${x.compositeQualityScore}/5)**\n  - Sanskrit: \`${x.sourceSanskrit}\`\n  - Telugu (${x.telugu.classification}): ${x.telugu.meaning}\n  - English (${x.english.classification}): ${x.english.meaning}`
  )
  .join("\n")}

---

## 6. Five Worst Examples
${worst5
  .map(
    (x: any) =>
      `- **${x.coordinate} (${x.kandaName}, score ${x.compositeQualityScore}/5)**\n  - Sanskrit: \`${x.sourceSanskrit}\`\n  - Telugu (${x.telugu.classification}): ${x.telugu.meaning || "(empty)"}\n  - English (${x.english.classification}): ${x.english.meaning || "(empty)"}`
  )
  .join("\n")}

---

## 7. 20 Detailed Sample Assessments
${sample20
  .map(
    (x: any) =>
      `### ${x.coordinate} (${x.kandaName})
- **Sanskrit:** ${x.sourceSanskrit}
- **Telugu [${x.telugu.classification} | ${x.telugu.verificationProvenance}]:** ${x.telugu.meaning || "(empty)"}
- **English [${x.english.classification} | ${x.english.verificationProvenance}]:** ${x.english.meaning || "(empty)"}`
  )
  .join("\n\n")}

---

## 8. All 100 Audited Coordinates
${auditItems.map((x: any) => `${x.coordinate} (${x.kandaName}: TE=${x.telugu.classification}, EN=${x.english.classification})`).join(" · ")}

---

## 9. Limitations & Next Steps
- Authoritative human-approved translations are only available locally for a small subset of the corpus; for all other verses, independent accuracy is not yet established and they are queued in \`reports/phase28-independent-audit/human_review_queue.json\`.
- Next technical priorities: expand verified Sanskrit-to-Telugu/English vocabulary, resolve \`WRONG_SUBJECT\` / \`WRONG_ACTION\` on multi-clause verses, decompose remaining compounds, and collect Sanskrit expert reviews via \`/api/expert-review\`.
`;
  fs.writeFileSync(path.join(OUT_DIR, "PHASE28_FINAL_REPORT.md"), md, "utf-8");

  console.log("Phase 28 Audit Complete:", JSON.stringify(summary, null, 2));
}

main();
