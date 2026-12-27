import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { reconstructCompositionalShlokaMeaning } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";
import { VERIFIED_SANSKRIT_KNOWLEDGE, VERB_VALENCY_TABLE } from "../lib/offline-telugu-semantic-engine/sanskrit-knowledge-base";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";

function loadShloka(file: string, sarg: number, shloka: number): { kaanda: string; text: string } {
  const fp = path.join(process.cwd(), "data", "ValmikiRamayana", file);
  const rows = JSON.parse(fs.readFileSync(fp, "utf8")) as Array<{
    kaanda: string;
    sarg: number;
    shloka: number;
    text: string;
  }>;
  const hit = rows.find((r) => r.sarg === sarg && r.shloka === shloka);
  if (!hit) throw new Error(`Missing ${file} ${sarg}.${shloka}`);
  return { kaanda: hit.kaanda, text: hit.text };
}

describe("Mission 11 — Sanskrit Knowledge Validation & Semantic Accuracy", () => {
  it("keeps provenance and confidence on all verified knowledge entries and verb valency frames", () => {
    const entries = Object.values(VERIFIED_SANSKRIT_KNOWLEDGE);
    expect(entries.length).toBeGreaterThanOrEqual(70);
    for (const e of entries) {
      expect(["corpus_attested", "grammatical_inference"]).toContain(e.provenance);
      expect(e.confidence).toBeGreaterThanOrEqual(0.8);
      expect(e.enMeaning.length).toBeGreaterThan(0);
      expect(e.teMeaning.length).toBeGreaterThan(0);
    }
    expect(VERB_VALENCY_TABLE["अस्"].transitivity).toBe("copular");
    expect(VERB_VALENCY_TABLE["प्र+विद्"].transitivity).toBe("ditransitive");
  });

  it("preserves conjuncts like अतिक्रम्य in tokenizer instead of splitting म्+य", () => {
    const s44329 = loadShloka("4_kishkindhakanda.json", 43, 29);
    const tokens = tokenizeSanskritShloka(s44329.text).map((t) => t.normalized);
    expect(tokens).toContain("अतिक्रम्य");
    expect(tokens).not.toContain("अतिक्रम्");
  });

  it("fixes 1st-person negation (1.54.10) and blocks unsupported copular person identity (2.53.31)", () => {
    const s15410 = loadShloka("1_balakanda.json", 54, 10);
    const r15410 = reconstructCompositionalShlokaMeaning({
      kaanda: 1,
      sarga: 54,
      shloka: 10,
      coordinate: "1.54.10",
      sourceSanskrit: s15410.text,
    });
    expect(r15410.englishMeaning.toLowerCase()).not.toContain("does not abandons");

    const s25331 = loadShloka("2_ayodhyakanda.json", 53, 31);
    const r25331 = reconstructCompositionalShlokaMeaning({
      kaanda: 2,
      sarga: 53,
      shloka: 31,
      coordinate: "2.53.31",
      sourceSanskrit: s25331.text,
    });
    expect(r25331.englishMeaning).not.toContain("Sita is descendant of Raghu");
    expect(r25331.teluguMeaning).not.toContain("సీతాదేవి రాఘవుడు అయి ఉన్నారు");
  });

  it("does not allow noun/pronoun fallback as dependency root or false COMPLETE on 1.15.29", () => {
    const s11529 = loadShloka("1_balakanda.json", 15, 29);
    const r11529 = reconstructCompositionalShlokaMeaning({
      kaanda: 1,
      sarga: 15,
      shloka: 29,
      coordinate: "1.15.29",
      sourceSanskrit: s11529.text,
    });
    expect(r11529.dependencyAnalysis.rootPredicate).toBeNull();
    expect(r11529.englishStatus).not.toBe("COMPLETE_SUPPORTED");
    expect(r11529.teluguStatus).not.toBe("COMPLETE_SUPPORTED");
  });

  it("verifies Mission 11 benchmark files are honest and humanVerified=false", () => {
    const new20Path = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission11-new-20-unseen-benchmark.json"
    );
    const new20 = JSON.parse(fs.readFileSync(new20Path, "utf8")) as {
      humanVerified: boolean;
      summary: { total: number; independentGoldAnnotatedCount: number; englishStatusCounts: { COMPLETE_SUPPORTED: number } };
      results: Array<{ humanVerified: boolean }>;
    };
    expect(new20.humanVerified).toBe(false);
    expect(new20.summary.total).toBe(20);
    expect(new20.summary.independentGoldAnnotatedCount).toBe(0);
    expect(new20.summary.englishStatusCounts.COMPLETE_SUPPORTED).toBe(0);
    expect(new20.results.every((r) => r.humanVerified === false)).toBe(true);
  });
});
