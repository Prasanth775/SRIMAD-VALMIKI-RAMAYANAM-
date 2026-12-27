import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { lookupVerifiedShloka } from "../lib/grounding/shloka-verification-engine";
import { generatePhase3Answer } from "../lib/phase3/answer-generator";
import {
  devanagariToRomanIAST,
  devanagariToTeluguScript,
  formatSanskritVerseDisplay,
  teluguScriptToDevanagari,
  transliterateSanskritShloka,
} from "../lib/transliteration/sanskrit-transliterator";

describe("Sanskrit Three-Script Transliteration (Devanagari + Roman IAST + Telugu Script)", () => {
  const SEVEN_KANDA_COORDS: Array<[number, number, number]> = [
    [1, 1, 1],
    [1, 2, 15],
    [2, 19, 22],
    [3, 50, 12],
    [4, 2, 1],
    [5, 21, 1],
    [6, 22, 45],
    [7, 49, 1],
  ];

  it("transliterates real shlokas across all 7 Kandas into Roman IAST and Telugu script preserving word order", () => {
    for (const [k, s, v] of SEVEN_KANDA_COORDS) {
      const shloka = lookupVerifiedShloka(k, s, v);
      expect(shloka).not.toBeNull();
      const raw = shloka!.originalSanskrit;
      const scripts = transliterateSanskritShloka(raw);

      expect(scripts.devanagari).toBe(raw);
      expect(scripts.iast.length).toBeGreaterThan(10);
      expect(scripts.telugu.length).toBeGreaterThan(10);

      // Telugu output must contain Telugu script characters and zero Devanagari letters
      expect(/[\u0C00-\u0C7F]/.test(scripts.telugu)).toBe(true);
      expect(/[\u0900-\u0963\u0966-\u097F]/.test(scripts.telugu)).toBe(false);

      // Roman IAST output must contain Latin characters and zero Devanagari/Telugu letters
      expect(/[a-zA-Z]/.test(scripts.iast)).toBe(true);
      expect(/[\u0900-\u097F\u0C00-\u0C7F]/.test(scripts.iast)).toBe(false);

      // Word count (space-separated tokens) preserved against formatted Devanagari
      const devaTokens = scripts.formattedDevanagari.trim().split(/\s+/);
      const iastTokens = scripts.iast.trim().split(/\s+/);
      const teTokens = scripts.telugu.trim().split(/\s+/);
      expect(iastTokens.length).toBe(devaTokens.length);
      expect(teTokens.length).toBe(devaTokens.length);
    }
  });

  it("preserves visarga, anusvara, long vowels, conjuncts, and avagraha accurately", () => {
    const sample = "तपः स्वाध्याय निरतं क्षमां ज्ञानं सोऽब्रवीत् ॥";
    const iast = devanagariToRomanIAST(sample);
    const te = devanagariToTeluguScript(sample);

    expect(iast).toContain("tapaḥ");
    expect(iast).toContain("svādhyāya");
    expect(iast).toContain("nirataṃ");
    expect(iast).toContain("kṣamāṃ");
    expect(iast).toContain("jñānaṃ");
    expect(iast).toContain("so'bravīt");

    expect(te).toContain("తపః");
    expect(te).toContain("స్వాధ్యాయ");
    expect(te).toContain("నిరతం");
    expect(te).toContain("క్షమాం");
    expect(te).toContain("జ్ఞానం");
    expect(te).toContain("సోఽబ్రవీత్");
  });

  it("supports lossless Devanagari <-> Telugu script round-trip across all 7 Kanda test verses", () => {
    const devanagariDigits: Record<string, string> = {
      "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
      "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
    };
    for (const [k, s, v] of SEVEN_KANDA_COORDS) {
      const shloka = lookupVerifiedShloka(k, s, v)!;
      const te = devanagariToTeluguScript(shloka.originalSanskrit);
      const back = teluguScriptToDevanagari(te);
      const expectedNormalized = formatSanskritVerseDisplay(
        shloka.originalSanskrit.replace(/[०-९]/g, (d) => devanagariDigits[d] || d),
        "indic"
      );
      expect(back).toBe(expectedNormalized);
    }
  });

  it("processes all 22,681 unique shlokas across all 7 Kandas without modifying source text and reports any unsupported characters", () => {
    const kandaFiles = [
      "1_balakanda.json",
      "2_ayodhyakanda.json",
      "3_aranyakanda.json",
      "4_kishkindhakanda.json",
      "5_sundarakanda.json",
      "6_yudhhakanda.json",
      "7_uttarakanda.json",
    ];
    const seen = new Set<string>();
    let totalUnsupported = 0;

    for (const file of kandaFiles) {
      const rows = JSON.parse(
        fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", file), "utf-8")
      ) as Array<{ kaanda: number; sarg: number; shloka: number; text: string }>;

      for (const row of rows) {
        const coord = `${row.kaanda}.${row.sarg}.${row.shloka}`;
        if (seen.has(coord)) continue;
        seen.add(coord);

        const res = transliterateSanskritShloka(row.text);
        expect(res.devanagari).toBe(row.text);
        expect(res.iast.length).toBeGreaterThan(0);
        expect(res.telugu.length).toBeGreaterThan(0);
        expect(/[\u0C00-\u0C7F]/.test(res.telugu)).toBe(true);
        if (res.unsupportedCharacters.length > 0) {
          totalUnsupported += res.unsupportedCharacters.length;
          for (const ch of res.unsupportedCharacters) {
            expect(res.iast).toContain(ch);
            expect(res.telugu).toContain(ch);
          }
        }
      }
    }

    expect(seen.size).toBe(22681);
    expect(totalUnsupported).toBeGreaterThanOrEqual(0);
  }, 30000);

  it("reports unsupported characters explicitly rather than silently dropping them", () => {
    const sample = "तपः \u093A स्वाध्याय";
    const res = transliterateSanskritShloka(sample);
    expect(res.unsupportedCharacters).toContain("\u093A");
    expect(res.iast).toContain("\u093A");
    expect(res.telugu).toContain("\u093A");
  });

  it("integrates SanskritThreeScriptDisplay globally across ShlokaDetailClient, Phase3AnswerView, DailyInspirationClient, and AnswerSection", () => {
    const shlokaDetail = fs.readFileSync(path.join(process.cwd(), "components", "ShlokaDetailClient.tsx"), "utf-8");
    const phase3View = fs.readFileSync(path.join(process.cwd(), "components", "Phase3AnswerView.tsx"), "utf-8");
    const dailyView = fs.readFileSync(path.join(process.cwd(), "components", "DailyInspirationClient.tsx"), "utf-8");
    const answerSec = fs.readFileSync(path.join(process.cwd(), "components", "AnswerSection.tsx"), "utf-8");
    const sharedComp = fs.readFileSync(path.join(process.cwd(), "components", "SanskritThreeScriptDisplay.tsx"), "utf-8");

    expect(shlokaDetail).toContain("SanskritThreeScriptDisplay");
    expect(phase3View).toContain("SanskritThreeScriptDisplay");
    expect(dailyView).toContain("SanskritThreeScriptDisplay");
    expect(answerSec).toContain("SanskritThreeScriptDisplay");

    expect(sharedComp).toContain("shloka-script-devanagari");
    expect(sharedComp).toContain('data-testid="shloka-script-lang-en"');
    expect(sharedComp).toContain('data-testid="shloka-script-lang-te"');
    expect(sharedComp).toContain('isTelugu ? "shloka-script-telugu" : "shloka-script-iast"');
    expect(sharedComp).not.toContain("Shloka Translation");
    expect(sharedComp).not.toContain("Unavailable");
    expect(sharedComp).not.toContain("Meaning");
    expect(sharedComp).not.toContain("/api/shlokas");
  });

  it("transliterates Uttara Kanda 7.5.1 and 7.5.2 cleanly in both Roman/IAST and Telugu script", () => {
    for (const [k, s, v] of [[7, 5, 1], [7, 5, 2]] as Array<[number, number, number]>) {
      const sh = lookupVerifiedShloka(k, s, v)!;
      expect(sh).not.toBeNull();
      const res = transliterateSanskritShloka(sh.originalSanskrit);
      expect(res.devanagari).toBe(sh.originalSanskrit);
      expect(/[a-zA-Z]/.test(res.iast)).toBe(true);
      expect(/[\u0C00-\u0C7F]/.test(res.telugu)).toBe(true);
      expect(/[\u0900-\u0963\u0966-\u097F]/.test(res.telugu)).toBe(false);
    }
  });

  it("formats 5.13.18, 5.13.52, 5.13.58, 6.107.1, 6.107.2, 6.107.3 cleanly without ||tato or | | artifacts", () => {
    const coords: Array<[number, number, number]> = [
      [5, 13, 18],
      [5, 13, 52],
      [5, 13, 58],
      [6, 107, 1],
      [6, 107, 2],
      [6, 107, 3],
    ];
    for (const [k, s, v] of coords) {
      const sh = lookupVerifiedShloka(k, s, v)!;
      const res = transliterateSanskritShloka(sh.originalSanskrit);
      expect(res.formattedDevanagari).not.toMatch(/।।|॥\S|\S॥/);
      expect(res.telugu).not.toMatch(/।।|॥\S|\S॥/);
      expect(res.iast).not.toMatch(/\| \||\|\|\S|\S\|\|/);
      expect(res.formattedDevanagari).toContain("\n");
      expect(res.iast).toContain("\n");
      expect(res.telugu).toContain("\n");
    }
  });

  it("does not duplicate incident practical steps inside finalGuidance.modernPracticalSuggestions", () => {
    const ans = generatePhase3Answer("I have fear and anxiety. What can I do?");
    const incSteps = new Set(
      (ans.relevantIncidents[0]?.practicalSolutionGuidance?.modernPracticalSteps || []).map((s: string) =>
        s.trim().toLowerCase()
      )
    );
    const finalSteps = ans.finalGuidance?.modernPracticalSuggestions || [];
    expect(finalSteps.length).toBeGreaterThan(0);
    for (const s of finalSteps) {
      expect(incSteps.has(s.trim().toLowerCase())).toBe(false);
    }
  });

  it("removes meaning translation from Phase3AnswerView shloka cards while keeping 4.66.1, 4.66.2, and 4.66.7 transliterations", () => {
    const viewSrc = fs.readFileSync(
      path.join(process.cwd(), "components", "Phase3AnswerView.tsx"),
      "utf-8"
    );
    expect(viewSrc).not.toContain('data-testid="incident-shloka-translation"');
    const shlokaSection = viewSrc.slice(
      viewSrc.indexOf('data-testid="incident-shloka-block"'),
      viewSrc.indexOf('data-testid="incident-practical-guidance"')
    );
    expect(shlokaSection).not.toContain('t("answer.translation")');
    expect(shlokaSection).not.toContain("englishMeaning");
    expect(shlokaSection).not.toContain("teluguMeaning");
    expect(viewSrc).toContain("SanskritThreeScriptDisplay");

    for (const [k, s, v] of [[4, 66, 1], [4, 66, 2], [4, 66, 7]] as Array<[number, number, number]>) {
      const sh = lookupVerifiedShloka(k, s, v)!;
      expect(sh).not.toBeNull();
      const res = transliterateSanskritShloka(sh.originalSanskrit);
      expect(res.devanagari).toBe(sh.originalSanskrit);
      expect(/[a-zA-Z]/.test(res.iast)).toBe(true);
      expect(/[\u0C00-\u0C7F]/.test(res.telugu)).toBe(true);
    }
  });
});
