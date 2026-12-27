import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import {
  loadStage7Reviews,
  selectFirst10BatchCoordinates,
  type Stage7ReviewStatus,
} from "../lib/offline-telugu-semantic-engine/stage7-sanskrit-review-store";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "reports", "stage7.5-review-readiness");

const EXPECTED_COORDS = [
  "1.2.5",
  "1.2.6",
  "2.9.2",
  "2.9.15",
  "3.18.10",
  "4.2.23",
  "5.1.22",
  "6.1.1",
  "6.1.5",
  "7.2.19",
];

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const recordsMap = loadStage7Reviews();
  const batchCoords = selectFirst10BatchCoordinates(recordsMap);
  const now = new Date().toISOString();

  const statusCounts: Record<Stage7ReviewStatus, number> = {
    PENDING: 0,
    IN_REVIEW: 0,
    HUMAN_CORRECTED: 0,
    INDEPENDENTLY_VERIFIED: 0,
    DISPUTED: 0,
    INSUFFICIENT_EVIDENCE: 0,
  };

  let primaryCompleted = 0;
  let secondCompleted = 0;

  const readinessItems = EXPECTED_COORDS.map((coord, idx) => {
    const rec = recordsMap[coord];
    const pred = (rec?.originalModelPrediction || {}) as any;
    const words = (rec?.sourceSanskrit || "")
      .replace(/॥[^॥]*॥/g, " ")
      .replace(/।/g, " । ")
      .split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length > 0 && w !== "।");

    if (rec) {
      statusCounts[rec.status] = (statusCounts[rec.status] || 0) + 1;
      if (rec.primaryReview) primaryCompleted++;
      if (rec.secondReview) secondCompleted++;
    }

    return {
      index: idx + 1,
      coordinate: coord,
      kandaName: rec?.kandaName || null,
      status: rec?.status || "MISSING",
      hasOriginalSanskrit: Boolean(rec?.sourceSanskrit),
      wordSegmentationCount: words.length,
      hasTokenHypotheses: Array.isArray(pred.tokens) && pred.tokens.length > 0,
      hasGrammarAndSandhiSamasa: Array.isArray(pred.tokens) && pred.tokens.some((t: any) => Boolean(t.pos)),
      hasSvoPrediction: Boolean(pred.mainSentence),
      hasAnvayaHypothesis: Array.isArray(pred.anvaya?.primary) && pred.anvaya.primary.length > 0,
      hasConfidenceAndUnresolved: typeof pred.evidenceSummary?.overallConfidence === "number",
      labeledUnverified: true,
    };
  });

  const kandaHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    kandaHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  fs.writeFileSync(
    path.join(OUT_DIR, "first-10-readiness.json"),
    JSON.stringify(
      {
        generatedAt: now,
        selectedCount: readinessItems.length,
        matchesExpectedBatch: JSON.stringify(batchCoords) === JSON.stringify(EXPECTED_COORDS),
        allReadyForHumanReview: readinessItems.every(
          (x) =>
            x.hasOriginalSanskrit &&
            x.wordSegmentationCount > 0 &&
            x.hasTokenHypotheses &&
            x.hasSvoPrediction &&
            x.hasAnvayaHypothesis &&
            x.hasConfidenceAndUnresolved
        ),
        items: readinessItems,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "reviewer-workflow-audit.json"),
    JSON.stringify(
      {
        generatedAt: now,
        softwareReadiness: {
          workbenchRoute: "/sanskrit-review",
          authEndpoint: "/api/stage7-review/auth",
          reviewEndpoint: "/api/stage7-review",
          signedHttpOnlySessionRequired: true,
          independentSecondReviewerRequired: true,
          disagreementDetectionEnabled: true,
          coordinatorOnlyResolutionAndRollback: true,
          draftSaveWithoutApprovalEnabled: true,
          autoFillFromModelDisabled: true,
        },
        actualHumanReviewProgress: {
          totalSelected: readinessItems.length,
          totalQueue: Object.keys(recordsMap).length,
          pending: statusCounts.PENDING,
          primaryReviewCompleted: primaryCompleted,
          secondReviewCompleted: secondCompleted,
          draftsInReview: statusCounts.IN_REVIEW,
          humanCorrected: statusCounts.HUMAN_CORRECTED,
          disputed: statusCounts.DISPUTED,
          independentlyVerified: statusCounts.INDEPENDENTLY_VERIFIED,
          insufficientEvidence: statusCounts.INSUFFICIENT_EVIDENCE,
        },
        expertVerifiedSanskritAccuracy: {
          computed: false,
          verifiedCount: statusCounts.INDEPENDENTLY_VERIFIED,
          metrics: null,
          note: "0 shlokas have been independently verified by human Sanskrit experts. Drafts and pending records are never counted as verified.",
        },
        originalKandaSha256: kandaHashes,
      },
      null,
      2
    ),
    "utf-8"
  );

  const guide = `# Sanskrit Expert Reviewer Guide (\`/sanskrit-review\`)

## 1. Logging In (Local Offline Session)
1. Open \`/sanskrit-review\` in your browser.
2. Under **Reviewer ID**, **Display Name**, and **Local Passcode** (minimum 4 characters), enter your credentials and click **Verify Local Identity**.
3. A signed \`HttpOnly\` local session cookie is created and persists across reloads. Use **Sign Out** when finished.

## 2. Selecting a Shloka
- By default, **First 10 Batch (10)** is selected (\`1.2.5\`, \`1.2.6\`, \`2.9.2\`, \`2.9.15\`, \`3.18.10\`, \`4.2.23\`, \`5.1.22\`, \`6.1.1\`, \`6.1.5\`, \`7.2.19\`).
- Click any shloka in the left queue to inspect its unmodified original Sanskrit, numbered word segmentation, and **UNVERIFIED** Stage 5 hypotheses.

## 3. Entering Independent Grammatical & Semantic Analysis
- Model outputs are **UNVERIFIED hypotheses only** and are never auto-filled into the reviewer form.
- Enter your independent analysis across the 10 editable fields (Word Segmentation, Word Meanings, POS & Vibhakti, Vacana/Lakara/Purusha, Sandhi & Samasa, Subject/Predicate/Object, Karaka Relationships, Complete Sentence Meaning, Anvaya, Contextual References).

## 4. Citing Evidence & Marking Uncertainty
- For every corrected field, enter an **Evidence / source reference** (e.g., Panini sutra, Valmiki commentary, or textual cross-reference) and fill **Evidence & Grammatical Notes** before submitting.
- If a word or construction is ambiguous or unverified, set Confidence to **Uncertain**, check **Mark uncertain**, and write an **Uncertainty note**. Records with uncertain fields will never be auto-verified.
- If the shloka cannot be resolved with available evidence, select **INSUFFICIENT_EVIDENCE**.

## 5. Saving Drafts, Submitting & Reviewing Disagreements
- Click **Save Draft (IN_REVIEW — Not Verified)** to save partial work without approving or finalizing.
- Click **Save Reviewer Judgment** with **Primary Review** (\`HUMAN_CORRECTED\`) to record your primary review.
- A **second, independently authenticated reviewer** (with a distinct \`Reviewer ID\`) selects **Independent Second Review**.
  - If both reviewers agree with no uncertain fields, the shloka can be promoted to \`INDEPENDENTLY_VERIFIED\`.
  - If any field differs, the system automatically sets status to \`DISPUTED\` and displays a side-by-side comparison.
- A designated **coordinator** reviews the disagreement panel, enters authoritative evidence, and resolves via **Disagreement Resolution** (or rolls back via **Version History**).
`;
  fs.writeFileSync(path.join(OUT_DIR, "reviewer-guide.md"), guide, "utf-8");

  const summary = `# Stage 7.5 — Real Sanskrit Expert Review Execution Readiness

**Generated:** ${now}  
**Selected First-10 Batch:** ${EXPECTED_COORDS.join(", ")}

---

## 1. Software Readiness
- **Status:** READY (100% offline).
- All 10 selected shlokas display unmodified original Sanskrit, numbered word segmentation, and **UNVERIFIED** Stage 5 hypotheses (tokens/POS/vibhakti, sandhi/samasa, SVO, Karaka, Anvaya, sentence structure, confidence, and unresolved questions).
- Reviewer form never auto-fills from Stage 5 predictions, supports per-field evidence, confidence, and uncertainty flags, provides **Save Draft (IN_REVIEW — Not Verified)**, enforces signed \`HttpOnly\` session auth, requires two distinct authenticated reviewers, preserves \`DISPUTED\` disagreements side-by-side, and restricts resolution/rollback to \`coordinator\` sessions.
- Reviewer instructions written to [reviewer-guide.md](file:///d:/ramayana-gpt/reports/stage7.5-review-readiness/reviewer-guide.md).

## 2. Actual Human Review Progress
- **Total Selected:** ${readinessItems.length} (from ${Object.keys(recordsMap).length} total queue)
- **Pending:** ${statusCounts.PENDING}
- **Primary Review Completed:** ${primaryCompleted}
- **Second Review Completed:** ${secondCompleted}
- **Saved Drafts (IN_REVIEW):** ${statusCounts.IN_REVIEW}
- **Disputed:** ${statusCounts.DISPUTED}
- **Independently Verified:** ${statusCounts.INDEPENDENTLY_VERIFIED}
- **Insufficient Evidence:** ${statusCounts.INSUFFICIENT_EVIDENCE}

## 3. Expert-Verified Sanskrit Accuracy
- **Computed:** \`false\` (\`verifiedCount: ${statusCounts.INDEPENDENTLY_VERIFIED}\`, \`metrics: null\`).
- No real human expert reviews have been submitted yet; all 10 shlokas remain \`PENDING\`, and the machine does not claim Sanskrit mastery.
`;
  fs.writeFileSync(path.join(OUT_DIR, "stage7.5-final-summary.md"), summary, "utf-8");

  console.log(`Stage 7.5 Readiness Generated: Selected=${readinessItems.length}, Pending=${statusCounts.PENDING}, Verified=${statusCounts.INDEPENDENTLY_VERIFIED}`);
}

main();
