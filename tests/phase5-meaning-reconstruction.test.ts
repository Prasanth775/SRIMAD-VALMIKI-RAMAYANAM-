import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { lookupVerifiedShloka } from "../lib/grounding/shloka-verification-engine";
import { generatePadachheda } from "../lib/sanskrit-engine/padachheda";
import { analyzeAnvayaStructure } from "../lib/sanskrit-engine/anvaya-engine";
import { buildShlokaIMR } from "../lib/sanskrit-engine/context-engine";
import { reconstructLayeredMeaning } from "../lib/sanskrit-engine/meaning-reconstruction";

describe("Phase 5 — Complete Shloka Meaning Reconstruction Engine", () => {
  it("extracts speech/speaker, agent, action, and keeps all six meaning layers strictly separate", () => {
    const sh = lookupVerifiedShloka(6, 107, 2)!;
    const pad = generatePadachheda(sh.originalSanskrit);
    const anv = analyzeAnvayaStructure(pad);
    const imr = buildShlokaIMR({
      kanda: 6,
      sarga: 107,
      shloka: 2,
      coordinate: "6.107.2",
      prevCoordinate: "6.107.1",
      nextCoordinate: "6.107.3",
      padachheda: pad,
      anvaya: anv,
      hasVerifiedTatparya: false,
    });

    const layered = reconstructLayeredMeaning({ imr, padachheda: pad, anvaya: anv });
    expect(layered.coordinate).toBe("6.107.2");
    expect(layered.layers.practicalLifeLesson).toBeNull();
    expect(layered.layers.tatparya).toBeNull();
    expect(layered.layers.completeShlokaMeaning).toBeNull();
    expect(layered.layers.contextualInterpretation.prevCoordinate).toBe("6.107.1");
    expect(layered.layers.contextualInterpretation.nextCoordinate).toBe("6.107.3");
    expect(layered.layers.grammaticalInterpretation.clauseCount).toBeGreaterThanOrEqual(1);
  });

  it("verifies full 22,681-shloka Phase 5 report with separate 57 VERIFIED and 23 NEEDS_REVIEW evaluations", () => {
    const p5Path = path.join(process.cwd(), "reports", "phase5_meaning_reconstruction_report.json");
    expect(fs.existsSync(p5Path)).toBe(true);
    const p5 = JSON.parse(fs.readFileSync(p5Path, "utf-8"));

    expect(p5.overall.total).toBe(22681);
    expect(p5.overall.contextLinked).toBe(22681);
    expect(p5.overall.withMainAction).toBeGreaterThan(10000);
    expect(p5.overall.withAgent).toBeGreaterThan(15000);
    expect(p5.goldVerifiedEval.total).toBe(57);
    expect(p5.heldOutNeedsReviewEval.total).toBe(23);
    expect(Object.keys(p5.perSarga)).toHaveLength(636);
  });
});
