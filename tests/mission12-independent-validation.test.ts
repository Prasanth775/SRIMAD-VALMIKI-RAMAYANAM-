import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { reconstructCompositionalShlokaMeaning } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";
import { inferSubantaFromStem } from "../lib/offline-telugu-semantic-engine/sanskrit-knowledge-base";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";

function loadShloka(file: string, sarg: number, shloka: number): string {
  const fp = path.join(process.cwd(), "data", "ValmikiRamayana", file);
  const rows = JSON.parse(fs.readFileSync(fp, "utf8")) as Array<{
    sarg: number;
    shloka: number;
    text: string;
  }>;
  const hit = rows.find((r) => r.sarg === sarg && r.shloka === shloka);
  if (!hit) throw new Error(`Missing ${file} ${sarg}.${shloka}`);
  return hit.text;
}

describe("Mission 12 — Independent Sanskrit Validation & Generalization", () => {
  it("normalizes spaced avagraha tokens like ऽत्र -> अत्र so 6.92.22 never assigns ऽत्र as karta", () => {
    const text = loadShloka("6_yudhhakanda.json", 92, 22);
    const toks = tokenizeSanskritShloka(text).map((t) => t.normalized);
    expect(toks).not.toContain("ऽत्र");
    expect(toks).toContain("अत्र");

    const res = reconstructCompositionalShlokaMeaning({
      kaanda: 6,
      sarga: 92,
      shloka: 22,
      coordinate: "6.92.22",
      sourceSanskrit: text,
    });
    expect(res.proposition.subject.sanskrit).not.toBe("ऽत्र");
  });

  it("never assigns genitive तव as karta in 7.63.3 and preserves negation gate on 2.53.31", () => {
    const text7633 = loadShloka("7_uttarakanda.json", 63, 3);
    const res7633 = reconstructCompositionalShlokaMeaning({
      kaanda: 7,
      sarga: 63,
      shloka: 3,
      coordinate: "7.63.3",
      sourceSanskrit: text7633,
    });
    expect(res7633.dependencyAnalysis.edges.some((e) => e.relation === "karta" && e.dependent === "तव")).toBe(false);

    const text25331 = loadShloka("2_ayodhyakanda.json", 53, 31);
    const res25331 = reconstructCompositionalShlokaMeaning({
      kaanda: 2,
      sarga: 53,
      shloka: 31,
      coordinate: "2.53.31",
      sourceSanskrit: text25331,
    });
    // Negation is dropped in realization, so strict gate must NOT mark it COMPLETE_SUPPORTED
    expect(res25331.englishStatus).not.toBe("COMPLETE_SUPPORTED");
  });

  it("infers regular Subanta declensions with grammatical_inference provenance", () => {
    const inf = inferSubantaFromStem("धर्मस्य");
    expect(inf).not.toBeNull();
    expect(inf?.vibhakti).toBe(6);
    expect(inf?.provenance).toBe("grammatical_inference");
    expect(inf?.enMeaning).toBe("of righteousness");
  });

  it("verifies Mission 12 gold schema and 30-shloka blind benchmark honesty", () => {
    const schemaPath = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission12-gold-annotation-schema.json"
    );
    const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8")) as { required: string[] };
    expect(schema.required).toContain("humanVerified");
    expect(schema.required).toContain("dependencyRelationships");

    const blindPath = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission12-30-unseen-benchmark.json"
    );
    const blind = JSON.parse(fs.readFileSync(blindPath, "utf8")) as {
      humanVerified: boolean;
      summary: { total: number; independentlyVerifiedWordAccuracy: string; englishStatusCounts: { COMPLETE_SUPPORTED: number } };
      results: Array<{ humanVerified: boolean }>;
    };
    expect(blind.humanVerified).toBe(false);
    expect(blind.summary.total).toBe(30);
    expect(blind.summary.independentlyVerifiedWordAccuracy).toBe("NOT MEASURED");
    expect(blind.summary.englishStatusCounts.COMPLETE_SUPPORTED).toBe(0);
    expect(blind.results.every((r) => r.humanVerified === false)).toBe(true);
  });
});
