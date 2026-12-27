import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { analyzeGeneralSanskritMorphology } from "../lib/offline-telugu-semantic-engine/general-sanskrit-morphology";
import { analyzeMorphology } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";

describe("Mission 13 — General Sanskrit Morphology Learning System", () => {
  it("analyzes Tinganta verbs with Upasarga, Dhatu, Gana, Pada, Purusha, Vachana, and Lakara", () => {
    const res1 = analyzeGeneralSanskritMorphology("प्रवर्तते");
    expect(res1.recognized).toBe(true);
    expect(res1.primary?.pos).toBe("verb");
    expect(res1.primary?.dhatu).toBe("वृत्");
    expect(res1.primary?.lakara).toBe("Lat");
    expect(res1.primary?.pada).toBe("Atmanepada");
    expect(res1.primary?.purusha).toBe("3rd");
    expect(res1.primary?.upasargas).toContain("प्र");

    const res2 = analyzeGeneralSanskritMorphology("धारयिष्यामि");
    expect(res2.recognized).toBe(true);
    expect(res2.primary?.dhatu).toBe("धृ");
    expect(res2.primary?.lakara).toBe("Lrit");
    expect(res2.primary?.purusha).toBe("1st");
    expect(res2.primary?.vachana).toBe("singular");

    const res3 = analyzeGeneralSanskritMorphology("वध्यताम्");
    expect(res3.recognized).toBe(true);
    expect(res3.primary?.dhatu).toBe("वध्");
    expect(res3.primary?.pada).toBe("Passive");
    expect(res3.primary?.lakara).toBe("Lot");
  });

  it("preserves ambiguity on syncretic endings and irregular stems instead of forcing a single case", () => {
    const tale = analyzeGeneralSanskritMorphology("तले");
    expect(tale.recognized).toBe(true);
    expect(tale.ambiguous).toBe(true);
    expect(tale.alternatives.length).toBeGreaterThanOrEqual(1);

    const rajnah = analyzeGeneralSanskritMorphology("राज्ञः");
    expect(rajnah.recognized).toBe(true);
    expect(rajnah.ambiguous).toBe(true);
    const vibs = [rajnah.primary?.vibhakti, ...rajnah.alternatives.map((a) => a.vibhakti)];
    expect(vibs).toContain(6);
    expect(vibs).toContain(5);
  });

  it("analyzes Kridanta gerunds, infinitives, and Shatr participles without shloka hardcoding", () => {
    const ktva = analyzeGeneralSanskritMorphology("योजयित्वा");
    expect(ktva.primary?.kridantaType).toBe("ktva");
    expect(ktva.primary?.dhatu).toBe("युज्");

    const tumun = analyzeGeneralSanskritMorphology("भेत्तुम्");
    expect(tumun.primary?.kridantaType).toBe("tumun");
    expect(tumun.primary?.dhatu).toBe("भिद्");

    const shatr = analyzeGeneralSanskritMorphology("सृजन्तं");
    expect(shatr.primary?.kridantaType).toBe("shatr");
    expect(shatr.primary?.dhatu).toBe("सृज्");
  });

  it("integrates grounded general morphology into analyzeMorphology without promoting unverified hypotheses", () => {
    const m = analyzeMorphology("वध्यताम्", "वध्यताम्");
    expect(m.bestMorph?.pos).toBe("verb");
    expect(m.bestMorph?.dhatu).toBe("वध्");
    expect(m.bestMorph?.rule).toBe("general_morph_inferred");
  });

  it("verifies Mission 13 100-word split benchmark and KB files are honest", () => {
    const benchPath = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission13-100-word-benchmark.json"
    );
    const bench = JSON.parse(fs.readFileSync(benchPath, "utf8")) as {
      humanVerified: boolean;
      devSummary: { total: number; posAccuracy: string };
      testSummary: { total: number; posAccuracy: string };
    };
    expect(bench.humanVerified).toBe(false);
    expect(bench.devSummary.total).toBe(50);
    expect(bench.testSummary.total).toBe(50);
    expect(bench.devSummary.posAccuracy).toBe("NOT MEASURED");
    expect(bench.testSummary.posAccuracy).toBe("NOT MEASURED");
  });
});
