import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALL_SRI_RAMA_KSHETHRAS,
  SRI_RAMA_KSHETHRA_GROUPS,
} from "@/lib/kshethras/sri-rama-kshethras";

const ROOT = process.cwd();

describe("Sri Rama Kshethras Page — Direct Temple Websites & Devotional Redesign", () => {
  it("contains all 10 temples in exact required order and grouping", () => {
    expect(SRI_RAMA_KSHETHRA_GROUPS.map((g) => g.heading)).toEqual([
      "Andhra Pradesh — 2 Kshethras",
      "Telangana — 2 Kshethras",
      "Famous Indian Kshethras — 5 Temples",
      "International Kshethram — 1 Temple",
    ]);

    expect(ALL_SRI_RAMA_KSHETHRAS).toHaveLength(10);
    expect(ALL_SRI_RAMA_KSHETHRAS.map((t) => t.id)).toEqual([
      "vontimitta",
      "ramatheertham",
      "bhadrachalam",
      "ammapalli",
      "ayodhya",
      "orchha",
      "kalaram",
      "hampi-kodandarama",
      "rameswaram",
      "janaki-mandir",
    ]);
  });

  it("stores all 10 local temple photographs under public/images/sri-rama-kshethras/ with ATTRIBUTION.md", () => {
    for (const temple of ALL_SRI_RAMA_KSHETHRAS) {
      expect(temple.imagePath.startsWith("/images/sri-rama-kshethras/")).toBe(true);
      const diskPath = path.join(ROOT, "public", temple.imagePath.replace(/^\//, ""));
      expect(fs.existsSync(diskPath), `Missing image ${diskPath}`).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(10_000);
    }

    const attrPath = path.join(ROOT, "public/images/sri-rama-kshethras/ATTRIBUTION.md");
    expect(fs.existsSync(attrPath)).toBe(true);
  });

  it("uses direct temple-specific URLs (no generic district/tourism homepages) with accurate labels", () => {
    const forbiddenGeneric = [
      "https://vizianagaram.ap.gov.in/",
      "https://rangareddy.telangana.gov.in/",
      "https://karnatakatourism.org/en/",
    ];

    for (const temple of ALL_SRI_RAMA_KSHETHRAS) {
      expect(temple.externalUrl.startsWith("https://")).toBe(true);
      expect(forbiddenGeneric).not.toContain(temple.externalUrl);

      if (temple.linkType === "official_temple") {
        expect(temple.buttonLabel).toBe("Visit Temple Website");
      } else {
        expect(temple.buttonLabel).toBe("View Temple Details");
      }
    }

    // Rameswaram must be clearly identified as a Shiva temple associated with the Ramayana
    const rameswaram = ALL_SRI_RAMA_KSHETHRAS.find((t) => t.id === "rameswaram")!;
    expect(rameswaram.description.toLowerCase()).toContain("shiva temple");
    expect(rameswaram.noteBadge?.toLowerCase()).toContain("shiva temple");
  });

  it("renders the premium devotional hero, closing section, 3-card top row without state/count headings, and image/title/button links", () => {
    const pageSrc = fs.readFileSync(path.join(ROOT, "components/DevotionalPagesClient.tsx"), "utf8");
    expect(pageSrc).toContain("॥ శ్రీరామ జయమ్ ॥");
    expect(pageSrc).toContain('t("nav.sriRamaKshethras")');
    expect(pageSrc).toContain('t("devotional.kshethrasHeroTitle")');
    expect(pageSrc).toContain("॥ జయ శ్రీ రామ్ ॥");
    expect(pageSrc).toContain('t("devotional.kshethrasClosing")');
    expect(pageSrc).toContain('const firstRowIds = ["vontimitta", "ayodhya", "bhadrachalam"] as const;');
    expect(pageSrc).toContain('data-testid="kshethras-grid"');
    expect(pageSrc).not.toContain("group.heading");
    expect(pageSrc).not.toContain("group.countLabel");
    expect(pageSrc).not.toContain("#{temple.order}");
    expect(pageSrc).toContain('data-testid={`kshethra-image-link-${temple.id}`}');
    expect(pageSrc).toContain('data-testid={`kshethra-title-link-${temple.id}`}');
    expect(pageSrc).toContain('data-testid={`kshethra-link-${temple.id}`}');
    expect(pageSrc).toContain('target="_blank"');
    expect(pageSrc).toContain('rel="noopener noreferrer"');
    expect(pageSrc).toContain("grid-cols-1 md:grid-cols-2 lg:grid-cols-3");
  });
});
