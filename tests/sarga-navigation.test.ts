import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getKandaSargas, getSargaDetail } from "@/lib/corpus/kanda-explorer";
import { TRANSLATIONS } from "@/lib/i18n/translations";

const ROOT = process.cwd();

describe("Sarga Navigation (Previous Sarga | Browse Sargas | Next Sarga)", () => {
  it("disables prevSarga on first Sarga, enables both on middle Sarga, and disables nextSarga on last Sarga across multiple Kandas", () => {
    for (const slug of ["bala-kanda", "sundara-kanda", "uttara-kanda"]) {
      const kandaInfo = getKandaSargas(slug)!;
      expect(kandaInfo).toBeTruthy();
      const firstSargaNum = kandaInfo.sargas[0].sargaNumber;
      const midSargaNum = kandaInfo.sargas[Math.floor(kandaInfo.sargas.length / 2)].sargaNumber;
      const lastSargaNum = kandaInfo.sargas[kandaInfo.sargas.length - 1].sargaNumber;

      // First Sarga: prevSarga === null, nextSarga !== null
      const first = getSargaDetail(slug, firstSargaNum)!;
      expect(first.prevSarga).toBeNull();
      expect(first.nextSarga).toBe(kandaInfo.sargas[1].sargaNumber);

      // Middle Sarga: both prevSarga and nextSarga non-null within same Kanda
      const mid = getSargaDetail(slug, midSargaNum)!;
      expect(mid.prevSarga).not.toBeNull();
      expect(mid.nextSarga).not.toBeNull();
      expect(mid.kanda.slug).toBe(slug);

      // Last Sarga: prevSarga !== null, nextSarga === null (never crosses into next Kanda)
      const last = getSargaDetail(slug, lastSargaNum)!;
      expect(last.prevSarga).toBe(kandaInfo.sargas[kandaInfo.sargas.length - 2].sargaNumber);
      expect(last.nextSarga).toBeNull();
    }
  });

  it("renders Previous Sarga, Browse Sargas, and Next Sarga in one horizontal 3-column row with disabled states", () => {
    const src = fs.readFileSync(path.join(ROOT, "components/ShlokaDetailClient.tsx"), "utf8");

    expect(src).toContain('data-testid="sarga-navigation-bar"');
    expect(src).toContain("sm:grid sm:grid-cols-3 items-center");

    const prevIdx = src.indexOf('data-testid="sarga-prev-link"');
    const browseIdx = src.indexOf('data-testid="sarga-browse-link"');
    const nextIdx = src.indexOf('data-testid="sarga-next-link"');
    expect(prevIdx).toBeGreaterThan(-1);
    expect(browseIdx).toBeGreaterThan(prevIdx);
    expect(nextIdx).toBeGreaterThan(browseIdx);

    expect(src).toContain('data-testid="sarga-prev-disabled"');
    expect(src).toContain('data-testid="sarga-next-disabled"');
    expect(src).toContain('t("shloka.prevSarga")');
    expect(src).toContain('t("kandas.browseSarga")');
    expect(src).toContain('t("shloka.nextSarga")');
    expect(TRANSLATIONS.en["kandas.browseSarga"]).toBe("Browse Sargas");
    expect(TRANSLATIONS.te["kandas.browseSarga"]).toBe("సర్గలను చూడండి");
    expect(src).toContain("href={`/kandas/${kanda.slug}`}");
    expect(src).toContain("href={`/kandas/${kanda.slug}/${prevSarga}`}");
    expect(src).toContain("href={`/kandas/${kanda.slug}/${nextSarga}`}");
  });
});
