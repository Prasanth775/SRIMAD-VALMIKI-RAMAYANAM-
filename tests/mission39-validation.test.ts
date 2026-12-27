import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Mission 39 — Compositional Candidate Validation & Deep Lexical Recovery", () => {
  it("validates all 29 COMPLETE_COMPOSITIONAL candidates and promotes only the 20 VALID_COMPLETE entries", () => {
    const cPath = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission39-29-candidates-validation.json"
    );
    const cDoc = JSON.parse(fs.readFileSync(cPath, "utf8"));
    expect(cDoc.totalCandidates).toBe(29);
    expect(cDoc.verdictCounts).toEqual({
      VALID_COMPLETE: 20,
      NEEDS_CORRECTION: 3,
      PARTIAL: 6,
      AMBIGUOUS: 0,
      REJECTED: 0,
    });
    for (const c of cDoc.candidates) {
      expect(c.humanVerified).toBe(false);
    }

    const authPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
    const auth = JSON.parse(fs.readFileSync(authPath, "utf8"));
    expect(auth.schemaVersion).toBeGreaterThanOrEqual(8);
    expect(auth.totalRecords).toBeGreaterThanOrEqual(11707);
    expect(auth.summary.byMatchType.EXACT + auth.summary.byMatchType.SEMANTIC).toBeGreaterThanOrEqual(174);
    expect(auth.summary.byMatchType.PENDING).toBeLessThanOrEqual(11584);
  });

  it("records deep lexical recovery audit and 500-shloka held-out benchmark with zero false positives", () => {
    const lexPath = path.join(
      process.cwd(),
      "data",
      "knowledge-base",
      "mission39-deep-lexical-recovery.json"
    );
    const lex = JSON.parse(fs.readFileSync(lexPath, "utf8"));
    expect(lex.humanVerified).toBe(false);
    expect(lex.analyzedTopMissingCount).toBe(50);

    const bPath = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission39-500-benchmark.json"
    );
    const b = JSON.parse(fs.readFileSync(bPath, "utf8"));
    expect(b.sampledTotal).toBe(500);
    expect(b.falsePositives).toBe(0);
  });
});
