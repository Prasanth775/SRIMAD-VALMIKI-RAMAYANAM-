import { describe, expect, it } from "vitest";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import type { ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

describe("Phase 22 — Complete Valmiki Ramayana Tatparyam Reconstruction", () => {
  it("reconstructs 1.1.10 completely instead of 'ముఖ్య అంశం: సుపరాక్రమము కలవాడు.'", () => {
    const input: ValidatedShlokaInput = {
      kaanda: 1,
      kandaName: "Bala Kanda",
      sarga: 1,
      shloka: 10,
      coordinate: "1.1.10",
      sourceSanskrit: "महोरस्को महेष्वासो गूढ जत्रुः अरिन्दमः ।आजानु बाहुः सुशिराः सुललाटः सुविक्रमः ॥१-१-१०॥",
    };
    const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });

    expect(bilingualRecord.teluguMeaning).not.toMatch(/ముఖ్య అంశం/);
    expect(bilingualRecord.teluguMeaning).not.toBe("సుపరాక్రమము కలవాడు.");
    expect(bilingualRecord.teluguMeaning).toMatch(/వక్షస్థలం|ధనుస్సు|బాహువులు|పరాక్రమ/);
    expect(bilingualRecord.uncertainWords).toEqual([]);
  });

  it("never emits robotic 'ముఖ్య అంశం:' or 'ముఖ్య క్రియ:' prefixes on sparse verses", () => {
    const input: ValidatedShlokaInput = {
      kaanda: 1,
      kandaName: "Bala Kanda",
      sarga: 1,
      shloka: 99,
      coordinate: "1.1.99",
      sourceSanskrit: "सुविक्रमः अज्ञातपदम् ॥१-१-९९॥",
    };
    const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
    expect(bilingualRecord.teluguMeaning).not.toMatch(/ముఖ్య అంశం:/);
    expect(bilingualRecord.teluguMeaning).not.toMatch(/ముఖ్య క్రియ:/);
  });
});
