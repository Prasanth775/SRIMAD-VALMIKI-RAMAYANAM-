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
import { auditRecordHallucinations } from "../lib/corpus/mission65-hallucination-audit";
import { auditMeaningCompleteness } from "../lib/corpus/mission65-meaning-completeness";
import { extractFullPropositions } from "../lib/corpus/mission65-proposition-engine";
import { evaluateSemanticPrecision } from "../lib/corpus/mission65-semantic-precision";
import { composeMission65Telugu } from "../lib/corpus/mission65-telugu-composer";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
const REPORTS_DIR = path.join(process.cwd(), "reports", "semantic-learning");

export function runMission65CompleteAudit() {
  const startTime = Date.now();
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const rawAuthoring = fs.readFileSync(AUTHORING_PATH, "utf8");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission65-backup-authoring.json"), rawAuthoring, "utf8");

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
  const precisionBreakdown: Record<string, number> = {};

  let totalAudited = 0;
  let humanVerifiedPreserved = 0;
  let exactPreserved = 0;
  let hallucinationsFlagged = 0;
  let hallucinationsFixed = 0;
  let pendingBefore = 0;
  let pendingRecovered = 0;
  let pendingRemaining = 0;
  let semanticPrecisionRestored = 0;
  let completenessImproved = 0;

  const shardUpdates = new Map<string, Map<string, { te: string; matchType: string }>>();
  const pendingRecoveryDetails: Array<any> = [];
  const unresolvedPendingSamples: Array<any> = [];
  const beforeAfterSamples: Array<any> = [];
  const hallucinationSamples: Array<any> = [];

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
      precisionBreakdown.DIRECT_MEANING = (precisionBreakdown.DIRECT_MEANING || 0) + 1;
      continue;
    }

    if (prevType === "EXACT") {
      exactPreserved++;
      afterMatchTypes.EXACT++;
      precisionBreakdown.DIRECT_MEANING = (precisionBreakdown.DIRECT_MEANING || 0) + 1;
      continue;
    }

    const props = extractFullPropositions(r, graph, registry);
    const hallAudit = auditRecordHallucinations(r, props, registry);
    const compAudit = auditMeaningCompleteness(r, props, registry);

    if (hallAudit.flagged) {
      hallucinationsFlagged++;
      if (hallucinationSamples.length < 50) {
        hallucinationSamples.push({
          coordinate: r.coordinate,
          issues: hallAudit.issues,
          hallucinatedCharacters: hallAudit.hallucinatedCharacters,
          negationError: hallAudit.negationError,
        });
      }
    }

    let finalTe = beforeTe;
    let changed = false;
    let changeReason = "";

    // Case 1: PENDING recovery or flagged hallucination fix
    if (prevType === "PENDING" || hallAudit.flagged) {
      const candidate = composeMission65Telugu(r, props, graph, registry);
      const prec = evaluateSemanticPrecision(r, candidate, props, registry);
      if (prec.verification.valid && prec.verification.hallucinatedCharacters.length === 0 && candidate) {
        finalTe = candidate;
        changed = true;
        changeReason =
          prevType === "PENDING"
            ? "Recovered PENDING record from Sanskrit, English, and Story Graph evidence."
            : `Fixed flagged hallucination/error (${hallAudit.issues.join(", ")}).`;

        if (prevType === "PENDING") {
          pendingRecovered++;
          if (pendingRecoveryDetails.length < 100) {
            pendingRecoveryDetails.push({
              coordinate: r.coordinate,
              newMatchType: prec.matchType,
              englishExplanation: r.englishExplanation,
              recoveredTelugu: candidate,
            });
          }
        }
        if (hallAudit.flagged) hallucinationsFixed++;
      } else if (prevType === "PENDING") {
        pendingRemaining++;
        afterMatchTypes.PENDING++;
        if (unresolvedPendingSamples.length < 100) {
          unresolvedPendingSamples.push({
            coordinate: r.coordinate,
            englishExplanation: r.englishExplanation,
            reason: prec.reason,
          });
        }
        precisionBreakdown[prec.precisionCategory] = (precisionBreakdown[prec.precisionCategory] || 0) + 1;
        continue;
      }
    } else if (compAudit.needsImprovement) {
      // Case 2: Completeness improvement on existing valid explanation
      const candidate = composeMission65Telugu(r, props, graph, registry, beforeTe);
      const prec = evaluateSemanticPrecision(r, candidate, props, registry);
      const afterWc = countTeluguWords(candidate);
      if (
        prec.verification.valid &&
        prec.verification.hallucinatedCharacters.length === 0 &&
        candidate !== beforeTe &&
        (compAudit.hasRedundantSentences || afterWc >= beforeWc + 5)
      ) {
        finalTe = candidate;
        changed = true;
        completenessImproved++;
        changeReason = `Expanded missing meaning propositions (${compAudit.missingPropositions.join(", ") || "depth & story connection"}).`;
      }
    }

    // Evaluate Semantic Precision on finalTe
    const finalPrec = evaluateSemanticPrecision(r, finalTe, props, registry);
    precisionBreakdown[finalPrec.precisionCategory] = (precisionBreakdown[finalPrec.precisionCategory] || 0) + 1;

    let finalClass = finalPrec.verification.valid ? finalPrec.matchType : prevType;
    if (!changed && prevType !== "SEMANTIC" && finalClass === "SEMANTIC") {
      semanticPrecisionRestored++;
    }

    if (changed || finalClass !== prevType) {
      r.teluguExplanation = finalTe;
      r.teluguMeaning = finalTe;
      r.matchType = finalClass;
      if (changed) {
        r.conversionStatus = "MISSION65_COMPLETE_MEANING";
        r.reviewStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
        r.authoringStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
        r.sourceSanskritCorrespondence = true;
        r.explanationEvidence = `Mission 65 Precision: ${finalPrec.precisionCategory} | ${finalPrec.reason}`;
        r.provenance = {
          ...(r.provenance || {}),
          authoringMethod: "mission65_complete_meaning_engine",
          humanVerified: false,
        };
      }

      const skFile = `${r.kanda}_${r.sarga}.json`;
      const m = shardUpdates.get(skFile) || new Map<string, { te: string; matchType: string }>();
      m.set(r.coordinate, { te: finalTe, matchType: finalClass });
      shardUpdates.set(skFile, m);
    }

    afterMatchTypes[finalClass] = (afterMatchTypes[finalClass] || 0) + 1;

    if (changed && beforeAfterSamples.length < 220) {
      beforeAfterSamples.push({
        coordinate: r.coordinate,
        kanda: r.kanda,
        prevMatchType: prevType,
        newMatchType: finalClass,
        precisionCategory: finalPrec.precisionCategory,
        reason: changeReason,
        beforeWordCount: beforeWc,
        afterWordCount: countTeluguWords(finalTe),
        englishExplanation: r.englishExplanation,
        beforeTelugu: beforeTe,
        afterTelugu: finalTe,
      });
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

  // 200+ diverse regression check across all 7 Kandas
  const diverse200: Array<any> = [];
  for (let k = 1; k <= 7; k++) {
    let perKanda = 0;
    for (const r of Object.values(authoring.records)) {
      if (r.kanda !== k || r.matchType === "PENDING") continue;
      const props = extractFullPropositions(r, graph, registry);
      const prec = evaluateSemanticPrecision(r, r.teluguExplanation || "", props, registry);
      diverse200.push({
        coordinate: r.coordinate,
        kanda: k,
        matchType: r.matchType,
        precisionCategory: prec.precisionCategory,
        valid: prec.verification.valid,
        hallucinatedCharacters: prec.verification.hallucinatedCharacters,
        wordCount: countTeluguWords(r.teluguExplanation || ""),
      });
      perKanda++;
      if (perKanda >= 30) break;
    }
  }

  const elapsedMs = Date.now() - startTime;
  const qualityReport = {
    totalAudited,
    humanVerifiedPreserved,
    exactPreserved,
    hallucinationsFlagged,
    hallucinationsFixed,
    pendingBefore,
    pendingRecovered,
    pendingRemaining,
    semanticPrecisionRestored,
    completenessImproved,
    beforeMatchTypes,
    afterMatchTypes,
    precisionBreakdown,
    diverse200Validation: {
      totalTested: diverse200.length,
      validCount: diverse200.filter((x) => x.valid).length,
      hallucinationFreeCount: diverse200.filter((x) => x.hallucinatedCharacters.length === 0).length,
      kandasCovered: Array.from(new Set(diverse200.map((x) => x.kanda))).sort((a, b) => a - b),
    },
    hallucinationSamples,
    processingTimeMs: elapsedMs,
  };

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission65-quality-report.json"),
    JSON.stringify(qualityReport, null, 2) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission65-pending-recovery.json"),
    JSON.stringify(
      {
        pendingBefore,
        pendingRecovered,
        pendingRemaining,
        recoveredSamples: pendingRecoveryDetails,
        unresolvedSamples: unresolvedPendingSamples,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  const samplesMd = [
    `# Mission 65 — Before / After Samples (${beforeAfterSamples.length} Accepted Improvements)`,
    "",
    ...beforeAfterSamples.map(
      (s, i) =>
        `### ${i + 1}. Coordinate ${s.coordinate} (${s.prevMatchType} → ${s.newMatchType} | ${s.precisionCategory}, ${s.beforeWordCount}w → ${s.afterWordCount}w)\n` +
        `- **Reason**: ${s.reason}\n` +
        `- **English**: ${s.englishExplanation}\n` +
        `- **Before Telugu**: ${s.beforeTelugu}\n` +
        `- **After Telugu**: ${s.afterTelugu}\n`
    ),
  ].join("\n");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission65-before-after-samples.md"), samplesMd, "utf8");

  const finalMd = [
    "# Mission 65 — Advanced Complete Meaning & Telugu Understanding Engine Final Report",
    "",
    "## Semantic Precision Investigation (Mission 64 SEMANTIC → THEMATIC Shift)",
    "- **Root Cause Identified**: In Mission 64, attaching a Sarga story-context sentence lowered per-sentence concept ratio in `verifyThreeSourceMatch` below `0.70`, causing faithfully translated `SEMANTIC` records to be reclassified as `THEMATIC`.",
    "- **Mission 65 Resolution**: `mission65-semantic-precision.ts` separates primary shloka sentences from grounded story-context sentences (`CONTEXTUALLY_SUPPORTED_SEMANTIC`), preserving `SEMANTIC` status when primary propositions are faithfully conveyed and the story sentence has zero hallucinations.",
    "",
    "## Measured Results (All 23,291 Shlokas)",
    `- Total Records Audited: ${totalAudited}`,
    `- Human-Verified Preserved: ${humanVerifiedPreserved}`,
    `- EXACT Preserved: ${exactPreserved}`,
    `- Hallucinations/Errors Flagged: ${hallucinationsFlagged} (Fixed: ${hallucinationsFixed})`,
    `- PENDING Before → Recovered → Remaining: ${pendingBefore} → ${pendingRecovered} → ${pendingRemaining}`,
    `- Completeness Improved: ${completenessImproved}`,
    `- Semantic Precision Restored: ${semanticPrecisionRestored}`,
    `- Diverse 200+ Validation: ${qualityReport.diverse200Validation.validCount} / ${qualityReport.diverse200Validation.totalTested} valid across all 7 Kandas`,
    `- Processing Time: ${elapsedMs} ms`,
    "",
    "## Match Types (Before → After)",
    ...Object.keys(beforeMatchTypes).map(
      (k) => `- ${k}: ${beforeMatchTypes[k] || 0} → ${afterMatchTypes[k] || 0}`
    ),
    "",
  ].join("\n");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission65-final-report.md"), finalMd, "utf8");

  console.log(JSON.stringify(qualityReport, null, 2));
}

if (require.main === module) {
  runMission65CompleteAudit();
}
