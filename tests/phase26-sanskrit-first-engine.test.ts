import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";

const ROOT = process.cwd();

describe("Phase 26 — Sanskrit-First Learning & Independent Translation", () => {
  it("trains Sanskrit model with zero train/val/test coordinate or text leakage", () => {
    const leakage = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports", "phase26", "phase26_leakage_audit.json"), "utf-8")
    );
    expect(leakage.leakageFree).toBe(true);
    expect(leakage.coordinateOverlap).toBe(0);
    expect(leakage.identicalTextOverlap).toBe(0);
    expect(leakage.trainCount + leakage.valCount + leakage.testCount).toBe(22681);

    const model = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data", "sanskrit-model-phase26", "sanskrit_model.json"), "utf-8")
    );
    expect(model.suffixRuleCount).toBeGreaterThan(50);
  });

  it("builds complete 22,681-coordinate Sanskrit learning corpus and semantic representations", () => {
    let corpusCount = 0;
    let semCount = 0;
    for (const spec of KANDA_CORPUS_SPECS) {
      const c = JSON.parse(
        fs.readFileSync(path.join(ROOT, "data", "sanskrit-learning-corpus-phase26", spec.out), "utf-8")
      );
      const s = JSON.parse(
        fs.readFileSync(path.join(ROOT, "data", "sanskrit-semantic-representations-phase26", spec.out), "utf-8")
      );
      corpusCount += Object.keys(c.records || {}).length;
      semCount += Object.keys(s.records || {}).length;
    }
    expect(corpusCount).toBe(22681);
    expect(semCount).toBe(22681);
  });
});
