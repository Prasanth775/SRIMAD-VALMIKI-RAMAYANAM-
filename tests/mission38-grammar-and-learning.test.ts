import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { composeShlokaTeluguMeaning } from "@/lib/corpus/mission37-compositional-telugu";

describe("Mission 38 — Advanced Offline Telugu Grammar & Semantic Learning", () => {
  it("audits all 3,713 PARTIAL_COMPOSITIONAL failures with explicit causes", () => {
    const p = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission38-partial-failure-audit.json"
    );
    const audit = JSON.parse(fs.readFileSync(p, "utf8"));
    expect(audit.partialCompositionalAudited).toBe(3713);
    expect(audit.failureCauses.missingTeluguLexicalOrVocab).toBe(3604);
    expect(audit.uniqueMissingWordsCount).toBe(11669);
  });

  it("builds grounded Telugu grammar knowledge and lexicon with humanVerified=false", () => {
    const p = path.join(
      process.cwd(),
      "data",
      "knowledge-base",
      "mission38-telugu-grammar-and-lexicon.json"
    );
    const g = JSON.parse(fs.readFileSync(p, "utf8"));
    expect(g.humanVerified).toBe(false);
    expect(g.groundedLexiconCount).toBe(285);
    expect(g.sentenceOrder).toContain("SOV");
  });

  it("upgrades composeShlokaTeluguMeaning with separate completeness, naturalness, missingWords, and traceability", () => {
    const out = composeShlokaTeluguMeaning({
      kaanda: 1,
      sarga: 1,
      shloka: 27,
      coordinate: "1.1.27",
      sourceSanskrit:
        "जनकस्य कुले जाता देव मायेव निर्मिता । सर्वलक्षणसम्पन्ना नारीणामुत्तमा वधूः ॥१-१-२७॥",
    });
    expect(out.humanVerified).toBe(false);
    expect(typeof out.completenessScore).toBe("number");
    expect(typeof out.naturalnessScore).toBe("number");
    expect(Array.isArray(out.missingWords)).toBe(true);
    expect(out.traceability.engine).toBe("mission38_upgraded_compositional_engine");
  });

  it("records held-out 500-shloka benchmark with zero false positives", () => {
    const bp = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission38-500-benchmark.json"
    );
    const b = JSON.parse(fs.readFileSync(bp, "utf8"));
    expect(b.sampledTotal).toBe(500);
    expect(b.falsePositivesCount).toBe(0);
  });
});
