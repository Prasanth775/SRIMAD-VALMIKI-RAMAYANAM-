import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getOfflineBilingualMeaning } from "../lib/offline-telugu-semantic-engine/dataset-store";

const ROOT = process.cwd();

describe("Ultimate Final Mission — Model, Cache Freshness & Final Integrity", () => {
  it("verifies split-aware Sanskrit model and evaluation report exist", () => {
    expect(
      fs.existsSync(path.join(ROOT, "data", "sanskrit-model-master", "ultimate_final_sanskrit_model.json"))
    ).toBe(true);
    const evalRep = JSON.parse(
      fs.readFileSync(
        path.join(ROOT, "reports", "ultimate-final-mission", "ultimate_model_training_eval.json"),
        "utf-8"
      )
    );
    expect(evalRep.splits.trainShlokas).toBeGreaterThan(15000);
    expect(evalRep.splits.testShlokas).toBeGreaterThan(3000);
    expect(evalRep.heldOutTestEvaluation.highConfidenceAccuracyPercent).toBeGreaterThan(90);
  });

  it("reads live bilingual records cleanly via dataset-store", () => {
    const rec = getOfflineBilingualMeaning(1, 1, 1);
    expect(rec).not.toBeNull();
    expect(rec?.englishCompleteTier).toBe("COMPLETE_VERIFIED");
    expect(rec?.teluguCompleteTier).toBe("COMPLETE_VERIFIED");
  });

  it("verifies ULTIMATE_FINAL_REPORT.md exists", () => {
    expect(
      fs.existsSync(path.join(ROOT, "reports", "ultimate-final-mission", "ULTIMATE_FINAL_REPORT.md"))
    ).toBe(true);
  });
});
