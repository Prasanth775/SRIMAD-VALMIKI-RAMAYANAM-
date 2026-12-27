import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createInitialSargaContext } from "../lib/offline-telugu-semantic-engine/stage4-contextual-engine";
import { understandSanskritShlokaUnified } from "../lib/offline-telugu-semantic-engine/stage5-unified-sanskrit-engine";
import {
  analyzeShlokaStage8,
  extractTrustedHumanGoldDataset,
  loadStage8Model,
} from "../lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "stage8-sanskrit-learning");

describe("Stage 8 — Evidence-Based Sanskrit Learning Improvement", () => {
  it("generates all 6 Stage 8 deliverables with honest null human-verified accuracy when 0 gold exists", () => {
    const files = [
      "baseline-metrics.json",
      "prioritized-error-analysis.json",
      "learning-improvements.json",
      "heldout-evaluation.json",
      "human-gold-dataset-status.json",
      "stage8-final-summary.md",
    ];
    for (const f of files) {
      expect(fs.existsSync(path.join(DIR, f))).toBe(true);
    }

    const heldout = JSON.parse(fs.readFileSync(path.join(DIR, "heldout-evaluation.json"), "utf-8"));
    expect(heldout.heldoutSampleSize).toBe(210);
    expect(heldout.humanVerifiedReferencesAvailable).toBe(0);
    expect(heldout.originalKandaSha256Verified).toBe(true);
    expect(heldout.dimensions.completeSentenceInterpretation.humanVerifiedAccuracy).toBeNull();
    expect(heldout.dimensions.completeSentenceInterpretation.validated).toBe(false);
  });

  it("excludes all non-INDEPENDENTLY_VERIFIED Stage 7 records from trusted human gold", () => {
    const gold = extractTrustedHumanGoldDataset();
    expect(gold.totalInReviewQueue).toBe(210);
    expect(gold.independentlyVerifiedCount).toBe(0);
    expect(gold.excludedCounts.PENDING).toBe(210);
    expect(Object.keys(gold.goldRecords).length).toBe(0);
  });

  it("improves rule-attested resolution on 1.2.5 (सन्, अम्बु, प्रसन्न) and preserves epistemic separation", () => {
    const model = loadStage8Model();
    expect(model).not.toBeNull();
    expect(model!.trainShlokasCount).toBe(16185);
    expect(model!.validationShlokasCount).toBe(3699);
    expect(model!.testShlokasCount).toBe(2797);

    const { understanding } = understandSanskritShlokaUnified({
      kaanda: 1,
      sarga: 2,
      shloka: 5,
      coordinate: "1.2.5",
      sourceSanskrit: "स मुनिर्वरदानेन प्रसन्नः अम्बु सन् महाभाग",
      split: "test",
      prevContext: createInitialSargaContext(1, 2),
    });

    const s8 = analyzeShlokaStage8({
      understanding,
      split: "test",
      model,
      goldRecords: {},
    });

    const sanTok = s8.tokens.find((t) => t.normalized === "सन्");
    expect(sanTok?.evidenceCategory).toBe("rule_attested");
    expect(sanTok?.pos).toBe("participle");
    expect(sanTok?.dhatu).toBe("अस्");
    expect(s8.humanVerifiedReferenceUsed).toBe(false);
  });
});
