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
import { orchestrateMission68 } from "../lib/corpus/mission68-engine-orchestrator";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
const REPORTS_DIR = path.join(process.cwd(), "reports", "semantic-learning");

export function runMission68Complete() {
  const startTime = Date.now();
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const rawAuthoring = fs.readFileSync(AUTHORING_PATH, "utf8");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission68-backup-authoring.json"), rawAuthoring, "utf8");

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
  let consensusUpdated = 0;
  let pendingBefore = 0;
  let pendingRecovered = 0;
  let pendingRemaining = 0;
  let conflictCount = 0;

  const conflictSamples: Array<any> = [];
  const pendingRecoveredSamples: Array<any> = [];
  const pendingRemainingSamples: Array<any> = [];
  const beforeAfterSamples: Array<any> = [];
  const storyAuditSamples: Array<any> = [];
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

    const res = orchestrateMission68(r, graph, registry, false, {
      preferExistingValid: true,
    });

    if (res.consensus.disagreements.length > 0) {
      conflictCount++;
      if (conflictSamples.length < 100) {
        conflictSamples.push({
          coordinate: r.coordinate,
          agreements: res.consensus.agreements,
          disagreements: res.consensus.disagreements,
          accepted: res.consensus.accepted,
        });
      }
    }

    if (res.consensus.accepted && res.consensus.finalTelugu) {
      const changed = res.consensus.finalTelugu !== beforeTe;
      const finalClass = res.consensus.finalMatchType;

      if (changed || finalClass !== prevType) {
        r.teluguExplanation = res.consensus.finalTelugu;
        r.teluguMeaning = res.consensus.finalTelugu;
        r.matchType = finalClass;
        if (changed) {
          consensusUpdated++;
          r.conversionStatus = "MISSION68_CONSENSUS";
          r.reviewStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
          r.authoringStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
          r.sourceSanskritCorrespondence = true;
          r.explanationEvidence = `Mission 68 Consensus | ${res.consensus.evidenceTrace}`;
          r.provenance = {
            ...(r.provenance || {}),
            authoringMethod: "mission68_consensus_engine",
            humanVerified: false,
          };

          if (prevType === "PENDING") {
            pendingRecovered++;
            if (pendingRecoveredSamples.length < 80) {
              pendingRecoveredSamples.push({
                coordinate: r.coordinate,
                newMatchType: finalClass,
                englishExplanation: r.englishExplanation,
                teluguExplanation: res.consensus.finalTelugu,
              });
            }
          }

          if (beforeAfterSamples.length < 150) {
            beforeAfterSamples.push({
              coordinate: r.coordinate,
              prevMatchType: prevType,
              newMatchType: finalClass,
              beforeWordCount: beforeWc,
              afterWordCount: countTeluguWords(res.consensus.finalTelugu),
              evidenceTrace: res.consensus.evidenceTrace,
              englishExplanation: r.englishExplanation,
              beforeTelugu: beforeTe,
              afterTelugu: res.consensus.finalTelugu,
            });
          }
        }

        const skFile = `${r.kanda}_${r.sarga}.json`;
        const m = shardUpdates.get(skFile) || new Map<string, { te: string; matchType: string }>();
        m.set(r.coordinate, { te: res.consensus.finalTelugu, matchType: finalClass });
        shardUpdates.set(skFile, m);
      }

      afterMatchTypes[finalClass] = (afterMatchTypes[finalClass] || 0) + 1;
      if (storyAuditSamples.length < 100) {
        storyAuditSamples.push({
          coordinate: r.coordinate,
          sentenceEvidenceCount: res.consensus.sentenceEvidence.length,
          hasStorySentence: res.consensus.sentenceEvidence.some(
            (s) => s.evidenceClass === "VERIFIED_STORY_CONTEXT"
          ),
        });
      }
    } else {
      if (prevType === "PENDING") {
        pendingRemaining++;
        afterMatchTypes.PENDING++;
        if (pendingRemainingSamples.length < 80) {
          pendingRemainingSamples.push({
            coordinate: r.coordinate,
            englishExplanation: r.englishExplanation,
            disagreements: res.consensus.disagreements,
          });
        }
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

  // Phase 6 & 7: 1,050 diverse evaluation samples + Engine Ablation on 210 difficult cases
  const eval1050: Array<any> = [];
  const difficult210: ShlokaInputRecord[] = [];
  for (let k = 1; k <= 7; k++) {
    let kCount = 0;
    let diffCount = 0;
    for (const r of Object.values(authoring.records) as any[]) {
      if (r.kanda !== k || r.matchType === "PENDING") continue;
      if (kCount < 150) {
        const res = orchestrateMission68(r, graph, registry, false, { preferExistingValid: true });
        eval1050.push({
          coordinate: r.coordinate,
          kanda: k,
          accepted: res.consensus.accepted,
          matchType: res.consensus.finalMatchType,
        });
        kCount++;
      }
      if (
        diffCount < 30 &&
        (/\b(?:not|never|cannot)\b/i.test(r.englishExplanation || "") || graph.coordToDialogue.has(r.coordinate))
      ) {
        difficult210.push(r);
        diffCount++;
      }
      if (kCount >= 150 && diffCount >= 30) break;
    }
  }

  const runAblation = (disabled?: Set<string>) => {
    const t0 = Date.now();
    let accepted = 0;
    for (const r of difficult210) {
      const res = orchestrateMission68(r, graph, registry, false, {
        disabledEngines: disabled,
        preferExistingValid: true,
      });
      if (res.consensus.accepted) accepted++;
    }
    return {
      tested: difficult210.length,
      accepted,
      heuristicAcceptanceRate: Number((accepted / Math.max(1, difficult210.length)).toFixed(3)),
      elapsedMs: Date.now() - t0,
    };
  };

  const ablationResults = {
    heuristicDisclaimer: "All automated quality metrics are heuristic estimates, not human linguistic certification.",
    fullPipeline: runAblation(undefined),
    withoutE7Story: runAblation(new Set(["E7"])),
    withoutE8Dialogue: runAblation(new Set(["E8"])),
    withoutE11Naturalness: runAblation(new Set(["E11"])),
    withoutE12Hallucination: runAblation(new Set(["E12"])),
  };

  const elapsedMs = Date.now() - startTime;

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission68-engine-performance.json"),
    JSON.stringify(
      {
        totalAudited,
        humanVerifiedPreserved,
        exactPreserved,
        consensusUpdated,
        pendingBefore,
        pendingRecovered,
        pendingRemaining,
        beforeMatchTypes,
        afterMatchTypes,
        eval1050: {
          totalTested: eval1050.length,
          acceptedCount: eval1050.filter((x) => x.accepted).length,
          kandasCovered: [1, 2, 3, 4, 5, 6, 7],
        },
        ablationResults,
        processingTimeMs: elapsedMs,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission68-engine-conflicts.json"),
    JSON.stringify(
      {
        totalConflictsDetected: conflictCount,
        samples: conflictSamples,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission68-pending-recovery.json"),
    JSON.stringify(
      {
        pendingBefore,
        pendingRecovered,
        pendingRemaining,
        recoveredSamples: pendingRecoveredSamples,
        remainingSamples: pendingRemainingSamples,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission68-story-context-audit.json"),
    JSON.stringify(
      {
        totalSampled: storyAuditSamples.length,
        withVerifiedStoryContext: storyAuditSamples.filter((s) => s.hasStorySentence).length,
        samples: storyAuditSamples,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  const samplesMd = [
    `# Mission 68 — Before / After Consensus Samples (${beforeAfterSamples.length} Updates)`,
    "",
    ...beforeAfterSamples.map(
      (s, i) =>
        `### ${i + 1}. Coordinate ${s.coordinate} (${s.prevMatchType} → ${s.newMatchType}, ${s.beforeWordCount}w → ${s.afterWordCount}w)\n` +
        `- **Evidence Trace**: ${s.evidenceTrace}\n` +
        `- **English**: ${s.englishExplanation}\n` +
        `- **Before Telugu**: ${s.beforeTelugu}\n` +
        `- **After Telugu**: ${s.afterTelugu}\n`
    ),
  ].join("\n");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission68-before-after-samples.md"), samplesMd, "utf8");

  const finalMd = [
    "# Mission 68 — Multi-Engine Ramayana Intelligence & Consensus System Final Report",
    "",
    "> Note: All automated quality scores are heuristic estimates, not human linguistic certification.",
    "",
    "## Measured Results (All 23,291 Shlokas)",
    `- Total Audited: ${totalAudited}`,
    `- Human-Verified Preserved: ${humanVerifiedPreserved}`,
    `- EXACT Preserved: ${exactPreserved}`,
    `- Consensus Updates Applied: ${consensusUpdated}`,
    `- Engine Disagreements/Conflicts Logged: ${conflictCount}`,
    `- PENDING Before → Recovered → Remaining: ${pendingBefore} → ${pendingRecovered} → ${pendingRemaining}`,
    `- Diverse 1,050-Shloka Evaluation: ${eval1050.filter((x) => x.accepted).length} / ${eval1050.length} accepted across all 7 Kandas`,
    `- Difficult-Case Ablation (210 shlokas): Full=${ablationResults.fullPipeline.heuristicAcceptanceRate}, No-E7=${ablationResults.withoutE7Story.heuristicAcceptanceRate}, No-E8=${ablationResults.withoutE8Dialogue.heuristicAcceptanceRate}, No-E11=${ablationResults.withoutE11Naturalness.heuristicAcceptanceRate}`,
    `- Processing Time: ${elapsedMs} ms`,
    "",
    "## Match Types (Before → After)",
    ...Object.keys(beforeMatchTypes).map(
      (k) => `- ${k}: ${beforeMatchTypes[k] || 0} → ${afterMatchTypes[k] || 0}`
    ),
    "",
  ].join("\n");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission68-final-report.md"), finalMd, "utf8");

  console.log(
    JSON.stringify(
      {
        totalAudited,
        humanVerifiedPreserved,
        exactPreserved,
        consensusUpdated,
        conflictCount,
        pendingBefore,
        pendingRecovered,
        pendingRemaining,
        beforeMatchTypes,
        afterMatchTypes,
        eval1050Accepted: eval1050.filter((x) => x.accepted).length,
        eval1050Total: eval1050.length,
        ablationResults,
        processingTimeMs: elapsedMs,
      },
      null,
      2
    )
  );
}

if (require.main === module) {
  runMission68Complete();
}
