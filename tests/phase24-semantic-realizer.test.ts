import { describe, expect, it } from "vitest";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import type { ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

function runVerse(coordinate: string, kaanda: number, kandaName: string, sarga: number, shloka: number, sourceSanskrit: string) {
  const input: ValidatedShlokaInput = { coordinate, kaanda, kandaName, sarga, shloka, sourceSanskrit };
  return translateShlokaOfflineBilingual({ input, sargaContext: null }).bilingualRecord;
}

describe("Phase 24 — Real Telugu Semantic Realizer & Naturalness", () => {
  it("never produces invalid 'నాను'/'మాను'/'నీను'/'మీను' pronoun suffixes (1.11.1)", () => {
    const rec = runVerse(
      "1.11.1",
      1,
      "Bala Kanda",
      11,
      1,
      "भूय एव हि राजेन्द्र शृणु मे वचनम् हितम् ।यथा स देवप्रवरः कथयामास बुद्धिमान् ॥१-११-१॥"
    );
    expect(rec.teluguMeaning).not.toMatch(/(నాను|మాను|నీను|మీను|యొక్కను)/);
  });

  it("deduplicates punctuation-adjacent repeated adjectives in 1.1.10 and 1.1.11", () => {
    const r1110 = runVerse(
      "1.1.10",
      1,
      "Bala Kanda",
      1,
      10,
      "महोरस्को महेष्वासो गूढ जत्रुः अरिन्दमः ।आजानु बाहुः सुशिराः सुललाटः सुविक्रमः ॥१-१-१०॥"
    );
    expect(r1110.teluguMeaning).not.toMatch(/దృఢమైన,?\s+దృఢమైన/);

    const r1111 = runVerse(
      "1.1.11",
      1,
      "Bala Kanda",
      1,
      11,
      "समः सम विभक्त अंगः स्निग्ध वर्णः प्रतापवान् ।पीन वक्षा विशालाक्षो लक्ष्मीवान् शुभ लक्षणः ॥१-१-११॥"
    );
    expect(r1111.teluguMeaning).not.toMatch(/సమానమైన,?\s+సమానమైన/);
  });
});
