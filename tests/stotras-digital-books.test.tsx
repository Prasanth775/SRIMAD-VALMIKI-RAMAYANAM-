import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SRI_RAMA_STOTRAS_BOOK } from "@/lib/stotras/sri-rama-stotras";
import { HANUMAN_STOTRAS_BOOK } from "@/lib/stotras/hanuman-stotras";
import { buildStotraBookPages } from "@/lib/stotras/stotra-book-pages";
import {
  TRANSLITERATION_SCRIPT_OPTIONS,
  teluguToDevanagari,
  teluguToIast,
  transliterateTeluguLine,
  transliterateTeluguToScript,
} from "@/lib/stotras/telugu-transliterate";
import { COMPLETED_LANGUAGE_CODES, AVAILABLE_UI_LANGUAGES } from "@/lib/i18n/languages";
import { getStotraUiStrings, STOTRA_UI_TRANSLATIONS } from "@/lib/stotras/stotra-ui-i18n";
import { getStotraTranslationInventory } from "@/lib/stotras/translation-inventory";
import { getEnrichedStotraBook } from "@/lib/stotras/load-complete-translations";
import { I18nProvider } from "@/lib/i18n/I18nContext";
import { TRANSLATIONS } from "@/lib/i18n/translations";
import { StotraDigitalBookClient } from "@/components/StotraDigitalBookClient";
import { SthothrasTwoBooksClient } from "@/components/SthothrasTwoBooksClient";

const ROOT = process.cwd();

describe("Sri Rama & Hanuman Stotras Digital Books", () => {
  it("contains all 9 Sri Rama Stotras and all 9 Hanuman Stotras in exact PDF order", () => {
    expect(SRI_RAMA_STOTRAS_BOOK.stotras.map((s) => s.titleTe)).toEqual([
      "1. శ్రీ రామ రక్షా స్తోత్రమ్",
      "2. శ్రీ రామ అష్టోత్తరశతనామ స్తోత్రమ్",
      "3. శ్రీ రామ సహస్రనామ స్తోత్రమ్",
      "4. శ్రీ రామాష్టకమ్",
      "5. శ్రీ రామ పంచరత్నమ్",
      "6. శ్రీ రామ ఆపదుద్ధారణ స్తోత్రమ్",
      "7. శ్రీ రామ భుజంగప్రయాత స్తోత్రమ్",
      "8. శ్రీ రామ హృదయమ్",
      "9. శ్రీ రామ స్తవరాజ స్తోత్రమ్",
    ]);

    expect(HANUMAN_STOTRAS_BOOK.stotras.map((s) => s.titleTe)).toEqual([
      "1. శ్రీ హనుమాన్ చాలీసా",
      "2. శ్రీ పంచముఖ హనుమత్ కవచమ్",
      "3. శ్రీ ఆంజనేయ అష్టోత్తరశతనామ స్తోత్రమ్",
      "4. శ్రీ హనుమత్ సహస్రనామ స్తోత్రమ్",
      "5. శ్రీ సంకటమోచన హనుమాన్ అష్టకమ్",
      "6. శ్రీ హనుమత్ పంచరత్నమ్",
      "7. శ్రీ హనుమత్ కవచమ్",
      "8. శ్రీ ఆంజనేయ ద్వాదశనామ స్తోత్రమ్",
      "9. శ్రీ హనుమద్ బడబానల స్తోత్రమ్",
    ]);

    for (const book of [SRI_RAMA_STOTRAS_BOOK, HANUMAN_STOTRAS_BOOK]) {
      for (const stotra of book.stotras) {
        expect(stotra.sections.length).toBeGreaterThan(0);
        const totalLines = stotra.sections.reduce((acc, sec) => acc + sec.lines.length, 0);
        expect(totalLines).toBeGreaterThan(5);
      }
    }
  });

  it("paginates both books with Title, TOC, and valid stotra start pages", () => {
    for (const book of [SRI_RAMA_STOTRAS_BOOK, HANUMAN_STOTRAS_BOOK]) {
      const built = buildStotraBookPages(book);
      expect(built.pages[0].kind).toBe("title");
      expect(built.pages[1].kind).toBe("toc");
      if (built.pages[1].kind === "toc") {
        expect(built.pages[1].tocEntries).toHaveLength(9);
        for (const entry of built.pages[1].tocEntries) {
          expect(entry.startPage).toBeGreaterThanOrEqual(3);
          const target = built.pages[entry.startPage - 1];
          expect(target.kind).toBe("stotra");
          if (target.kind === "stotra") {
            expect(target.stotra.id).toBe(entry.stotra.id);
          }
        }
      }
    }
  });

  it("transliterates Telugu script deterministically to IAST and Devanagari, returning null for unsupported scripts", () => {
    expect(teluguToIast("శ్రీ రామ")).toContain("śrī rāma");
    expect(teluguToDevanagari("శ్రీ రామ")).toContain("श्री राम");
    expect(transliterateTeluguLine("జయ హనుమాన", "en")).toContain("jaya hanumāna");
    expect(transliterateTeluguLine("జయ హనుమాన", "hi")).toContain("जय हनुमान");
    expect(transliterateTeluguLine("జయ హనుమాన", "ja")).toBeNull();
    expect(transliterateTeluguLine("జయ హనుమాన", "ar")).toBeNull();
  });

  it("supports the exact 10 header UI languages across Sthothras UI and updates opened book immediately", () => {
    expect(COMPLETED_LANGUAGE_CODES).toEqual([
      "en",
      "te",
      "hi",
      "ta",
      "kn",
      "bn",
      "mr",
      "gu",
      "ml",
      "pa",
    ]);

    for (const code of COMPLETED_LANGUAGE_CODES) {
      expect(STOTRA_UI_TRANSLATIONS[code]).toBeDefined();
      const ui = getStotraUiStrings(code);
      expect(ui.tapToOpen.length).toBeGreaterThan(0);
      expect(ui.backToBooks.length).toBeGreaterThan(0);
      expect(ui.translationUnavailableNotice.length).toBeGreaterThan(0);
    }

    for (const bookId of ["rama", "hanuman"] as const) {
      const html = renderToStaticMarkup(
        <I18nProvider>
          <StotraDigitalBookClient
            bookId={bookId}
            sourceBook={getEnrichedStotraBook(
              bookId === "rama" ? SRI_RAMA_STOTRAS_BOOK : HANUMAN_STOTRAS_BOOK
            )}
            initialOpen={true}
          />
        </I18nProvider>
      );
      expect(html).toContain("stotra-book-open");
      expect(html).toContain(`stotra-book-binding-${bookId}`);
      expect(html).toContain('data-testid="stotra-translation-select"');
      expect(html).toContain('<option value="original"');
      expect(html).toContain("Original Telugu");
      for (const lang of AVAILABLE_UI_LANGUAGES) {
        expect(html).toContain(`value="${lang.code}"`);
        expect(html).toContain(`${lang.nativeName} (${lang.englishName})`);
      }
      // Script toggle buttons (Telugu Script / IAST / Devanagari) must be completely removed from the book UI
      expect(html).not.toContain('data-testid="stotra-script-telugu"');
      expect(html).not.toContain('data-testid="stotra-script-iast"');
      expect(html).not.toContain('data-testid="stotra-script-devanagari"');
      expect(html).not.toContain("Telugu Script");
      expect(html).not.toContain(">IAST<");
      expect(html).not.toContain(">Devanagari<");
      // Speaker / audio button must be completely removed from the book UI
      expect(html).not.toContain("Mute page-turn sound");
      expect(html).not.toContain("Enable page-turn sound");
      // Non-header languages must NOT appear in the book translation dropdown
      expect(html).not.toContain('value="fr"');
      expect(html).not.toContain('value="pt"');
      expect(html).not.toContain('value="ru"');
    }

    // Verify translation inventory is 9/9 complete verse translations for ALL 10 languages in BOTH books
    const inventory = getStotraTranslationInventory();
    expect(inventory).toHaveLength(2);
    for (const bookInv of inventory) {
      expect(bookInv.languages).toHaveLength(10);
      for (const langStatus of bookInv.languages) {
        expect(langStatus.completeVerseCount).toBe(9);
        expect(langStatus.missingCompleteStotraIds).toHaveLength(0);
      }
    }

    // Verify enriched book builds complete translated pages for all 10 languages
    for (const baseBook of [SRI_RAMA_STOTRAS_BOOK, HANUMAN_STOTRAS_BOOK]) {
      const enriched = getEnrichedStotraBook(baseBook);
      for (const code of COMPLETED_LANGUAGE_CODES) {
        const built = buildStotraBookPages(enriched, code);
        const stotraPages = built.pages.filter((p) => p.kind === "stotra");
        expect(stotraPages.length).toBeGreaterThanOrEqual(9);
        for (const p of stotraPages) {
          if (p.kind === "stotra") {
            expect(p.isCompleteTranslation).toBe(true);
            expect(p.lines.every((l) => l.trim().length > 0)).toBe(true);
          }
        }
      }
    }

    expect(fs.existsSync(path.join(ROOT, "data/stotras/complete-translations.json"))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, "docs/stotras/STOTRAS_COMPLETE_TRANSLATIONS.md"))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, "docs/stotras/TRANSLATION_VALIDATION_REPORT.md"))).toBe(true);

    // Verify Page 1 and Page 2 (TOC) update across all 10 Book Translation languages in BOTH books, with zero duplicate numbering
    for (const bookId of ["rama", "hanuman"] as const) {
      const enrichedSource = getEnrichedStotraBook(
        bookId === "rama" ? SRI_RAMA_STOTRAS_BOOK : HANUMAN_STOTRAS_BOOK
      );
      const origHtml = renderToStaticMarkup(
        <I18nProvider>
          <StotraDigitalBookClient
            bookId={bookId}
            sourceBook={enrichedSource}
            initialOpen={true}
            initialTranslationLang="original"
          />
        </I18nProvider>
      );
      expect(origHtml).not.toContain("1. 1.");
      expect(origHtml).toContain(
        bookId === "rama" ? "1. శ్రీ రామ రక్షా స్తోత్రమ్" : "1. శ్రీ హనుమాన్ చాలీసా"
      );

      for (const code of COMPLETED_LANGUAGE_CODES) {
        expect(fs.existsSync(path.join(ROOT, `data/stotras/split/${bookId}/${code}.json`))).toBe(true);
        const ui = getStotraUiStrings(code);
        const langHtml = renderToStaticMarkup(
          <I18nProvider>
            <StotraDigitalBookClient
              bookId={bookId}
              sourceBook={enrichedSource}
              initialOpen={true}
              initialTranslationLang={code}
            />
          </I18nProvider>
        ).replace(/&#x27;/g, "'");
        expect(langHtml).toContain(bookId === "rama" ? ui.ramaTitle : ui.hanumanTitle);
        expect(langHtml).toContain(
          bookId === "rama" ? ui.ramaCoverDescription : ui.hanumanCoverDescription
        );
        expect(langHtml).toContain(ui.tableOfContents);
        expect(langHtml).toContain(ui.tocHint);
        expect(langHtml).not.toContain("1. 1.");
        expect(langHtml).not.toContain("1. १.");
        expect(langHtml).not.toContain("1. ૧.");
        expect(langHtml).not.toContain("1. ১.");
      }
    }

    // Opened book & landing page render Telugu UI when header language is Telugu ("te")
    const teLandingHtml = renderToStaticMarkup(
      <I18nProvider initialLanguage="te" initialDictionary={TRANSLATIONS.te}>
        <SthothrasTwoBooksClient />
      </I18nProvider>
    );
    expect(teLandingHtml).toContain("తెరవడానికి తాకండి");
    expect(teLandingHtml).toContain("9 పవిత్ర స్తోత్రములు");

    const teOpenHtml = renderToStaticMarkup(
      <I18nProvider initialLanguage="te" initialDictionary={TRANSLATIONS.te}>
        <StotraDigitalBookClient
          bookId="hanuman"
          sourceBook={HANUMAN_STOTRAS_BOOK}
          initialOpen={true}
        />
      </I18nProvider>
    );
    expect(teOpenHtml).toContain("విషయసూచిక");
    expect(teOpenHtml).toContain("తరువాతి పేజీ");

    // Opened book & landing page render Hindi UI when header language is Hindi ("hi")
    const hiOpenHtml = renderToStaticMarkup(
      <I18nProvider initialLanguage="hi" initialDictionary={TRANSLATIONS.hi}>
        <StotraDigitalBookClient
          bookId="rama"
          sourceBook={SRI_RAMA_STOTRAS_BOOK}
          initialOpen={true}
        />
      </I18nProvider>
    );
    expect(hiOpenHtml).toContain("विषय-सूची");
    expect(hiOpenHtml).toContain("अगला पृष्ठ");
  });

  it("renders matching circular logos on both covers side by side and keeps a single sidebar entry", () => {
    expect(fs.existsSync(path.join(ROOT, "public/images/hanuman-book-logo.jpg"))).toBe(true);

    const twoBooksHtml = renderToStaticMarkup(
      <I18nProvider>
        <SthothrasTwoBooksClient />
      </I18nProvider>
    );
    expect(twoBooksHtml).toContain("stotra-two-books-stage");
    expect(twoBooksHtml).toContain("md:grid-cols-2");
    expect(twoBooksHtml).toContain("stotra-book-cover-rama");
    expect(twoBooksHtml).toContain("stotra-book-cover-hanuman");
    expect(twoBooksHtml).toContain("/images/bala-rama-logo.jpg");
    expect(twoBooksHtml).toContain("/images/hanuman-book-logo.jpg");
    // Matching circular logo frame dimensions; Sri Rama object-contain & Hanuman object-cover edge-to-edge
    expect(twoBooksHtml).toContain('data-testid="rama-book-logo-frame" class="mx-auto w-20 h-20 sm:w-24 sm:h-24 p-1 rounded-full');
    expect(twoBooksHtml).toContain('data-testid="hanuman-book-logo-frame" class="mx-auto w-20 h-20 sm:w-24 sm:h-24 p-1 rounded-full');
    expect(twoBooksHtml).toContain("object-cover object-center rounded-full");

    const sidebarSrc = fs.readFileSync(path.join(ROOT, "components/AppSidebar.tsx"), "utf8");
    expect(sidebarSrc).toContain('labelKey: "nav.sthothras", href: "/sthothras", matchPrefix: "/sthothras"');
    expect(sidebarSrc).not.toContain('href="/sthothras/sri-rama"');
    expect(sidebarSrc).not.toContain('href="/sthothras/hanuman"');

    const clientSrc = fs.readFileSync(path.join(ROOT, "components/StotraDigitalBookClient.tsx"), "utf8");
    expect(clientSrc).not.toContain("setLanguage(");
    expect(clientSrc).not.toContain("PHALASTUTHI_LANGUAGES");
    expect(clientSrc).toContain("dark:");
  });

  it("transliterates all 18 stotras across all 10 scripts while preserving line counts and exact Telugu source", () => {
    expect(TRANSLITERATION_SCRIPT_OPTIONS.map((o) => o.code)).toEqual([
      "te",
      "en",
      "hi",
      "ta",
      "kn",
      "bn",
      "mr",
      "gu",
      "ml",
      "pa",
    ]);

    const allBooks = [SRI_RAMA_STOTRAS_BOOK, HANUMAN_STOTRAS_BOOK];
    for (const book of allBooks) {
      expect(book.stotras).toHaveLength(9);
      for (const stotra of book.stotras) {
        for (const opt of TRANSLITERATION_SCRIPT_OPTIONS) {
          const titleOut = transliterateTeluguToScript(stotra.titleTe, opt.code);
          expect(titleOut.trim().length).toBeGreaterThan(0);
          if (opt.code === "te") {
            expect(titleOut).toBe(stotra.titleTe);
          } else {
            expect(titleOut).not.toMatch(/[\u0C00-\u0C7F]/);
          }

          for (const section of stotra.sections) {
            const outLines = section.lines.map((line) =>
              transliterateTeluguToScript(line, opt.code)
            );
            expect(outLines).toHaveLength(section.lines.length);
            if (opt.code === "te") {
              expect(outLines).toEqual(section.lines);
            } else {
              for (const outLine of outLines) {
                expect(outLine).not.toMatch(/[\u0C00-\u0C7F]/);
              }
            }
          }
        }
      }
    }
  });

  it("renders independent Book Translation and Transliteration dropdowns in both books and views", () => {
    for (const bookId of ["rama", "hanuman"] as const) {
      const enrichedSource = getEnrichedStotraBook(
        bookId === "rama" ? SRI_RAMA_STOTRAS_BOOK : HANUMAN_STOTRAS_BOOK
      );
      const bookOpenHtml = renderToStaticMarkup(
        <I18nProvider>
          <StotraDigitalBookClient
            bookId={bookId}
            sourceBook={enrichedSource}
            initialOpen={true}
          />
        </I18nProvider>
      );
      expect(bookOpenHtml).toContain('data-testid="stotra-translation-select"');
      expect(bookOpenHtml).toContain('data-testid="stotra-transliteration-select"');
      expect(bookOpenHtml).toContain("Book Translation:");
      expect(bookOpenHtml).toContain("Transliteration:");
      for (const opt of TRANSLITERATION_SCRIPT_OPTIONS) {
        expect(bookOpenHtml).toContain(opt.label);
      }

      // Independent selection: English translation + Devanagari (Hindi) transliteration
      const dualHtml = renderToStaticMarkup(
        <I18nProvider>
          <StotraDigitalBookClient
            bookId={bookId}
            sourceBook={enrichedSource}
            initialOpen={true}
            initialViewMode="normal"
            initialTranslationLang="en"
            initialTransliterationLang="hi"
          />
        </I18nProvider>
      );
      expect(dualHtml).toContain('data-testid="stotra-normal-translation-select"');
      expect(dualHtml).toContain('data-testid="stotra-normal-transliteration-select"');
      expect(dualHtml).toContain('data-testid="stotra-translation-panel"');
      expect(dualHtml).toContain('data-testid="stotra-normal-transliterated-source-block"');
      // Devanagari script appears in the transliterated original stotra block
      expect(dualHtml).toMatch(/[\u0900-\u097F]/);
    }
  });

  it("contains corrected Sri Rama Raksha Stotram colophon and Sri Rama Hridayam Shloka 20 in all 10 languages", () => {
    const ramaEnriched = getEnrichedStotraBook(SRI_RAMA_STOTRAS_BOOK);
    const raksha = ramaEnriched.stotras.find((s) => s.id === "sri-rama-raksha-stotram")!;
    const hridayam = ramaEnriched.stotras.find((s) => s.id === "sri-rama-hridayam")!;

    for (const lang of COMPLETED_LANGUAGE_CODES) {
      const rakshaLines = raksha.completeTranslations![lang]!.flatMap((s) => s.lines);
      expect(rakshaLines.join("\n")).not.toContain("Padma Purana");
      expect(rakshaLines.join("\n")).not.toContain("పద్మపురాణ");

      const hridayamLines = hridayam.completeTranslations![lang]!.flatMap((s) => s.lines);
      expect(hridayamLines.length).toBeGreaterThan(20);
      // Shloka 20 is in section 1, verse 6; ensure it is non-empty in all 10 languages
      expect(hridayam.completeTranslations![lang]![1].lines[6].trim().length).toBeGreaterThan(30);
    }

    // Verify Sri Rama book uses orange/saffron headings and Hanuman book uses blue headings
    const ramaOpenHtml = renderToStaticMarkup(
      <I18nProvider>
        <StotraDigitalBookClient
          bookId="rama"
          sourceBook={SRI_RAMA_STOTRAS_BOOK}
          initialOpen={true}
        />
      </I18nProvider>
    );
    expect(ramaOpenHtml).toContain("text-[#C2410C]");

    const hanumanOpenHtml = renderToStaticMarkup(
      <I18nProvider>
        <StotraDigitalBookClient
          bookId="hanuman"
          sourceBook={HANUMAN_STOTRAS_BOOK}
          initialOpen={true}
        />
      </I18nProvider>
    );
    expect(hanumanOpenHtml).toContain("text-[#0369A1]");
  });
});
