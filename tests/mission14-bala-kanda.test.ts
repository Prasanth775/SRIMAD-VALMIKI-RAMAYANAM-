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

describe("Mission 14 & 16 — Bala Kanda Telugu & English Translations", () => {
  const srcPath = path.join(
    process.cwd(),
    "data",
    "translations",
    "Valmiki_Ramayan_Dataset-main",
    "data",
    "kandas",
    "01_Bala_Kanda.json"
  );
  const teAuthPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");

  const src = JSON.parse(fs.readFileSync(srcPath, "utf8")) as Array<{
    kanda: string;
    sarga: number;
    shloka: number;
    shloka_text: string;
    translation?: string | null;
    explanation?: string | null;
  }>;
  const teAuth = JSON.parse(fs.readFileSync(teAuthPath, "utf8")) as {
    records: Record<string, { teluguExplanation?: string; kanda?: number }>;
  };

  it("matches exact Bala Kanda source record count and Telugu authoring coverage", () => {
    expect(src.length).toBe(2217);
    let balaAuthCount = 0;
    for (const [key, r] of Object.entries(teAuth.records)) {
      if ((r.kanda ?? Number(key.split(".")[0])) === 1) {
        balaAuthCount++;
        expect((r.teluguExplanation || "").trim().length).toBeGreaterThan(0);
      }
    }
    expect(balaAuthCount).toBe(2217);
    expect(src[0].shloka_text.length).toBeGreaterThan(10);
    expect((src[0].translation || src[0].explanation || "").trim().length).toBeGreaterThan(0);
  });
});
