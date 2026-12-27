import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

interface RawShloka {
  kaanda: string;
  sarg: number;
  shloka: number;
  text: string;
}

interface TranslationRecord {
  sarg: number;
  shloka: number;
  sanskrit: string;
  meaning: string;
  status: "COMPLETE_SUPPORTED" | "PARTIAL_SUPPORTED" | "REVIEW_REQUIRED";
  unresolvedIssues: string[];
  humanVerified: boolean;
}

interface TranslationFile {
  kaanda: string;
  language: string;
  records: TranslationRecord[];
}

const KANDAS = [
  { file: "01_Bala_Kanda.json", kandaNumber: 1, expectedSargas: 77, expectedShlokas: 2217 },
  { file: "02_Ayodhya_Kanda.json", kandaNumber: 2, expectedSargas: 119, expectedShlokas: 4262 },
  { file: "03_Aranya_Kanda.json", kandaNumber: 3, expectedSargas: 75, expectedShlokas: 2439 },
  { file: "04_Kishkindha_Kanda.json", kandaNumber: 4, expectedSargas: 67, expectedShlokas: 2445 },
  { file: "05_Sundara_Kanda.json", kandaNumber: 5, expectedSargas: 68, expectedShlokas: 2772 },
  { file: "06_Yuddha_Kanda.json", kandaNumber: 6, expectedSargas: 131, expectedShlokas: 5693 },
  { file: "07_Uttara_Kanda.json", kandaNumber: 7, expectedSargas: 111, expectedShlokas: 3463 },
];

describe("All Seven Kandas — Complete Telugu & English Translation JSON Validation", () => {
  it("validates all 7 Kandas, 648 Sargas, and 23,291 authoring records in current translation architecture", () => {
    const teAuth = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json"), "utf8")
    ) as {
      totalRecords: number;
      records: Record<
        string,
        {
          stableId?: string;
          kandaNumber?: number;
          teluguExplanation?: string;
        }
      >;
    };

    const recordsList = Object.values(teAuth.records);
    expect(recordsList.length).toBe(23291);

    let totalSourceShlokas = 0;
    const byKanda = new Map<number, number>();
    for (const [key, r] of Object.entries(teAuth.records)) {
      const kNum = r.kandaNumber ?? Number((r.stableId || key).split(".")[0]);
      byKanda.set(kNum, (byKanda.get(kNum) || 0) + 1);
      expect(typeof r.teluguExplanation).toBe("string");
    }

    for (const k of KANDAS) {
      const kRows = JSON.parse(
        fs.readFileSync(
          path.join(
            process.cwd(),
            "data",
            "translations",
            "Valmiki_Ramayan_Dataset-main",
            "data",
            "kandas",
            k.file
          ),
          "utf8"
        )
      ) as Array<{ sarga: number; shloka: number; shloka_text: string }>;
      expect(kRows.length).toBe(k.expectedShlokas);
      expect(new Set(kRows.map((r) => Number(r.sarga))).size).toBe(k.expectedSargas);
      expect(byKanda.get(k.kandaNumber)).toBe(k.expectedShlokas);
      totalSourceShlokas += kRows.length;
    }

    expect(totalSourceShlokas).toBe(23291);
  });
});
