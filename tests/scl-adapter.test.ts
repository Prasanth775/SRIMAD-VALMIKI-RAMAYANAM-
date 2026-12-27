import { describe, expect, it } from "vitest";
import {
  analyzeMorphologyWithScl,
  splitSandhiWithScl,
  analyzeCompoundWithScl,
  normalizeSclMorphOutput,
  probeLocalSclModule,
} from "../lib/sanskrit/scl-adapter";

describe("Isolated SCL Adapter (Offline & GPL-Safe)", () => {
  it("reports BLOCKED_NOT_BUILT safely when local SCL runtime is absent and never fabricates candidates", () => {
    const morph = analyzeMorphologyWithScl("अभिगतः", "");
    const sandhi = splitSandhiWithScl("सदैव", "");
    const comp = analyzeCompoundWithScl("ज्ञानोपसंपन्नाः", "");

    expect(morph.available).toBe(false);
    expect(morph.status).toBe("BLOCKED_NOT_BUILT");
    expect(morph.candidates).toEqual([]);
    expect(morph.provenance.license).toBe("GPL-2.0");
    expect(morph.provenance.isolatedExecutionOnly).toBe(true);
    expect(sandhi.available).toBe(false);
    expect(comp.available).toBe(false);
  });

  it("normalizes multi-candidate SCL output while preserving all ambiguous alternatives", () => {
    const prov = probeLocalSclModule("morph_bin", "");
    const candidates = normalizeSclMorphOutput(
      "रामः",
      ["rAma puM 1 eka", "rAma puM 8 eka"],
      prov
    );

    expect(candidates).toHaveLength(2);
    expect(candidates[0].ambiguousAlternativesCount).toBe(1);
    expect(candidates[0].confidence).toBe(0.5);
    expect(candidates[0].vibhakti).toBe(1);
    expect(candidates[1].vibhakti).toBe(8);
  });
});
