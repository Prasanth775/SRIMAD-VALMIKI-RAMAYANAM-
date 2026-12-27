import { describe, expect, it } from "vitest";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import type { ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

describe("Phase 21 — Semantic Accuracy, Natural Telugu & English Reconstruction", () => {
  it("produces natural grammatical English and Telugu for 2.2.2 without duplicate conjunctions", () => {
    const input: ValidatedShlokaInput = {
      kaanda: 2,
      kandaName: "Ayodhya Kanda",
      sarga: 2,
      shloka: 2,
      coordinate: "2.2.2",
      sourceSanskrit: "दुन्धुभिस्वनकल्पेन गम्भीरेणानुनादिना । स्वरेण महता राजा जीमूत इव नादयन् ॥ २-२-२ ॥",
    };
    const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });

    expect(bilingualRecord.englishMeaning).toMatch(/^The king was resounding like a rain cloud with a /);
    expect(bilingualRecord.englishMeaning).not.toMatch(/\band\b.*\band\b.*voice/i);
    expect(bilingualRecord.englishMeaning).toMatch(/resembling the sound of a war drum/i);

    expect(bilingualRecord.teluguMeaning).toMatch(/రాజు మేఘం వలె దుందుభి ధ్వని లాంటి/);
    expect(bilingualRecord.teluguMeaning).toMatch(/స్వరంతో ప్రతిధ్వనింపజేస్తూ ఉన్నాడు\./);
  });

  it("suppresses accidental consecutive duplicate words in English and Telugu", () => {
    const input: ValidatedShlokaInput = {
      kaanda: 2,
      kandaName: "Ayodhya Kanda",
      sarga: 19,
      shloka: 14,
      coordinate: "2.19.14",
      sourceSanskrit: "तव तु अहम् क्षमम् मन्ये न उत्सुकस्य विलम्बनम् ।राम तस्मात् इतः शीघ्रम् वनम् त्वम् गन्तुम् अर्हसि ॥२-१९-१४॥",
    };
    const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
    const teWords = bilingualRecord.teluguMeaning.split(/\s+/).filter(Boolean);
    for (let i = 1; i < teWords.length; i++) {
      expect(teWords[i] === teWords[i - 1] && teWords[i].length > 3).toBe(false);
    }
    const enWords = bilingualRecord.englishMeaning.split(/\s+/).filter(Boolean);
    for (let i = 1; i < enWords.length; i++) {
      expect(enWords[i].toLowerCase() === enWords[i - 1].toLowerCase()).toBe(false);
    }
  });
});
