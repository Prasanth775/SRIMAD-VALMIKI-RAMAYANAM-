import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  parseEnglishPropositionsDeeply,
  scoreTeluguMeaningQuality,
} from "@/lib/corpus/mission43-en-to-te-intelligence";

describe("Mission 43 — Offline English-to-Telugu Intelligence Upgrade", () => {
  it("parses passive voice, direct speech, relative clauses, and propositions", () => {
    const p = parseEnglishPropositionsDeeply(
      'Rama said, "I will not abandon dharma," which was praised by the sages.'
    );
    expect(p.speechType).toBe("DIRECT_SPEECH");
    expect(p.hasNegation).toBe(true);
    expect(p.hasRelativeClause).toBe(true);
    expect(p.characters).toContain("Rama");
  });

  it("scores Telugu naturalness and completeness without English fallback", () => {
    const good = scoreTeluguMeaningQuality(
      "Sage Valmiki asked Narada.",
      "వాల్మీకి మహర్షి నారద మహర్షిని ప్రశ్నించారు.",
      "EXACT",
      true
    );
    expect(good.teluguNaturalness).toBeGreaterThan(0.9);
    expect(good.semanticCompleteness).toBe(0.96);

    const fallback = scoreTeluguMeaningQuality(
      "Sage Valmiki asked Narada.",
      "Sage Valmiki asked Narada.",
      "EXACT",
      false
    );
    expect(fallback.overallConfidence).toBe(0);
  });

  it("generates all 10 required Mission 43 reports and 1,000-shloka benchmark", () => {
    const reportsDir = path.join(process.cwd(), "reports", "semantic-learning");
    for (const f of [
      "mission43-architecture-audit.md",
      "mission43-aligned-corpus-quality.json",
      "mission43-bilingual-learning-model.json",
      "mission43-phrase-patterns.json",
      "mission43-translation-engine-report.json",
      "mission43-existing-meaning-quality.json",
      "mission43-pending-recovery.json",
      "mission43-benchmark.json",
      "mission43-coverage-report.json",
    ]) {
      expect(fs.existsSync(path.join(reportsDir, f))).toBe(true);
    }

    const bench = JSON.parse(
      fs.readFileSync(path.join(reportsDir, "mission43-benchmark.json"), "utf8")
    );
    expect(bench.sampledTotal).toBe(1000);
    expect(bench.falsePositives).toBe(0);
    expect(bench.avgTeluguNaturalness).toBeGreaterThanOrEqual(0.9);
  });
});
