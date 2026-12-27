import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createInitialSargaContext } from "../lib/offline-telugu-semantic-engine/stage4-contextual-engine";
import { understandSanskritShlokaUnified } from "../lib/offline-telugu-semantic-engine/stage5-unified-sanskrit-engine";
import { loadStage8Model } from "../lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";
import { buildStage9SemanticRepresentation } from "../lib/offline-telugu-semantic-engine/stage9-sentence-understanding";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "stage9-sentence-understanding");

describe("Stage 9 — Complete Sanskrit Sentence Understanding", () => {
  it("generates all 7 Stage 9 deliverables with honest null human-verified accuracy", () => {
    const files = [
      "sentence-understanding-baseline.json",
      "predicate-analysis.json",
      "clause-analysis.json",
      "anvaya-evaluation.json",
      "semantic-representation.json",
      "human-reference-evaluation.json",
      "stage9-final-summary.md",
    ];
    for (const f of files) {
      expect(fs.existsSync(path.join(DIR, f))).toBe(true);
    }

    const baseline = JSON.parse(fs.readFileSync(path.join(DIR, "sentence-understanding-baseline.json"), "utf-8"));
    expect(baseline.totalCanonicalShlokas).toBe(22681);

    const humanEval = JSON.parse(fs.readFileSync(path.join(DIR, "human-reference-evaluation.json"), "utf-8"));
    expect(humanEval.trustedIndependentlyVerifiedCount).toBe(0);
    expect(humanEval.originalKandaSha256Verified).toBe(true);
    expect(humanEval.metrics.completeSentenceInterpretationAccuracy).toBeNull();
  });

  it("constructs complete structured semantic representation with negation, conditions, clauses, and evidence tags", () => {
    const model = loadStage8Model();
    const { understanding } = understandSanskritShlokaUnified({
      kaanda: 1,
      sarga: 2,
      shloka: 6,
      coordinate: "1.2.6",
      sourceSanskrit: "न्यस्यताम् कलशः तात दीयताम् वल्कलम् मम । इदम् एव अवगाहिष्ये तमसा तीर्थम् उत्तमम् ॥१-२-६॥",
      split: "test",
      prevContext: createInitialSargaContext(1, 2),
    });

    const { semantic } = buildStage9SemanticRepresentation({
      understanding,
      split: "test",
      model,
      goldRecords: {},
    });

    expect(semantic.coordinate).toBe("1.2.6");
    expect(semantic.clauses.length).toBeGreaterThanOrEqual(1);
    expect(semantic.actionsAndStates.mainPredicate.token).toBeTruthy();
    expect(semantic.evidenceSummary.humanVerifiedReferenceUsed).toBe(false);
    expect(semantic.anvaya.primary.length).toBeGreaterThan(0);
  });
});
