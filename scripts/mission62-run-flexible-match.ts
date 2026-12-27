import fs from "node:fs";
import path from "node:path";
import {
  buildUnifiedKnowledgeRegistry,
  countTeluguWords,
  synthesizeSourceGroundedTelugu,
  verifyThreeSourceMatch,
  type Mission62Classification,
} from "../lib/corpus/mission62-flexible-match-engine";
import { analyzeEnglishLayer1 } from "../lib/corpus/mission56-universal-engine";
import { type NineEngineContext } from "../lib/corpus/mission61-nine-engines";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
const REPORTS_DIR = path.join(process.cwd(), "reports", "semantic-learning");

export function runMission62FlexibleMatch() {
  const startTime = Date.now();
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  // Safe recovery backup before modifying authoring dataset
  const rawAuthoring = fs.readFileSync(AUTHORING_PATH, "utf8");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission62-backup-authoring.json"), rawAuthoring, "utf8");

  const authoring = JSON.parse(rawAuthoring) as {
    schemaVersion: number;
    totalRecords: number;
    summary: { totalUploadedRecords: number; byMatchType: Record<string, number> };
    records: Record<string, any>;
  };

  const registry = buildUnifiedKnowledgeRegistry();
  const exactEnMap = new Map<string, { coordinate: string; te: string; l1: ReturnType<typeof analyzeEnglishLayer1> }>();
  const propPool: NineEngineContext["propPool"] = [];
  const tokenToProp = new Map<string, number[]>();

  for (const r of Object.values(authoring.records)) {
    if (r.matchType !== "EXACT" && r.matchType !== "SEMANTIC") continue;
    const en = (r.englishExplanation || "").trim();
    const te = (r.teluguExplanation || r.teluguMeaning || "").trim();
    if (!en || !te) continue;
    const l1 = analyzeEnglishLayer1(en);
    if (l1.paraphraseKey.length >= 12 && !exactEnMap.has(l1.paraphraseKey)) {
      exactEnMap.set(l1.paraphraseKey, { coordinate: r.coordinate, te, l1 });
    }
    const teSents = te.split(/(?<=[.।!?])\s+/).map((s: string) => s.trim()).filter(Boolean);
    if (l1.propositions.length === 1 && teSents.length >= 1 && l1.contentTokens.length >= 3) {
      const idx = propPool.length;
      propPool.push({
        coordinate: r.coordinate,
        propKey: l1.paraphraseKey,
        tokens: l1.contentTokens,
        te,
        characters: l1.characters,
        hasNegation: l1.hasNegation,
      });
      for (const t of l1.contentTokens) {
        const arr = tokenToProp.get(t) || [];
        arr.push(idx);
        tokenToProp.set(t, arr);
      }
    }
  }

  const ctx: NineEngineContext = { registry, exactEnMap, propPool, tokenToProp };

  const beforeStoredMatchType: Record<string, number> = { ...authoring.summary.byMatchType };
  const auditBeforeClassification: Record<Mission62Classification, number> = {
    EXACT: 0,
    SEMANTIC: 0,
    THEMATIC: 0,
    STRONG_PARTIAL: 0,
    PARTIAL: 0,
    INVALID: 0,
    REVIEW_REQUIRED: 0,
  };
  const afterStoredMatchType: Record<string, number> = {
    EXACT: 0,
    SEMANTIC: 0,
    THEMATIC: 0,
    STRONG_PARTIAL: 0,
    PARTIAL: 0,
    PENDING: 0,
  };

  const invalidRecords: Array<any> = [];
  const recoveredSamples: Array<any> = [];
  const exampleChecks: Record<string, any> = {};
  const shardUpdates = new Map<string, Map<string, { te: string; matchType: string }>>();

  let humanVerifiedPreserved = 0;
  let totalAudited = 0;
  let promotedCount = 0;
  let demotedCount = 0;
  let invalidDetectedCount = 0;
  let recoveredCount = 0;
  let unrecoverableReviewRequiredCount = 0;

  for (const r of Object.values(authoring.records)) {
    totalAudited++;
    const isHuman =
      Boolean(r.provenance?.humanVerified) ||
      r.authoringStatus === "VERIFIED" ||
      r.authoringStatus === "APPROVED" ||
      r.reviewStatus === "APPROVED";
    const origTe = (r.teluguExplanation || r.teluguMeaning || "").trim();
    const enCombined = [r.englishExplanation || "", r.englishTranslation || ""].filter(Boolean).join(" ").trim();
    const sk = (r.uploadedSanskrit || "").trim();
    const prevMatchType = (r.matchType || "PENDING") as string;

    if (isHuman) {
      humanVerifiedPreserved++;
      const cls = (prevMatchType in auditBeforeClassification ? prevMatchType : "EXACT") as Mission62Classification;
      auditBeforeClassification[cls]++;
      afterStoredMatchType[prevMatchType] = (afterStoredMatchType[prevMatchType] || 0) + 1;
      continue;
    }

    const ver = verifyThreeSourceMatch(sk, enCombined, origTe, registry, prevMatchType);
    auditBeforeClassification[ver.classification]++;

    const isExampleCoord = r.coordinate === "4.11.3" || r.coordinate === "4.11.76";
    if (isExampleCoord) {
      exampleChecks[r.coordinate] = {
        coordinate: r.coordinate,
        uploadedSanskrit: sk,
        englishExplanation: r.englishExplanation,
        beforeMatchType: prevMatchType,
        beforeTelugu: origTe,
        beforeAuditClassification: ver.classification,
        beforeReasons: ver.reasons,
        beforeHallucinatedCharacters: ver.hallucinatedCharacters,
      };
    }

    if (ver.classification === "INVALID" || ver.classification === "REVIEW_REQUIRED") {
      if (ver.classification === "INVALID") {
        invalidDetectedCount++;
        invalidRecords.push({
          coordinate: r.coordinate,
          kanda: r.kanda,
          sarga: r.sarga,
          shloka: r.shloka,
          previousMatchType: prevMatchType,
          reasons: ver.reasons,
          hallucinatedCharacters: ver.hallucinatedCharacters,
          supportScore: ver.supportScore,
          unsupportedRatio: ver.unsupportedRatio,
          uploadedSanskrit: sk,
          englishExplanation: r.englishExplanation,
          invalidTeluguExplanation: origTe,
        });
      }

      // Attempt source-grounded recovery
      const rec = synthesizeSourceGroundedTelugu(sk, enCombined, ctx);
      if (rec.verification.valid && rec.teluguExplanation) {
        recoveredCount++;
        r.teluguExplanation = rec.teluguExplanation;
        r.teluguMeaning = rec.teluguExplanation;
        r.matchType = rec.classification;
        r.conversionStatus = "MISSION62_FLEXIBLE_RECOVERED";
        r.reviewStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
        r.authoringStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
        r.sourceSanskritCorrespondence = true;
        r.explanationEvidence = `Mission 62 Three-Source Grounded | ${rec.evidenceSummary}`;
        r.provenance = {
          ...(r.provenance || {}),
          authoringMethod: "mission62_flexible_match_engine",
          humanVerified: false,
        };

        const skFile = `${r.kanda}_${r.sarga}.json`;
        const m = shardUpdates.get(skFile) || new Map<string, { te: string; matchType: string }>();
        m.set(r.coordinate, { te: rec.teluguExplanation, matchType: rec.classification });
        shardUpdates.set(skFile, m);

        afterStoredMatchType[rec.classification] = (afterStoredMatchType[rec.classification] || 0) + 1;

        if (recoveredSamples.length < 100 || isExampleCoord) {
          recoveredSamples.push({
            coordinate: r.coordinate,
            previousMatchType: prevMatchType,
            newMatchType: rec.classification,
            reasonsRejected: ver.reasons,
            oldTelugu: origTe,
            newTelugu: rec.teluguExplanation,
            evidence: rec.evidenceSummary,
          });
        }
        if (isExampleCoord) {
          exampleChecks[r.coordinate].afterMatchType = rec.classification;
          exampleChecks[r.coordinate].afterTelugu = rec.teluguExplanation;
          exampleChecks[r.coordinate].afterAuditClassification = rec.verification.classification;
          exampleChecks[r.coordinate].afterValid = rec.verification.valid;
          exampleChecks[r.coordinate].afterMatchedConcepts = rec.verification.matchedConcepts;
        }
      } else {
        unrecoverableReviewRequiredCount++;
        r.reviewStatus = "REVIEW_REQUIRED";
        r.authoringStatus = "REVIEW_REQUIRED";
        r.matchType = "PENDING";
        afterStoredMatchType.PENDING++;
      }
    } else {
      // Valid flexible match: promote or demote only when evidence supports it
      const rank: Record<string, number> = {
        PARTIAL: 1,
        STRONG_PARTIAL: 2,
        THEMATIC: 3,
        SEMANTIC: 4,
        EXACT: 5,
      };
      const oldRank = rank[prevMatchType] || 0;
      const newRank = rank[ver.classification] || 0;
      let finalClass = prevMatchType;

      // Only promote/demote when there is clear evidence difference; never demote valid EXACT records
      if (newRank > oldRank && ver.supportScore >= 0.65 && ver.unsupportedRatio <= 0.15) {
        finalClass = ver.classification;
        promotedCount++;
      } else if (prevMatchType !== "EXACT" && newRank < oldRank && ver.unsupportedRatio > 0.35) {
        finalClass = ver.classification;
        demotedCount++;
      }

      if (finalClass !== prevMatchType) {
        r.matchType = finalClass;
        const skFile = `${r.kanda}_${r.sarga}.json`;
        const m = shardUpdates.get(skFile) || new Map<string, { te: string; matchType: string }>();
        m.set(r.coordinate, { te: origTe, matchType: finalClass });
        shardUpdates.set(skFile, m);
      }

      afterStoredMatchType[finalClass] = (afterStoredMatchType[finalClass] || 0) + 1;
    }
  }

  // Update sarga index shards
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

  // Update authoring summary cleanly
  authoring.schemaVersion = 27;
  authoring.summary.byMatchType = afterStoredMatchType;
  authoring.totalRecords =
    (afterStoredMatchType.EXACT || 0) +
    (afterStoredMatchType.SEMANTIC || 0) +
    (afterStoredMatchType.THEMATIC || 0) +
    (afterStoredMatchType.STRONG_PARTIAL || 0) +
    (afterStoredMatchType.PARTIAL || 0);

  fs.writeFileSync(AUTHORING_PATH, JSON.stringify(authoring, null, 2) + "\n", "utf8");

  const elapsedMs = Date.now() - startTime;

  const qualityAudit = {
    totalAudited,
    humanVerifiedPreserved,
    beforeStoredMatchType,
    auditBeforeClassification,
    afterStoredMatchType,
    invalidDetectedCount,
    recoveredCount,
    unrecoverableReviewRequiredCount,
    promotedCount,
    demotedCount,
    exampleChecks,
    processingTimeMs: elapsedMs,
  };

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission62-quality-audit.json"),
    JSON.stringify(qualityAudit, null, 2) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission62-invalid-match-records.json"),
    JSON.stringify(
      {
        totalInvalidDetected: invalidDetectedCount,
        totalRecovered: recoveredCount,
        records: invalidRecords,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  const beforeAfterMd = [
    "# Mission 62 — Before / After Report",
    "",
    "## Summary",
    `- Total Audited Records: ${totalAudited}`,
    `- Human-Verified Preserved: ${humanVerifiedPreserved}`,
    `- Invalid Explanations Detected (Three-Source Audit): ${invalidDetectedCount}`,
    `- Source-Grounded Recoveries Completed: ${recoveredCount}`,
    `- Remaining Unrecoverable (REVIEW_REQUIRED): ${unrecoverableReviewRequiredCount}`,
    `- Evidence-Backed Promotions: ${promotedCount}`,
    `- Evidence-Backed Demotions: ${demotedCount}`,
    "",
    "## Before Stored Match Types",
    ...Object.entries(beforeStoredMatchType).map(([k, v]) => `- ${k}: ${v}`),
    "",
    "## Three-Source Audit Classification (Before Recovery)",
    ...Object.entries(auditBeforeClassification).map(([k, v]) => `- ${k}: ${v}`),
    "",
    "## After Stored Match Types (Post-Recovery)",
    ...Object.entries(afterStoredMatchType).map(([k, v]) => `- ${k}: ${v}`),
    "",
    "## Supplied Example Checks (4.11.3 & 4.11.76)",
    "```json",
    JSON.stringify(exampleChecks, null, 2),
    "```",
    "",
  ].join("\n");

  fs.writeFileSync(path.join(REPORTS_DIR, "mission62-before-after-report.md"), beforeAfterMd, "utf8");

  const finalReportMd = [
    "# Mission 62 — Flexible But Source-Grounded Shloka Matching Engine Final Report",
    "",
    "## Architecture",
    "- **Three-Source Verification**: Compares Original Sanskrit, English Translation/Explanation, and Telugu Explanation together (`verifyThreeSourceMatch`).",
    "- **Flexible Semantic & Thematic Matching**: Recognizes Telugu character synonyms, semantic concept families, Sanskrit-Telugu vocabulary alignments (`skTeVocab`), and sentence-level proposition support without rejecting valid paraphrases.",
    "- **Hallucination Prevention**: Rejects unrelated named characters (such as Ravana in Vali shlokas), unsupported metaphors/similes, unsupported muhurta/temporal boilerplate, and zero-support propositions.",
    "- **Source-Grounded Recovery**: Reconstructs natural Telugu explanations directly from English and Sanskrit sources (`synthesizeSourceGroundedTelugu`) and re-verifies them before updating.",
    "",
    "## Measured Results",
    `- Total Records Audited: ${totalAudited}`,
    `- Human-Verified Preserved: ${humanVerifiedPreserved}`,
    `- Invalid Records Detected & Quarantined: ${invalidDetectedCount}`,
    `- Invalid Records Recovered with Source-Grounded Telugu: ${recoveredCount}`,
    `- Unrecoverable Marked REVIEW_REQUIRED: ${unrecoverableReviewRequiredCount}`,
    `- Processing Time: ${elapsedMs} ms`,
    "",
    "## Example Verifications",
    `- **4.11.3**: Before audit = \`${exampleChecks["4.11.3"]?.beforeAuditClassification}\` (${(exampleChecks["4.11.3"]?.beforeReasons || []).join(", ")}); After recovery = \`${exampleChecks["4.11.3"]?.afterAuditClassification}\``,
    `- **4.11.76**: Before audit = \`${exampleChecks["4.11.76"]?.beforeAuditClassification}\` (${(exampleChecks["4.11.76"]?.beforeReasons || []).join(", ")}); After recovery = \`${exampleChecks["4.11.76"]?.afterAuditClassification}\``,
    "",
  ].join("\n");

  fs.writeFileSync(path.join(REPORTS_DIR, "mission62-final-report.md"), finalReportMd, "utf8");

  console.log(JSON.stringify(qualityAudit, null, 2));
}

if (require.main === module) {
  runMission62FlexibleMatch();
}
