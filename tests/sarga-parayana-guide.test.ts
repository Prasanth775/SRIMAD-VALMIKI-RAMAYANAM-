import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  PARAYANA_KANDAS,
  PARAYANA_CATEGORIES,
  TRADITIONAL_EPISODES,
  QUICK_REFERENCES,
  SEVEN_DAY_PARAYANAM,
  DAILY_PRACTICE_STEPS,
  MISSING_SARGAS_DOCUMENT,
  buildParayanaReturnHref,
  buildSargaSelectionHref,
  expandVerifiedSargaRange,
  getKandaNumberFromSlug,
  resolveParayanaSargaRoute,
  resolveParayanaSelectionRoute,
  searchParayanaGuide,
} from "@/lib/parayana/sarga-parayana-guide";
import {
  PARAYANA_BOOK_PAGES,
  PARAYANA_TOTAL_PAGES,
  PARAYANA_TOC_ENTRIES,
  clampBookPage,
  getSpreadStartPage,
  getNextBookPage,
  getPrevBookPage,
} from "@/lib/parayana/parayana-book-pages";
import { getSargaDetail } from "@/lib/corpus/kanda-explorer";
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from "@/lib/i18n/translations";

const ROOT = process.cwd();

describe("Sarga Parayana Punya Phala — Complete Interactive Reference Guide", () => {
  it("contains all 7 Kandas, 10 featured categories (75 rows), 10 traditional episodes, 16 quick references, 7 days, and 6 steps", () => {
    expect(PARAYANA_KANDAS).toHaveLength(7);
    expect(PARAYANA_KANDAS.map((k) => k.kandaNumber)).toEqual([1, 2, 3, 4, 5, 6, 7]);

    expect(PARAYANA_CATEGORIES).toHaveLength(10);
    expect(PARAYANA_CATEGORIES.map((c) => c.number)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    const totalFeaturedRows = PARAYANA_CATEGORIES.reduce((sum, c) => sum + c.items.length, 0);
    expect(totalFeaturedRows).toBe(87); // 75 original + 12 integrated Missing Sargas entries

    expect(TRADITIONAL_EPISODES).toHaveLength(10);
    expect(QUICK_REFERENCES).toHaveLength(16);
    expect(SEVEN_DAY_PARAYANAM).toHaveLength(7);
    expect(DAILY_PRACTICE_STEPS).toHaveLength(6);
  });

  it("verifies every clickable Sarga route against the actual local 648-Sarga corpus and keeps unverified/edition-dependent references unlinked", () => {
    for (const cat of PARAYANA_CATEGORIES) {
      for (const item of cat.items) {
        const href = resolveParayanaSargaRoute(
          item.kandaNumber,
          item.primarySarga,
          item.verifiedInLocalCorpus
        );
        if (item.verifiedInLocalCorpus) {
          expect(href, `Expected verified href for ${item.id}`).toBe(
            `/kandas/${item.kandaSlug}/${item.primarySarga}`
          );
          const detail = getSargaDetail(item.kandaNumber, item.primarySarga!);
          expect(detail, `Corpus detail missing for ${item.id}`).not.toBeNull();
        } else {
          expect(href, `Expected null Sarga route for unverified ${item.id}`).toBeNull();
        }
      }
    }

    // Specific checks: Kishkindha 26, Sagara Langanam (Sundara 1), Sanjivani (Yuddha 102), Public welfare (Uttara 41)
    expect(resolveParayanaSargaRoute(4, 26, true)).toBe("/kandas/kishkindha-kanda/26");
    expect(resolveParayanaSargaRoute(5, 1, true)).toBe("/kandas/sundara-kanda/1");
    expect(resolveParayanaSargaRoute(6, 102, true)).toBe("/kandas/yuddha-kanda/102");
    expect(resolveParayanaSargaRoute(7, 41, true)).toBe("/kandas/uttara-kanda/41");

    // Sundara Kanda 65 (Anguliya Pradanam in Sec 12) links directly to /kandas/sundara-kanda/65
    const ep7 = TRADITIONAL_EPISODES.find((e) => e.no === 7)!;
    expect(ep7.sargaDisplay).toBe("65");
    expect(ep7.primarySarga).toBe(65);
    expect(ep7.verifiedInLocalCorpus).toBe(true);
    expect(resolveParayanaSargaRoute(ep7.kandaNumber, ep7.primarySarga, ep7.verifiedInLocalCorpus)).toBe(
      "/kandas/sundara-kanda/65"
    );

    // Multi-Sarga Quick Reference (Sundara Kanda 1; Kishkindha 26)
    const qr2 = QUICK_REFERENCES.find((q) => q.id === "qr-2")!;
    expect(qr2.targets).toHaveLength(2);
    expect(resolveParayanaSargaRoute(qr2.targets[0].kandaNumber, qr2.targets[0].primarySarga, true)).toBe(
      "/kandas/sundara-kanda/1"
    );
    expect(resolveParayanaSargaRoute(qr2.targets[1].kandaNumber, qr2.targets[1].primarySarga, true)).toBe(
      "/kandas/kishkindha-kanda/26"
    );
  });

  it("routes all 30 Sarga ranges to dedicated /sarga-selection/[kanda]/[range] pages while keeping single Sargas direct", () => {
    let selectionRangeCount = 0;

    // Sections 2-11
    for (const cat of PARAYANA_CATEGORIES) {
      for (const item of cat.items) {
        if (/\d+\s*[–-]\s*\d+/.test(item.sargaDisplay) && item.verifiedInLocalCorpus) {
          const selHref = resolveParayanaSelectionRoute(
            item.kandaNumber,
            item.sargaDisplay,
            true
          );
          expect(selHref, `Expected selection route for ${item.id} (${item.sargaDisplay})`).toMatch(
            new RegExp(`^/sarga-selection/${item.kandaSlug}/\\d+-\\d+$`)
          );
          selectionRangeCount += 1;
        } else if (item.verifiedInLocalCorpus && item.primarySarga !== null) {
          expect(
            resolveParayanaSelectionRoute(item.kandaNumber, item.sargaDisplay, true)
          ).toBeNull();
        }
      }
    }

    // Section 13
    for (const qr of QUICK_REFERENCES) {
      for (const tgt of qr.targets) {
        if (/[–-]/.test(tgt.label) && tgt.verifiedInLocalCorpus) {
          const selHref = resolveParayanaSelectionRoute(tgt.kandaNumber, tgt.label, true);
          expect(selHref).toMatch(new RegExp(`^/sarga-selection/${tgt.kandaSlug}/\\d+-\\d+$`));
          selectionRangeCount += 1;
        }
      }
    }

    // Section 14
    for (const dayItem of SEVEN_DAY_PARAYANAM) {
      if (/[–-]/.test(dayItem.reading)) {
        const selHref = resolveParayanaSelectionRoute(
          dayItem.kandaNumber,
          dayItem.reading,
          true
        );
        expect(selHref).toMatch(/^\/sarga-selection\/sundara-kanda\/\d+-\d+$/);
        selectionRangeCount += 1;
      }
    }

    expect(selectionRangeCount).toBe(30);

    // Example: Kishkindha 30-35 -> /sarga-selection/kishkindha-kanda/30-35 -> 30..35
    expect(resolveParayanaSelectionRoute(4, "30–35", true)).toBe(
      "/sarga-selection/kishkindha-kanda/30-35"
    );
    expect(getKandaNumberFromSlug("kishkindha-kanda")).toBe(4);
    const kish3035 = expandVerifiedSargaRange(4, "30-35", true)!;
    expect(kish3035.links.map((l) => l.sargaNumber)).toEqual([30, 31, 32, 33, 34, 35]);
    expect(kish3035.links.map((l) => l.href)).toEqual([
      "/kandas/kishkindha-kanda/30",
      "/kandas/kishkindha-kanda/31",
      "/kandas/kishkindha-kanda/32",
      "/kandas/kishkindha-kanda/33",
      "/kandas/kishkindha-kanda/34",
      "/kandas/kishkindha-kanda/35",
    ]);

    // Invalid range is rejected
    expect(expandVerifiedSargaRange(4, "999-1005", true)).toBeNull();
    expect(resolveParayanaSelectionRoute(4, "999-1005", true)).toBeNull();

    // Dedicated Sarga Selection route & UI exist with Dark Mode and i18n
    const selPageSrc = fs.readFileSync(
      path.join(ROOT, "app/sarga-selection/[kanda]/[range]/page.tsx"),
      "utf8"
    );
    const selClientSrc = fs.readFileSync(
      path.join(ROOT, "components/SargaSelectionClient.tsx"),
      "utf8"
    );
    expect(selPageSrc).toContain("expandVerifiedSargaRange");
    expect(selPageSrc).toContain("notFound()");
    expect(selClientSrc).toContain('data-testid="sarga-selection-book"');
    expect(selClientSrc).toContain('data-testid="sarga-selection-back-guide"');
    expect(selClientSrc).toContain("parayana-book-stage");
    expect(selClientSrc).toContain("parayana-book-binding");
    expect(selClientSrc).toContain("parayana-book-paper");
    expect(selClientSrc).toContain("parayana-spine-left");
    expect(selClientSrc).toContain("parayana-spine-right");
    expect(selClientSrc).toContain("kanda.${kandaNumber}.book");
    expect(selClientSrc).toContain("Select a Sarga");
    expect(selClientSrc).toContain("useI18n");
    expect(selClientSrc).toContain("router.back()");
    expect(selClientSrc).toContain("buildParayanaReturnHref");
    expect(selClientSrc).toContain("rgpt:parayana-restore-pending");
  });

  it("preserves exact Digital Book page, Normal View, and Finder return state across Sarga Selection back navigation", () => {
    // 1. Book View page 10 -> Selection -> Back restores page 10
    const hrefFromP10 = buildSargaSelectionHref("/sarga-selection/sundara-kanda/30-36", {
      viewMode: "book",
      pageNumber: 10,
    });
    expect(hrefFromP10).toBe(
      "/sarga-selection/sundara-kanda/30-36?returnView=book&returnPage=10"
    );
    expect(buildParayanaReturnHref(hrefFromP10.split("?")[1])).toBe(
      "/sarga-parayana-punya-phala?view=book&page=10"
    );

    // 2. Book View page 15 -> Selection -> Back restores page 15
    const hrefFromP15 = buildSargaSelectionHref("/sarga-selection/sundara-kanda/27-36", {
      viewMode: "book",
      pageNumber: 15,
    });
    expect(hrefFromP15).toBe(
      "/sarga-selection/sundara-kanda/27-36?returnView=book&returnPage=15"
    );
    expect(buildParayanaReturnHref(hrefFromP15.split("?")[1])).toBe(
      "/sarga-parayana-punya-phala?view=book&page=15"
    );

    // 3. Normal View -> Selection -> Back restores Normal View
    const hrefFromNormal = buildSargaSelectionHref("/sarga-selection/kishkindha-kanda/3-6", {
      viewMode: "normal",
      pageNumber: 1,
    });
    expect(hrefFromNormal).toBe("/sarga-selection/kishkindha-kanda/3-6?returnView=normal");
    expect(buildParayanaReturnHref(hrefFromNormal.split("?")[1])).toBe(
      "/sarga-parayana-punya-phala?view=normal"
    );

    // 4. Finder on page 8 -> Selection -> Back restores page 8 + Finder
    const hrefFromFinder = buildSargaSelectionHref("/sarga-selection/bala-kanda/22-24", {
      viewMode: "book",
      pageNumber: 8,
      finderOpen: true,
    });
    expect(hrefFromFinder).toBe(
      "/sarga-selection/bala-kanda/22-24?returnView=book&returnPage=8&returnFinder=1"
    );
    expect(buildParayanaReturnHref(hrefFromFinder.split("?")[1])).toBe(
      "/sarga-parayana-punya-phala?view=book&page=8&finder=1"
    );

    // 5. Direct selection URL without return params falls back safely
    expect(buildParayanaReturnHref("")).toBe("/sarga-parayana-punya-phala");
    expect(buildParayanaReturnHref("?returnView=invalid")).toBe("/sarga-parayana-punya-phala");
  });

  it("supports case-insensitive local Life-Situation Finder search with verified links and empty state", () => {
    expect(searchParayanaGuide("")).toEqual([]);
    const jobResults = searchParayanaGuide("JOB");
    expect(jobResults.length).toBeGreaterThanOrEqual(2);
    expect(jobResults.some((r) => r.resolvedHref === "/kandas/sundara-kanda/1")).toBe(true);

    const careerResults = searchParayanaGuide("career growth");
    expect(careerResults.some((r) => r.resolvedHref === "/kandas/kishkindha-kanda/26")).toBe(true);

    const emotionalResults = searchParayanaGuide("emotional strength");
    expect(emotionalResults.length).toBeGreaterThanOrEqual(1);

    const none = searchParayanaGuide("xyznonexistentterm999");
    expect(none).toEqual([]);
  });

  it("omits numbered Section 16, includes caution in Introduction, includes Section 17 closing, and preserves cream paper & reduced-motion support", () => {
    const clientSrc = fs.readFileSync(
      path.join(ROOT, "components/SargaParayanaGuideClient.tsx"),
      "utf8"
    );
    const rendererSrc = fs.readFileSync(
      path.join(ROOT, "components/SargaParayanaPageRenderer.tsx"),
      "utf8"
    );
    const pageSrc = fs.readFileSync(
      path.join(ROOT, "app/sarga-parayana-punya-phala/page.tsx"),
      "utf8"
    );
    const cssSrc = fs.readFileSync(
      path.join(ROOT, "app/globals.css"),
      "utf8"
    );

    expect(pageSrc).toContain("<SargaParayanaGuideClient />");
    expect(clientSrc).toContain("useI18n");
    expect(clientSrc).toContain('t("parayana.coverTitle")');
    expect(clientSrc).toContain('t("parayana.coverSubtitle")');
    expect(TRANSLATIONS.te["parayana.coverTitle"]).toBe("శ్రీ వాల్మీకి రామాయణం");
    expect(TRANSLATIONS.te["parayana.coverSubtitle"]).toBe("సర్గ పారాయణ పుణ్య ఫల మార్గదర్శిని");
    expect(clientSrc).toContain('data-testid="parayana-book-cover"');
    expect(clientSrc).toContain('data-testid="parayana-cover-logo"');
    expect(clientSrc).toContain('/images/bala-rama-logo.jpg');
    expect(clientSrc).not.toContain('data-testid="parayana-sound-toggle"');
    expect(clientSrc).toContain('playPaperTurnSound');
    expect(clientSrc).toContain('rgpt:parayana-book-sound');
    expect(clientSrc).toContain('if (isTurning) return;');
    expect(clientSrc).toContain('data-testid="parayana-book-open-btn"');
    expect(clientSrc).toContain('data-testid="parayana-book-viewport-box"');
    expect(clientSrc).toContain("100dvh");
    expect(clientSrc).toContain("ResizeObserver");
    expect(clientSrc).toContain('data-testid="parayana-back-to-cover"');
    expect(clientSrc).toContain('data-testid="parayana-read-normally"');
    expect(clientSrc).toContain('data-testid="parayana-open-as-book"');
    expect(clientSrc).toContain('data-testid="parayana-normal-view"');
    expect(clientSrc).toContain('data-testid="parayana-turning-leaf"');
    expect(clientSrc).toContain('data-testid="parayana-prev-page"');
    expect(clientSrc).toContain('data-testid="parayana-next-page"');
    expect(clientSrc).toContain("onTouchStart");
    expect(clientSrc).toContain("onTouchEnd");
    expect(clientSrc).toContain("ArrowRight");
    expect(clientSrc).toContain("ArrowLeft");

    expect(rendererSrc).toContain('data-testid="parayana-hero"');
    expect(rendererSrc).toContain('data-testid="parayana-caution-note"');
    expect(rendererSrc).toContain('data-testid="parayana-toc"');
    expect(rendererSrc).toContain('data-testid="parayana-closing"');
    expect(rendererSrc).toContain("ధర్మాన్ని ఆచరించు – ధైర్యంగా ముందుకు సాగు – భగవంతునిపై విశ్వాసం ఉంచు – కర్తవ్యాన్ని విజయవంతంగా నిర్వహించు.");
    expect(rendererSrc).toContain("parayana-book-paper");
    expect(rendererSrc).not.toContain("overflow-y-auto");
    expect(rendererSrc).not.toContain("overflow-y-scroll");
    // Verification label & standalone '*' must not be rendered in Digital Book or Normal View
    expect(rendererSrc).not.toContain("({editionNote})");
    expect(rendererSrc).not.toContain("Requires edition-specific verification");
    for (const cat of PARAYANA_CATEGORIES) {
      for (const item of cat.items) {
        expect(item.sargaDisplay).not.toContain("*");
      }
    }
    for (const ep of TRADITIONAL_EPISODES) {
      expect(ep.sargaDisplay).not.toContain("*");
    }
    for (const qr of QUICK_REFERENCES) {
      for (const tgt of qr.targets) {
        expect(tgt.label).not.toContain("*");
      }
    }

    expect(rendererSrc).not.toContain("dark:bg-[#1E1613]");
    expect(rendererSrc).not.toContain("16. Important Notes");
    expect(rendererSrc).not.toContain("17. Core Message");

    expect(cssSrc).toContain(".parayana-book-paper");
    expect(cssSrc).toContain(".parayana-book-binding");
    expect(cssSrc).toContain(".parayana-turning-leaf-next");
    expect(cssSrc).toContain(".parayana-turning-leaf-prev");
    expect(cssSrc).toContain(".parayana-turning-leaf-face");
    expect(cssSrc).toContain(".parayana-turning-leaf-back");
    expect(cssSrc).toContain("prefers-reduced-motion: reduce");
  });

  it("organizes the complete guide into 18 pages with all 12 Missing Sargas integrated into existing categories and direct Sarga routes", () => {
    expect(PARAYANA_TOTAL_PAGES).toBe(18);
    expect(PARAYANA_BOOK_PAGES).toHaveLength(18);
    expect(PARAYANA_BOOK_PAGES.map((p) => p.pageNumber)).toEqual(
      Array.from({ length: 18 }, (_, i) => i + 1)
    );

    // Exact 18-page structure (standalone Missing Sargas pages removed after integration)
    expect(PARAYANA_BOOK_PAGES[0].kind).toBe("title-page");
    expect(PARAYANA_BOOK_PAGES[1].kind).toBe("intro");
    expect(PARAYANA_BOOK_PAGES[2].kind).toBe("toc");
    expect(PARAYANA_BOOK_PAGES[3].kind).toBe("kandas");
    expect(PARAYANA_BOOK_PAGES[3].kandas).toHaveLength(7);

    // Pages 5-14: Sections 2-11 (one complete category per page, all 87 rows)
    const catPages = PARAYANA_BOOK_PAGES.slice(4, 14);
    expect(catPages).toHaveLength(10);
    catPages.forEach((p, idx) => {
      expect(p.kind).toBe("category");
      expect(p.category?.number).toBe(idx + 2);
      expect(p.categoryItems).toEqual(p.category?.items);
    });
    expect(PARAYANA_BOOK_PAGES[4].categoryItems).toHaveLength(11);
    const totalCatItems = catPages.reduce((s, p) => s + (p.categoryItems?.length ?? 0), 0);
    expect(totalCatItems).toBe(87);

    // Pages 15-18
    expect(PARAYANA_BOOK_PAGES[14].kind).toBe("episodes");
    expect(PARAYANA_BOOK_PAGES[14].episodes).toHaveLength(10);
    expect(PARAYANA_BOOK_PAGES[15].kind).toBe("quick-ref");
    expect(PARAYANA_BOOK_PAGES[15].quickRefs).toHaveLength(16);
    expect(PARAYANA_BOOK_PAGES[16].kind).toBe("daily-guidance");
    expect(PARAYANA_BOOK_PAGES[16].sevenDayItems).toHaveLength(7);
    expect(PARAYANA_BOOK_PAGES[16].practiceSteps).toHaveLength(6);
    expect(PARAYANA_BOOK_PAGES[17].kind).toBe("closing");

    // Verify all 12 Missing Sargas are integrated into their exact existing categories
    const integratedExpectations: Array<{
      catNumber: number;
      situation: string;
      kandaNumber: number;
      sargas: number[];
      sargaDisplay: string;
    }> = [
      { catNumber: 5, situation: "Correcting children's behaviour", kandaNumber: 2, sargas: [1, 2], sargaDisplay: "1, 2" },
      { catNumber: 5, situation: "Childlessness, to conceive (Putrakameshti)", kandaNumber: 1, sargas: [15, 16], sargaDisplay: "15, 16" },
      { catNumber: 8, situation: 'Stubborn or "incurable" diseases', kandaNumber: 6, sargas: [59], sargaDisplay: "59" },
      { catNumber: 2, situation: "Success in goals and undertakings", kandaNumber: 1, sargas: [75, 76], sargaDisplay: "75, 76" },
      { catNumber: 9, situation: "Being punished without fault", kandaNumber: 6, sargas: [117], sargaDisplay: "117" },
      { catNumber: 7, situation: "Work stuck with offices or officials", kandaNumber: 2, sargas: [100], sargaDisplay: "100" },
      { catNumber: 9, situation: "Avoiding an upcoming danger or hardship", kandaNumber: 6, sargas: [18], sargaDisplay: "18 (19 is in the second document)" },
      { catNumber: 3, situation: "Relief from all sorrows", kandaNumber: 6, sargas: [116], sargaDisplay: "116" },
      { catNumber: 11, situation: "Moksha (liberation)", kandaNumber: 2, sargas: [65, 66, 67, 68], sargaDisplay: "65, 66, 67, 68" },
      { catNumber: 4, situation: "Getting money when in need", kandaNumber: 2, sargas: [32], sargaDisplay: "32" },
      { catNumber: 11, situation: "Success in dharmic works", kandaNumber: 2, sargas: [21, 22, 23, 24, 25], sargaDisplay: "21, 22, 23, 24, 25" },
      { catNumber: 11, situation: "Unknowing offence towards God", kandaNumber: 5, sargas: [38], sargaDisplay: "38 (only within the 7-day plan)" },
    ];

    for (const exp of integratedExpectations) {
      const cat = PARAYANA_CATEGORIES.find((c) => c.number === exp.catNumber);
      expect(cat).toBeDefined();
      const found = cat!.items.find((i) => i.situation === exp.situation);
      expect(found, `Missing integrated entry: ${exp.situation}`).toBeDefined();
      expect(found!.sargaDisplay).toBe(exp.sargaDisplay);
      expect(found!.verifiedInLocalCorpus).toBe(true);
      for (const sNum of exp.sargas) {
        const route = resolveParayanaSargaRoute(exp.kandaNumber, sNum, true);
        expect(route).toMatch(/^\/kandas\/[a-z-]+-kanda\/\d+$/);
      }
    }

    // Source reference data remains preserved
    expect(MISSING_SARGAS_DOCUMENT.rows).toHaveLength(12);

    // TOC entries map to exact section pages
    for (const entry of PARAYANA_TOC_ENTRIES) {
      const targetPage = PARAYANA_BOOK_PAGES[entry.pageNumber - 1];
      expect(targetPage).toBeDefined();
      if (entry.id !== "sec-15") {
        expect(targetPage.tocId).toBe(entry.id);
      } else {
        expect(targetPage.kind).toBe("daily-guidance");
      }
    }

    // Navigation boundaries: desktop spread (step 2) & mobile single (step 1)
    expect(clampBookPage(0)).toBe(1);
    expect(clampBookPage(999)).toBe(18);
    expect(getSpreadStartPage(1)).toBe(1);
    expect(getSpreadStartPage(2)).toBe(1);
    expect(getSpreadStartPage(3)).toBe(3);
    expect(getSpreadStartPage(18)).toBe(17);

    expect(getPrevBookPage(1, true)).toBe(1);
    expect(getNextBookPage(1, true)).toBe(3);
    expect(getNextBookPage(18, true)).toBe(17);

    expect(getPrevBookPage(1, false)).toBe(1);
    expect(getNextBookPage(1, false)).toBe(2);
    expect(getNextBookPage(18, false)).toBe(18);
    expect(getPrevBookPage(18, false)).toBe(17);
  });

  it("provides localized non-English parayana.* UI translations across all 30 registered languages", () => {
    const enDict = TRANSLATIONS.en;
    const parayanaKeys = Object.keys(enDict).filter((k) => k.startsWith("parayana."));
    expect(parayanaKeys).toHaveLength(59);

    const allowedCognatesByLang: Record<string, string[]> = {
      fr: ["parayana.introTitle", "parayana.colKanda", "parayana.colSarga", "parayana.coverTitle", "parayana.pageShort"],
      es: ["parayana.colKanda", "parayana.colSarga", "parayana.coverTitle"],
      de: ["parayana.colKanda", "parayana.colSarga", "parayana.coverTitle"],
      it: ["parayana.colKanda", "parayana.colSarga", "parayana.coverTitle"],
      pt: ["parayana.colKanda", "parayana.colSarga", "parayana.coverTitle"],
      nl: ["parayana.colKanda", "parayana.colSarga", "parayana.openSarga", "parayana.coverTitle"],
      tr: ["parayana.colNo", "parayana.colKanda", "parayana.colSarga", "parayana.coverTitle"],
      id: ["parayana.colNo", "parayana.colKanda", "parayana.colSarga", "parayana.coverTitle"],
    };

    for (const lang of SUPPORTED_LANGUAGES) {
      if (lang.code === "en") continue;
      const dict = TRANSLATIONS[lang.code];
      const allowed = new Set(allowedCognatesByLang[lang.code] ?? []);
      const identicalToEn = parayanaKeys.filter(
        (k) => !allowed.has(k) && dict[k as keyof typeof dict] === enDict[k as keyof typeof enDict]
      );
      expect(
        identicalToEn,
        `Expected translated parayana.* keys for ${lang.code}, found English fallback`
      ).toEqual([]);
    }
  });

  it("audits every Sarga reference across categories, episodes, quick refs, and 7-day plan in both Digital Book and Normal View", () => {
    const rendererSrc = fs.readFileSync(
      path.join(ROOT, "components/SargaParayanaPageRenderer.tsx"),
      "utf8"
    );
    const clientSrc = fs.readFileSync(
      path.join(ROOT, "components/SargaParayanaGuideClient.tsx"),
      "utf8"
    );
    expect(rendererSrc).not.toContain('href="#"');
    expect(clientSrc).not.toContain('href="#"');
    expect(clientSrc).toContain("SargaBadgeLink");

    let totalRefs = 0;
    let totalClickableLinks = 0;
    let totalIntentionallyOverview = 0;

    for (const cat of PARAYANA_CATEGORIES) {
      for (const item of cat.items) {
        totalRefs += 1;
        const d = item.sargaDisplay.trim();
        if (!item.verifiedInLocalCorpus) {
          expect(item.secondaryHref).toBe("/kandas/sundara-kanda");
          totalIntentionallyOverview += 1;
          continue;
        }
        if (/^\d+(?:\s*,\s*\d+)+$/.test(d)) {
          const nums = d.split(/\s*,\s*/).map(Number);
          for (const n of nums) {
            const href = resolveParayanaSargaRoute(item.kandaNumber, n, true);
            expect(href, `Invalid comma Sarga ${item.kandaSlug} ${n}`).toBe(
              `/kandas/${item.kandaSlug}/${n}`
            );
            expect(getSargaDetail(item.kandaNumber, n)).not.toBeNull();
            totalClickableLinks += 1;
          }
        } else if (/^(\d+)\s+(\(.+\))$/.test(d)) {
          const n = Number(d.match(/^(\d+)\s+/)![1]);
          const href = resolveParayanaSargaRoute(item.kandaNumber, n, true);
          expect(href, `Invalid noted Sarga ${item.kandaSlug} ${n}`).toBe(
            `/kandas/${item.kandaSlug}/${n}`
          );
          expect(getSargaDetail(item.kandaNumber, n)).not.toBeNull();
          totalClickableLinks += 1;
        } else if (/\d+\s*[–-]\s*\d+/.test(d)) {
          const sel = resolveParayanaSelectionRoute(item.kandaNumber, d, true);
          expect(sel, `Invalid range ${item.kandaSlug} ${d}`).toMatch(
            new RegExp(`^/sarga-selection/${item.kandaSlug}/\\d+-\\d+$`)
          );
          totalClickableLinks += 1;
        } else {
          const href = resolveParayanaSargaRoute(item.kandaNumber, item.primarySarga, true);
          expect(href, `Invalid single Sarga ${item.kandaSlug} ${item.primarySarga}`).toBe(
            `/kandas/${item.kandaSlug}/${item.primarySarga}`
          );
          expect(getSargaDetail(item.kandaNumber, item.primarySarga!)).not.toBeNull();
          totalClickableLinks += 1;
        }
      }
    }

    for (const ep of TRADITIONAL_EPISODES) {
      totalRefs += 1;
      const href = resolveParayanaSargaRoute(ep.kandaNumber, ep.primarySarga, ep.verifiedInLocalCorpus);
      expect(href, `Invalid episode ${ep.episodeName}`).toBe(
        `/kandas/${ep.kandaSlug}/${ep.primarySarga}`
      );
      expect(getSargaDetail(ep.kandaNumber, ep.primarySarga!)).not.toBeNull();
      totalClickableLinks += 1;
    }

    for (const qr of QUICK_REFERENCES) {
      for (const tgt of qr.targets) {
        totalRefs += 1;
        if (!tgt.verifiedInLocalCorpus) {
          expect(tgt.kandaFallbackHref).toBe("/kandas/sundara-kanda");
          totalIntentionallyOverview += 1;
        } else if (/\d+\s*[–-]\s*\d+/.test(tgt.label)) {
          const sel = resolveParayanaSelectionRoute(tgt.kandaNumber, tgt.label, true);
          expect(sel).toMatch(new RegExp(`^/sarga-selection/${tgt.kandaSlug}/\\d+-\\d+$`));
          totalClickableLinks += 1;
        } else {
          const href = resolveParayanaSargaRoute(tgt.kandaNumber, tgt.primarySarga, true);
          expect(href).toBe(`/kandas/${tgt.kandaSlug}/${tgt.primarySarga}`);
          expect(getSargaDetail(tgt.kandaNumber, tgt.primarySarga!)).not.toBeNull();
          totalClickableLinks += 1;
        }
      }
    }

    for (const day of SEVEN_DAY_PARAYANAM) {
      totalRefs += 1;
      const sel = resolveParayanaSelectionRoute(day.kandaNumber, day.reading, true);
      const direct = resolveParayanaSargaRoute(day.kandaNumber, day.primarySarga, true);
      expect(Boolean(sel || direct)).toBe(true);
      expect(getSargaDetail(day.kandaNumber, day.primarySarga)).not.toBeNull();
      totalClickableLinks += 1;
    }

    expect(totalRefs).toBe(121);
    expect(totalIntentionallyOverview).toBe(2);
    expect(totalClickableLinks).toBe(129);
  });
});
