import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  analyzeShlokaWithSargaContext,
  createInitialSargaContext,
} from "../lib/offline-telugu-semantic-engine/stage4-contextual-engine";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "stage4-contextual-sanskrit-understanding");

describe("Stage 4 — Deep Contextual Sanskrit Understanding", () => {
  it("resolves unambiguous pronoun across consecutive shlokas while preserving ambiguity when multiple names exist", () => {
    const ctx0 = createInitialSargaContext(1, 1);
    // Shloka 1 introduces single proper name वाल्मीकिः
    const step1 = analyzeShlokaWithSargaContext({
      kaanda: 1,
      sarga: 1,
      coordinate: "1.1.1",
      sourceSanskrit: "वाल्मीकिः परिपप्रच्छ",
      prevContext: ctx0,
    });
    // Shloka 2 uses singular pronoun सः
    const step2 = analyzeShlokaWithSargaContext({
      kaanda: 1,
      sarga: 1,
      coordinate: "1.1.2",
      sourceSanskrit: "सः उवाच",
      prevContext: step1.nextContext,
    });
    expect(step2.result.pronounResolutions[0]?.status).toBe("resolved_unambiguous");
    expect(step2.result.pronounResolutions[0]?.resolvedTo).toBe("वाल्मीकिः");

    // Introduce a second proper name लक्ष्मणः -> subsequent सः must preserve ambiguity
    const step3 = analyzeShlokaWithSargaContext({
      kaanda: 1,
      sarga: 1,
      coordinate: "1.1.3",
      sourceSanskrit: "लक्ष्मणः जगाम",
      prevContext: step2.nextContext,
    });
    const step4 = analyzeShlokaWithSargaContext({
      kaanda: 1,
      sarga: 1,
      coordinate: "1.1.4",
      sourceSanskrit: "सः अपश्यत्",
      prevContext: step3.nextContext,
    });
    expect(step4.result.pronounResolutions[0]?.status).toBe("ambiguous_multiple_candidates");
    expect(step4.result.pronounResolutions[0]?.resolvedTo).toBeNull();
  });

  it("verifies Stage 4 reports and 35-shloka 7-Kanda inspectable examples exist", () => {
    expect(fs.existsSync(path.join(DIR, "STAGE4_FINAL_REPORT.md"))).toBe(true);
    const m = JSON.parse(fs.readFileSync(path.join(DIR, "stage4_contextual_metrics.json"), "utf-8"));
    expect(m.testShlokas).toBe(2750);
    expect(m.stage4ContextualResults.subjectVerbAgreementPercent).toBeGreaterThan(95);

    const ex = JSON.parse(fs.readFileSync(path.join(DIR, "stage4_35_inspectable_examples.json"), "utf-8"));
    expect(ex.count).toBeGreaterThanOrEqual(30);
  });
});
