import { describe, expect, it } from "vitest";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import type { ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

function makeInput(coordinate: string, kaanda: number, kandaName: string, sarga: number, shloka: number, sourceSanskrit: string): ValidatedShlokaInput {
  return { coordinate, kaanda, kandaName, sarga, shloka, sourceSanskrit };
}

describe("Phase 18 — Semantic Understanding & Phase 17 Regression Fixes", () => {
  it("detects sandhi-fused negation tokens नाहं, नात्र, नापि, नच", () => {
    for (const tok of ["नाहं", "नात्र", "नापि", "नच"]) {
      const input = makeInput("1.1.1", 1, "Bala Kanda", 1, 1, `${tok} ॥१-१-१॥`);
      const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
      expect(bilingualRecord.grammarEvidence).toContain("negation:true");
    }
  });

  it("recovers 1st-person subject for -आमि future verbs (1.21.3)", () => {
    const input = makeInput(
      "1.21.3",
      1,
      "Bala Kanda",
      21,
      3,
      "यद् इदम् ते क्षमम् राजन् गमिष्यामि यथा आगतम् ।मिथ्या प्रतिज्ञः काकुत्स्थ सुखी भव सु हृद् वृतः ॥१-२१-३॥"
    );
    const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
    expect(/\bI\b/i.test(bilingualRecord.englishMeaning)).toBe(true);
    expect(/నేను/.test(bilingualRecord.teluguMeaning)).toBe(true);
  });

  it("uses grammatical future negation ('will not' instead of 'did not will') and preserves 1st-person (2.12.35)", () => {
    const input = makeInput(
      "2.12.35",
      2,
      "Ayodhya Kanda",
      12,
      35,
      "पृथिव्याम् सागरान्तायाम् यत्किञ्चैदधिगम्यते ।तत्सर्वम् तव दास्यामि मा च त्वाम् मन्युराविशेत् ॥२-१२-३५॥"
    );
    const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
    expect(bilingualRecord.englishMeaning).not.toMatch(/did not will/i);
    expect(/\bI\b/i.test(bilingualRecord.englishMeaning)).toBe(true);
  });

  it("eliminates repeated consecutive trailing Telugu verbs (2.19.14)", () => {
    const input = makeInput(
      "2.19.14",
      2,
      "Ayodhya Kanda",
      19,
      14,
      "तव तु अहम् क्षमम् मन्ये न उत्सुकस्य विलम्बनम् ।राम तस्मात् इतः शीघ्रम् वनम् त्वम् गन्तुम् अर्हसि ॥२-१९-१४॥"
    );
    const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
    const words = bilingualRecord.teluguMeaning.split(/\s+/).filter(Boolean);
    for (let i = 1; i < words.length; i++) {
      expect(words[i] === words[i - 1] && words[i].length > 3).toBe(false);
    }
  });
});
