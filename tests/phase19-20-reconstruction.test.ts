import { describe, expect, it } from "vitest";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import type { ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

describe("Phase 19 & 20 — Sentence-Level Reconstruction, Compounds & Participles", () => {
  it("reconstructs 2.2.2 completely with instrumental modifiers, simile, and participial predicate", () => {
    const input: ValidatedShlokaInput = {
      kaanda: 2,
      kandaName: "Ayodhya Kanda",
      sarga: 2,
      shloka: 2,
      coordinate: "2.2.2",
      sourceSanskrit: "दुन्धुभिस्वनकल्पेन गम्भीरेणानुनादिना । स्वरेण महता राजा जीमूत इव नादयन् ॥ २-२-२ ॥",
    };
    const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });

    expect(bilingualRecord.uncertainWords).toEqual([]);
    expect(bilingualRecord.englishMeaning).not.toMatch(/forest/i);
    expect(bilingualRecord.teluguMeaning).not.toMatch(/అడవి/);

    expect(bilingualRecord.englishMeaning).toMatch(/king/i);
    expect(bilingualRecord.englishMeaning).toMatch(/voice/i);
    expect(bilingualRecord.englishMeaning).toMatch(/resounding/i);
    expect(bilingualRecord.englishMeaning).toMatch(/rain cloud/i);
    expect(bilingualRecord.englishMeaning).toMatch(/war drum/i);

    expect(bilingualRecord.teluguMeaning).toMatch(/రాజు/);
    expect(bilingualRecord.teluguMeaning).toMatch(/స్వరంతో/);
    expect(bilingualRecord.teluguMeaning).toMatch(/ప్రతిధ్వనింపజేస్తూ/);
    expect(bilingualRecord.teluguMeaning).toMatch(/మేఘం వలె/);
    expect(bilingualRecord.teluguMeaning).toMatch(/దుందుభి/);
  });

  it("resolves Phase 19 high-frequency epic tokens (एवमुक्तः, परिष्वज्य, ब्रूहि, वर्षाणि)", () => {
    const input: ValidatedShlokaInput = {
      kaanda: 1,
      kandaName: "Bala Kanda",
      sarga: 1,
      shloka: 1,
      coordinate: "1.1.1",
      sourceSanskrit: "एवमुक्तः परिष्वज्य ब्रूहि वर्षाणि ॥ १-१-१ ॥",
    };
    const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
    expect(bilingualRecord.uncertainWords).toEqual([]);
    expect(bilingualRecord.supportingTokens?.length).toBe(4);
  });
});
