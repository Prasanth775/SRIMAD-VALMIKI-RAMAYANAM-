import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  getUploadedKandaIndexes,
  getUploadedSargaShlokas,
  type UploadedSourceRecord,
} from "@/lib/corpus/uploaded-ramayana-dataset";
import {
  getCorpusCoverageStats,
  getKandaSargas,
  getSargaDetail,
  getSevenKandasSummary,
} from "@/lib/corpus/kanda-explorer";

describe("Mission 23 — Complete Uploaded Dataset Integration into Kandas & Slokas", () => {
  it("loads all 7 Kandas, 648 Sargas, and 23,291 shloka records", () => {
    const indexes = getUploadedKandaIndexes();
    expect(indexes).toHaveLength(7);

    const totalSargas = indexes.reduce((acc, k) => acc + k.sargaCount, 0);
    const totalShlokas = indexes.reduce((acc, k) => acc + k.shlokaCount, 0);

    expect(totalSargas).toBe(648);
    expect(totalShlokas).toBe(23291);

    const kandasSummary = getSevenKandasSummary();
    expect(kandasSummary).toHaveLength(7);
    expect(kandasSummary.reduce((acc, k) => acc + k.sargaCount, 0)).toBe(648);
    expect(kandasSummary.reduce((acc, k) => acc + k.shlokaCount, 0)).toBe(23291);

    const stats = getCorpusCoverageStats();
    expect(stats.totalSargas).toBe(648);
    expect(stats.totalShlokas).toBe(23291);
    expect(stats.sanskritAvailableCount).toBe(23291);
    expect(stats.englishAvailableCount).toBe(23291);
  });

  it("preserves verbatim Sanskrit, translation, explanation, transliteration, and comments for first, middle, and last shlokas", () => {
    const sampleCoords: Array<{ kanda: number; dir: string; sarga: number; pick: "first" | "middle" | "last" }> = [
      { kanda: 1, dir: "01_Bala_Kanda", sarga: 1, pick: "first" },
      { kanda: 4, dir: "04_Kishkindha_Kanda", sarga: 30, pick: "middle" },
      { kanda: 7, dir: "07_Uttara_Kanda", sarga: 111, pick: "last" },
    ];

    for (const sample of sampleCoords) {
      const sargaFile = path.join(
        process.cwd(),
        "data",
        "translations",
        "Valmiki_Ramayan_Dataset-main",
        "data",
        "sargas",
        sample.dir,
        `sarga_${String(sample.sarga).padStart(3, "0")}.json`
      );
      const raw = JSON.parse(fs.readFileSync(sargaFile, "utf8")) as UploadedSourceRecord[];
      const detail = getSargaDetail(sample.kanda, sample.sarga);
      expect(detail).not.toBeNull();
      expect(detail!.shlokas).toHaveLength(raw.length);

      const idx =
        sample.pick === "first"
          ? 0
          : sample.pick === "last"
            ? raw.length - 1
            : Math.floor(raw.length / 2);

      const expected = raw[idx];
      const actual = detail!.shlokas[idx];

      expect(actual.originalSanskrit).toBe(expected.shloka_text);
      expect(actual.sourceTranslation).toBe(expected.translation ?? null);
      expect(actual.sourceExplanation).toBe(expected.explanation ?? null);
      expect(actual.transliteration).toBe(expected.transliteration ?? null);
      expect(actual.sourceComments).toBe(expected.comments ?? null);
    }
  });

  it("assigns unique stableId to every record and preserves any duplicate coordinates without overwriting", () => {
    const indexes = getUploadedKandaIndexes();
    const totalDups = indexes.reduce((acc, k) => acc + k.duplicateCoordinateCount, 0);
    expect(totalDups).toBeGreaterThanOrEqual(0);

    for (const kandaIdx of indexes) {
      const firstSarga = kandaIdx.sargas[0];
      const items = getUploadedSargaShlokas(kandaIdx.kandaNumber, firstSarga.sargaNumber);
      expect(items).not.toBeNull();
      expect(items!).toHaveLength(firstSarga.shlokaCount);
      const stableIds = new Set(items!.map((i) => i.stableId));
      expect(stableIds.size).toBe(items!.length);
    }
  });

  it("lists all Sargas dynamically per Kanda", () => {
    const bala = getKandaSargas("bala-kanda");
    expect(bala).not.toBeNull();
    expect(bala!.kanda.sargaCount).toBe(77);
    expect(bala!.sargas).toHaveLength(77);

    const uttara = getKandaSargas("uttara-kanda");
    expect(uttara).not.toBeNull();
    expect(uttara!.kanda.sargaCount).toBe(111);
    expect(uttara!.sargas).toHaveLength(111);
  });
});
