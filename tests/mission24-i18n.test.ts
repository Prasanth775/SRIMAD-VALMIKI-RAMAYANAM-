import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getSargaDetail, getSevenKandasSummary } from "@/lib/corpus/kanda-explorer";
import {
  findVerifiedTeluguForUploadedShloka,
  normalizeSanskritForCorrespondence,
} from "@/lib/corpus/verified-telugu-lookup";

describe("Mission 24 — Shloka Translation i18n + Tatparya & Comments Removal", () => {
  it("matches verified Telugu translation for 1.1.1 with exact Sanskrit correspondence", () => {
    const detail = getSargaDetail(1, 1);
    expect(detail).not.toBeNull();
    const shloka1 = detail!.shlokas[0];
    expect(shloka1.shlokaNumber).toBe(1);
    expect(shloka1.sourceTranslation).toBeTruthy();
    expect(shloka1.sourceExplanation).toBeTruthy();
    expect(shloka1.teluguAvailable).toBe(true);
    expect(shloka1.teluguTranslation).toContain("వాల్మీకి");
    expect(shloka1.teluguTranslation).not.toBe(shloka1.sourceTranslation);
  });

  it("displays 'తెలుగు అర్థం అందుబాటులో లేదు' for missing Telugu content without English fallback (1.1.27)", () => {
    const detail = getSargaDetail(1, 1);
    expect(detail).not.toBeNull();
    const shloka27 = detail!.shlokas.find((s) => s.shlokaNumber === 27);
    expect(shloka27).toBeDefined();
    expect(shloka27!.sourceTranslation).toBeTruthy();
    expect(shloka27!.sourceExplanation).toBeTruthy();
    expect(shloka27!.teluguAvailable).toBe(false);
    expect(shloka27!.teluguTranslation).toBe("తెలుగు అర్థం అందుబాటులో లేదు");
    // Under Telugu selection, Telugu explanation is either matched Telugu or null (never English)
    expect(shloka27!.teluguExplanation).not.toBe(shloka27!.sourceExplanation);
  });

  it("rejects mismatched-Sanskrit coordinates even when Kanda.Sarga.Shloka numbers collide", () => {
    const mismatch = findVerifiedTeluguForUploadedShloka(
      1,
      1,
      1,
      "अन्योऽयं सर्वथा भिन्नः श्लोकः न कदाचन मेलिष्यति"
    );
    expect(mismatch).toBeNull();
  });

  it("works consistently across all 7 Kandas and both Canonical Matched and Uploaded Source records", () => {
    const kandas = getSevenKandasSummary();
    expect(kandas).toHaveLength(7);

    let sawCanonicalMatched = false;
    let sawPendingMatch = false;

    for (const k of kandas) {
      const sarga1 = getSargaDetail(k.kandaNumber, 1);
      expect(sarga1).not.toBeNull();
      expect(sarga1!.shlokas.length).toBeGreaterThan(0);
      for (const s of sarga1!.shlokas) {
        expect(s.originalSanskrit.trim().length).toBeGreaterThan(0);
        expect(s.sourceTranslation?.trim().length).toBeGreaterThan(0);
        expect(s.sourceExplanation?.trim().length).toBeGreaterThan(0);
        if (s.canonicalMatched) sawCanonicalMatched = true;
        else sawPendingMatch = true;
        if (!s.teluguAvailable) {
          expect(s.teluguTranslation).toBe("తెలుగు అర్థం అందుబాటులో లేదు");
        } else {
          expect(normalizeSanskritForCorrespondence(s.originalSanskrit).length).toBeGreaterThan(0);
        }
      }
    }

    expect(sawCanonicalMatched).toBe(true);
    expect(sawPendingMatch).toBe(true);
  });

  it("removes Tatparya and Comments from ShlokaDetailClient and includes i18n buttons in required order", () => {
    const clientPath = path.join(process.cwd(), "components", "ShlokaDetailClient.tsx");
    const src = fs.readFileSync(clientPath, "utf8");

    // Tatparya & Comments removed completely
    expect(src).not.toContain("ShlokaTatparyaSection");
    expect(src).not.toContain("shloka-source-comments-section");
    expect(src).not.toContain("తాత్పర్యం");

    // Translation is English-only; Meaning / Explanation retains English / తెలుగు buttons
    expect(src).not.toContain('data-testid="translation-lang-btn-en"');
    expect(src).not.toContain('data-testid="translation-lang-btn-te"');
    expect(src).not.toContain('తెలుగు అనువాదం (Translation)');
    expect(src).toContain('data-testid="explanation-lang-btn-en"');
    expect(src).toContain('data-testid="explanation-lang-btn-te"');
    expect(src).toContain("తెలుగు అర్థం అందుబాటులో లేదు");
    expect(src).not.toContain('data-testid="shloka-match-status-badge"');
    expect(src).not.toContain('data-testid="shloka-explanation-match-type-badge"');
    expect(src).not.toContain('data-testid="shloka-explanation-partial-note"');
    expect(src).not.toContain("Show Word Meanings & Anvaya");
    expect(src).not.toContain("పదార్థాలు & అన్వయం చూపు");
    expect(src).not.toContain('data-testid="shloka-word-meanings-anvaya-section"');

    // Verify exact layout order in JSX
    const idxSanskrit = src.indexOf('data-testid="shloka-transliteration-section"');
    const idxTranslit = src.indexOf('data-testid="shloka-source-transliteration-section"');
    const idxTranslation = src.indexOf('data-testid="shloka-source-translation-section"');
    const idxExplanation = src.indexOf('data-testid="shloka-source-explanation-section"');

    expect(idxSanskrit).toBeGreaterThan(-1);
    expect(idxTranslit).toBeGreaterThan(idxSanskrit);
    expect(idxTranslation).toBeGreaterThan(idxTranslit);
    expect(idxExplanation).toBeGreaterThan(idxTranslation);
  });
});
