import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { analyzeMorphology } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { analyzeSandhi } from "../lib/offline-telugu-semantic-engine/sandhi-analyzer";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "stage2-sanskrit-deep-understanding");

describe("Stage 2 — Deep Sanskrit Understanding & Error Recovery", () => {
  it("resolves high-frequency indeclinables and explicit singular/dual Vacana endings", () => {
    const tu = analyzeMorphology("तु", "तु");
    expect(tu.bestMorph?.pos).toBe("indeclinable");

    const gen = analyzeMorphology("रामस्य", "रामस्य");
    expect(gen.bestMorph?.number).toBe("singular");

    const dual = analyzeMorphology("हस्ताभ्याम्", "हस्ताभ्याम्");
    expect(dual.bestMorph?.number).toBe("dual");
  });

  it("produces avagraha and -इति sandhi parse alternatives", () => {
    const s1 = analyzeSandhi("सोऽब्रवीत्");
    expect(s1.sandhiType).toBe("avagraha");
    expect(s1.alternatives?.length).toBeGreaterThanOrEqual(2);

    const s2 = analyzeSandhi("तथेति");
    expect(s2.parts).toContain("इति");
  });

  it("demonstrates measurable Stage 2 improvements over Stage 1 on fixed 2,750 test Sargas", () => {
    const m = JSON.parse(fs.readFileSync(path.join(DIR, "stage2_evaluation_metrics.json"), "utf-8"));
    expect(m.splits.test).toBe(2750);
    expect(m.stage1VsStage2.vacana.after).toBeGreaterThan(80);
    expect(m.stage1VsStage2.pos.after).toBeGreaterThanOrEqual(m.stage1VsStage2.pos.before);
    expect(m.stage1VsStage2.vibhakti.after).toBeGreaterThanOrEqual(m.stage1VsStage2.vibhakti.before);
    expect(m.stage1VsStage2.lakara.after).toBeGreaterThanOrEqual(m.stage1VsStage2.lakara.before);
  });
});
