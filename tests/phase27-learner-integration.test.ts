import { afterEach, describe, expect, it } from "vitest";
import { analyzeMorphology } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import {
  predictGrammarFromLearnedModel,
  setSanskritLearnerEnabled,
} from "../lib/offline-telugu-semantic-engine/sanskrit-model-runtime";

describe("Phase 27 — Sanskrit Learner Runtime Integration (ON vs OFF)", () => {
  afterEach(() => {
    setSanskritLearnerEnabled(true);
  });

  it("loads trained Phase 26 suffix model and predicts unseen inflected forms when enabled", () => {
    setSanskritLearnerEnabled(true);
    const pred = predictGrammarFromLearnedModel("शोक");
    expect(pred).not.toBeNull();
    expect(pred?.pos).toBeTruthy();
    expect(pred?.support).toBeGreaterThanOrEqual(5);

    setSanskritLearnerEnabled(false);
    expect(predictGrammarFromLearnedModel("शोक")).toBeNull();
  });

  it("changes morphological analysis between Learner OFF and Learner ON on unseen inflected tokens", () => {
    setSanskritLearnerEnabled(false);
    const offTok = analyzeMorphology("शोक", "शोक");

    setSanskritLearnerEnabled(true);
    const onTok = analyzeMorphology("शोक", "शोक");

    expect(offTok.bestMorph).toBeNull();
    expect(onTok.bestMorph).not.toBeNull();
    expect(onTok.bestMorph?.rule).toMatch(/^learned_sanskrit_model_/);
  });
});
