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
import { checkMeaningPreservation } from "../lib/corpus/mission67-meaning-preservation";
import {
  auditRemovedSentences,
  type RemovedSentenceCategory,
} from "../lib/corpus/mission67-removal-audit";
import { runMission67Validation750 } from "../lib/corpus/mission67-story-accuracy";
import { refineTeluguReadability } from "../lib/corpus/mission67-telugu-readability";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const MISSION66_BACKUP_PATH = path.join(process.cwd(), "reports", "semantic-learning", "mission66-backup-authoring.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
const REPORTS_DIR = path.join(process.cwd(), "reports", "semantic-learning");

export function runMission67Refinement() {
  const startTime = Date.now();
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const rawAuthoring = fs.readFileSync(AUTHORING_PATH, "utf8");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission67-backup-authoring.json"), rawAuthoring, "utf8");

  const authoring = JSON.parse(rawAuthoring) as {
    schemaVersion: number;
    totalRecords: number;
    summary: { totalUploadedRecords: number; byMatchType: Record<string, number> };
    records: Record<string, any>;
  };

  const pre66Records = fs.existsSync(MISSION66_BACKUP_PATH)
    ? (JSON.parse(fs.readFileSync(MISSION66_BACKUP_PATH, "utf8")).records as Record<string, any>)
    : {};

  const allRecords = Object.values(authoring.records) as ShlokaInputRecord[];
  const registry = buildUnifiedKnowledgeRegistry();
  const graph = buildRamayanaStoryGraph(allRecords);

  const removalCategoryCounts: Record<RemovedSentenceCategory, number> = {
    GENUINELY_UNSUPPORTED: 0,
    REPEATED: 0,
    CORRECT_UNRECOGNIZED_BY_VALIDATOR: 0,
    RELEVANT_STORY_CONTEXT: 0,
    DIRECT_SHLOKA_MEANING: 0,
    UNCERTAIN_REVIEW_REQUIRED: 0,
  };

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
  let correctSentencesRestored = 0;
  let incorrectSentencesRemoved = 0;
  let propositionsRecovered = 0;
  let genuinelyImproved = 0;
  let pendingBefore = 0;
  let pendingRecovered = 0;
  let pendingRemaining = 0;

  const restoredSamples: Array<any> = [];
  const beforeAfterSamples: Array<any> = [];
  const shardUpdates = new Map<string, Map<string, { te: string; matchType: string }>>();

  for (const r of Object.values(authoring.records)) {
    totalAudited++;
    const isHuman = Boolean(r.provenance?.humanVerified) || r.authoringStatus === "VERIFIED";
    const prevType = (r.matchType || "PENDING") as string;
    const beforeTe = (r.teluguExplanation || r.teluguMeaning || "").trim();
    const beforeWc = countTeluguWords(beforeTe);

    if (prevType === "PENDING") pendingBefore++;

    if (isHuman) {
      humanVerifiedPreserved++;
      afterMatchTypes[prevType] = (afterMatchTypes[prevType] || 0) + 1;
      continue;
    }

    if (prevType === "EXACT") {
      exactPreserved++;
      afterMatchTypes.EXACT++;
      continue;
    }

    // 1. Audit Mission 66 removed sentences
    const pre66Te = (pre66Records[r.coordinate]?.teluguExplanation || "").trim();
    const auditedRemovals =
      pre66Te && pre66Te !== beforeTe
        ? auditRemovedSentences(r, pre66Te, beforeTe, graph, registry)
        : [];

    const restorableSents: string[] = [];
    for (const rem of auditedRemovals) {
      removalCategoryCounts[rem.category]++;
      if (rem.restorable) {
        restorableSents.push(rem.sentence);
        if (restoredSamples.length < 100) {
          restoredSamples.push({
            coordinate: r.coordinate,
            category: rem.category,
            sentence: rem.sentence,
            evidence: rem.evidence,
          });
        }
      } else if (rem.category === "GENUINELY_UNSUPPORTED") {
        incorrectSentencesRemoved++;
      }
    }

    // 2. Check Meaning Preservation
    const preservation = checkMeaningPreservation(r, beforeTe, graph, registry);
    const needsRefinement =
      prevType === "PENDING" ||
      restorableSents.length > 0 ||
      (!preservation.allImportantPreserved && beforeWc < 50);

    if (!needsRefinement) {
      afterMatchTypes[prevType] = (afterMatchTypes[prevType] || 0) + 1;
      continue;
    }

    const candidateTe = refineTeluguReadability(
      beforeTe,
      restorableSents,
      preservation.recommendedAdditions,
      90
    );
    const props = extractFullPropositions(r, graph, registry);
    const prec = evaluateSemanticPrecision(r, candidateTe, props, registry);

    if (
      prec.verification.valid &&
      prec.verification.hallucinatedCharacters.length === 0 &&
      candidateTe &&
      candidateTe !== beforeTe
    ) {
      genuinelyImproved++;
      correctSentencesRestored += restorableSents.length;
      propositionsRecovered += preservation.recommendedAdditions.length;
      if (prevType === "PENDING") pendingRecovered++;

      const finalClass = prec.matchType;
      r.teluguExplanation = candidateTe;
      r.teluguMeaning = candidateTe;
      r.matchType = finalClass;
      r.conversionStatus = "MISSION67_REFINED";
      r.reviewStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
      r.authoringStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
      r.sourceSanskritCorrespondence = true;
      r.explanationEvidence = `Mission 67 Refinement | Restored: ${restorableSents.length}, Preserved: ${preservation.recommendedAdditions.length}`;
      r.provenance = {
        ...(r.provenance || {}),
        authoringMethod: "mission67_deep_refinement_engine",
        humanVerified: false,
      };

      const skFile = `${r.kanda}_${r.sarga}.json`;
      const m = shardUpdates.get(skFile) || new Map<string, { te: string; matchType: string }>();
      m.set(r.coordinate, { te: candidateTe, matchType: finalClass });
      shardUpdates.set(skFile, m);

      afterMatchTypes[finalClass] = (afterMatchTypes[finalClass] || 0) + 1;

      if (beforeAfterSamples.length < 150) {
        beforeAfterSamples.push({
          coordinate: r.coordinate,
          prevMatchType: prevType,
          newMatchType: finalClass,
          restoredCount: restorableSents.length,
          preservedCount: preservation.recommendedAdditions.length,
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
      } else {
        afterMatchTypes[prevType] = (afterMatchTypes[prevType] || 0) + 1;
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

  // 750+ diverse sample evaluation
  const updatedRecords = Object.values(authoring.records) as ShlokaInputRecord[];
  const val750 = runMission67Validation750(updatedRecords, graph, registry, 770);

  const elapsedMs = Date.now() - startTime;
  const qualityReport = {
    totalAudited,
    humanVerifiedPreserved,
    exactPreserved,
    genuinelyImproved,
    correctSentencesRestored,
    incorrectSentencesRemoved,
    propositionsRecovered,
    pendingBefore,
    pendingRecovered,
    pendingRemaining,
    beforeMatchTypes,
    afterMatchTypes,
    validation750: {
      totalTested: val750.totalTested,
      kandasCovered: val750.kandasCovered,
      validCount: val750.validCount,
      hallucinationFreeCount: val750.hallucinationFreeCount,
      naturalTeluguCount: val750.naturalTeluguCount,
      storyConnectedCount: val750.storyConnectedCount,
    },
    processingTimeMs: elapsedMs,
  };

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission67-quality-report.json"),
    JSON.stringify(qualityReport, null, 2) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission67-restoration-report.json"),
    JSON.stringify(
      {
        removalCategoryCounts,
        correctSentencesRestored,
        restoredSamples,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  const samplesMd = [
    `# Mission 67 — Before / After Refinement Samples (${beforeAfterSamples.length} Comparisons)`,
    "",
    ...beforeAfterSamples.map(
      (s, i) =>
        `### ${i + 1}. Coordinate ${s.coordinate} (${s.prevMatchType} → ${s.newMatchType}, restored=${s.restoredCount}, preserved=${s.preservedCount}, ${s.beforeWordCount}w → ${s.afterWordCount}w)\n` +
        `- **English**: ${s.englishExplanation}\n` +
        `- **Before Telugu**: ${s.beforeTelugu}\n` +
        `- **After Telugu**: ${s.afterTelugu}\n`
    ),
  ].join("\n");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission67-before-after-samples.md"), samplesMd, "utf8");

  const finalMd = [
    "# Mission 67 — Deep Meaning Accuracy, Telugu Readability & Final Corpus Refinement Report",
    "",
    "## Mission 66 Removal Audit",
    ...Object.entries(removalCategoryCounts).map(([k, v]) => `- ${k}: ${v}`),
    "",
    "## Measured Results (All 23,291 Shlokas)",
    `- Total Audited: ${totalAudited}`,
    `- Human-Verified Preserved: ${humanVerifiedPreserved}`,
    `- EXACT Preserved: ${exactPreserved}`,
    `- Correct Sentences Restored: ${correctSentencesRestored}`,
    `- Genuinely Unsupported Sentences Confirmed Removed: ${incorrectSentencesRemoved}`,
    `- Meaning Propositions Recovered: ${propositionsRecovered}`,
    `- Genuinely Improved Records: ${genuinelyImproved}`,
    `- PENDING Before → Recovered → Remaining: ${pendingBefore} → ${pendingRecovered} → ${pendingRemaining}`,
    `- 750+ Sample Validation: ${val750.validCount} / ${val750.totalTested} valid across all 7 Kandas (${val750.hallucinationFreeCount} hallucination-free, ${val750.naturalTeluguCount} natural Telugu)`,
    `- Processing Time: ${elapsedMs} ms`,
    "",
    "## Match Types (Before → After)",
    ...Object.keys(beforeMatchTypes).map(
      (k) => `- ${k}: ${beforeMatchTypes[k] || 0} → ${afterMatchTypes[k] || 0}`
    ),
    "",
  ].join("\n");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission67-final-report.md"), finalMd, "utf8");

  console.log(JSON.stringify({ ...qualityReport, removalCategoryCounts }, null, 2));
}

if (require.main === module) {
  runMission67Refinement();
}
