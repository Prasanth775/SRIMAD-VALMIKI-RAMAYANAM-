"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Globe,
  Info,
  List,
  RotateCcw,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import {
  AVAILABLE_UI_LANGUAGES,
  resolveAvailableUILanguage,
  type SupportedLanguage,
} from "@/lib/i18n/languages";
import { getStotraUiStrings } from "@/lib/stotras/stotra-ui-i18n";
import {
  TRANSLITERATION_SCRIPT_OPTIONS,
  transliterateTeluguToScript,
} from "@/lib/stotras/telugu-transliterate";
import {
  applyBookTranslationPayload,
  getCachedBookTranslations,
  loadBookTranslations,
} from "@/lib/stotras/load-book-translations";
import { buildStotraBookPages, type StotraBookPage } from "@/lib/stotras/stotra-book-pages";
import type { StotraBook, StotraBookId, StotraItem } from "@/lib/stotras/types";

export interface StotraDigitalBookClientProps {
  bookId: StotraBookId;
  sourceBook?: StotraBook;
  initialOpen?: boolean;
  initialViewMode?: "book" | "normal";
  initialTranslationLang?: BookTranslationSelection;
  initialTransliterationLang?: SupportedLanguage;
  onBackToBooks?: () => void;
}

interface ThemeTokens {
  coverClass: string;
  bindingClass: string;
  paperClass: string;
  bindingBorder: string;
  accentText: string;
  accentMuted: string;
  headingText: string;
  bodyText: string;
  subText: string;
  toolbarBg: string;
  buttonBg: string;
  activePill: string;
  cardBg: string;
  cardBorder: string;
  coverAccent: string;
  coverRing: string;
  coverCta: string;
  readBtn: string;
  noticeBg: string;
}

const RAMA_THEME: ThemeTokens = {
  coverClass: "stotra-book-cover-rama",
  bindingClass: "stotra-book-binding-rama",
  paperClass: "stotra-book-paper-rama",
  bindingBorder: "border-[#1B4B7A] dark:border-[#2C5E8F]",
  accentText: "text-[#0369A1] dark:text-[#7DD3FC]",
  accentMuted: "text-[#0C4A6E]/80 dark:text-[#BAE6FD]/80",
  headingText: "text-[#C2410C] dark:text-[#FDBA74]",
  bodyText: "text-[#0F2942] dark:text-[#E2EFFA]",
  subText: "text-[#1E4B72]/85 dark:text-[#B8D7F2]",
  toolbarBg: "bg-[#EBF5FF]/95 dark:bg-[#112031]/95 border-[#7DD3FC]/60 dark:border-[#38BDF8]/35",
  buttonBg:
    "bg-[#FFFFFF] dark:bg-[#182B40] hover:bg-[#DCEEFF] dark:hover:bg-[#1F3752] border-[#93C5FD]/70 dark:border-[#38BDF8]/40 text-[#0C2D48] dark:text-[#E8F4FD]",
  activePill:
    "bg-[#0369A1] text-white border-[#0369A1] dark:bg-[#38BDF8] dark:text-[#082032] dark:border-[#38BDF8]",
  cardBg: "bg-[#FFFFFF]/90 dark:bg-[#182A3E]/90",
  cardBorder: "border-[#93C5FD]/60 dark:border-[#38BDF8]/30",
  coverAccent: "text-[#BAE6FD]",
  coverRing: "border-[#BAE6FD]/70 ring-[#7DD3FC]/30",
  coverCta: "bg-gradient-to-r from-[#7DD3FC] via-[#E0F2FE] to-[#7DD3FC] text-[#08243E]",
  readBtn:
    "bg-gradient-to-r from-[#BAE6FD] via-[#E0F2FE] to-[#93C5FD] text-[#08243E] border-[#38BDF8]",
  noticeBg:
    "bg-[#E0F2FE]/80 dark:bg-[#16304A]/85 border-[#7DD3FC]/70 dark:border-[#38BDF8]/40 text-[#0C4A6E] dark:text-[#BAE6FD]",
};

const HANUMAN_THEME: ThemeTokens = {
  coverClass: "stotra-book-cover-hanuman",
  bindingClass: "stotra-book-binding-hanuman",
  paperClass: "stotra-book-paper-hanuman",
  bindingBorder: "border-[#7C2D12] dark:border-[#9A3412]",
  accentText: "text-[#C2410C] dark:text-[#FDBA74]",
  accentMuted: "text-[#9A3412]/80 dark:text-[#FED7AA]/85",
  headingText: "text-[#0369A1] dark:text-[#7DD3FC]",
  bodyText: "text-[#431407] dark:text-[#FCECE0]",
  subText: "text-[#7C2D12]/85 dark:text-[#F5CBA7]",
  toolbarBg: "bg-[#FFF3E4]/95 dark:bg-[#241610]/95 border-[#FDBA74]/70 dark:border-[#FB923C]/40",
  buttonBg:
    "bg-[#FFFFFF] dark:bg-[#2E1C14] hover:bg-[#FFE8CC] dark:hover:bg-[#3A2319] border-[#FDBA74]/75 dark:border-[#FB923C]/40 text-[#431407] dark:text-[#FFF1E6]",
  activePill:
    "bg-[#C2410C] text-white border-[#C2410C] dark:bg-[#FB923C] dark:text-[#2B0F05] dark:border-[#FB923C]",
  cardBg: "bg-[#FFFFFF]/90 dark:bg-[#2A1A12]/90",
  cardBorder: "border-[#FDBA74]/65 dark:border-[#FB923C]/30",
  coverAccent: "text-[#FED7AA]",
  coverRing: "border-[#FED7AA]/75 ring-[#FB923C]/30",
  coverCta: "bg-gradient-to-r from-[#FDBA74] via-[#FFEDD5] to-[#FDBA74] text-[#431407]",
  readBtn:
    "bg-gradient-to-r from-[#FED7AA] via-[#FFEDD5] to-[#FDBA74] text-[#431407] border-[#FB923C]",
  noticeBg:
    "bg-[#FFEDD5]/85 dark:bg-[#361E14]/85 border-[#FDBA74]/70 dark:border-[#FB923C]/40 text-[#7C2D12] dark:text-[#FED7AA]",
};

export type BookTranslationSelection = "original" | SupportedLanguage;

export const StotraDigitalBookClient: React.FC<StotraDigitalBookClientProps> = ({
  bookId,
  sourceBook,
  initialOpen = false,
  initialViewMode = "book",
  initialTranslationLang = "original",
  initialTransliterationLang = "te",
  onBackToBooks,
}) => {
  const { language, t } = useI18n();
  const activeLang = resolveAvailableUILanguage(language);
  const ui = getStotraUiStrings(activeLang);

  const [book, setBook] = useState<StotraBook>(() => {
    const base: StotraBook = sourceBook ?? {
      id: bookId,
      routePath: bookId === "rama" ? "/sthothras/sri-rama" : "/sthothras/hanuman",
      titleEn: bookId === "rama" ? "Sri Rama Stotras" : "Hanuman Stotras",
      titleTe: bookId === "rama" ? "శ్రీరామ స్తోత్రములు" : "శ్రీ హనుమాన్ స్తోత్రములు",
      subtitleEn: "",
      subtitleTe: "",
      coverDescriptionEn: "",
      coverDescriptionTe: "",
      sourceNoteEn: "",
      sourceNoteTe: "",
      stotras: [],
    };
    if (initialTranslationLang !== "original") {
      const cached = getCachedBookTranslations(bookId, initialTranslationLang);
      if (cached) {
        return applyBookTranslationPayload(base, cached);
      }
    }
    return base;
  });
  const [isLoadingTranslation, setIsLoadingTranslation] = useState(false);
  const theme = bookId === "rama" ? RAMA_THEME : HANUMAN_THEME;

  useEffect(() => {
    if (sourceBook) {
      setBook((prev) => {
        if (prev.stotras.length > 0 && prev.id === sourceBook.id) return prev;
        return sourceBook;
      });
      return;
    }

    let cancelled = false;
    const loadSource =
      bookId === "rama"
        ? import("@/lib/stotras/sri-rama-stotras").then((m) => m.SRI_RAMA_STOTRAS_BOOK)
        : import("@/lib/stotras/hanuman-stotras").then((m) => m.HANUMAN_STOTRAS_BOOK);

    void loadSource.then((loadedBook) => {
      if (cancelled) return;
      setBook(loadedBook);
    });

    return () => {
      cancelled = true;
    };
  }, [bookId, sourceBook]);

  const [isOpen, setIsOpen] = useState(initialOpen);
  const [isOpening, setIsOpening] = useState(false);
  const [viewMode, setViewMode] = useState<"book" | "normal">(initialViewMode);
  const [bookTranslationLang, setBookTranslationLang] =
    useState<BookTranslationSelection>(initialTranslationLang);
  const [transliterationLang, setTransliterationLang] =
    useState<SupportedLanguage>(initialTransliterationLang);

  const handleBookTranslationChange = useCallback(
    (nextLang: BookTranslationSelection) => {
      if (nextLang === "original") {
        setBookTranslationLang("original");
        return;
      }

      if (book.stotras.some((s) => Boolean(s.completeTranslations?.[nextLang]))) {
        setBookTranslationLang(nextLang);
        return;
      }

      const cached = getCachedBookTranslations(bookId, nextLang);
      if (cached) {
        setBook((prev) => applyBookTranslationPayload(prev, cached));
        setBookTranslationLang(nextLang);
        return;
      }

      setIsLoadingTranslation(true);
      void loadBookTranslations(bookId, nextLang)
        .then((payload) => {
          if (!payload) return;
          setBook((prev) => applyBookTranslationPayload(prev, payload));
          setBookTranslationLang(nextLang);
        })
        .finally(() => {
          setIsLoadingTranslation(false);
        });
    },
    [book.stotras, bookId]
  );

  useEffect(() => {
    if (
      initialTranslationLang !== "original" &&
      book.stotras.length > 0 &&
      !book.stotras.some((s) => Boolean(s.completeTranslations?.[initialTranslationLang]))
    ) {
      handleBookTranslationChange(initialTranslationLang);
    }
  }, [book.stotras, handleBookTranslationChange, initialTranslationLang]);

  const selectedTransliterationMeta = useMemo(
    () =>
      TRANSLITERATION_SCRIPT_OPTIONS.find((opt) => opt.code === transliterationLang) ??
      TRANSLITERATION_SCRIPT_OPTIONS[0],
    [transliterationLang]
  );

  const transliterateText = useCallback(
    (text: string) => transliterateTeluguToScript(text, transliterationLang),
    [transliterationLang]
  );

  const built = useMemo(
    () => buildStotraBookPages(book, bookTranslationLang),
    [book, bookTranslationLang]
  );
  const totalPages = built.pages.length;

  const selectedTranslationMeta = useMemo(
    () =>
      bookTranslationLang === "original"
        ? null
        : AVAILABLE_UI_LANGUAGES.find((l) => l.code === bookTranslationLang) ?? null,
    [bookTranslationLang]
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [isDesktopSpread, setIsDesktopSpread] = useState(true);
  const [turnDirection, setTurnDirection] = useState<"next" | "prev" | null>(null);
  const [turnKey, setTurnKey] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const touchStartXRef = useRef<number | null>(null);
  const turnTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const check = () => {
      setIsDesktopSpread(window.innerWidth >= 1024);
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    return () => {
      if (turnTimerRef.current) window.clearTimeout(turnTimerRef.current);
    };
  }, []);

  const triggerTurnAnimation = useCallback((dir: "next" | "prev") => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    setTurnDirection(dir);
    setTurnKey((k) => k + 1);
    if (turnTimerRef.current) window.clearTimeout(turnTimerRef.current);
    turnTimerRef.current = window.setTimeout(() => {
      setTurnDirection(null);
    }, 650);
  }, []);

  const handleOpenBook = useCallback(() => {
    if (isOpening || isOpen) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setIsOpen(true);
      setCurrentPage(1);
      return;
    }
    setIsOpening(true);
    window.setTimeout(() => {
      setIsOpening(false);
      setIsOpen(true);
      setCurrentPage(1);
    }, 450);
  }, [isOpening, isOpen]);

  const handleBackToCover = useCallback(() => {
    setIsOpen(false);
    setViewMode("book");
    setCurrentPage(1);
  }, []);

  const step = isDesktopSpread ? 2 : 1;

  const spreadLeftPageNum = isDesktopSpread
    ? currentPage % 2 === 1
      ? currentPage
      : currentPage - 1
    : currentPage;

  const spreadRightPageNum = isDesktopSpread ? spreadLeftPageNum + 1 : null;

  const isFirstPage = spreadLeftPageNum <= 1;
  const isLastPage = isDesktopSpread
    ? spreadLeftPageNum + 1 >= totalPages
    : currentPage >= totalPages;

  const handlePrevPage = useCallback(() => {
    if (isFirstPage || turnDirection) return;
    triggerTurnAnimation("prev");
    setCurrentPage((p) => Math.max(1, (isDesktopSpread ? spreadLeftPageNum : p) - step));
  }, [isFirstPage, turnDirection, triggerTurnAnimation, isDesktopSpread, spreadLeftPageNum, step]);

  const handleNextPage = useCallback(() => {
    if (isLastPage || turnDirection) return;
    triggerTurnAnimation("next");
    setCurrentPage((p) => Math.min(totalPages, (isDesktopSpread ? spreadLeftPageNum : p) + step));
  }, [isLastPage, turnDirection, triggerTurnAnimation, totalPages, isDesktopSpread, spreadLeftPageNum, step]);

  const handleJumpToPage = useCallback(
    (targetPage: number) => {
      const clamped = Math.max(1, Math.min(totalPages, targetPage));
      if (!isOpen) setIsOpen(true);
      setViewMode("book");
      if (clamped !== currentPage) {
        triggerTurnAnimation(clamped > currentPage ? "next" : "prev");
      }
      setCurrentPage(clamped);
    },
    [totalPages, isOpen, currentPage, triggerTurnAnimation]
  );

  // Keyboard navigation when book is open
  useEffect(() => {
    if (!isOpen || viewMode !== "book") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === "ArrowRight") handleNextPage();
      if (e.key === "ArrowLeft") handlePrevPage();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, viewMode, handleNextPage, handlePrevPage]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) < 50) return;
    if (dx < 0) handleNextPage();
    else handlePrevPage();
  };

  const handleCopyStotra = async (stotra: StotraItem) => {
    const text = [
      stotra.titleTe,
      "",
      ...stotra.sections.flatMap((s) => [...(s.labelTe ? [s.labelTe] : []), ...s.lines, ""]),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(stotra.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === stotra.id ? null : prev)), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const leftPage = built.pages[spreadLeftPageNum - 1] ?? null;
  const rightPage =
    spreadRightPageNum && spreadRightPageNum <= totalPages
      ? built.pages[spreadRightPageNum - 1]
      : null;
  const singlePage = built.pages[currentPage - 1] ?? built.pages[0];

  const pageLabel = isDesktopSpread
    ? rightPage
      ? ui.pageSpread
          .replace("{l}", String(spreadLeftPageNum))
          .replace("{r}", String(spreadRightPageNum))
          .replace("{total}", String(totalPages))
      : ui.pageSingle
          .replace("{p}", String(spreadLeftPageNum))
          .replace("{total}", String(totalPages))
    : ui.pageSingle
        .replace("{p}", String(currentPage))
        .replace("{total}", String(totalPages));

  const bookDisplayTitle =
    bookId === "rama"
      ? activeLang === "te"
        ? book.titleTe
        : ui.ramaTitle
      : activeLang === "te"
        ? book.titleTe
        : ui.hanumanTitle;

  const bookDisplaySubtitle = bookId === "rama" ? ui.ramaSubtitle : ui.hanumanSubtitle;

  const renderStotraLines = (lines: string[]) => {
    return (
      <div className="space-y-1.5">
        {lines.map((line, i) =>
          line.trim() === "" ? (
            <div key={i} className="h-2.5" />
          ) : (
            <p key={i} className={`font-serif rgpt-wrap-safe text-[clamp(0.95rem,2.4vw,1.0625rem)] leading-relaxed ${theme.bodyText}`}>
              {line}
            </p>
          )
        )}
      </div>
    );
  };

  const renderTranslationBlock = (stotra: StotraItem, isComplete: boolean) => {
    if (bookTranslationLang === "original" || !selectedTranslationMeta) return null;
    const summaryEntry = stotra.translations[bookTranslationLang];

    if (isComplete) {
      return summaryEntry ? (
        <div
          data-testid="stotra-translation-panel"
          className={`rounded-xl border p-3 text-xs sm:text-sm font-serif space-y-1 ${theme.noticeBg}`}
        >
          <p className="font-bold">
            {summaryEntry.title} ({selectedTranslationMeta.nativeName})
          </p>
          <p className="leading-relaxed">{summaryEntry.summary}</p>
        </div>
      ) : null;
    }

    return (
      <div
        data-testid="stotra-translation-panel"
        className={`rounded-xl border p-3.5 text-xs sm:text-sm font-serif space-y-2 ${theme.noticeBg}`}
      >
        <div className="flex items-start gap-2">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">
              {selectedTranslationMeta.nativeName} ({selectedTranslationMeta.englishName})
            </p>
            <p>{ui.translationUnavailableNotice}</p>
          </div>
        </div>

        {summaryEntry && (
          <div className="rounded-lg border border-current/15 bg-white/40 dark:bg-black/20 p-2.5 space-y-1">
            <p className="font-cinzel text-[11px] font-bold uppercase tracking-wider opacity-85">
              {summaryEntry.title}
            </p>
            <p className="leading-relaxed">{summaryEntry.summary}</p>
          </div>
        )}

        <button
          type="button"
          onClick={() => setBookTranslationLang("original")}
          data-testid="stotra-restore-original-btn"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-cinzel text-xs font-bold transition-colors ${theme.buttonBg}`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{ui.originalTeluguOption}</span>
        </button>
      </div>
    );
  };

  const contentLang: SupportedLanguage =
    bookTranslationLang === "original" ? "te" : bookTranslationLang;
  const contentUi = getStotraUiStrings(contentLang);

  const formatStotraTitle = (stotra: StotraItem, lang: SupportedLanguage): string => {
    if (bookTranslationLang === "original") return transliterateText(stotra.titleTe);
    const trTitle = stotra.translations[lang]?.title?.trim();
    if (!trTitle) return transliterateText(stotra.titleTe);
    return /^\s*[\d\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF\u0C66-\u0C6F]+[.)\s]/.test(
      trTitle
    )
      ? trTitle
      : `${stotra.number}. ${trTitle}`;
  };

  const renderPageContent = (page: StotraBookPage | null, side: "left" | "right" | "single") => {
    if (!page) {
      return (
        <div
          className={`${theme.paperClass} p-6 sm:p-8 flex flex-col items-center justify-center min-h-[480px] ${
            side === "right" ? "parayana-spine-right rounded-r-xl" : ""
          }`}
        >
          <span className={`font-cinzel text-xs tracking-widest uppercase ${theme.accentMuted}`}>
            ॐ · {bookDisplayTitle} · ॐ
          </span>
        </div>
      );
    }

    const spineClass =
      side === "left"
        ? "parayana-spine-left rounded-l-xl"
        : side === "right"
          ? "parayana-spine-right rounded-r-xl"
          : "rounded-xl";

    if (page.kind === "title") {
      const pageBookTitle =
        bookId === "rama" ? contentUi.ramaTitle : contentUi.hanumanTitle;
      const pageBookSubtitle =
        bookId === "rama" ? contentUi.ramaSubtitle : contentUi.hanumanSubtitle;
      const pageBookDesc =
        bookId === "rama"
          ? contentUi.ramaCoverDescription
          : contentUi.hanumanCoverDescription;

      return (
        <div
          data-testid={`stotra-page-${page.pageNumber}`}
          className={`${theme.paperClass} ${spineClass} p-6 sm:p-8 flex flex-col justify-between min-h-[520px] border ${theme.cardBorder}`}
        >
          <div className="text-center space-y-2 pt-2">
            <p className={`font-cinzel text-xs uppercase tracking-[0.22em] ${theme.accentText}`}>
              ॐ · {t("header.brand")} · ॐ
            </p>
            <h2 className={`font-serif text-2xl sm:text-3xl font-bold ${theme.headingText}`}>
              {pageBookTitle}
            </h2>
            {(contentLang !== "te" || transliterationLang !== "te") && (
              <p className={`font-serif text-base sm:text-lg font-bold ${theme.accentText}`}>
                {transliterateText(page.book.titleTe)}
              </p>
            )}
            <p className={`font-serif text-sm ${theme.subText}`}>{pageBookSubtitle}</p>
          </div>

          <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${theme.cardBg} ${theme.cardBorder}`}>
            <p className={`font-serif text-sm sm:text-base leading-relaxed ${theme.bodyText}`}>
              {pageBookDesc}
            </p>
            <div className={`pt-2 border-t ${theme.cardBorder} text-xs font-serif ${theme.subText}`}>
              {contentUi.bookSourceNote}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => handleJumpToPage(2)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-cinzel text-xs font-bold transition-colors ${theme.buttonBg}`}
            >
              <List className="w-3.5 h-3.5" />
              <span>{contentUi.tableOfContents}</span>
            </button>
            <span className={`font-cinzel text-xs font-bold ${theme.accentText}`}>
              {contentUi.pageSingle
                .replace("{p}", String(page.pageNumber))
                .replace("{total}", String(totalPages))}
            </span>
          </div>
        </div>
      );
    }

    if (page.kind === "toc") {
      return (
        <div
          data-testid={`stotra-page-${page.pageNumber}`}
          className={`${theme.paperClass} ${spineClass} p-5 sm:p-7 flex flex-col justify-between min-h-[520px] border ${theme.cardBorder}`}
        >
          <div className="space-y-3">
            <div className="text-center border-b pb-2.5 border-current/15">
              <h2 className={`font-cinzel text-lg sm:text-xl font-bold ${theme.headingText}`}>
                {contentUi.tableOfContents}
              </h2>
              <p className={`font-serif text-xs ${theme.subText}`}>{contentUi.tocHint}</p>
            </div>

            <div className="space-y-1.5" data-testid="stotra-toc-list">
              {page.tocEntries.map(({ stotra, startPage }) => {
                const displayTitle = formatStotraTitle(stotra, contentLang);
                return (
                  <button
                    key={stotra.id}
                    type="button"
                    onClick={() => handleJumpToPage(startPage)}
                    data-testid={`stotra-toc-item-${stotra.number}`}
                    className={`w-full text-left rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition-all hover:brightness-95 ${theme.cardBg} ${theme.cardBorder}`}
                  >
                    <div className="min-w-0">
                      <p className={`font-serif text-sm sm:text-[15px] font-bold truncate ${theme.headingText}`}>
                        {displayTitle}
                      </p>
                      {contentLang !== "te" && (
                        <p className={`font-cinzel text-[11px] truncate ${theme.subText}`}>
                          {transliterateText(stotra.titleTe)}
                        </p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-lg font-cinzel text-xs font-bold border ${theme.cardBorder} ${theme.accentText}`}
                    >
                      p. {startPage}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="text-right pt-2">
            <span className={`font-cinzel text-xs font-bold ${theme.accentText}`}>
              {contentUi.pageSingle
                .replace("{p}", String(page.pageNumber))
                .replace("{total}", String(totalPages))}
            </span>
          </div>
        </div>
      );
    }

    const tr =
      bookTranslationLang !== "original"
        ? page.stotra.translations[bookTranslationLang]
        : page.stotra.translations[activeLang];

    return (
      <div
        data-testid={`stotra-page-${page.pageNumber}`}
        className={`${theme.paperClass} ${spineClass} p-5 sm:p-7 flex flex-col justify-between min-h-[520px] border ${theme.cardBorder}`}
      >
        <div className="space-y-3">
          {/* Stotra Header */}
          <div className="flex items-start justify-between gap-2 border-b pb-2.5 border-current/15">
            <div className="min-w-0">
              <h2 className={`font-serif text-lg sm:text-xl font-bold leading-snug ${theme.headingText}`}>
                {formatStotraTitle(page.stotra, contentLang)}
              </h2>
              <p className={`font-cinzel text-xs font-semibold ${theme.accentText}`}>
                {page.stotra.titleEn}
                {page.totalPartsForStotra > 1
                  ? ` · ${page.partIndex}/${page.totalPartsForStotra}`
                  : ""}
              </p>
              {page.sectionLabelTe && (
                <p className={`font-serif text-xs mt-0.5 ${theme.subText}`}>
                  {bookTranslationLang === "original"
                    ? transliterateText(page.sectionLabelTe)
                    : activeLang === "te"
                      ? page.sectionLabelTe
                      : page.sectionLabel ?? page.sectionLabelTe}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleCopyStotra(page.stotra)}
              aria-label={`${ui.copy} ${page.stotra.titleEn}`}
              className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-cinzel font-bold transition-colors ${theme.buttonBg}`}
            >
              {copiedId === page.stotra.id ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>{ui.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{ui.copy}</span>
                </>
              )}
            </button>
          </div>

          {/* Translation block (consistent across current stotra & subsequent pages) */}
          {renderTranslationBlock(page.stotra, page.isCompleteTranslation)}

          {/* Verses: render exact/transliterated original when Original is selected, translated verses (+ optional transliterated original) when complete translation is selected, or reference fallback */}
          {bookTranslationLang === "original" ? (
            <div className="py-1">{renderStotraLines(page.lines.map(transliterateText))}</div>
          ) : page.isCompleteTranslation ? (
            <div className="space-y-3 py-1">
              {renderStotraLines(page.lines)}
              {transliterationLang !== "te" &&
                page.originalLines &&
                page.originalLines.length > 0 && (
                  <div
                    data-testid="stotra-transliterated-source-block"
                    className={`rounded-xl border p-3 space-y-1.5 ${theme.cardBg} ${theme.cardBorder}`}
                  >
                    <p className={`font-cinzel text-[11px] font-bold uppercase tracking-wider ${theme.accentText}`}>
                      Transliteration · {selectedTransliterationMeta.label}
                    </p>
                    {renderStotraLines(page.originalLines.map(transliterateText))}
                  </div>
                )}
            </div>
          ) : (
            <details className={`rounded-xl border p-3 ${theme.cardBg} ${theme.cardBorder}`}>
              <summary className={`cursor-pointer font-cinzel text-xs font-bold ${theme.accentText}`}>
                {transliterationLang === "te"
                  ? ui.originalTeluguOption
                  : `Transliteration · ${selectedTransliterationMeta.label}`}
              </summary>
              <div className="pt-2">{renderStotraLines(page.lines.map(transliterateText))}</div>
            </details>
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-current/10 mt-3">
          <button
            type="button"
            onClick={() => handleJumpToPage(2)}
            className={`font-cinzel text-xs font-bold hover:underline ${theme.accentText}`}
          >
            {ui.index}
          </button>
          <span className={`font-cinzel text-xs font-bold ${theme.accentText}`}>
            {ui.pageSingle
              .replace("{p}", String(page.pageNumber))
              .replace("{total}", String(totalPages))}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid={`stotra-book-root-${bookId}`}
      className="flex-1 flex flex-col px-3 sm:px-6 py-4 sm:py-6 max-w-[1440px] w-full mx-auto space-y-4"
    >
      {/* Top Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          {onBackToBooks ? (
            <button
              type="button"
              onClick={onBackToBooks}
              data-testid="stotra-back-to-books"
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-cinzel text-xs sm:text-sm font-bold transition-colors ${theme.buttonBg}`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{ui.backToBooks}</span>
            </button>
          ) : (
            <Link
              href="/sthothras"
              data-testid="stotra-back-to-hub"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-cinzel text-xs font-bold transition-colors ${theme.buttonBg}`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{ui.backToBooks}</span>
            </Link>
          )}
        </div>
      </div>

      {/* CLOSED BOOK COVER */}
      {viewMode === "book" && !isOpen && (
        <div className="parayana-book-stage flex flex-col items-center justify-center py-2 space-y-4">
          <div
            data-testid="stotra-book-cover"
            onClick={handleOpenBook}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleOpenBook();
              }
            }}
            aria-label={`${bookDisplayTitle} — ${ui.tapToOpen}`}
            className={`${theme.coverClass} ${
              isOpening ? "parayana-book-cover-opening" : ""
            } relative cursor-pointer select-none w-full max-w-lg min-h-[480px] sm:min-h-[540px] rounded-r-2xl rounded-l-md p-6 sm:p-10 flex flex-col justify-between text-center`}
          >
            {/* Left Spine Ridge */}
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-5 sm:w-6 rounded-l-md bg-gradient-to-r from-black/45 via-black/20 to-transparent border-r border-white/20"
            />
            {/* Right Layered Page Edges */}
            <div
              aria-hidden="true"
              className="parayana-page-edges-right absolute inset-y-3 -right-2 w-2.5 rounded-r-sm border-y border-r border-[#B89550]/65 shadow-sm"
            />
            {/* Ornamental Borders */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 sm:inset-5 left-7 sm:left-8 rounded-lg border-2 border-white/35"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-5 sm:inset-6 left-8 sm:left-9 rounded-md border border-white/20"
            />

            {/* Top Motif */}
            <div className="relative z-10 pl-3 pt-3 space-y-2">
              <div className="flex items-center justify-center gap-3">
                <span className="h-[1px] w-10 bg-white/40" />
                <span aria-hidden="true" className={`${theme.coverAccent} text-2xl font-serif`}>
                  ॐ
                </span>
                <span className="h-[1px] w-10 bg-white/40" />
              </div>
              <p className={`font-cinzel text-xs uppercase tracking-[0.22em] ${theme.coverAccent}`}>
                {t("header.brand")}
              </p>
            </div>

            {/* Center Title & Circular Emblem */}
            <div className="relative z-10 pl-3 my-auto space-y-4 px-2">
              <div
                className={`mx-auto w-24 h-24 sm:w-28 sm:h-28 p-1 rounded-full bg-[#FFFDF7] border-2 ring-4 ${theme.coverRing} flex items-center justify-center shadow-lg overflow-hidden`}
              >
                <img
                  src={
                    bookId === "hanuman"
                      ? "/images/hanuman-book-logo.jpg"
                      : "/images/bala-rama-logo.jpg"
                  }
                  alt={bookDisplayTitle}
                  className={`w-full h-full rounded-full ${
                    bookId === "hanuman" ? "object-cover object-center" : "object-contain"
                  }`}
                />
              </div>

              <div className="space-y-2">
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#FFFDF7] leading-snug">
                  {bookDisplayTitle}
                </h1>
                {activeLang !== "te" && (
                  <p className={`font-serif text-base sm:text-lg font-semibold ${theme.coverAccent}`}>
                    {book.titleTe}
                  </p>
                )}
              </div>

              <p className="font-serif text-sm text-[#FFFDF7]/85 leading-relaxed max-w-sm mx-auto">
                {bookDisplaySubtitle}
              </p>

              <p className="font-cinzel text-xs uppercase tracking-widest text-[#FFFDF7]/75">
                {ui.sacredStotrasCount}
              </p>
            </div>

            {/* Tap to Open CTA */}
            <div className="relative z-10 pl-3 pb-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenBook();
                }}
                data-testid="stotra-book-open-btn"
                className={`inline-flex items-center gap-2 px-6 py-3 rounded-full font-cinzel text-sm font-bold tracking-wider shadow-md hover:brightness-105 active:scale-95 transition-all ${theme.coverCta}`}
              >
                <BookOpen className="w-4 h-4" />
                <span>{ui.tapToOpen}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setViewMode("normal")}
            data-testid="stotra-cover-read-btn"
            className={`inline-flex items-center justify-center gap-2.5 min-h-[44px] px-7 py-3 rounded-full border-2 font-cinzel text-sm sm:text-base font-extrabold tracking-widest uppercase shadow-lg hover:brightness-105 active:scale-[0.98] transition-all ${theme.readBtn}`}
          >
            <BookOpen className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{ui.read}</span>
          </button>
        </div>
      )}

      {/* OPENED DIGITAL BOOK */}
      {viewMode === "book" && isOpen && (
        <div className="space-y-3" data-testid="stotra-book-open">
          {/* Top Book Controls Bar */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 shadow-xs ${theme.toolbarBg}`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleBackToCover}
                data-testid="stotra-back-to-cover"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-cinzel text-xs font-bold transition-colors ${theme.buttonBg}`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{ui.cover}</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("normal")}
                data-testid="stotra-normal-view-btn"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-cinzel text-xs font-bold transition-colors ${theme.buttonBg}`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{ui.normalView}</span>
              </button>

              <button
                type="button"
                onClick={() => handleJumpToPage(2)}
                data-testid="stotra-toc-btn"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-cinzel text-xs font-bold transition-colors ${theme.buttonBg}`}
              >
                <List className="w-3.5 h-3.5" />
                <span>{ui.contents}</span>
              </button>

              {/* Book Content Translation Dropdown (Original Telugu + all 10 AVAILABLE_UI_LANGUAGES) */}
              <div className={`w-full sm:w-auto flex items-center gap-1.5 min-w-0 px-2.5 py-1.5 rounded-xl border ${theme.buttonBg}`}>
                <Globe className={`w-3.5 h-3.5 shrink-0 ${theme.accentText}`} />
                <label
                  htmlFor={`stotra-translation-${bookId}`}
                  className="font-cinzel text-[11px] font-bold uppercase tracking-wider opacity-80 shrink-0"
                >
                  Book Translation:
                </label>
                <select
                  id={`stotra-translation-${bookId}`}
                  data-testid="stotra-translation-select"
                  value={bookTranslationLang}
                  disabled={isLoadingTranslation}
                  onChange={(e) =>
                    handleBookTranslationChange(e.target.value as BookTranslationSelection)
                  }
                  className="min-w-0 flex-1 sm:flex-initial sm:min-w-[180px] bg-transparent font-cinzel text-xs font-bold focus:outline-none cursor-pointer"
                >
                  <option
                    value="original"
                    className="bg-[#FFFDF7] text-[#1A120B] dark:bg-[#1E1613] dark:text-[#F5EFE4]"
                  >
                    {ui.originalTeluguOption}
                  </option>
                  {AVAILABLE_UI_LANGUAGES.map((lang) => (
                    <option
                      key={lang.code}
                      value={lang.code}
                      className="bg-[#FFFDF7] text-[#1A120B] dark:bg-[#1E1613] dark:text-[#F5EFE4]"
                    >
                      {lang.nativeName} ({lang.englishName})
                    </option>
                  ))}
                </select>
              </div>

              {/* Independent Transliteration Script Dropdown (all 10 scripts) */}
              <div className={`w-full sm:w-auto flex items-center gap-1.5 min-w-0 px-2.5 py-1.5 rounded-xl border ${theme.buttonBg}`}>
                <FileText className={`w-3.5 h-3.5 shrink-0 ${theme.accentText}`} />
                <label
                  htmlFor={`stotra-transliteration-${bookId}`}
                  className="font-cinzel text-[11px] font-bold uppercase tracking-wider opacity-80 shrink-0"
                >
                  Transliteration:
                </label>
                <select
                  id={`stotra-transliteration-${bookId}`}
                  data-testid="stotra-transliteration-select"
                  value={transliterationLang}
                  onChange={(e) => setTransliterationLang(e.target.value as SupportedLanguage)}
                  className="min-w-0 flex-1 sm:flex-initial sm:min-w-[180px] bg-transparent font-cinzel text-xs font-bold focus:outline-none cursor-pointer"
                >
                  {TRANSLITERATION_SCRIPT_OPTIONS.map((opt) => (
                    <option
                      key={opt.code}
                      value={opt.code}
                      className="bg-[#FFFDF7] text-[#1A120B] dark:bg-[#1E1613] dark:text-[#F5EFE4]"
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              data-testid="stotra-page-indicator"
              className={`font-cinzel text-xs sm:text-sm font-bold px-2 ${theme.accentText}`}
            >
              {pageLabel}
            </div>
          </div>

          {/* Physical Book Spread */}
          <div
            className="parayana-book-stage overflow-x-hidden"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div
              className={`${theme.bindingClass} relative rounded-2xl border-4 ${theme.bindingBorder} p-2 sm:p-3 flex items-stretch`}
            >
              <div
                aria-hidden="true"
                className="parayana-page-edges-left hidden sm:block w-3 shrink-0 rounded-l-sm border-y border-l border-[#B89550]/55"
              />

              <div className="relative flex-1 min-w-0">
                {isDesktopSpread ? (
                  <div data-testid="stotra-book-spread" className="grid grid-cols-2 relative min-h-full">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[6px] z-20 bg-gradient-to-b from-black/20 via-black/40 to-black/20"
                    />
                    {renderPageContent(leftPage, "left")}
                    {renderPageContent(rightPage, "right")}
                  </div>
                ) : (
                  <div data-testid="stotra-book-single" className="max-w-2xl mx-auto">
                    {renderPageContent(singlePage, "single")}
                  </div>
                )}

                {turnDirection && (
                  <div
                    key={turnKey}
                    aria-hidden="true"
                    data-testid="stotra-turning-leaf"
                    className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
                  >
                    <div className="parayana-leaf-shadow absolute inset-0 bg-gradient-to-r from-black/25 via-transparent to-black/25" />
                    <div
                      className={`absolute inset-y-0 ${
                        isDesktopSpread
                          ? turnDirection === "next"
                            ? "left-1/2 w-1/2"
                            : "left-0 w-1/2"
                          : "inset-x-0"
                      } ${
                        turnDirection === "next"
                          ? "parayana-turning-leaf-next"
                          : "parayana-turning-leaf-prev"
                      }`}
                    >
                      <div
                        className={`parayana-turning-leaf-face ${theme.paperClass} absolute inset-0 border border-white/30 shadow-2xl`}
                      />
                      <div
                        className={`parayana-turning-leaf-back ${theme.paperClass} absolute inset-0 border border-white/30 shadow-2xl`}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div
                aria-hidden="true"
                className="parayana-page-edges-right hidden sm:block w-3 shrink-0 rounded-r-sm border-y border-r border-[#B89550]/55"
              />
            </div>
          </div>

          {/* Bottom Page Navigation */}
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2 shadow-xs ${theme.toolbarBg}`}
          >
            <button
              type="button"
              onClick={handlePrevPage}
              disabled={isFirstPage}
              data-testid="stotra-prev-page"
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border font-cinzel text-xs sm:text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${theme.buttonBg}`}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{ui.prevPage}</span>
            </button>

            <span className={`font-cinzel text-xs sm:text-sm font-bold ${theme.accentText}`}>
              {pageLabel}
            </span>

            <button
              type="button"
              onClick={handleNextPage}
              disabled={isLastPage}
              data-testid="stotra-next-page"
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border font-cinzel text-xs sm:text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${theme.buttonBg}`}
            >
              <span>{ui.nextPage}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* NORMAL READING VIEW */}
      {viewMode === "normal" && (
        <div className="space-y-6" data-testid="stotra-normal-view">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 shadow-xs ${theme.toolbarBg}`}
          >
            <div>
              <h1 className={`font-serif text-xl sm:text-2xl font-bold ${theme.headingText}`}>
                {bookDisplayTitle}
              </h1>
              <p className={`font-serif text-xs sm:text-sm ${theme.subText}`}>
                {bookDisplaySubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className={`w-full sm:w-auto flex items-center gap-1.5 min-w-0 px-2.5 py-1.5 rounded-xl border ${theme.buttonBg}`}>
                <Globe className={`w-3.5 h-3.5 shrink-0 ${theme.accentText}`} />
                <label
                  htmlFor={`stotra-normal-translation-${bookId}`}
                  className="font-cinzel text-[11px] font-bold uppercase tracking-wider opacity-80 shrink-0"
                >
                  Book Translation:
                </label>
                <select
                  id={`stotra-normal-translation-${bookId}`}
                  data-testid="stotra-normal-translation-select"
                  value={bookTranslationLang}
                  disabled={isLoadingTranslation}
                  onChange={(e) =>
                    handleBookTranslationChange(e.target.value as BookTranslationSelection)
                  }
                  className="min-w-0 flex-1 sm:flex-initial sm:min-w-[180px] bg-transparent font-cinzel text-xs font-bold focus:outline-none cursor-pointer"
                >
                  <option
                    value="original"
                    className="bg-[#FFFDF7] text-[#1A120B] dark:bg-[#1E1613] dark:text-[#F5EFE4]"
                  >
                    {ui.originalTeluguOption}
                  </option>
                  {AVAILABLE_UI_LANGUAGES.map((lang) => (
                    <option
                      key={lang.code}
                      value={lang.code}
                      className="bg-[#FFFDF7] text-[#1A120B] dark:bg-[#1E1613] dark:text-[#F5EFE4]"
                    >
                      {lang.nativeName} ({lang.englishName})
                    </option>
                  ))}
                </select>
              </div>

              <div className={`w-full sm:w-auto flex items-center gap-1.5 min-w-0 px-2.5 py-1.5 rounded-xl border ${theme.buttonBg}`}>
                <FileText className={`w-3.5 h-3.5 shrink-0 ${theme.accentText}`} />
                <label
                  htmlFor={`stotra-normal-transliteration-${bookId}`}
                  className="font-cinzel text-[11px] font-bold uppercase tracking-wider opacity-80 shrink-0"
                >
                  Transliteration:
                </label>
                <select
                  id={`stotra-normal-transliteration-${bookId}`}
                  data-testid="stotra-normal-transliteration-select"
                  value={transliterationLang}
                  onChange={(e) => setTransliterationLang(e.target.value as SupportedLanguage)}
                  className="min-w-0 flex-1 sm:flex-initial sm:min-w-[180px] bg-transparent font-cinzel text-xs font-bold focus:outline-none cursor-pointer"
                >
                  {TRANSLITERATION_SCRIPT_OPTIONS.map((opt) => (
                    <option
                      key={opt.code}
                      value={opt.code}
                      className="bg-[#FFFDF7] text-[#1A120B] dark:bg-[#1E1613] dark:text-[#F5EFE4]"
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  setViewMode("book");
                  setIsOpen(true);
                }}
                data-testid="stotra-switch-to-book"
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-cinzel text-xs font-bold transition-colors ${theme.buttonBg}`}
              >
                <BookOpen className="w-4 h-4" />
                <span>{ui.digitalBook}</span>
              </button>
            </div>
          </div>

          {/* Quick Jump Index */}
          <div className={`rounded-2xl border p-4 sm:p-5 ${theme.paperClass} ${theme.cardBorder}`}>
            <h2 className={`font-cinzel text-sm font-bold uppercase tracking-wider mb-3 ${theme.headingText}`}>
              {ui.allStotrasHeading}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {book.stotras.map((s) => {
                return (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className={`rounded-xl border px-3 py-2 text-xs sm:text-sm font-serif font-semibold hover:brightness-95 transition-all ${theme.cardBg} ${theme.cardBorder} ${theme.headingText}`}
                  >
                    {formatStotraTitle(s, contentLang)}
                  </a>
                );
              })}
            </div>
          </div>

          {/* All 9 Stotras Sequentially */}
          <div className="space-y-6">
            {book.stotras.map((stotra) => {
              const tr = stotra.translations[activeLang];
              const completeSections =
                bookTranslationLang !== "original"
                  ? stotra.completeTranslations?.[bookTranslationLang]
                  : undefined;
              const isComplete = Boolean(completeSections && completeSections.length > 0);
              const sectionsToShow = isComplete ? completeSections! : stotra.sections;

              return (
                <article
                  key={stotra.id}
                  id={stotra.id}
                  className={`rounded-3xl border p-5 sm:p-7 space-y-4 shadow-xs ${theme.paperClass} ${theme.cardBorder}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3 border-current/15">
                    <div>
                      <h2 className={`font-serif text-xl sm:text-2xl font-bold ${theme.headingText}`}>
                        {formatStotraTitle(stotra, contentLang)}
                      </h2>
                      <p className={`font-cinzel text-xs sm:text-sm font-bold ${theme.accentText}`}>
                        {stotra.titleEn} · {stotra.traditionEn}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyStotra(stotra)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-cinzel text-xs font-bold transition-colors ${theme.buttonBg}`}
                    >
                      {copiedId === stotra.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{ui.copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{ui.copy}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {renderTranslationBlock(stotra, isComplete)}

                  {bookTranslationLang === "original" ? (
                    <div className="space-y-5">
                      {sectionsToShow.map((section, idx) => (
                        <div key={idx} className="space-y-2">
                          {(section.labelTe || section.label) && (
                            <h3 className={`font-cinzel text-xs sm:text-sm font-bold uppercase tracking-wider ${theme.headingText}`}>
                              {section.labelTe
                                ? transliterateText(section.labelTe)
                                : section.label}
                            </h3>
                          )}
                          {renderStotraLines(section.lines.map(transliterateText))}
                        </div>
                      ))}
                    </div>
                  ) : isComplete ? (
                    <div className="space-y-5">
                      {sectionsToShow.map((section, idx) => (
                        <div key={idx} className="space-y-2">
                          {(section.labelTe || section.label) && (
                            <h3 className={`font-cinzel text-xs sm:text-sm font-bold uppercase tracking-wider ${theme.accentText}`}>
                              {activeLang === "te"
                                ? section.labelTe ?? section.label
                                : section.label ?? section.labelTe}
                            </h3>
                          )}
                          {renderStotraLines(section.lines)}
                        </div>
                      ))}
                      {transliterationLang !== "te" && (
                        <div
                          data-testid="stotra-normal-transliterated-source-block"
                          className={`rounded-xl border p-4 space-y-4 ${theme.cardBg} ${theme.cardBorder}`}
                        >
                          <p className={`font-cinzel text-xs font-bold uppercase tracking-wider ${theme.accentText}`}>
                            Transliteration · {selectedTransliterationMeta.label}
                          </p>
                          {stotra.sections.map((section, idx) => (
                            <div key={idx} className="space-y-2">
                              {(section.labelTe || section.label) && (
                                <h4 className={`font-cinzel text-xs font-bold uppercase tracking-wider ${theme.accentText}`}>
                                  {section.labelTe
                                    ? transliterateText(section.labelTe)
                                    : section.label}
                                </h4>
                              )}
                              {renderStotraLines(section.lines.map(transliterateText))}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <details className={`rounded-xl border p-3.5 ${theme.cardBg} ${theme.cardBorder}`}>
                      <summary className={`cursor-pointer font-cinzel text-xs font-bold ${theme.accentText}`}>
                        {transliterationLang === "te"
                          ? ui.originalTeluguOption
                          : `Transliteration · ${selectedTransliterationMeta.label}`}
                      </summary>
                      <div className="space-y-5 pt-3">
                        {stotra.sections.map((section, idx) => (
                          <div key={idx} className="space-y-2">
                            {(section.labelTe || section.label) && (
                              <h3 className={`font-cinzel text-xs sm:text-sm font-bold uppercase tracking-wider ${theme.accentText}`}>
                                {section.labelTe
                                  ? transliterateText(section.labelTe)
                                  : section.label}
                              </h3>
                            )}
                            {renderStotraLines(section.lines.map(transliterateText))}
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
