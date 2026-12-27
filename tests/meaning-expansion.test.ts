import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import type { ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();

describe("Complete Shloka Meaning Expansion Engine", () => {
  it("splits dropped-space Devanagari boundaries without breaking internal visarga prefixes", () => {
    const tokens = tokenizeSanskritShloka("आवृताम्द्विजोत्तमैः महात्मभिःमहर्षि दुःखम् अन्तःपुरे");
    const norms = tokens.map((t) => t.normalized);
    expect(norms).toContain("आवृताम्");
    expect(norms).toContain("द्विजोत्तमैः");
    expect(norms).toContain("महात्मभिः");
    expect(norms).toContain("महर्षि");
    expect(norms).toContain("दुःखम्");
    expect(norms).toContain("अन्तःपुरे");
  });

  it("prefers narrative finite verb over iti-quoted verb on 1.1.6", () => {
    const input: ValidatedShlokaInput = {
      kaanda: 1,
      kandaName: "Bala Kanda",
      sarga: 1,
      shloka: 6,
      coordinate: "1.1.6",
      sourceSanskrit:
        "श्रुत्वा च एतत् त्रिलोकज्ञो वाल्मीकेः नारदो वचः ।श्रूयताम् इति च आमंत्र्य प्रहृष्टो वाक्यम् अब्रवीत् ॥१-१-६॥",
    };
    const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
    expect(bilingualRecord.grammarEvidence).not.toContain("lakara:Lot_Passive");
    expect(bilingualRecord.englishMeaning).toMatch(/\b(said|spoke)\b/i);
  });

  it("expands 1.1.8 Telugu and 1.1.10 English with grounded modifiers without filler", () => {
    const input8: ValidatedShlokaInput = {
      kaanda: 1,
      kandaName: "Bala Kanda",
      sarga: 1,
      shloka: 8,
      coordinate: "1.1.8",
      sourceSanskrit:
        "इक्ष्वाकु वंश प्रभवो रामो नाम जनैः श्रुतः ।नियत आत्मा महावीर्यो द्युतिमान् धृतिमान् वशी ॥१-१-८॥",
    };
    const res8 = translateShlokaOfflineBilingual({ input: input8, sargaContext: null });
    expect(res8.bilingualRecord.teluguMeaning).toContain("శ్రీరాముడు");
    expect(res8.bilingualRecord.teluguMeaning).toContain("వర్ణించబడ్డారు");

    const input10: ValidatedShlokaInput = {
      kaanda: 1,
      kandaName: "Bala Kanda",
      sarga: 1,
      shloka: 10,
      coordinate: "1.1.10",
      sourceSanskrit:
        "महोरस्को महेष्वासो गूढ जत्रुः अरिन्दमः ।आजानु बाहुः सुशिराः सुललाटः सुविक्रमः ॥१-१-१०॥",
    };
    const res10 = translateShlokaOfflineBilingual({ input: input10, sargaContext: null });
    expect(res10.bilingualRecord.englishMeaning).toContain("broad-chested");
    expect(res10.bilingualRecord.englishMeaning).toContain("subduer of foes");
  });

  it("produces >= 100 before-and-after comparisons across all 7 Kandas", () => {
    const report = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports", "meaning-expansion", "expansion_before_after_100.json"), "utf-8")
    );
    expect(report.count).toBeGreaterThanOrEqual(100);
    const kandas = new Set(report.comparisons.map((c: { kandaName: string }) => c.kandaName));
    expect(kandas.size).toBe(7);
  });
});
