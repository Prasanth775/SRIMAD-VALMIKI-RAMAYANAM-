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
import { auditPropositionCompleteness70 } from "../lib/corpus/mission70-proposition-deep-audit";
import { evaluateAcceptanceGate71 } from "../lib/corpus/mission71-acceptance-gate";
import { evaluateSamples71 } from "../lib/corpus/mission71-evaluation";
import { reconstructExplanation71 } from "../lib/corpus/mission71-explanation-reconstruction";
import { auditIncompleteAccepted71 } from "../lib/corpus/mission71-incomplete-acceptance-audit";
import { recoverPending71 } from "../lib/corpus/mission71-pending-recovery";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
const REPORTS_DIR = path.join(process.cwd(), "reports", "semantic-learning");

export function runMission71Complete() {
  const startTime = Date.now();
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const rawAuthoring = fs.readFileSync(AUTHORING_PATH, "utf8");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission71-backup-authoring.json"), rawAuthoring, "utf8");

  const authoring = JSON.parse(rawAuthoring) as {
    schemaVersion: number;
    totalRecords: number;
    summary: { totalUploadedRecords: number; byMatchType: Record<string, number> };
    records: Record<string, any>;
  };

  const allRecords = Object.values(authoring.records) as ShlokaInputRecord[];
  const registry = buildUnifiedKnowledgeRegistry();
  const graph = buildRamayanaStoryGraph(allRecords);

  // Phase 1: Baseline incomplete audit on 1,050 sample slice
  const baseline1050 = allRecords.filter((r) => r.matchType !== "PENDING").slice(0, 1050);
  const baselineIncompleteAudit = auditIncompleteAccepted71(baseline1050, graph, registry);

  const beforeMatchTypes: Record<string, number> = { ...authoring.summary.byMatchType };
  const afterMatchTypes: Record<string, number> = {
    EXACT: 0,
    SEMANTIC: 0,
    THEMATIC: 0,
    STRONG_PARTIAL: 0,
    PARTIAL: 0,
    PENDING: 0,
  };
  const gateCounts: Record<string, number> = {};
  const propGapCountsBefore: Record<string, number> = {};
  const propGapCountsAfter: Record<string, number> = {};
  const pendingRootCauses: Record<string, number> = {};

  let totalAudited = 0;
  let humanVerifiedPreserved = 0;
  let exactPreserved = 0;
  let improvedRecords = 0;
  let storyContextAddedCount = 0;
  let propositionsAddedTotal = 0;
  let pendingBefore = 0;
  let pendingRecovered = 0;
  let pendingRemaining = 0;
  let beforePropCovSum = 0;
  let afterPropCovSum = 0;

  const storyGapSamples: Array<any> = [];
  const pendingSamples: Array<any> = [];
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
      beforePropCovSum += 1;
      afterPropCovSum += 1;
      afterMatchTypes[prevType] = (afterMatchTypes[prevType] || 0) + 1;
      gateCounts.COMPLETE_WITH_VERIFIED_CONTEXT = (gateCounts.COMPLETE_WITH_VERIFIED_CONTEXT || 0) + 1;
      continue;
    }

    if (prevType === "EXACT") {
      exactPreserved++;
      beforePropCovSum += 0.95;
      afterPropCovSum += 0.95;
      afterMatchTypes.EXACT++;
      gateCounts.COMPLETE_DIRECT_MEANING = (gateCounts.COMPLETE_DIRECT_MEANING || 0) + 1;
      continue;
    }

    if (prevType === "PENDING") {
      const pRec = recoverPending71(r, graph, registry);
      pendingRootCauses[pRec.rootCause] = (pendingRootCauses[pRec.rootCause] || 0) + 1;
      if (pRec.recovered && pRec.teluguExplanation) {
        pendingRecovered++;
        improvedRecords++;
        const props = extractFullPropositions(r, graph, registry);
        const prec = evaluateSemanticPrecision(r, pRec.teluguExplanation, props, registry);
        const finalClass = prec.verification.valid ? prec.matchType : "PARTIAL";

        r.teluguExplanation = pRec.teluguExplanation;
        r.teluguMeaning = pRec.teluguExplanation;
        r.matchType = finalClass;
        r.conversionStatus = "MISSION71_RECOVERED";
        r.reviewStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
        r.authoringStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
        r.provenance = { ...(r.provenance || {}), authoringMethod: "mission71_complete_gate", humanVerified: false };

        const skFile = `${r.kanda}_${r.sarga}.json`;
        const m = shardUpdates.get(skFile) || new Map<string, { te: string; matchType: string }>();
        m.set(r.coordinate, { te: pRec.teluguExplanation, matchType: finalClass });
        shardUpdates.set(skFile, m);

        afterMatchTypes[finalClass] = (afterMatchTypes[finalClass] || 0) + 1;
        afterPropCovSum += auditPropositionCompleteness70(r, pRec.teluguExplanation, graph, registry).propositionCoverage;
        gateCounts[pRec.gateClassification] = (gateCounts[pRec.gateClassification] || 0) + 1;
      } else {
        pendingRemaining++;
        afterMatchTypes.PENDING++;
        gateCounts.HUMAN_REVIEW_REQUIRED = (gateCounts.HUMAN_REVIEW_REQUIRED || 0) + 1;
        if (pendingSamples.length < 100) {
          pendingSamples.push({ coordinate: r.coordinate, rootCause: pRec.rootCause, english: r.englishExplanation });
        }
      }
      continue;
    }

    const propBefore = auditPropositionCompleteness70(r, beforeTe, graph, registry);
    beforePropCovSum += propBefore.propositionCoverage;
    for (const d of propBefore.missingDimensions) {
      propGapCountsBefore[d] = (propGapCountsBefore[d] || 0) + 1;
    }

    const gateBefore = evaluateAcceptanceGate71(r, beforeTe, graph, registry);
    const needsImprovement =
      gateBefore.classification === "INCOMPLETE_MEANING" ||
      gateBefore.classification === "CORRECT_DIRECT_CONTEXT_MISSING" ||
      propBefore.propositionCoverage < 0.85;

    if (!needsImprovement) {
      afterMatchTypes[prevType] = (afterMatchTypes[prevType] || 0) + 1;
      afterPropCovSum += propBefore.propositionCoverage;
      gateCounts[gateBefore.classification] = (gateCounts[gateBefore.classification] || 0) + 1;
      for (const d of propBefore.missingDimensions) {
        propGapCountsAfter[d] = (propGapCountsAfter[d] || 0) + 1;
      }
      continue;
    }

    const rec = reconstructExplanation71(r, beforeTe, graph, registry);
    const gateAfter = evaluateAcceptanceGate71(r, rec.reconstructedTelugu, graph, registry);
    const propAfter = auditPropositionCompleteness70(r, rec.reconstructedTelugu, graph, registry);

    if (
      rec.reconstructedTelugu &&
      rec.reconstructedTelugu !== beforeTe &&
      gateAfter.actorActionValid &&
      gateAfter.negationAccurate &&
      propAfter.propositionCoverage >= propBefore.propositionCoverage
    ) {
      improvedRecords++;
      propositionsAddedTotal += rec.addedPropositionsCount;
      if (rec.addedStoryContext) {
        storyContextAddedCount++;
        if (storyGapSamples.length < 100) {
          storyGapSamples.push({
            coordinate: r.coordinate,
            prevGate: gateBefore.classification,
            newGate: gateAfter.classification,
          });
        }
      }

      const props = extractFullPropositions(r, graph, registry);
      const prec = evaluateSemanticPrecision(r, rec.reconstructedTelugu, props, registry);
      const finalClass = prec.verification.valid ? prec.matchType : prevType;

      r.teluguExplanation = rec.reconstructedTelugu;
      r.teluguMeaning = rec.reconstructedTelugu;
      r.matchType = finalClass;
      r.conversionStatus = "MISSION71_COMPLETE";
      r.reviewStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
      r.authoringStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
      r.explanationEvidence = `Mission 71 Gate: ${gateAfter.classification} | PropCov=${propAfter.propositionCoverage}`;
      r.provenance = { ...(r.provenance || {}), authoringMethod: "mission71_complete_gate", humanVerified: false };

      const skFile = `${r.kanda}_${r.sarga}.json`;
      const m = shardUpdates.get(skFile) || new Map<string, { te: string; matchType: string }>();
      m.set(r.coordinate, { te: rec.reconstructedTelugu, matchType: finalClass });
      shardUpdates.set(skFile, m);

      afterMatchTypes[finalClass] = (afterMatchTypes[finalClass] || 0) + 1;
      afterPropCovSum += propAfter.propositionCoverage;
      gateCounts[gateAfter.classification] = (gateCounts[gateAfter.classification] || 0) + 1;
      for (const d of propAfter.missingDimensions) {
        propGapCountsAfter[d] = (propGapCountsAfter[d] || 0) + 1;
      }

      if (beforeAfterSamples.length < 150) {
        beforeAfterSamples.push({
          coordinate: r.coordinate,
          prevMatchType: prevType,
          newMatchType: finalClass,
          prevPropCov: propBefore.propositionCoverage,
          afterPropCov: propAfter.propositionCoverage,
          addedStoryContext: rec.addedStoryContext,
          beforeWordCount: beforeWc,
          afterWordCount: countTeluguWords(rec.reconstructedTelugu),
          beforeTelugu: beforeTe,
          afterTelugu: rec.reconstructedTelugu,
        });
      }
    } else {
      afterMatchTypes[prevType] = (afterMatchTypes[prevType] || 0) + 1;
      afterPropCovSum += propBefore.propositionCoverage;
      gateCounts[gateBefore.classification] = (gateCounts[gateBefore.classification] || 0) + 1;
      for (const d of propBefore.missingDimensions) {
        propGapCountsAfter[d] = (propGapCountsAfter[d] || 0) + 1;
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

  // Phase 7: 1,540 diverse + 420 difficult + 315 separate holdout evaluations
  const diverse1540: ShlokaInputRecord[] = [];
  const difficult420: ShlokaInputRecord[] = [];
  const holdout315: ShlokaInputRecord[] = [];

  for (let k = 1; k <= 7; k++) {
    let kDiv = 0;
    let kDiff = 0;
    let kHold = 0;
    const allK = (Object.values(authoring.records) as any[]).filter((r) => r.kanda === k && r.matchType !== "PENDING");
    for (let i = 0; i < allK.length; i++) {
      const r = allK[i];
      if (i % 6 === 0 && kHold < 45) {
        holdout315.push(r);
        kHold++;
        continue;
      }
      if (kDiv < 220) {
        diverse1540.push(r);
        kDiv++;
      }
      if (
        kDiff < 60 &&
        (/\b(?:not|never|cannot)\b/i.test(r.englishExplanation || "") || graph.coordToDialogue.has(r.coordinate))
      ) {
        difficult420.push(r);
        kDiff++;
      }
      if (kDiv >= 220 && kDiff >= 60 && kHold >= 45) break;
    }
  }

  const evalDiverse1540 = evaluateSamples71(diverse1540, graph, registry);
  const evalDifficult420 = evaluateSamples71(difficult420, graph, registry);
  const evalHoldout315 = evaluateSamples71(holdout315, graph, registry);

  const elapsedMs = Date.now() - startTime;

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission71-incomplete-acceptance-report.json"),
    JSON.stringify(
      {
        baselineIncompleteIn1050: baselineIncompleteAudit,
        postMission71IncompleteIn1540: evalDiverse1540.incompleteAcceptanceCount,
        gateCounts,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission71-story-gap-report.json"),
    JSON.stringify(
      {
        storyContextAddedCount,
        samples: storyGapSamples,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission71-proposition-gap-report.json"),
    JSON.stringify(
      {
        beforeAvgPropCoverage: Number((beforePropCovSum / totalAudited).toFixed(3)),
        afterAvgPropCoverage: Number((afterPropCovSum / totalAudited).toFixed(3)),
        propositionsAddedTotal,
        propGapCountsBefore,
        propGapCountsAfter,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission71-pending-root-causes.json"),
    JSON.stringify(
      {
        pendingBefore,
        pendingRecovered,
        pendingRemaining,
        rootCauseCounts: pendingRootCauses,
        samples: pendingSamples,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  const samplesMd = [
    `# Mission 71 — Before / After Samples (${beforeAfterSamples.length} Updates)`,
    "",
    ...beforeAfterSamples.map(
      (s, i) =>
        `### ${i + 1}. Coordinate ${s.coordinate} (${s.prevMatchType} → ${s.newMatchType}, propCov ${s.prevPropCov} → ${s.afterPropCov}, +story=${s.addedStoryContext}, ${s.beforeWordCount}w → ${s.afterWordCount}w)\n` +
        `- **Before Telugu**: ${s.beforeTelugu}\n` +
        `- **After Telugu**: ${s.afterTelugu}\n`
    ),
  ].join("\n");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission71-before-after-samples.md"), samplesMd, "utf8");

  const finalMd = [
    "# Mission 71 — Complete Meaning Recovery, Story Connection & Quality Gates Final Report",
    "",
    "> Note: All automated quality metrics are heuristic estimates, not human linguistic certification.",
    "",
    "## Corpus Summary (23,291 Shlokas)",
    `- Total Audited: ${totalAudited}`,
    `- Human-Verified Preserved: ${humanVerifiedPreserved}`,
    `- EXACT Preserved: ${exactPreserved}`,
    `- Records Improved: ${improvedRecords}`,
    `- Propositions Added: ${propositionsAddedTotal}`,
    `- Story Contexts Recovered: ${storyContextAddedCount}`,
    `- Average Corpus Proposition Coverage (Before → After): ${Number((beforePropCovSum / totalAudited).toFixed(3))} → ${Number((afterPropCovSum / totalAudited).toFixed(3))}`,
    `- PENDING Before → Recovered → Remaining: ${pendingBefore} → ${pendingRecovered} → ${pendingRemaining}`,
    `- Processing Time: ${elapsedMs} ms`,
    "",
    "## Evaluations (All 7 Kandas)",
    `- Diverse (${evalDiverse1540.totalSamples}): prop=${evalDiverse1540.propositionCompleteness}, direct=${evalDiverse1540.directMeaningAccuracy}, story=${evalDiverse1540.storyContextCorrectness}, incompleteAccepted=${evalDiverse1540.incompleteAcceptanceCount}, falseRejected=${evalDiverse1540.falseRejectionCount}`,
    `- Difficult (${evalDifficult420.totalSamples}): prop=${evalDifficult420.propositionCompleteness}, direct=${evalDifficult420.directMeaningAccuracy}, story=${evalDifficult420.storyContextCorrectness}, incompleteAccepted=${evalDifficult420.incompleteAcceptanceCount}`,
    `- Holdout (${evalHoldout315.totalSamples}): prop=${evalHoldout315.propositionCompleteness}, direct=${evalHoldout315.directMeaningAccuracy}, story=${evalHoldout315.storyContextCorrectness}, incompleteAccepted=${evalHoldout315.incompleteAcceptanceCount}`,
    "",
  ].join("\n");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission71-final-report.md"), finalMd, "utf8");

  console.log(
    JSON.stringify(
      {
        totalAudited,
        humanVerifiedPreserved,
        exactPreserved,
        improvedRecords,
        propositionsAddedTotal,
        storyContextAddedCount,
        beforeAvgPropCoverage: Number((beforePropCovSum / totalAudited).toFixed(3)),
        afterAvgPropCoverage: Number((afterPropCovSum / totalAudited).toFixed(3)),
        pendingBefore,
        pendingRecovered,
        pendingRemaining,
        beforeMatchTypes,
        afterMatchTypes,
        gateCounts,
        evalDiverse1540,
        evalDifficult420,
        evalHoldout315,
        processingTimeMs: elapsedMs,
      },
      null,
      2
    )
  );
}

if (require.main === module) {
  runMission71Complete();
}
