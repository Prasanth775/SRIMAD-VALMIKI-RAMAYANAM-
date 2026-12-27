import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { reconstructCompositionalShlokaMeaning } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";
import { buildDependencyAnalysis } from "../lib/offline-telugu-semantic-engine/dependency-analyzer";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";

function loadShlokaText(file: string, sarg: number, shloka: number): { kaanda: string; text: string } {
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

describe("Mission 10 — Deep Sanskrit Dependency & Kāraka Understanding", () => {
  it("builds dependency edges and root predicate for Bala Kanda 1.1.16", () => {
    const s = loadShlokaText("1_balakanda.json", 1, 16);
    const tokens = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(s.text));
    const roles = assignSyntacticRoles(tokens);
    const dep = buildDependencyAnalysis(tokens, roles);

    expect(dep.rootPredicate).toBe("अभिगतः");
    expect(dep.edges.some((e) => e.relation === "root" && e.dependent === "अभिगतः")).toBe(true);
    expect(dep.edges.some((e) => e.relation === "karana" && e.dependent === "सद्भिः")).toBe(true);
    expect(dep.edges.some((e) => e.relation === "temporal_modifier" && e.dependent === "सर्वदा")).toBe(true);
  });

  it("eliminates participle modifier duplication in Ayodhya 2.30.1 and Yuddha 6.30.1", () => {
    const s2301 = loadShlokaText("2_ayodhyakanda.json", 30, 1);
    const r2301 = reconstructCompositionalShlokaMeaning({
      kaanda: 2,
      sarga: 30,
      shloka: 1,
      coordinate: "2.30.1",
      sourceSanskrit: s2301.text,
    });
    expect(r2301.englishMeaning.toLowerCase()).not.toContain("being consoled, being consoled");

    const s6301 = loadShlokaText("6_yudhhakanda.json", 30, 1);
    const r6301 = reconstructCompositionalShlokaMeaning({
      kaanda: 6,
      sarga: 30,
      shloka: 1,
      coordinate: "6.30.1",
      sourceSanskrit: s6301.text,
    });
    expect(r6301.englishMeaning.toLowerCase()).not.toContain("encamped, encamped");
    expect(r6301.dependencyAnalysis.rootPredicate).toBe("प्रत्यवेदयन्");
    expect(r6301.dependencyAnalysis.edges.some((e) => e.relation === "sampradana")).toBe(true);
  });

  it("prevents object leakage into secondaryClauses in Ayodhya 2.12.1", () => {
    const s2121 = loadShlokaText("2_ayodhyakanda.json", 12, 1);
    const r2121 = reconstructCompositionalShlokaMeaning({
      kaanda: 2,
      sarga: 12,
      shloka: 1,
      coordinate: "2.12.1",
      sourceSanskrit: s2121.text,
    });
    for (const sc of r2121.proposition.secondaryClauses) {
      expect(sc.objectEn).toBeNull();
      expect(sc.objectTe).toBeNull();
    }
    expect(r2121.englishStatus).not.toBe("COMPLETE_SUPPORTED");
  });

  it("keeps 20 unseen benchmark records honest and never marks them humanVerified", () => {
    const benchPath = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission10-twenty-unseen-benchmark.json"
    );
    const bench = JSON.parse(fs.readFileSync(benchPath, "utf8")) as {
      humanVerified: boolean;
      summary: { total: number; withRootPredicate: number };
      results: Array<{ humanVerified: boolean; dependencyEdgeCount: number }>;
    };
    expect(bench.humanVerified).toBe(false);
    expect(bench.summary.total).toBe(20);
    expect(bench.summary.withRootPredicate).toBeGreaterThanOrEqual(15);
    expect(bench.results.every((r) => r.humanVerified === false)).toBe(true);
  });
});
