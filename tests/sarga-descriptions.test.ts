import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  getAllSargaDescriptions,
  getSargaDescription,
} from "@/lib/corpus/sarga-descriptions";
import {
  getKandaSargas,
  getSargaDetail,
  getSevenKandasSummary,
} from "@/lib/corpus/kanda-explorer";

const ROOT = process.cwd();

describe("648 Story-Based Sarga Descriptions — Single Source of Truth & Quality Audit", () => {
  it("covers all 648 Sargas across all 7 Kandas with exact Kanda-wise counts and unique descriptions", () => {
    const all = getAllSargaDescriptions();
    const keys = Object.keys(all);
    expect(keys).toHaveLength(648);

    const kandas = getSevenKandasSummary();
    expect(kandas).toHaveLength(7);

    const seenDescriptions = new Set<string>();
    const expectedCounts: Record<number, number> = {
      1: 77,
      2: 119,
      3: 75,
      4: 67,
      5: 68,
      6: 131,
      7: 111,
    };

    for (const kanda of kandas) {
      expect(kanda.sargaCount).toBe(expectedCounts[kanda.kandaNumber]);
      const listing = getKandaSargas(kanda.kandaNumber)!;
      expect(listing.sargas).toHaveLength(expectedCounts[kanda.kandaNumber]);

      for (const s of listing.sargas) {
        const key = `${kanda.kandaNumber}.${s.sargaNumber}`;
        const entry = all[key];
        expect(entry, `Missing entry ${key}`).toBeDefined();
        expect(entry.kandaNumber).toBe(kanda.kandaNumber);
        expect(entry.kandaSlug).toBe(kanda.slug);
        expect(entry.sargaNumber).toBe(s.sargaNumber);

        const desc = entry.description.trim();
        expect(desc.length).toBeGreaterThan(0);

        const wordCount = desc.split(/\s+/).length;
        expect(wordCount, `Word count out of 35-60 range for ${key}: ${wordCount}`).toBeGreaterThanOrEqual(35);
        expect(wordCount, `Word count out of 35-60 range for ${key}: ${wordCount}`).toBeLessThanOrEqual(60);

        const normalized = desc.toLowerCase();
        expect(seenDescriptions.has(normalized), `Duplicate description at ${key}`).toBe(false);
        seenDescriptions.add(normalized);

        // Sarga Card uses the exact same single source of truth
        expect(s.description).toBe(desc);
        expect(getSargaDescription(kanda.kandaNumber, s.sargaNumber)).toBe(desc);
      }
    }
  });

  it("matches identically between Sarga Cards and individual Sarga pages for first, middle, and last Sargas of all 7 Kandas", () => {
    for (let k = 1; k <= 7; k++) {
      const listing = getKandaSargas(k)!;
      const first = listing.sargas[0];
      const middle = listing.sargas[Math.floor(listing.sargas.length / 2)];
      const last = listing.sargas[listing.sargas.length - 1];

      for (const s of [first, middle, last]) {
        const detail = getSargaDetail(k, s.sargaNumber)!;
        expect(detail).toBeTruthy();
        expect(detail.sargaDescription).toBe(s.description);
        expect(detail.sargaDescription.length).toBeGreaterThan(0);
      }
    }
  });

  it("wires Sarga descriptions into both SargaExplorerClient (cards) and ShlokaDetailClient (individual Sarga page)", () => {
    const explorerSrc = fs.readFileSync(path.join(ROOT, "components/SargaExplorerClient.tsx"), "utf8");
    const detailSrc = fs.readFileSync(path.join(ROOT, "components/ShlokaDetailClient.tsx"), "utf8");
    const pageSrc = fs.readFileSync(path.join(ROOT, "app/kandas/[kanda]/[sarga]/page.tsx"), "utf8");

    expect(explorerSrc).toContain("s.description");
    expect(explorerSrc).toContain('data-testid={`sarga-card-desc-${s.sargaNumber}`}');
    expect(detailSrc).toContain("sargaDescription");
    expect(detailSrc).toContain('data-testid="sarga-detail-description"');
    expect(pageSrc).toContain("sargaDescription={data.sargaDescription}");
  });
});
