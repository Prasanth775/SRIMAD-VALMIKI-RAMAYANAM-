import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "stage11-semantic-accuracy-validation");

describe("Stage 11 — Actual Sanskrit Semantic Accuracy Validation", () => {
  it("generates all 6 Stage 11 deliverables with honest null accuracy when 0 verified references exist", () => {
    const files = [
      "stage11-review-readiness.json",
      "stage11-human-reference-status.json",
      "stage11-accuracy-report.json",
      "stage11-error-analysis.json",
      "stage11-unverified-predictions.json",
      "stage11-final-summary.md",
    ];
    for (const f of files) {
      expect(fs.existsSync(path.join(DIR, f))).toBe(true);
    }

    const readiness = JSON.parse(fs.readFileSync(path.join(DIR, "stage11-review-readiness.json"), "utf-8"));
    expect(readiness.firstBatchCount).toBe(10);
    expect(readiness.all10DisplayStage5to10Unverified).toBe(true);

    const status = JSON.parse(fs.readFileSync(path.join(DIR, "stage11-human-reference-status.json"), "utf-8"));
    expect(status.humanReviewedCount).toBe(0);
    expect(status.twoIndependentReviewsCount).toBe(0);
    expect(status.independentlyVerifiedCount).toBe(0);

    const acc = JSON.parse(fs.readFileSync(path.join(DIR, "stage11-accuracy-report.json"), "utf-8"));
    expect(acc.verifiedSampleSize).toBe(0);
    expect(acc.accuracyComputed).toBe(false);
    expect(acc.originalKandaSha256Verified).toBe(true);
    for (const dim of Object.values(acc.dimensions) as Array<{ accuracyPercent: unknown }>) {
      expect(dim.accuracyPercent).toBeNull();
    }
  });
});
