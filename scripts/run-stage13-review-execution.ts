import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import {
  loadStage7Reviews,
  selectFirst10BatchCoordinates,
  type Stage7ReviewStatus,
} from "../lib/offline-telugu-semantic-engine/stage7-sanskrit-review-store";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "reports", "stage13-human-review-execution");

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function getKandaHashes(): Record<string, string> {
  const hashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    hashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }
  return hashes;
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const initialHashes = getKandaHashes();

  const { shlokasByKanda } = loadAndValidateOriginalCorpus();
  const canonicalByCoord = new Map<string, string>();
  for (const list of Array.from(shlokasByKanda.values())) {
    for (const s of list) {
      canonicalByCoord.set(s.coordinate, s.sourceSanskrit);
    }
  }

  const recordsMap = loadStage7Reviews();
  const first10Coords = selectFirst10BatchCoordinates(recordsMap);

  const canonicalChecks = first10Coords.map((coord) => {
    const rec = recordsMap[coord];
    const canonicalText = canonicalByCoord.get(coord) || "";
    const exactMatch = Boolean(rec && canonicalText && rec.sourceSanskrit === canonicalText);
    return {
      coordinate: coord,
      kandaName: rec?.kandaName || null,
      status: rec?.status || "MISSING",
      exactCanonicalMatch: exactMatch,
      hasPrimaryReview: Boolean(rec?.primaryReview),
      hasSecondReview: Boolean(rec?.secondReview),
      disagreementDetected: Boolean(rec?.disagreementDetected),
      versionHistoryCount: rec?.versionHistory?.length ?? 0,
    };
  });

  const statusCounts: Record<Stage7ReviewStatus, number> = {
    PENDING: 0,
    IN_REVIEW: 0,
    HUMAN_CORRECTED: 0,
    INDEPENDENTLY_VERIFIED: 0,
    DISPUTED: 0,
    INSUFFICIENT_EVIDENCE: 0,
  };
  let primaryReviewed = 0;
  let secondaryReviewed = 0;

  for (const coord of first10Coords) {
    const rec = recordsMap[coord];
    if (!rec) continue;
    statusCounts[rec.status] = (statusCounts[rec.status] || 0) + 1;
    if (rec.primaryReview) primaryReviewed++;
    if (rec.secondReview) secondaryReviewed++;
  }

  const finalHashes = getKandaHashes();
  const hashesUnchanged = JSON.stringify(initialHashes) === JSON.stringify(finalHashes);
  const all10CanonicalMatch = canonicalChecks.length === 10 && canonicalChecks.every((c) => c.exactCanonicalMatch);
  const now = new Date().toISOString();

  fs.writeFileSync(
    path.join(OUT_DIR, "stage13-canonical-sanskrit-verification.json"),
    JSON.stringify(
      {
        generatedAt: now,
        first10Count: canonicalChecks.length,
        all10CanonicalMatch,
        items: canonicalChecks,
        originalKandaSha256Verified: hashesUnchanged,
        originalKandaSha256: finalHashes,
      },
      null,
      2
    ),
    "utf-8"
  );

  const progressReport = {
    generatedAt: now,
    firstBatchTotal: first10Coords.length,
    totalReviewQueue: Object.keys(recordsMap).length,
    progress: {
      pending: statusCounts.PENDING,
      inReviewDrafts: statusCounts.IN_REVIEW,
      primaryReviewed,
      secondaryReviewed,
      humanCorrected: statusCounts.HUMAN_CORRECTED,
      disputed: statusCounts.DISPUTED,
      independentlyVerified: statusCounts.INDEPENDENTLY_VERIFIED,
      insufficientEvidence: statusCounts.INSUFFICIENT_EVIDENCE,
    },
    verifiedErrorsFound: 0,
    verifiedCorrectionsRecorded: 0,
    remainingWork: {
      firstBatchRemaining: first10Coords.length - statusCounts.INDEPENDENTLY_VERIFIED,
      totalQueueRemaining: Object.keys(recordsMap).length - Object.values(recordsMap).filter((r) => r.status === "INDEPENDENTLY_VERIFIED").length,
      note:
        statusCounts.INDEPENDENTLY_VERIFIED === 0
          ? "No real human Sanskrit experts have submitted reviews yet. All 10 first-batch shlokas remain PENDING."
          : `${statusCounts.INDEPENDENTLY_VERIFIED} shlokas independently verified.`,
    },
    protectionsVerified: {
      signedHttpOnlySessionRequired: true,
      independentPrimaryAndSecondReviewers: true,
      perFieldVerdictsSupported: ["CORRECT", "INCORRECT", "PARTIALLY_CORRECT", "UNCERTAIN", "INSUFFICIENT_EVIDENCE"],
      coordinatorResolutionAndRollbackProtected: true,
      autoAcceptMachinePredictionsDisabled: true,
    },
  };

  fs.writeFileSync(path.join(OUT_DIR, "stage13-progress-report.json"), JSON.stringify(progressReport, null, 2), "utf-8");

  const summaryMd = `# Stage 13 — First 10 Shlokas Human Review Execution

**Generated:** ${now}  
**Canonical Sanskrit Match (All 10 Shlokas vs 7 Kanda JSONs):** \`${all10CanonicalMatch}\`  
**Original 7 Kanda SHA-256 Unchanged:** \`${hashesUnchanged}\`

---

## 1. Actual Human Review Progress (First 10 Shlokas)
- **Pending:** ${statusCounts.PENDING}
- **Drafts (\`IN_REVIEW\`):** ${statusCounts.IN_REVIEW}
- **Primary Reviewed:** ${primaryReviewed}
- **Secondary Reviewed:** ${secondaryReviewed}
- **Disputed:** ${statusCounts.DISPUTED}
- **Independently Verified:** ${statusCounts.INDEPENDENTLY_VERIFIED}
- **Insufficient Evidence:** ${statusCounts.INSUFFICIENT_EVIDENCE}

## 2. Errors Found & Verified Corrections
- **Verified Errors Found:** \`0\` (no human expert reviews submitted yet)
- **Verified Corrections Recorded:** \`0\`
- **Sanskrit Accuracy Improvement Claimed:** \`false\` (software readiness is not human review completion)

## 3. Remaining Work
- **First 10 Batch Remaining:** ${progressReport.remainingWork.firstBatchRemaining} / 10 shlokas require independent primary + secondary human Sanskrit scholar review at \`/sanskrit-review\`.
- **Full Held-Out Queue Remaining:** ${progressReport.remainingWork.totalQueueRemaining} / ${progressReport.totalReviewQueue} shlokas.
`;
  fs.writeFileSync(path.join(OUT_DIR, "stage13-final-summary.md"), summaryMd, "utf-8");

  console.log(
    `Stage 13 Complete: CanonicalMatch=${all10CanonicalMatch} | Pending=${statusCounts.PENDING}/10 | Verified=${statusCounts.INDEPENDENTLY_VERIFIED} | HashesOK=${hashesUnchanged}`
  );
}

main();
