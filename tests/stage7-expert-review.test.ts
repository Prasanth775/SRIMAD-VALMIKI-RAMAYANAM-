import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  emptyFieldAnnotations,
  emptyJudgments,
  loadStage7Reviews,
  rollbackStage7Review,
  selectFirst10BatchCoordinates,
  submitStage7Review,
  verifyOrRegisterLocalReviewer,
} from "../lib/offline-telugu-semantic-engine/stage7-sanskrit-review-store";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "stage7-sanskrit-expert-review");
const DIR_7_2 = path.join(ROOT, "reports", "stage7.2-human-review");
const DIR_7_4 = path.join(ROOT, "reports", "stage7.4-first-10-validation");
const DIR_7_5 = path.join(ROOT, "reports", "stage7.5-review-readiness");

describe("Stage 7 — Sanskrit Expert Review & Gold Reference System", () => {
  it("generates all 6 required Stage 7 deliverables", () => {
    const files = [
      "STAGE7_FINAL_REPORT.md",
      "stage7_expert_review_queue.json",
      "stage7_human_gold_references.json",
      "stage7_correction_history.json",
      "stage7_disagreement_report.json",
      "stage7_verified_accuracy.json",
    ];
    for (const f of files) {
      expect(fs.existsSync(path.join(DIR, f))).toBe(true);
    }
  });

  it("enforces approval gate, disagreement detection, version history, and rollback without fabricating gold", () => {
    const records = loadStage7Reviews();
    const firstCoord = Object.keys(records)[0];
    expect(firstCoord).toBeTruthy();

    // Backup original record to restore cleanly after test
    const storeFile = path.join(ROOT, "data", "expert-reviews", "stage7_sanskrit_reviews.json");
    const origRaw = fs.readFileSync(storeFile, "utf-8");

    try {
      // 1. Rejects INDEPENDENTLY_VERIFIED when judgments are empty
      const emptyAttempt = submitStage7Review({
        coordinate: firstCoord,
        reviewRole: "primary",
        reviewerId: "Test Reviewer 1",
        judgments: emptyJudgments(),
        evidenceAndNotes: "Empty check",
        requestedStatus: "INDEPENDENTLY_VERIFIED",
      });
      expect(emptyAttempt.status).toBe("IN_REVIEW");

      // 2. Primary + conflicting second review -> DISPUTED
      const j1 = { ...emptyJudgments(), subjectPredicateObject: "Rama -> went" };
      submitStage7Review({
        coordinate: firstCoord,
        reviewRole: "primary",
        reviewerId: "Reviewer A",
        judgments: j1,
        evidenceAndNotes: "Primary parse",
        requestedStatus: "HUMAN_CORRECTED",
      });
      const j2 = { ...emptyJudgments(), subjectPredicateObject: "Lakshmana -> went" };
      const disputed = submitStage7Review({
        coordinate: firstCoord,
        reviewRole: "second",
        reviewerId: "Reviewer B",
        judgments: j2,
        evidenceAndNotes: "Second opinion",
        requestedStatus: "INDEPENDENTLY_VERIFIED",
      });
      expect(disputed.disagreementDetected).toBe(true);
      expect(disputed.status).toBe("DISPUTED");
      expect(disputed.disagreementFields).toContain("subjectPredicateObject");

      // 3. Primary reviewer alone CANNOT create INDEPENDENTLY_VERIFIED
      const secondCoord = Object.keys(records)[1];
      const primaryOnlyVerified = submitStage7Review({
        coordinate: secondCoord,
        reviewRole: "primary",
        reviewerId: "Reviewer A",
        judgments: { ...emptyJudgments(), completeSentenceMeaning: "Primary meaning" },
        evidenceAndNotes: "Trying to self-verify",
        requestedStatus: "INDEPENDENTLY_VERIFIED",
      });
      expect(primaryOnlyVerified.status).toBe("HUMAN_CORRECTED");

      // 4. Same reviewer cannot act as independent second reviewer
      expect(() =>
        submitStage7Review({
          coordinate: secondCoord,
          reviewRole: "second",
          reviewerId: "Reviewer A",
          judgments: { ...emptyJudgments(), completeSentenceMeaning: "Primary meaning" },
          evidenceAndNotes: "Same reviewer",
          requestedStatus: "INDEPENDENTLY_VERIFIED",
        })
      ).toThrow();

      // 5. Different second reviewer agreeing promotes to INDEPENDENTLY_VERIFIED
      const independentVerified = submitStage7Review({
        coordinate: secondCoord,
        reviewRole: "second",
        reviewerId: "Reviewer B",
        judgments: { ...emptyJudgments(), completeSentenceMeaning: "Primary meaning" },
        evidenceAndNotes: "Independent agreement",
        requestedStatus: "INDEPENDENTLY_VERIFIED",
      });
      expect(independentVerified.status).toBe("INDEPENDENTLY_VERIFIED");

      // 6. Rollback to v1 appends rollback entry to versionHistory
      const rolled = rollbackStage7Review({
        coordinate: firstCoord,
        targetVersion: 1,
        actor: "Coordinator",
      });
      expect(rolled.versionHistory.length).toBe(4);
      expect(rolled.versionHistory[3].action).toBe("rollback");
    } finally {
      fs.writeFileSync(storeFile, origRaw, "utf-8");
    }
  });

  it("generates Stage 7.2 balanced 10-shloka batch, progress report, and enforces local reviewer auth without fabricating reviews", () => {
    for (const f of ["STAGE7_2_FINAL_REPORT.md", "stage7_2_first_batch.json", "stage7_2_review_progress.json"]) {
      expect(fs.existsSync(path.join(DIR_7_2, f))).toBe(true);
    }

    const records = loadStage7Reviews();
    expect(Object.keys(records).length).toBe(210);
    expect(Object.values(records).every((r) => r.status === "PENDING")).toBe(true);

    const batch = selectFirst10BatchCoordinates(records);
    expect(batch.length).toBe(10);
    const kandasCovered = new Set(batch.map((c) => records[c].kandaName));
    expect(kandasCovered.size).toBe(7);

    const regPath = path.join(ROOT, "data", "expert-reviews", "stage7_reviewer_registry.json");
    const hadReg = fs.existsSync(regPath);
    const origReg = hadReg ? fs.readFileSync(regPath, "utf-8") : "";
    try {
      const reg = verifyOrRegisterLocalReviewer({
        reviewerId: "test-scholar-1",
        displayName: "Test Scholar",
        passcode: "secret123",
      });
      expect(reg.authenticated).toBe(true);
      expect(() =>
        verifyOrRegisterLocalReviewer({
          reviewerId: "test-scholar-1",
          passcode: "wrongpass",
        })
      ).toThrow();
    } finally {
      if (hadReg) fs.writeFileSync(regPath, origReg, "utf-8");
      else if (fs.existsSync(regPath)) fs.unlinkSync(regPath);
    }
  });

  it("supports per-field evidence, confidence, uncertainty notes, and blocks verification when uncertain (including 1.2.6)", () => {
    const storeFile = path.join(ROOT, "data", "expert-reviews", "stage7_sanskrit_reviews.json");
    const origRaw = fs.readFileSync(storeFile, "utf-8");
    try {
      const records = loadStage7Reviews();
      expect(records["1.2.6"]).toBeTruthy();
      expect(records["1.2.6"].status).toBe("PENDING");

      const ann = emptyFieldAnnotations();
      ann.contextualWordMeanings = {
        evidenceRef: "Valmiki Ramayana Bala Kanda 1.2.6",
        confidence: "uncertain",
        uncertain: true,
        uncertaintyNote: "Requires commentary verification for तमसा",
      };

      const saved = submitStage7Review({
        coordinate: "1.2.6",
        reviewRole: "primary",
        reviewerId: "Scholar 1",
        judgments: { ...emptyJudgments(), wordSegmentation: "न्यस्यताम् कलशः तात" },
        fieldAnnotations: ann,
        evidenceAndNotes: "Partial check",
        requestedStatus: "INDEPENDENTLY_VERIFIED",
      });
      expect(saved.status).toBe("IN_REVIEW");
      expect(saved.primaryReview?.fieldAnnotations?.contextualWordMeanings.uncertain).toBe(true);

      const secondUncertain = submitStage7Review({
        coordinate: "1.2.6",
        reviewRole: "second",
        reviewerId: "Scholar 2",
        judgments: { ...emptyJudgments(), wordSegmentation: "न्यस्यताम् कलशः तात" },
        fieldAnnotations: ann,
        evidenceAndNotes: "Also uncertain on तमसा",
        requestedStatus: "INDEPENDENTLY_VERIFIED",
      });
      expect(secondUncertain.status).toBe("IN_REVIEW");

      const insuf = submitStage7Review({
        coordinate: "1.2.6",
        reviewRole: "primary",
        reviewerId: "Scholar 1",
        judgments: emptyJudgments(),
        fieldAnnotations: ann,
        evidenceAndNotes: "Marked insufficient evidence explicitly",
        requestedStatus: "INSUFFICIENT_EVIDENCE",
      });
      expect(insuf.status).toBe("INSUFFICIENT_EVIDENCE");
    } finally {
      fs.writeFileSync(storeFile, origRaw, "utf-8");
    }
  });

  it("generates Stage 7.4 deliverables without fabricating human reviews or benchmark scores", () => {
    const files = [
      "first-10-review-status.json",
      "human-approved-reference-report.json",
      "stage5-vs-human-comparison.json",
      "stage7.4-final-summary.md",
    ];
    for (const f of files) {
      expect(fs.existsSync(path.join(DIR_7_4, f))).toBe(true);
    }

    const cmp = JSON.parse(fs.readFileSync(path.join(DIR_7_4, "stage5-vs-human-comparison.json"), "utf-8"));
    expect(cmp.sampleSize).toBe(10);
    expect(cmp.verifiedCount).toBe(0);
    expect(cmp.unreviewedCount).toBe(10);
    expect(cmp.metrics).toBeNull();
    expect(cmp.evaluationState).toBe("AWAITING_REAL_HUMAN_EXPERT_REVIEWS");
  });

  it("generates Stage 7.5 readiness deliverables with all 10 shlokas ready and 0 fabricated approvals", () => {
    for (const f of ["reviewer-guide.md", "first-10-readiness.json", "reviewer-workflow-audit.json", "stage7.5-final-summary.md"]) {
      expect(fs.existsSync(path.join(DIR_7_5, f))).toBe(true);
    }
    const readiness = JSON.parse(fs.readFileSync(path.join(DIR_7_5, "first-10-readiness.json"), "utf-8"));
    expect(readiness.selectedCount).toBe(10);
    expect(readiness.matchesExpectedBatch).toBe(true);
    expect(readiness.allReadyForHumanReview).toBe(true);

    const audit = JSON.parse(fs.readFileSync(path.join(DIR_7_5, "reviewer-workflow-audit.json"), "utf-8"));
    expect(audit.actualHumanReviewProgress.pending).toBe(10);
    expect(audit.actualHumanReviewProgress.independentlyVerified).toBe(0);
    expect(audit.expertVerifiedSanskritAccuracy.computed).toBe(false);
    expect(audit.expertVerifiedSanskritAccuracy.metrics).toBeNull();
  });
});
