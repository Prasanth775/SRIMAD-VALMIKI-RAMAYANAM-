import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { predictGrammarFromLearnedModel } from "../lib/offline-telugu-semantic-engine/sanskrit-model-runtime";

const ROOT = process.cwd();

describe("Master Mission — Contextual HMM & Distributional Sanskrit AI", () => {
  it("loads trained master_sanskrit_model.json with suffix, transition, and context artifacts", () => {
    const model = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data", "sanskrit-model-master", "master_sanskrit_model.json"), "utf-8")
    );
    expect(model.version).toBe("master-sanskrit-hmm-v1");
    expect(model.suffixCount).toBeGreaterThan(4000);
    expect(model.transitionStateCount).toBeGreaterThan(20);
    expect(model.contextProfileCount).toBeGreaterThan(4000);

    const pred = predictGrammarFromLearnedModel("शोक", "noun|v1|none");
    expect(pred).not.toBeNull();
    expect(pred?.pos).toBeTruthy();
    expect(pred?.support).toBeGreaterThanOrEqual(5);
  });

  it("verifies contextual Bigram HMM outperforms unigram baseline on held-out test set", () => {
    const evalRep = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports", "master-mission", "master_sanskrit_training_eval.json"), "utf-8")
    );
    expect(evalRep.splits.leakageFree).toBe(true);
    expect(evalRep.contextualBigramHMM.posAccuracyPercent).toBeGreaterThanOrEqual(
      evalRep.unigramBaseline.posAccuracyPercent
    );
  });
});
