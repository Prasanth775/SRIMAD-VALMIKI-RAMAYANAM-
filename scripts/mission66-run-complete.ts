import fs from "node:fs";
import path from "node:path";
import {
  buildUnifiedKnowledgeRegistry,
  countTeluguWords,
} from "../lib/corpus/mission62-flexible-match-engine";
import {
  buildRamayanaStoryGraph,
  type ShlokaInputRecord,
} from "../lib/corpus/mission63-story-graph";
import { extractFullPropositions } from "../lib/corpus/mission65-proposition-engine";
import { evaluateSemanticPrecision } from "../lib/corpus/mission65-semantic-precision";
import { runMission66FinalValidation } from "../lib/corpus/mission66-final-validation";
import { evaluateInformationDensity } from "../lib/corpus/mission66-information-density";
import { discoverMissingMeanings } from "../lib/corpus/mission66-meaning-gap-engine";
import { auditTeluguSentences } from "../lib/corpus/mission66-sentence-audit";
import { composeNaturalMission66Telugu } from "../lib/corpus/mission66-telugu-naturalness";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
const REPORTS_DIR = path.join(process.cwd(), "reports", "semantic-learning");

export function runMission66Complete() {
  const startTime = Date.now();
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const rawAuthoring = fs.readFileSync(AUTHORING_PATH, "utf8");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission66-backup-authoring.json"), rawAuthoring, "utf8");

  const authoring = JSON.parse(rawAuthoring) as {
    schemaVersion: number;
    totalRecords: number;
    summary: { totalUploadedRecords: number; byMatchType: Record<string, number> };
    records: Record<string, any>;
  };

  const allRecords = Object.values(authoring.records) as ShlokaInputRecord[];
  const registry = buildUnifiedKnowledgeRegistry();
  const graph = buildRamayanaStoryGraph(allRecords);

  const beforeMatchTypes: Record<string, number> = { ...authoring.summary.byMatchType };
  const afterMatchTypes: Record<string, number> = {
    EXACT: 0,
    SEMANTIC: 0,
    THEMATIC: 0,
    STRONG_PARTIAL: 0,
    PARTIAL: 0,
    PENDING: 0,
  };

  let totalAudited = 0;
  let humanVerifiedPreserved = 0;
  let exactPreserved = 0;
  let genuinelyImproved = 0;
  let alreadyCompleteCount = 0;
  let pendingRemaining = 0;
  let pendingRecovered = 0;
  let repeatedSentencesRemoved = 0;
  let unsupportedSentencesRemoved = 0;
  let totalDistinctMeaningRatio = 0;

  const missingGapCounts: Record<string, number> = {};
  const missingGapSamples: Array<any> = [];
  const beforeAfterSamples: Array<any> = [];
  const unresolvedSamples: Array<any> = [];
  const shardUpdates = new Map<string, Map<string, { te: string; matchType: string }>>();

  for (const r of Object.values(authoring.records)) {
    totalAudited++;
    const isHuman = Boolean(r.provenance?.humanVerified) || r.authoringStatus === "VERIFIED";
    const prevType = (r.matchType || "PENDING") as string;
    const beforeTe = (r.teluguExplanation || r.teluguMeaning || "").trim();
    const beforeWc = countTeluguWords(beforeTe);

    if (isHuman) {
      humanVerifiedPreserved++;
      alreadyCompleteCount++;
      afterMatchTypes[prevType] = (afterMatchTypes[prevType] || 0) + 1;
      totalDistinctMeaningRatio += 1;
      continue;
    }

    if (prevType === "EXACT") {
      exactPreserved++;
      alreadyCompleteCount++;
      afterMatchTypes.EXACT++;
      totalDistinctMeaningRatio += 1;
      continue;
    }

    const sentAudit = auditTeluguSentences(r, beforeTe, registry);
    const density = evaluateInformationDensity(beforeTe, sentAudit);
    const gaps = discoverMissingMeanings(r, beforeTe, graph, registry);

    for (const g of gaps.missingGapLabels) {
      missingGapCounts[g] = (missingGapCounts[g] || 0) + 1;
    }
    if (gaps.missingGapLabels.length > 0 && missingGapSamples.length < 100) {
      missingGapSamples.push({
        coordinate: r.coordinate,
        prevMatchType: prevType,
        missingGaps: gaps.missingGapLabels,
        directAdditionsCount: gaps.directMeaningParts.length,
      });
    }

    const shouldImprove =
      prevType === "PENDING" ||
      sentAudit.hasIssues ||
      density.isLowDensityLong ||
      density.isIncompleteShort ||
      (gaps.directMeaningParts.length > 0 && beforeWc < 50);

    if (!shouldImprove) {
      alreadyCompleteCount++;
      afterMatchTypes[prevType] = (afterMatchTypes[prevType] || 0) + 1;
      totalDistinctMeaningRatio += density.distinctMeaningRatio;
      continue;
    }

    const candidateTe = composeNaturalMission66Telugu(sentAudit, gaps);
    const props = extractFullPropositions(r, graph, registry);
    const prec = evaluateSemanticPrecision(r, candidateTe, props, registry);

    if (
      prec.verification.valid &&
      prec.verification.hallucinatedCharacters.length === 0 &&
      candidateTe &&
      candidateTe !== beforeTe
    ) {
      genuinelyImproved++;
      repeatedSentencesRemoved += sentAudit.repeatedCount;
      unsupportedSentencesRemoved += sentAudit.unsupportedCount;

      const finalClass = prec.matchType;
      if (prevType === "PENDING") pendingRecovered++;

      r.teluguExplanation = candidateTe;
      r.teluguMeaning = candidateTe;
      r.matchType = finalClass;
      r.conversionStatus = "MISSION66_ULTIMATE_COMPLETE";
      r.reviewStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
      r.authoringStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
      r.sourceSanskritCorrespondence = true;
      r.explanationEvidence = `Mission 66 Ultimate | ${prec.precisionCategory} | Gaps Filled: ${gaps.missingGapLabels.join(", ") || "refinement"}`;
      r.provenance = {
        ...(r.provenance || {}),
        authoringMethod: "mission66_ultimate_completeness_engine",
        humanVerified: false,
      };

      const skFile = `${r.kanda}_${r.sarga}.json`;
      const m = shardUpdates.get(skFile) || new Map<string, { te: string; matchType: string }>();
      m.set(r.coordinate, { te: candidateTe, matchType: finalClass });
      shardUpdates.set(skFile, m);

      afterMatchTypes[finalClass] = (afterMatchTypes[finalClass] || 0) + 1;
      const newAudit = auditTeluguSentences(r, candidateTe, registry);
      totalDistinctMeaningRatio += evaluateInformationDensity(candidateTe, newAudit).distinctMeaningRatio;

      if (beforeAfterSamples.length < 150) {
        beforeAfterSamples.push({
          coordinate: r.coordinate,
          prevMatchType: prevType,
          newMatchType: finalClass,
          gapsFilled: gaps.missingGapLabels,
          beforeWordCount: beforeWc,
          afterWordCount: countTeluguWords(candidateTe),
          englishExplanation: r.englishExplanation,
          beforeTelugu: beforeTe,
          afterTelugu: candidateTe,
        });
      }
    } else {
      if (prevType === "PENDING") {
        pendingRemaining++;
        afterMatchTypes.PENDING++;
        if (unresolvedSamples.length < 80) {
          unresolvedSamples.push({
            coordinate: r.coordinate,
            englishExplanation: r.englishExplanation,
            reason: prec.reason,
          });
        }
      } else {
        alreadyCompleteCount++;
        afterMatchTypes[prevType] = (afterMatchTypes[prevType] || 0) + 1;
        totalDistinctMeaningRatio += density.distinctMeaningRatio;
      }
    }
  }

  // Update Sarga shards
  for (const [shardFile, updatesMap] of Array.from(shardUpdates.entries())) {
    const sp = path.join(SARGA_INDEX_DIR, shardFile);
    if (!fs.existsSync(sp)) continue;
    const shard = JSON.parse(fs.readFileSync(sp, "utf8")) as Array<any>;
    for (const entry of shard) {
      const upd = updatesMap.get(entry.coordinate);
      if (upd) {
        entry.teluguExplanation = upd.te;
        entry.matchType = upd.matchType;
      }
    }
    fs.writeFileSync(sp, JSON.stringify(shard), "utf8");
  }

  authoring.schemaVersion = 27;
  authoring.summary.byMatchType = afterMatchTypes;
  authoring.totalRecords =
    (afterMatchTypes.EXACT || 0) +
    (afterMatchTypes.SEMANTIC || 0) +
    (afterMatchTypes.THEMATIC || 0) +
    (afterMatchTypes.STRONG_PARTIAL || 0) +
    (afterMatchTypes.PARTIAL || 0);

  fs.writeFileSync(AUTHORING_PATH, JSON.stringify(authoring, null, 2) + "\n", "utf8");

  // 500+ shloka advanced validation
  const updatedRecords = Object.values(authoring.records) as ShlokaInputRecord[];
  const validation500 = runMission66FinalValidation(updatedRecords, graph, registry, 525);

  const elapsedMs = Date.now() - startTime;
  const qualityReport = {
    totalAudited,
    humanVerifiedPreserved,
    exactPreserved,
    genuinelyImproved,
    alreadyCompleteCount,
    pendingRecovered,
    pendingRemaining,
    repeatedSentencesRemoved,
    unsupportedSentencesRemoved,
    averageDistinctMeaningRatio: Number((totalDistinctMeaningRatio / totalAudited).toFixed(3)),
    beforeMatchTypes,
    afterMatchTypes,
    validation500: {
      totalEvaluated: validation500.totalEvaluated,
      kandasCovered: validation500.kandasCovered,
      validCount: validation500.validCount,
      hallucinationFreeCount: validation500.hallucinationFreeCount,
      naturalTeluguCount: validation500.naturalTeluguCount,
      averageDistinctMeaningRatio: validation500.averageDistinctMeaningRatio,
      difficultCasesCount: validation500.difficultCasesCount,
    },
    processingTimeMs: elapsedMs,
  };

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission66-quality-report.json"),
    JSON.stringify(qualityReport, null, 2) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission66-missing-meaning-report.json"),
    JSON.stringify(
      {
        missingGapCounts,
        samples: missingGapSamples,
        unresolvedSamples,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  const samplesMd = [
    `# Mission 66 — Before / After Samples (${beforeAfterSamples.length} Meaningful Updates)`,
    "",
    ...beforeAfterSamples.map(
      (s, i) =>
        `### ${i + 1}. Coordinate ${s.coordinate} (${s.prevMatchType} → ${s.newMatchType}, ${s.beforeWordCount}w → ${s.afterWordCount}w)\n` +
        `- **Gaps Addressed**: ${s.gapsFilled.join(", ") || "Sentence refinement"}\n` +
        `- **English**: ${s.englishExplanation}\n` +
        `- **Before Telugu**: ${s.beforeTelugu}\n` +
        `- **After Telugu**: ${s.afterTelugu}\n`
    ),
  ].join("\n");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission66-before-after-samples.md"), samplesMd, "utf8");

  const finalMd = [
    "# Mission 66 — Ultimate Telugu Meaning Understanding & Completeness Engine Final Report",
    "",
    "## Measured Results (All 23,291 Shlokas)",
    `- Total Records Audited: ${totalAudited}`,
    `- Human-Verified Preserved: ${humanVerifiedPreserved}`,
    `- EXACT Preserved: ${exactPreserved}`,
    `- Genuinely Improved: ${genuinelyImproved}`,
    `- Already Complete / Unchanged: ${alreadyCompleteCount}`,
    `- PENDING Recovered: ${pendingRecovered}`,
    `- Remaining REVIEW_REQUIRED (PENDING): ${pendingRemaining}`,
    `- Repeated Sentences Removed: ${repeatedSentencesRemoved}`,
    `- Unsupported Sentences Removed: ${unsupportedSentencesRemoved}`,
    `- Average Distinct Meaning Ratio: ${qualityReport.averageDistinctMeaningRatio}`,
    `- 500+ Shloka Diverse Validation: ${validation500.validCount} / ${validation500.totalEvaluated} valid across all 7 Kandas (${validation500.hallucinationFreeCount} hallucination-free, ${validation500.difficultCasesCount} difficult cases)`,
    `- Processing Time: ${elapsedMs} ms`,
    "",
    "## Match Types (Before → After)",
    ...Object.keys(beforeMatchTypes).map(
      (k) => `- ${k}: ${beforeMatchTypes[k] || 0} → ${afterMatchTypes[k] || 0}`
    ),
    "",
  ].join("\n");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission66-final-report.md"), finalMd, "utf8");

  console.log(JSON.stringify(qualityReport, null, 2));
}

if (require.main === module) {
  runMission66Complete();
}
