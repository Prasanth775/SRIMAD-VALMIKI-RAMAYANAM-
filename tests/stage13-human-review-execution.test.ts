import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "stage13-human-review-execution");

describe("Stage 13 — First 10 Shlokas Human Review Execution", () => {
  it("verifies all 10 review records match canonical 7 Kanda Sanskrit and keeps unreviewed records PENDING", () => {
    for (const f of [
      "stage13-canonical-sanskrit-verification.json",
      "stage13-progress-report.json",
      "stage13-final-summary.md",
    ]) {
      expect(fs.existsSync(path.join(DIR, f))).toBe(true);
    }

    const canon = JSON.parse(
      fs.readFileSync(path.join(DIR, "stage13-canonical-sanskrit-verification.json"), "utf-8")
    );
    expect(canon.first10Count).toBe(10);
    expect(canon.all10CanonicalMatch).toBe(true);
    expect(canon.originalKandaSha256Verified).toBe(true);

    const prog = JSON.parse(fs.readFileSync(path.join(DIR, "stage13-progress-report.json"), "utf-8"));
    expect(prog.firstBatchTotal).toBe(10);
    expect(prog.progress.pending).toBe(10);
    expect(prog.progress.independentlyVerified).toBe(0);
    expect(prog.verifiedErrorsFound).toBe(0);
    expect(prog.verifiedCorrectionsRecorded).toBe(0);
    expect(prog.protectionsVerified.perFieldVerdictsSupported).toEqual([
      "CORRECT",
      "INCORRECT",
      "PARTIALLY_CORRECT",
      "UNCERTAIN",
      "INSUFFICIENT_EVIDENCE",
    ]);
  });
});
