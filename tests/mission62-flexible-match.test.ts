import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  buildUnifiedKnowledgeRegistry,
  synthesizeSourceGroundedTelugu,
  verifyThreeSourceMatch,
} from "../lib/corpus/mission62-flexible-match-engine";
import { analyzeEnglishLayer1 } from "../lib/corpus/mission56-universal-engine";
import { type NineEngineContext } from "../lib/corpus/mission61-nine-engines";

const ROOT = process.cwd();

describe("Mission 62 — Flexible But Source-Grounded Shloka Matching Engine", () => {
  it("rejects 4.11.76 unrelated Telugu explanation and 4.11.3 Ravana-hallucinated explanation, and recovers valid meanings", () => {
    const registry = buildUnifiedKnowledgeRegistry(ROOT);
    const ctx: NineEngineContext = {
      registry,
      exactEnMap: new Map(),
      propPool: [],
      tokenToProp: new Map(),
    };

    // 4.11.76: Reject old unrelated Telugu explanation
    const sk76 =
      "तमजय्यमधृष्यं च वानरेन्द्रममर्षणम्। विचिन्तयन्न मुञ्चामि ऋश्यमूकमहन्विमम्4.11.76।।";
    const en76 =
      "'Thinking that this indignant, invincible lord of the monkeys, cannot be overpowered, I have not stepped out of Rishyamuka.";
    const badTe76 =
      "ముహూర్తంలో నాచే మరియు వాలిని ఉద్దేశించి చూడుము. భూతలంపై ఆయనను మరియు ఒకచేత అనే అంశాలు స్పష్టమవుతున్నాయి. ఈ అంశంలో ప్రతికూలమైన లేదా నిషేధపూర్వకమైన భావం వ్యక్తమవుతోంది.";

    const verBad76 = verifyThreeSourceMatch(sk76, en76, badTe76, registry, "THEMATIC");
    expect(verBad76.classification).toBe("INVALID");
    expect(verBad76.valid).toBe(false);

    const rec76 = synthesizeSourceGroundedTelugu(sk76, en76, ctx);
    expect(rec76.verification.valid).toBe(true);
    expect(rec76.teluguExplanation).toContain("ఋష్యమూక");

    // 4.11.3: Reject Ravana hallucination and verify recovered Vali meaning
    const sk3 =
      "वालिनः पौरुषं यत्तद्यच्च वीर्यं धृतिश्च या। तन्ममैकमनाश्श्रुत्वा विधत्स्व यदनन्तरम्4.11.3।।";
    const en3 =
      "Listen with single-minded attention as I tell of Vali's manliness, valour and fortitude, and then do what should be done thereafter.";
    const badTe3 =
      "రావణుడు ఆ మాటను విని ఉన్నాడు. ఆయన యొక్క, వానరుడు మరియు మహాత్ముని యొక్క అనే వివరాలు స్పష్టమవుతున్నాయి. ఈ సందర్భంలో వాలి ప్రధానంగా ప్రస్తావించబడ్డారు. ఈ విషయాన్ని స్పష్టం చేయడానికి చక్కని ఉపమానం లేదా పోలిక ఉపయోగించబడింది. సంఘటన జరిగిన సమయం మరియు వరుస క్రమం ఇందులో సూచించబడ్డాయి.";

    const verBad3 = verifyThreeSourceMatch(sk3, en3, badTe3, registry, "THEMATIC");
    expect(verBad3.classification).toBe("INVALID");
    expect(verBad3.hallucinatedCharacters).toContain("Ravana");

    const rec3 = synthesizeSourceGroundedTelugu(sk3, en3, ctx);
    expect(rec3.verification.valid).toBe(true);
    expect(rec3.teluguExplanation).toContain("వాలి");
    expect(rec3.teluguExplanation).not.toContain("రావణ");
  });

  it("accepts valid thematic paraphrases with Telugu synonyms without being overly strict", () => {
    const registry = buildUnifiedKnowledgeRegistry(ROOT);
    const sk = "रामः वनम् अगच्छत्";
    const en = "Rama departed to the forest with courage and dharma.";
    // Uses synonyms: రాఘవుడు (for Rama), అరణ్యానికి (for forest), ప్రయాణించాడు (for departed), ధైర్యంతో మరియు ధర్మంతో
    const validParaphraseTe = "ధైర్యంతో మరియు ధర్మంతో రాఘవుడు అరణ్యానికి ప్రయాణించాడు.";

    const ver = verifyThreeSourceMatch(sk, en, validParaphraseTe, registry, "THEMATIC");
    expect(ver.valid).toBe(true);
    expect(["SEMANTIC", "THEMATIC", "STRONG_PARTIAL"]).toContain(ver.classification);
    expect(ver.hallucinatedCharacters).toEqual([]);
  });

  it("generates all required Mission 62 reports and preserves 242 human-verified records", () => {
    const required = [
      "reports/semantic-learning/mission62-quality-audit.json",
      "reports/semantic-learning/mission62-invalid-match-records.json",
      "reports/semantic-learning/mission62-before-after-report.md",
      "reports/semantic-learning/mission62-final-report.md",
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const audit = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission62-quality-audit.json"), "utf8")
    );
    expect(audit.totalAudited).toBe(23291);
    expect(audit.humanVerifiedPreserved).toBe(242);
    expect(audit.exampleChecks["4.11.3"].beforeAuditClassification).toBe("INVALID");
    expect(audit.exampleChecks["4.11.3"].afterValid).toBe(true);
    expect(audit.exampleChecks["4.11.76"].beforeAuditClassification).toBe("INVALID");
    expect(audit.exampleChecks["4.11.76"].afterValid).toBe(true);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    expect(authoring.records["4.11.3"].teluguExplanation).not.toContain("రావణ");
    expect(authoring.records["4.11.76"].teluguExplanation).not.toContain("ముహూర్తంలో");
    expect(authoring.summary.byMatchType.PENDING + authoring.totalRecords).toBe(23291);
  });
});
