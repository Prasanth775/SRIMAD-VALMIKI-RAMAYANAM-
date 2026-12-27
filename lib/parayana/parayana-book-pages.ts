import {
  PARAYANA_KANDAS,
  PARAYANA_CATEGORIES,
  TRADITIONAL_EPISODES,
  QUICK_REFERENCES,
  SEVEN_DAY_PARAYANAM,
  DAILY_PRACTICE_STEPS,
  type ParayanaCategory,
  type ParayanaKandaRow,
  type ParayanaReferenceItem,
  type TraditionalEpisodeItem,
  type QuickReferenceItem,
  type SevenDayParayanamItem,
  type DailyPracticeStep,
} from "./sarga-parayana-guide";
import type { TranslationKey } from "@/lib/i18n/translations";

export type ParayanaBookPageKind =
  | "title-page"
  | "intro"
  | "toc"
  | "kandas"
  | "category"
  | "episodes"
  | "quick-ref"
  | "daily-guidance"
  | "closing";

export interface ParayanaTocEntry {
  id: string;
  pageNumber: number;
  labelKey: TranslationKey;
  rawLabel?: string;
}

export interface ParayanaBookPage {
  pageNumber: number;
  kind: ParayanaBookPageKind;
  tocId: string;
  sectionTitleKey?: TranslationKey;
  tocEntries?: ParayanaTocEntry[];
  kandas?: ParayanaKandaRow[];
  category?: ParayanaCategory;
  categoryItems?: ParayanaReferenceItem[];
  episodes?: TraditionalEpisodeItem[];
  quickRefs?: QuickReferenceItem[];
  sevenDayItems?: SevenDayParayanamItem[];
  practiceSteps?: DailyPracticeStep[];
}

export interface BuiltParayanaBook {
  pages: ParayanaBookPage[];
  tocEntries: ParayanaTocEntry[];
}

/**
 * Builds the exact 18-page document-style digital scripture book:
 *  1: Book title and invocation
 *  2: Introduction and important note
 *  3: Table of Contents
 *  4: Section 1 – Seven Kandas
 *  5–14: Sections 2–11 – One complete life-situation category per page
 *  15: Section 12 – Traditional Parayana Episodes
 *  16: Section 13 – Quick Reference
 *  17: Section 14 & Section 15 – Daily Parayanam guidance
 *  18: Section 17 – Final devotional closing (Section 16 remains absent)
 */
export function buildParayanaBook(): BuiltParayanaBook {
  const tocEntries: ParayanaTocEntry[] = [
    { id: "sec-intro", pageNumber: 2, labelKey: "parayana.introTitle" },
    { id: "sec-kandas", pageNumber: 4, labelKey: "parayana.sec1Title" },
    ...PARAYANA_CATEGORIES.map((c, idx) => ({
      id: c.tocId,
      pageNumber: 5 + idx,
      labelKey: c.titleKey as TranslationKey,
    })),
    { id: "sec-12", pageNumber: 15, labelKey: "parayana.sec12Title" },
    { id: "sec-13", pageNumber: 16, labelKey: "parayana.sec13Title" },
    { id: "sec-14", pageNumber: 17, labelKey: "parayana.sec14Title" },
    { id: "sec-15", pageNumber: 17, labelKey: "parayana.sec15Title" },
    { id: "sec-closing", pageNumber: 18, labelKey: "parayana.closingLabel" },
  ];

  const pages: ParayanaBookPage[] = [
    {
      pageNumber: 1,
      kind: "title-page",
      tocId: "sec-title",
      sectionTitleKey: "parayana.coverTitle",
    },
    {
      pageNumber: 2,
      kind: "intro",
      tocId: "sec-intro",
      sectionTitleKey: "parayana.introTitle",
    },
    {
      pageNumber: 3,
      kind: "toc",
      tocId: "sec-toc",
      sectionTitleKey: "parayana.tocTitle",
      tocEntries,
    },
    {
      pageNumber: 4,
      kind: "kandas",
      tocId: "sec-kandas",
      sectionTitleKey: "parayana.sec1Title",
      kandas: PARAYANA_KANDAS,
    },
    ...PARAYANA_CATEGORIES.map((category, idx) => ({
      pageNumber: 5 + idx,
      kind: "category" as const,
      tocId: category.tocId,
      sectionTitleKey: category.titleKey as TranslationKey,
      category,
      categoryItems: category.items,
    })),
    {
      pageNumber: 15,
      kind: "episodes",
      tocId: "sec-12",
      sectionTitleKey: "parayana.sec12Title",
      episodes: TRADITIONAL_EPISODES,
    },
    {
      pageNumber: 16,
      kind: "quick-ref",
      tocId: "sec-13",
      sectionTitleKey: "parayana.sec13Title",
      quickRefs: QUICK_REFERENCES,
    },
    {
      pageNumber: 17,
      kind: "daily-guidance",
      tocId: "sec-14",
      sectionTitleKey: "parayana.sec14Title",
      sevenDayItems: SEVEN_DAY_PARAYANAM,
      practiceSteps: DAILY_PRACTICE_STEPS,
    },
    {
      pageNumber: 18,
      kind: "closing",
      tocId: "sec-closing",
    },
  ];

  return { pages, tocEntries };
}

const BUILT_BOOK = buildParayanaBook();

export const PARAYANA_BOOK_PAGES: ParayanaBookPage[] = BUILT_BOOK.pages;
export const PARAYANA_TOTAL_PAGES = PARAYANA_BOOK_PAGES.length; // 18
export const PARAYANA_TOC_ENTRIES: ParayanaTocEntry[] = BUILT_BOOK.tocEntries;

/** Clamp a 1-based page number to [1, totalPages]. */
export function clampBookPage(page: number, totalPages = PARAYANA_TOTAL_PAGES): number {
  if (!Number.isFinite(page)) return 1;
  return Math.max(1, Math.min(totalPages, Math.floor(page)));
}

/**
 * Given any 1-based page number, return the 1-based odd left page of its two-page spread.
 */
export function getSpreadStartPage(page: number, totalPages = PARAYANA_TOTAL_PAGES): number {
  const clamped = clampBookPage(page, totalPages);
  return clamped % 2 === 1 ? clamped : clamped - 1;
}

/** Compute next page (step = 2 for desktop spread, step = 1 for mobile/tablet single page). */
export function getNextBookPage(
  currentPage: number,
  isSpread: boolean,
  totalPages = PARAYANA_TOTAL_PAGES
): number {
  if (isSpread) {
    const start = getSpreadStartPage(currentPage, totalPages);
    const maxStart = totalPages % 2 === 1 ? totalPages : totalPages - 1;
    return Math.min(maxStart, start + 2);
  }
  return clampBookPage(currentPage + 1, totalPages);
}

/** Compute previous page (step = 2 for desktop spread, step = 1 for mobile/tablet single page). */
export function getPrevBookPage(
  currentPage: number,
  isSpread: boolean,
  totalPages = PARAYANA_TOTAL_PAGES
): number {
  if (isSpread) {
    const start = getSpreadStartPage(currentPage, totalPages);
    return Math.max(1, start - 2);
  }
  return clampBookPage(currentPage - 1, totalPages);
}

export {
  PARAYANA_KANDAS,
  PARAYANA_CATEGORIES,
  TRADITIONAL_EPISODES,
  QUICK_REFERENCES,
  SEVEN_DAY_PARAYANAM,
  DAILY_PRACTICE_STEPS,
};
