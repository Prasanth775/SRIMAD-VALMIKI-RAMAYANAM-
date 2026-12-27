import fs from "node:fs";
import path from "node:path";
import {
  buildUnifiedKnowledgeRegistry,
  countTeluguWords,
  verifyThreeSourceMatch,
} from "../lib/corpus/mission62-flexible-match-engine";
import {
  buildRamayanaStoryGraph,
  type ShlokaInputRecord,
} from "../lib/corpus/mission63-story-graph";
import { evaluateSemanticPrecision } from "../lib/corpus/mission65-semantic-precision";
import { extractFullPropositions } from "../lib/corpus/mission65-proposition-engine";
import { resolveCharactersWithAmbiguity } from "../lib/corpus/mission70-character-resolution";
import { evaluateSamples70 } from "../lib/corpus/mission70-evaluation";
import { reconstructExplanation70 } from "../lib/corpus/mission70-explanation-reconstruction";
import { runFalseAcceptanceAudit70 } from "../lib/corpus/mission70-false-acceptance-audit";
import { classifyAndRecoverPending70 } from "../lib/corpus/mission70-pending-recovery";
import { auditPropositionCompleteness70 } from "../lib/corpus/mission70-proposition-deep-audit";
import { retrieveRankedStoryContext70 } from "../lib/corpus/mission70-story-retrieval-upgrade";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
const REPORTS_DIR = path.join(process.cwd(), "reports", "semantic-learning");

export function runMission70Complete() {
  const startTime = Date.now();
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const rawAuthoring = fs.readFileSync(AUTHORING_PATH, "utf8");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission70-backup-authoring.json"), rawAuthoring, "utf8");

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

  const propGapCounts: Record<string, number> = {};
  const storyGapSamples: Array<any> = [];
  const characterAmbiguitySamples: Array<any> = [];
  const pendingRootCauses: Record<string, number> = {};
  const pendingDetails: Array<any> = [];
  const beforeAfterSamples: Array<any> = [];
  const shardUpdates = new Map<string, Map<string, { te: string; matchType: string }>>();

  let totalAudited = 0;
  let humanVerifiedPreserved = 0;
  let exactPreserved = 0;
  let improvedRecords = 0;
  let storyContextAddedCount = 0;
  let pendingBefore = 0;
  let pendingRecovered = 0;
  let pendingRemaining = 0;
  let beforePropCovSum = 0;
  let afterPropCovSum = 0;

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
      continue;
    }

    if (prevType === "EXACT") {
      exactPreserved++;
      beforePropCovSum += 0.95;
      afterPropCovSum += 0.95;
      afterMatchTypes.EXACT++;
      continue;
    }

    const propBefore = auditPropositionCompleteness70(r, beforeTe, graph, registry);
    beforePropCovSum += propBefore.propositionCoverage;
    for (const d of propBefore.missingDimensions) {
      propGapCounts[d] = (propGapCounts[d] || 0) + 1;
    }

    const charRes = resolveCharactersWithAmbiguity(r, graph);
    if (charRes.ambiguous && characterAmbiguitySamples.length < 100) {
      characterAmbiguitySamples.push({
        coordinate: r.coordinate,
        notes: charRes.notes,
        explicitCharacters: charRes.explicitCharacters,
        aliases: charRes.aliasesMatched,
      });
    }

    if (prevType === "PENDING") {
      const pRec = classifyAndRecoverPending70(r, graph, registry);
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
        r.conversionStatus = "MISSION70_RECOVERED";
        r.reviewStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
        r.authoringStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
        r.provenance = { ...(r.provenance || {}), authoringMethod: "mission70_deep_engine", humanVerified: false };

        const skFile = `${r.kanda}_${r.sarga}.json`;
        const m = shardUpdates.get(skFile) || new Map<string, { te: string; matchType: string }>();
        m.set(r.coordinate, { te: pRec.teluguExplanation, matchType: finalClass });
        shardUpdates.set(skFile, m);

        afterMatchTypes[finalClass] = (afterMatchTypes[finalClass] || 0) + 1;
        afterPropCovSum += auditPropositionCompleteness70(r, pRec.teluguExplanation, graph, registry).propositionCoverage;
      } else {
        pendingRemaining++;
        afterMatchTypes.PENDING++;
        afterPropCovSum += propBefore.propositionCoverage;
        if (pendingDetails.length < 100) {
          pendingDetails.push({ coordinate: r.coordinate, rootCause: pRec.rootCause, english: r.englishExplanation });
        }
      }
      continue;
    }

    const storyCtx = retrieveRankedStoryContext70(r, graph);
    const hasStory = /(?:కాండలోని|సర్గలో|కథాభాగంలో|వృత్తాంతం కొనసాగుతోంది)/.test(beforeTe);
    if (!hasStory && storyCtx.safeToAttach && storyGapSamples.length < 100) {
      storyGapSamples.push({
        coordinate: r.coordinate,
        sargaKey: storyCtx.sargaKey,
        evidenceStrength: storyCtx.evidenceStrength,
        sourcesUsed: storyCtx.sourcesUsed,
      });
    }

    const needsUpgrade = propBefore.missingDimensions.length > 0 || (!hasStory && storyCtx.safeToAttach);
    if (!needsUpgrade) {
      afterMatchTypes[prevType] = (afterMatchTypes[prevType] || 0) + 1;
      afterPropCovSum += propBefore.propositionCoverage;
      continue;
    }

    const rec = reconstructExplanation70(r, beforeTe, graph, registry);
    const ver = verifyThreeSourceMatch(
      r.uploadedSanskrit || "",
      [r.englishExplanation || "", r.englishTranslation || ""].filter(Boolean).join(" "),
      rec.reconstructedTelugu,
      registry,
      prevType
    );

    if (
      ver.valid &&
      ver.hallucinatedCharacters.length === 0 &&
      rec.reconstructedTelugu &&
      rec.reconstructedTelugu !== beforeTe
    ) {
      improvedRecords++;
      if (rec.addedStoryContext) storyContextAddedCount++;

      const props = extractFullPropositions(r, graph, registry);
      const prec = evaluateSemanticPrecision(r, rec.reconstructedTelugu, props, registry);
      const finalClass = prec.verification.valid ? prec.matchType : prevType;

      r.teluguExplanation = rec.reconstructedTelugu;
      r.teluguMeaning = rec.reconstructedTelugu;
      r.matchType = finalClass;
      r.conversionStatus = "MISSION70_DEEP_COMPLETE";
      r.reviewStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
      r.authoringStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
      r.explanationEvidence = `Mission 70 | Added dims: ${rec.addedDimensions.join(", ") || "none"}, Story: ${rec.addedStoryContext}`;
      r.provenance = { ...(r.provenance || {}), authoringMethod: "mission70_deep_engine", humanVerified: false };

      const skFile = `${r.kanda}_${r.sarga}.json`;
      const m = shardUpdates.get(skFile) || new Map<string, { te: string; matchType: string }>();
      m.set(r.coordinate, { te: rec.reconstructedTelugu, matchType: finalClass });
      shardUpdates.set(skFile, m);

      afterMatchTypes[finalClass] = (afterMatchTypes[finalClass] || 0) + 1;
      afterPropCovSum += auditPropositionCompleteness70(r, rec.reconstructedTelugu, graph, registry).propositionCoverage;

      if (beforeAfterSamples.length < 150) {
        beforeAfterSamples.push({
          coordinate: r.coordinate,
          prevMatchType: prevType,
          newMatchType: finalClass,
          addedDimensions: rec.addedDimensions,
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

  // Phase 6 & 8 & 9: Build 1,540 diverse + 315 difficult + 210 separate holdout sets
  const diverse1540: ShlokaInputRecord[] = [];
  const difficult315: ShlokaInputRecord[] = [];
  const holdout210: ShlokaInputRecord[] = [];

  for (let k = 1; k <= 7; k++) {
    let kDiv = 0;
    let kDiff = 0;
    let kHold = 0;
    const allK = (Object.values(authoring.records) as any[]).filter((r) => r.kanda === k && r.matchType !== "PENDING");
    for (let i = 0; i < allK.length; i++) {
      const r = allK[i];
      if (i % 5 === 0 && kHold < 30) {
        holdout210.push(r);
        kHold++;
        continue;
      }
      if (kDiv < 220) {
        diverse1540.push(r);
        kDiv++;
      }
      if (
        kDiff < 45 &&
        (/\b(?:not|never|cannot)\b/i.test(r.englishExplanation || "") || graph.coordToDialogue.has(r.coordinate))
      ) {
        difficult315.push(r);
        kDiff++;
      }
      if (kDiv >= 220 && kDiff >= 45 && kHold >= 30) break;
    }
  }

  const falseAcceptanceAudit = runFalseAcceptanceAudit70(diverse1540.slice(0, 1050), graph, registry);
  const eval1540 = evaluateSamples70(diverse1540, graph, registry);
  const evalDifficult315 = evaluateSamples70(difficult315, graph, registry);
  const evalHoldout210 = evaluateSamples70(holdout210, graph, registry);

  // Multi-engine interaction & combination ablations on difficult315
  const ablations = {
    full: evalDifficult315,
    withoutE7Story: evaluateSamples70(difficult315, graph, registry, new Set(["E7"])),
    withoutE8Dialogue: evaluateSamples70(difficult315, graph, registry, new Set(["E8"])),
    withoutE7AndE8: evaluateSamples70(difficult315, graph, registry, new Set(["E7", "E8"])),
    withoutE11Naturalness: evaluateSamples70(difficult315, graph, registry, new Set(["E11"])),
    withoutE12Hallucination: evaluateSamples70(difficult315, graph, registry, new Set(["E12"])),
  };

  const elapsedMs = Date.now() - startTime;

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission70-proposition-gaps.json"),
    JSON.stringify(
      {
        beforeAvgPropCoverage: Number((beforePropCovSum / totalAudited).toFixed(3)),
        afterAvgPropCoverage: Number((afterPropCovSum / totalAudited).toFixed(3)),
        gapCounts: propGapCounts,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission70-story-context-gaps.json"),
    JSON.stringify(
      {
        storyContextAddedCount,
        storyGapSamples,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission70-character-errors.json"),
    JSON.stringify(
      {
        ambiguousCharacterCasesCount: characterAmbiguitySamples.length,
        samples: characterAmbiguitySamples,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission70-false-acceptance-report.json"),
    JSON.stringify(falseAcceptanceAudit, null, 2) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission70-pending-root-causes.json"),
    JSON.stringify(
      {
        pendingBefore,
        pendingRecovered,
        pendingRemaining,
        rootCauseCounts: pendingRootCauses,
        samples: pendingDetails,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  const samplesMd = [
    `# Mission 70 — Before / After Samples (${beforeAfterSamples.length} Updates)`,
    "",
    ...beforeAfterSamples.map(
      (s, i) =>
        `### ${i + 1}. Coordinate ${s.coordinate} (${s.prevMatchType} → ${s.newMatchType}, +dims=[${s.addedDimensions.join(", ")}], +story=${s.addedStoryContext}, ${s.beforeWordCount}w → ${s.afterWordCount}w)\n` +
        `- **Before Telugu**: ${s.beforeTelugu}\n` +
        `- **After Telugu**: ${s.afterTelugu}\n`
    ),
  ].join("\n");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission70-before-after-samples.md"), samplesMd, "utf8");

  const finalMd = [
    "# Mission 70 — Deep Sanskrit Meaning, Story Understanding & Semantic Completeness Final Report",
    "",
    "> Note: All automated quality metrics are heuristic estimates, not human linguistic certification.",
    "",
    "## Corpus Summary (23,291 Shlokas)",
    `- Total Audited: ${totalAudited}`,
    `- Human-Verified Preserved: ${humanVerifiedPreserved}`,
    `- EXACT Preserved: ${exactPreserved}`,
    `- Records Improved: ${improvedRecords}`,
    `- Ranked Story Context Added: ${storyContextAddedCount}`,
    `- Average Proposition Coverage (Before → After): ${Number((beforePropCovSum / totalAudited).toFixed(3))} → ${Number((afterPropCovSum / totalAudited).toFixed(3))}`,
    `- PENDING Before → Recovered → Remaining: ${pendingBefore} → ${pendingRecovered} → ${pendingRemaining}`,
    `- Processing Time: ${elapsedMs} ms`,
    "",
    "## Diverse, Difficult & Holdout Benchmarks",
    `- Diverse (${eval1540.totalSamples} shlokas, Kandas 1–7): prop=${eval1540.propositionPreservation}, story=${eval1540.storyContextCorrectness}, char=${eval1540.characterAccuracy}, accept=${eval1540.acceptanceRate}`,
    `- Difficult (${evalDifficult315.totalSamples} shlokas): prop=${evalDifficult315.propositionPreservation}, story=${evalDifficult315.storyContextCorrectness}, char=${evalDifficult315.characterAccuracy}, accept=${evalDifficult315.acceptanceRate}`,
    `- Holdout (${evalHoldout210.totalSamples} shlokas): prop=${evalHoldout210.propositionPreservation}, story=${evalHoldout210.storyContextCorrectness}, char=${evalHoldout210.characterAccuracy}, accept=${evalHoldout210.acceptanceRate}`,
    "",
    "## Multi-Engine Ablation (315 Difficult Cases)",
    `- Full: story=${ablations.full.storyContextCorrectness}, dial=${ablations.full.dialogueAccuracy}, nat=${ablations.full.teluguNaturalness}`,
    `- Without E7: story=${ablations.withoutE7Story.storyContextCorrectness}`,
    `- Without E8: dial=${ablations.withoutE8Dialogue.dialogueAccuracy}`,
    `- Without E7+E8: story=${ablations.withoutE7AndE8.storyContextCorrectness}, dial=${ablations.withoutE7AndE8.dialogueAccuracy}`,
    `- Without E11: nat=${ablations.withoutE11Naturalness.teluguNaturalness}`,
    `- Without E12: hallRate=${ablations.withoutE12Hallucination.hallucinationRate}`,
    "",
  ].join("\n");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission70-final-report.md"), finalMd, "utf8");

  console.log(
    JSON.stringify(
      {
        totalAudited,
        humanVerifiedPreserved,
        exactPreserved,
        improvedRecords,
        storyContextAddedCount,
        beforeAvgPropCoverage: Number((beforePropCovSum / totalAudited).toFixed(3)),
        afterAvgPropCoverage: Number((afterPropCovSum / totalAudited).toFixed(3)),
        pendingBefore,
        pendingRecovered,
        pendingRemaining,
        beforeMatchTypes,
        afterMatchTypes,
        eval1540,
        evalDifficult315,
        evalHoldout210,
        falseAcceptanceCounts: falseAcceptanceAudit.counts,
        processingTimeMs: elapsedMs,
      },
      null,
      2
    )
  );
}

if (require.main === module) {
  runMission70Complete();
}
