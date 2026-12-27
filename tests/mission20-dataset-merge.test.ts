import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

interface RawShloka {
  kaanda: string;
  sarg: number;
  shloka: number;
  text: string;
}

interface MergedRecord {
  kaanda: string;
  sarg: number;
  shloka: number;
  text: string;
  translation: string | null;
  meaning: string | null;
}

const FILES = [
  { orig: "1_balakanda.json", merged: "1_balakanda.json" },
  { orig: "2_ayodhyakanda.json", merged: "2_ayodhyakanda.json" },
  { orig: "3_aranyakanda.json", merged: "3_aranyakanda.json" },
  { orig: "4_kishkindhakanda.json", merged: "4_kishkindhakanda.json" },
  { orig: "5_sundarakanda.json", merged: "5_sundarakanda.json" },
  { orig: "6_yudhhakanda.json", merged: "6_yuddhakanda.json" },
  { orig: "7_uttarakanda.json", merged: "7_uttarakanda.json" },
];

describe("Mission 20–22 — Valmiki Ramayana Translation & Meaning Dataset Merge", () => {
  it("preserves all 22,742 canonical records, coordinates, ordering, and exact Sanskrit text with 14,912 both + 21 meaning-only", () => {
    let total = 0;
    let totalWithBoth = 0;
    let totalWithMeaning = 0;

    for (const f of FILES) {
      const orig = JSON.parse(
        fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", f.orig), "utf8")
      ) as RawShloka[];
      const merged = JSON.parse(
        fs.readFileSync(path.join(process.cwd(), "data", "translations", "merged", f.merged), "utf8")
      ) as MergedRecord[];

      expect(merged.length).toBe(orig.length);
      total += orig.length;

      for (let i = 0; i < orig.length; i++) {
        expect(merged[i].kaanda).toBe(orig[i].kaanda);
        expect(merged[i].sarg).toBe(orig[i].sarg);
        expect(merged[i].shloka).toBe(orig[i].shloka);
        expect(merged[i].text).toBe(orig[i].text);

        if (merged[i].meaning) totalWithMeaning++;
        if (merged[i].translation && merged[i].meaning) {
          totalWithBoth++;
          if (merged[i].translation !== "Missing" && merged[i].translation !== "In Progress") {
            expect(merged[i].translation).not.toBe(merged[i].meaning);
          }
        }
      }
    }

    expect(total).toBe(22742);
    expect(totalWithBoth).toBe(14912);
    expect(totalWithMeaning).toBe(14933);
  });
});
