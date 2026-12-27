import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createInitialSargaContext } from "../lib/offline-telugu-semantic-engine/stage4-contextual-engine";
import { understandSanskritShlokaUnified } from "../lib/offline-telugu-semantic-engine/stage5-unified-sanskrit-engine";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "stage5-sanskrit-knowledge-integration");

describe("Stage 5 — Unified Sanskrit Knowledge Integration", () => {
  it("integrates Stage 1-4 into a single evidence-tagged representation", () => {
    const ctx = createInitialSargaContext(1, 1);
    const { understanding } = understandSanskritShlokaUnified({
      kaanda: 1,
      sarga: 1,
      shloka: 1,
      coordinate: "1.1.1",
      sourceSanskrit:
        "तपस्स्वाध्याय निरतं तपस्वी वाग्विदां वरम् ।नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुंगवम् ॥१-१-१॥",
      prevContext: ctx,
    });
    expect(understanding.mainSentence.mainVerb.token).toBe("परिपप्रच्छ");
    expect(understanding.anvaya.primary.length).toBeGreaterThan(3);
    expect(understanding.evidenceSummary.ruleAttestedCount).toBeGreaterThan(0);
  });

  it("verifies Stage 5 reports and 105-shloka 7-Kanda audit exist", () => {
    expect(fs.existsSync(path.join(DIR, "STAGE5_FINAL_REPORT.md"))).toBe(true);
    const m = JSON.parse(fs.readFileSync(path.join(DIR, "stage5_unified_metrics_and_ablation.json"), "utf-8"));
    expect(m.testShlokas).toBe(2750);
    expect(m.ablationComparison.stage5UnifiedRulePlusModelTokenCoveragePercent).toBeGreaterThan(90);

    const ex = JSON.parse(fs.readFileSync(path.join(DIR, "stage5_105_inspectable_examples.json"), "utf-8"));
    expect(ex.count).toBe(105);
  });
});
