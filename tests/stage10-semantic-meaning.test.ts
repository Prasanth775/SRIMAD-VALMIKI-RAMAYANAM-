import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createInitialSargaContext } from "../lib/offline-telugu-semantic-engine/stage4-contextual-engine";
import { understandSanskritShlokaUnified } from "../lib/offline-telugu-semantic-engine/stage5-unified-sanskrit-engine";
import { loadStage8Model } from "../lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";
import { reconstructStage10SemanticMeaning } from "../lib/offline-telugu-semantic-engine/stage10-semantic-meaning";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "stage10-semantic-understanding");

describe("Stage 10 — Deep Sanskrit Semantic Meaning Understanding", () => {
  it("generates all 7 Stage 10 deliverables with honest null human-verified semantic accuracy", () => {
    const files = [
      "semantic-baseline.json",
      "proposition-analysis.json",
      "participant-role-analysis.json",
      "context-resolution-analysis.json",
      "semantic-error-queue.json",
      "human-reference-evaluation.json",
      "stage10-final-summary.md",
    ];
    for (const f of files) {
      expect(fs.existsSync(path.join(DIR, f))).toBe(true);
    }

    const baseline = JSON.parse(fs.readFileSync(path.join(DIR, "semantic-baseline.json"), "utf-8"));
    expect(baseline.totalCanonicalShlokas).toBe(22681);

    const humanEval = JSON.parse(fs.readFileSync(path.join(DIR, "human-reference-evaluation.json"), "utf-8"));
    expect(humanEval.trustedIndependentlyVerifiedCount).toBe(0);
    expect(humanEval.originalKandaSha256Verified).toBe(true);
    expect(humanEval.humanVerifiedMetrics.completeMeaningAccuracy).toBeNull();
  });

  it("reconstructs grounded propositions, participants, context dependencies, and ambiguities without fabricating gold", () => {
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

    const meaning = reconstructStage10SemanticMeaning({
      understanding,
      split: "test",
      model,
      goldRecords: {},
    });

    expect(meaning.coordinate).toBe("1.2.6");
    expect(meaning.mainProposition.actionOrState).toBeTruthy();
    expect(meaning.addressee.name).toBe("तात");
    expect(meaning.addressee.provenance).toBe("rule_attested");
    expect(meaning.humanVerifiedReferenceUsed).toBe(false);
    expect(["STRUCTURALLY_COMPLETE", "PARTIAL_PROPOSITION"]).toContain(meaning.completenessStatus);
  });
});
