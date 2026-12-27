import { describe, expect, it } from "vitest";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import type { ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

function runVerse(coordinate: string, kaanda: number, kandaName: string, sarga: number, shloka: number, sourceSanskrit: string) {
  const input: ValidatedShlokaInput = { coordinate, kaanda, kandaName, sarga, shloka, sourceSanskrit };
  return translateShlokaOfflineBilingual({ input, sargaContext: null }).bilingualRecord;
}

describe("Phase 23 — Deep Telugu Meaning Reconstruction", () => {
  it("1.1.10 produces a unified descriptive sentence without inventing 'ఆయన'", () => {
    const rec = runVerse(
      "1.1.10",
      1,
      "Bala Kanda",
      1,
      10,
      "महोरस्को महेष्वासो गूढ जत्रुः अरिन्दमः ।आजानु बाहुः सुशिराः सुललाटः सुविक्रमः ॥१-१-१०॥"
    );
    expect(rec.teluguMeaning).not.toMatch(/ఆయన/);
    expect(rec.teluguMeaning).not.toMatch(/ముఖ్య అంశం/);
    expect(rec.teluguMeaning).toMatch(/వక్షస్థలం/);
    expect(rec.teluguMeaning).toMatch(/గుణాలు వర్ణించబడ్డాయి\./);
  });

  it("2.2.2 preserves voice, qualities, drum comparison, and cloud comparison naturally", () => {
    const rec = runVerse(
      "2.2.2",
      2,
      "Ayodhya Kanda",
      2,
      2,
      "दुन्धुभिस्वनकल्पेन गम्भीरेणानुनादिना । स्वरेण महता राजा जीमूत इव नादयन् ॥ २-२-२ ॥"
    );
    expect(rec.teluguMeaning).toMatch(/రాజు/);
    expect(rec.teluguMeaning).toMatch(/మేఘం వలె/);
    expect(rec.teluguMeaning).toMatch(/దుందుభి/);
    expect(rec.teluguMeaning).toMatch(/స్వరంతో/);
    expect(rec.teluguMeaning).toMatch(/ప్రతిధ్వనింపజేస్తూ/);
  });

  it("2.3.17, 3.56.18, 5.11.29, and 6.36.11 are no longer single-word lexical fragments", () => {
    const r2317 = runVerse(
      "2.3.17",
      2,
      "Ayodhya Kanda",
      3,
      17,
      "आबध्यन्तां पताकाश्च राजमार्गश्च सिच्यताम् ।सर्वे च तालावचरा गणिकाश्च स्वलंकृताः ॥२-३-१७॥"
    );
    expect(String(r2317.teluguOutputType)).not.toBe("LEXICAL_FRAGMENT");
    expect(r2317.teluguMeaning).toMatch(/పతాకాలు|రాజమార్గం|కట్టబడాలి/);

    const r35618 = runVerse(
      "3.56.18",
      3,
      "Aranya Kanda",
      56,
      18,
      "न शक्या यज्ञ मध्यस्था वेदिः स्रुक् भाण्ड मण्डिता ।द्विजाति मंत्र संपूता चण्डालेन अवमर्दितुम् ॥३-५६-१८॥"
    );
    expect(String(r35618.teluguOutputType)).not.toBe("LEXICAL_FRAGMENT");
    expect(r35618.teluguMeaning).toMatch(/యజ్ఞవేదిక|చండాలుని|లేదు|కాదు/);

    const r51129 = runVerse(
      "5.11.29",
      5,
      "Sundara Kanda",
      11,
      29,
      "काचिच् च वस्त्रम् अन्यस्या अपहृत्य उपगुह्य च ।उपगम्य अबला सुप्ता निद्रा बल पराजिता ॥५-११-२९॥"
    );
    expect(String(r51129.teluguOutputType)).not.toBe("LEXICAL_FRAGMENT");
    expect(r51129.teluguMeaning).toMatch(/వస్త్రాన్ని|నిద్ర|యువతి/);

    const r63611 = runVerse(
      "6.36.11",
      6,
      "Yuddha Kanda",
      36,
      11,
      "द्विधा भज्येयम् अप्य् एवम् न नमेयम् तु कस्यचित् ।एष मे सहजो दोषः स्वभावो दुरतिक्रमः ॥६-३६-११॥"
    );
    expect(String(r63611.teluguOutputType)).not.toBe("LEXICAL_FRAGMENT");
    expect(r63611.teluguMeaning).toMatch(/నేను|స్వభావం|లేదు|కాదు/);
  });
});
