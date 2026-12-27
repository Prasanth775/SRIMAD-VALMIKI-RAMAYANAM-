import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import type { ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();

describe("Critical Recovery Mission — Semantic Understanding & 100-Shloka Verification", () => {
  it("recovers 1.1.23 in both English and Telugu without false 'నిని' suffix rejection", () => {
    const input: ValidatedShlokaInput = {
      kaanda: 1,
      kandaName: "Bala Kanda",
      sarga: 1,
      shloka: 23,
      coordinate: "1.1.23",
      sourceSanskrit: "स सत्य वचनात् राजा धर्म पाशेन संयतः ।विवासयामास सुतम् रामम् दशरथः प्रियम् ॥१-१-२३॥",
    };
    const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
    expect(bilingualRecord.uncertainWords).toEqual([]);
    expect(String(bilingualRecord.englishOutputType)).not.toBe("INSUFFICIENT_EVIDENCE");
    expect(String(bilingualRecord.teluguOutputType)).not.toBe("INSUFFICIENT_EVIDENCE");
    expect(bilingualRecord.teluguMeaning).toMatch(/దశరథ/);
    expect(bilingualRecord.teluguMeaning).toMatch(/వనవాసానికి పంపెను/);
  });

  it("enforces 1st-person Purusha agreement on 1.1.7 (I / నేను instead of 3rd-person उक्तः)", () => {
    const input: ValidatedShlokaInput = {
      kaanda: 1,
      kandaName: "Bala Kanda",
      sarga: 1,
      shloka: 7,
      coordinate: "1.1.7",
      sourceSanskrit: "बहवो दुर्लभाः च एव ये त्वया कीर्तिता गुणाः ।मुने वक्ष्ष्यामि अहम् बुद्ध्वा तैः उक्तः श्रूयताम् नरः ॥१-१-७॥",
    };
    const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
    expect(bilingualRecord.englishMeaning).toMatch(/\bI will speak\b/);
    expect(bilingualRecord.teluguMeaning).toContain("నేను చెబుతాను");
    expect(bilingualRecord.teluguMeaning).not.toMatch(/^గుణం చెప్పబడినవాడు/);
  });

  it("produces >= 100 shloka demonstrations across all 7 Kandas", () => {
    const demo = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports", "recovery-mission", "recovery_100_shloka_demonstration.json"), "utf-8")
    );
    expect(demo.count).toBeGreaterThanOrEqual(100);
    const kandas = new Set(demo.shlokas.map((s: any) => s.kandaName));
    expect(kandas.size).toBe(7);
  });
});
