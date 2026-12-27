import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  analyzeEnglishExplanation,
  convertEnglishExplanationMultiPass,
  normalizeEnglishKey,
} from "@/lib/corpus/mission40-en-to-te-engine";

describe("Mission 40 — Advanced English-to-Telugu Meaning Conversion Engine", () => {
  it("analyzes English explanations for propositions, negation, pronouns, comparisons, and characters", () => {
    const a = analyzeEnglishExplanation(
      "People have heard his name as Rama, who was born in the race of king Ikshvaku, not lacking prowess."
    );
    expect(a.characters).toContain("Rama");
    expect(a.characters).toContain("Ikshvaku");
    expect(a.hasNegation).toBe(true);
    expect(a.pronouns).toContain("his");
    expect(a.propositions.length).toBeGreaterThanOrEqual(2);
  });

  it("converts exact/high-similarity aligned English explanations and refuses to fabricate unseen prose", () => {
    const exactMap = new Map([
      [
        normalizeEnglishKey("People have heard his name as Rama."),
        { te: "రాముడు అనే పేరు ప్రజలందరికీ సుపరిచితం.", provenance: "pilot#1.1.8", isExact: true },
      ],
    ]);

    const hit = convertEnglishExplanationMultiPass({
      coordinate: "1.1.8",
      englishExplanation: "People have heard his name as Rama.",
      exactParallelMap: exactMap,
      kbEntries: [],
    });
    expect(hit.status).toBe("EXACT_MEANING");
    expect(hit.teluguMeaning).toContain("రాముడు");
    expect(hit.humanVerified).toBe(false);

    const miss = convertEnglishExplanationMultiPass({
      coordinate: "1.2.1",
      englishExplanation: "Completely unseen English prose with no local aligned Telugu example.",
      exactParallelMap: exactMap,
      kbEntries: [],
    });
    expect(miss.status).toBe("UNAVAILABLE");
    expect(miss.teluguMeaning).toBeNull();
  });

  it("generates all required Mission 40 audit, KB, quality, benchmark, and coverage reports", () => {
    const reportsDir = path.join(process.cwd(), "reports", "semantic-learning");
    for (const file of [
      "mission40-english-audit.json",
      "mission40-bilingual-knowledge-base.json",
      "mission40-phrase-patterns.json",
      "mission40-conversion-quality.json",
      "mission40-benchmark.json",
      "mission40-coverage-report.json",
    ]) {
      expect(fs.existsSync(path.join(reportsDir, file))).toBe(true);
    }

    const audit = JSON.parse(
      fs.readFileSync(path.join(reportsDir, "mission40-english-audit.json"), "utf8")
    );
    expect(audit.totalRecordsAudited).toBe(23291);
    expect(audit.allHaveEnglishExplanation).toBe(true);

    const bench = JSON.parse(
      fs.readFileSync(path.join(reportsDir, "mission40-benchmark.json"), "utf8")
    );
    expect(bench.sampledTotal).toBe(700);
    expect(bench.falsePositives).toBe(0);
  });
});
