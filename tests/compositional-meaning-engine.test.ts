import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { reconstructCompositionalShlokaMeaning } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";

const ROOT = process.cwd();

describe("Compositional Shloka Semantic Meaning Engine", () => {
  it("reconstructs 1.1.1 proposition into natural Telugu and English independently while reporting unresolved words honestly", () => {
    const res = reconstructCompositionalShlokaMeaning({
      kaanda: 1,
      sarga: 1,
      shloka: 1,
      coordinate: "1.1.1",
      sourceSanskrit: "तपस्स्वाध्याय निरतं तपस्वी वाग्विदां वरम् ।नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुंगवम् ॥१-१-१॥",
    });

    expect(res.proposition.subject.sanskrit).toBeTruthy();
    expect(res.proposition.predicate.sanskrit).toBe("परिपप्रच्छ");
    expect(res.englishMeaning).toContain("Valmiki");
    expect(res.englishMeaning).toContain("Narada");
    expect(res.teluguMeaning).toContain("వాల్మీకి");
    expect(res.teluguMeaning).toContain("నారద");
    expect(res.humanVerified).toBe(false);
    expect(res.internalStatus).not.toBe("COMPLETE_VERIFIED");
  });

  it("scopes negation to the negated verb in 2.19.1 instead of corrupting the main finite verb", () => {
    const res = reconstructCompositionalShlokaMeaning({
      kaanda: 2,
      sarga: 19,
      shloka: 1,
      coordinate: "2.19.1",
      sourceSanskrit: "तत् अप्रियम् अमित्रघ्नः वचनम् मरण उपमम् ।श्रुत्वा न विव्यथे रामः कैकेयीम् च इदम् अब्रवीत् ॥२-१९-१॥",
    });

    expect(res.englishMeaning).not.toContain("does not said");
    expect(res.englishMeaning).toContain("Rama said");
    expect(res.teluguMeaning).toContain("శ్రీరాముడు");
  });

  it("abstains honestly on unknown words without fabricating translations", () => {
    const res = reconstructCompositionalShlokaMeaning({
      kaanda: 5,
      sarga: 1,
      shloka: 999,
      coordinate: "5.1.999",
      sourceSanskrit: "क्झ्त्प त्प्क्झ्",
    });

    expect(res.englishStatus).toBe("INSUFFICIENT_EVIDENCE");
    expect(res.teluguStatus).toBe("INSUFFICIENT_EVIDENCE");
    expect(res.unresolvedWords).toEqual(["क्झ्त्प", "त्प्क्झ्"]);
    expect(res.unresolvedNote).toContain("Unresolved Sanskrit words");
  });

  it("verifies critical-meaning-audit.json covers 21 shlokas across all 7 Kandas with unchanged SHA-256 hashes", () => {
    const p = path.join(ROOT, "reports", "critical-compositional-meaning-audit", "critical-meaning-audit.json");
    expect(fs.existsSync(p)).toBe(true);
    const report = JSON.parse(fs.readFileSync(p, "utf-8"));
    expect(report.samples21Count).toBe(21);
    expect(new Set(report.samples21.map((s: any) => s.kandaName)).size).toBe(7);
    expect(report.originalKandaSha256Verified).toBe(true);
  });
});
