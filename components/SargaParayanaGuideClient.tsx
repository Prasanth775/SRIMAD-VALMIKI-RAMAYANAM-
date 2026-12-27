"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  BookOpen,
  Compass,
  List,
  RotateCcw,
  FileText,
  Briefcase,
  HeartHandshake,
  Coins,
  Users,
  GraduationCap,
  Crown,
  HeartPulse,
  ShieldAlert,
  Handshake,
  Sparkles,
  Calendar,
  Info,
  ArrowUpRight,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import type { TranslationKey } from "@/lib/i18n/translations";
import {
  PARAYANA_KANDAS,
  PARAYANA_CATEGORIES,
  TRADITIONAL_EPISODES,
  QUICK_REFERENCES,
  SEVEN_DAY_PARAYANAM,
  DAILY_PRACTICE_STEPS,
  buildSargaSelectionHref,
  resolveParayanaSargaRoute,
  resolveParayanaSelectionRoute,
  searchParayanaGuide,
  type ParayanaCategory,
  type ParayanaReturnContext,
} from "@/lib/parayana/sarga-parayana-guide";
import {
  PARAYANA_BOOK_PAGES,
  PARAYANA_TOTAL_PAGES,
  PARAYANA_TOC_ENTRIES,
  clampBookPage,
  getNextBookPage,
  getPrevBookPage,
  getSpreadStartPage,
} from "@/lib/parayana/parayana-book-pages";
import {
  SargaBadgeLink,
  SargaParayanaPageRenderer,
} from "@/components/SargaParayanaPageRenderer";
import { playPaperTurnSound } from "@/lib/parayana/paper-sound";

const CATEGORY_ICONS: Record<
  ParayanaCategory["iconName"],
  React.ComponentType<{ className?: string }>
> = {
  briefcase: Briefcase,
  "heart-handshake": HeartHandshake,
  coins: Coins,
  users: Users,
  "graduation-cap": GraduationCap,
  crown: Crown,
  "heart-pulse": HeartPulse,
  "shield-alert": ShieldAlert,
  handshake: Handshake,
  sparkles: Sparkles,
};

export const SargaParayanaGuideClient: React.FC = () => {
  const { language, languageOption, t } = useI18n();
  const isTe = language === "te";
  const isRtl = languageOption.dir === "rtl";

  const [viewMode, setViewMode] = useState<"book" | "normal">("book");
  const [isOpen, setIsOpen] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isDesktopSpread, setIsDesktopSpread] = useState(true);
  const [turnDirection, setTurnDirection] = useState<"next" | "prev" | null>(null);
  const [turnKey, setTurnKey] = useState(0);
  const [isTurning, setIsTurning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [isFinderOpen, setIsFinderOpen] = useState(false);
  const [finderQuery, setFinderQuery] = useState("");
  const [hasHydratedReturnState, setHasHydratedReturnState] = useState(false);

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const breadcrumbRef = useRef<HTMLElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const bottomNavRef = useRef<HTMLDivElement | null>(null);
  const [measuredBookHeight, setMeasuredBookHeight] = useState<number | null>(null);

  // Measure actual header, breadcrumb, toolbar, and bottom nav heights so the
  // complete physical book + controls always fit inside 100dvh without scrolling.
  useEffect(() => {
    if (typeof window === "undefined" || viewMode !== "book") return;

    const recalcHeight = () => {
      const vh = window.visualViewport?.height ?? window.innerHeight;
      const headerEl = document.querySelector("header");
      const headerH = headerEl ? headerEl.getBoundingClientRect().height : 92;
      const breadcrumbH = breadcrumbRef.current
        ? breadcrumbRef.current.getBoundingClientRect().height
        : 24;
      const toolbarH = toolbarRef.current
        ? toolbarRef.current.getBoundingClientRect().height
        : isOpen
          ? 48
          : 0;
      const bottomNavH = bottomNavRef.current
        ? bottomNavRef.current.getBoundingClientRect().height
        : isOpen
          ? 52
          : 36;
      const verticalGaps = isOpen ? 36 : 36;
      const available = Math.floor(
        vh - headerH - breadcrumbH - toolbarH - bottomNavH - verticalGaps
      );
      setMeasuredBookHeight(Math.max(400, Math.min(820, available)));
    };

    recalcHeight();
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(recalcHeight)
        : null;
    const headerEl = document.querySelector("header");
    if (ro && headerEl) ro.observe(headerEl);
    if (ro && toolbarRef.current) ro.observe(toolbarRef.current);
    if (ro && bottomNavRef.current) ro.observe(bottomNavRef.current);
    window.addEventListener("resize", recalcHeight);
    window.visualViewport?.addEventListener("resize", recalcHeight);

    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", recalcHeight);
      window.visualViewport?.removeEventListener("resize", recalcHeight);
    };
  }, [viewMode, isOpen, isFinderOpen]);

  // Responsive detection: 2-page spread on desktop (>= 1024px), 1-page on tablet & mobile
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktopSpread(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    return () => {
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
      if (turnTimerRef.current) clearTimeout(turnTimerRef.current);
    };
  }, []);

  // Restore return state when navigating back from /sarga-selection/... (via query params or sessionStorage)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const params = new URLSearchParams(window.location.search);
      const urlView = params.get("view");
      const urlPage = Number(params.get("page"));
      const urlFinder = params.get("finder");
      const restorePending =
        window.sessionStorage.getItem("rgpt:parayana-restore-pending") === "1";

      if (restorePending) {
        window.sessionStorage.removeItem("rgpt:parayana-restore-pending");
      }

      if (urlView === "normal") {
        setViewMode("normal");
        setIsOpen(true);
        if (urlFinder === "1") setIsFinderOpen(true);
      } else if (urlView === "book") {
        setViewMode("book");
        setIsOpen(true);
        if (Number.isFinite(urlPage) && urlPage >= 1) {
          setCurrentPage(clampBookPage(urlPage, PARAYANA_TOTAL_PAGES));
        }
        if (urlFinder === "1") setIsFinderOpen(true);
      } else if (restorePending) {
        const raw = window.sessionStorage.getItem("rgpt:parayana-return-state");
        if (raw) {
          const parsed = JSON.parse(raw) as {
            viewMode?: "book" | "normal";
            isOpen?: boolean;
            currentPage?: number;
            isFinderOpen?: boolean;
            finderQuery?: string;
          };
          if (parsed.viewMode === "normal" || parsed.viewMode === "book") {
            setViewMode(parsed.viewMode);
          }
          if (typeof parsed.isOpen === "boolean") setIsOpen(parsed.isOpen);
          if (typeof parsed.currentPage === "number") {
            setCurrentPage(clampBookPage(parsed.currentPage, PARAYANA_TOTAL_PAGES));
          }
          if (typeof parsed.isFinderOpen === "boolean") {
            setIsFinderOpen(parsed.isFinderOpen);
          }
          if (typeof parsed.finderQuery === "string") {
            setFinderQuery(parsed.finderQuery);
          }
        }
      }
    } catch {
      // Ignore storage/URL errors
    } finally {
      setHasHydratedReturnState(true);
    }
  }, []);

  // Persist current reading position for reliable Back restoration from Sarga Selection
  useEffect(() => {
    if (typeof window === "undefined" || !hasHydratedReturnState) return;
    try {
      window.sessionStorage.setItem(
        "rgpt:parayana-return-state",
        JSON.stringify({
          viewMode,
          isOpen,
          currentPage,
          isFinderOpen,
          finderQuery,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }, [hasHydratedReturnState, viewMode, isOpen, currentPage, isFinderOpen, finderQuery]);

  // Restore session sound preference
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.sessionStorage.getItem("rgpt:parayana-book-sound");
      if (saved === "false") setSoundEnabled(false);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const triggerTurnAnimation = useCallback(
    (dir: "next" | "prev") => {
      if (soundEnabled) {
        playPaperTurnSound();
      }
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReducedMotion) {
        setTurnDirection(null);
        setIsTurning(false);
        return;
      }
      setIsTurning(true);
      setTurnDirection(dir);
      setTurnKey((k) => k + 1);
      if (turnTimerRef.current) clearTimeout(turnTimerRef.current);
      turnTimerRef.current = setTimeout(() => {
        setTurnDirection(null);
        setIsTurning(false);
      }, 1000);
    },
    [soundEnabled]
  );

  const finderResults = useMemo(
    () => searchParayanaGuide(finderQuery),
    [finderQuery]
  );

  const handleOpenBook = useCallback(() => {
    if (isOpen || isOpening) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      setIsOpen(true);
      setCurrentPage(1);
      return;
    }

    setIsOpening(true);
    openTimerRef.current = setTimeout(() => {
      setIsOpening(false);
      setIsOpen(true);
      setCurrentPage(1);
      triggerTurnAnimation("next");
    }, 450);
  }, [isOpen, isOpening, triggerTurnAnimation]);

  const handleBackToCover = useCallback(() => {
    setIsOpen(false);
    setIsOpening(false);
    setIsFinderOpen(false);
    setCurrentPage(1);
    setTurnDirection(null);
  }, []);

  const handleNextPage = useCallback(() => {
    if (isTurning) return;
    const next = getNextBookPage(currentPage, isDesktopSpread, PARAYANA_TOTAL_PAGES);
    if (next !== currentPage) {
      setCurrentPage(next);
      triggerTurnAnimation("next");
    }
  }, [currentPage, isDesktopSpread, isTurning, triggerTurnAnimation]);

  const handlePrevPage = useCallback(() => {
    if (isTurning) return;
    const next = getPrevBookPage(currentPage, isDesktopSpread, PARAYANA_TOTAL_PAGES);
    if (next !== currentPage) {
      setCurrentPage(next);
      triggerTurnAnimation("prev");
    }
  }, [currentPage, isDesktopSpread, isTurning, triggerTurnAnimation]);

  const handleJumpToPage = useCallback(
    (targetPage: number) => {
      if (isTurning) return;
      const clamped = clampBookPage(targetPage, PARAYANA_TOTAL_PAGES);
      const nextVal = isDesktopSpread
        ? getSpreadStartPage(clamped, PARAYANA_TOTAL_PAGES)
        : clamped;
      if (nextVal !== currentPage) {
        triggerTurnAnimation(nextVal >= currentPage ? "next" : "prev");
      }
      setCurrentPage(nextVal);
    },
    [currentPage, isDesktopSpread, isTurning, triggerTurnAnimation]
  );

  // Keyboard navigation when book is open
  useEffect(() => {
    if (viewMode !== "book" || !isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        if (isRtl) handlePrevPage();
        else handleNextPage();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (isRtl) handleNextPage();
        else handlePrevPage();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode, isOpen, isRtl, handleNextPage, handlePrevPage]);

  // Touch swipe gestures on mobile/tablet
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      if (dx < 0) {
        if (isRtl) handlePrevPage();
        else handleNextPage();
      } else {
        if (isRtl) handleNextPage();
        else handlePrevPage();
      }
    }
  };

  const spreadStart = getSpreadStartPage(currentPage, PARAYANA_TOTAL_PAGES);
  const leftPage = PARAYANA_BOOK_PAGES[spreadStart - 1] ?? null;
  const rightPage = PARAYANA_BOOK_PAGES[spreadStart] ?? null;
  const singlePage = PARAYANA_BOOK_PAGES[clampBookPage(currentPage) - 1] ?? null;

  const isFirstPage = isDesktopSpread ? spreadStart <= 1 : currentPage <= 1;
  const isLastPage = isDesktopSpread
    ? spreadStart + 1 >= PARAYANA_TOTAL_PAGES
    : currentPage >= PARAYANA_TOTAL_PAGES;

  const pageLabel = isDesktopSpread
    ? t("parayana.pageSpread", {
        start: spreadStart,
        end: Math.min(PARAYANA_TOTAL_PAGES, spreadStart + 1),
        total: PARAYANA_TOTAL_PAGES,
      })
    : t("parayana.pageSingle", {
        current: currentPage,
        total: PARAYANA_TOTAL_PAGES,
      });

  const editionNote = t("parayana.editionNote");
  const normalReturnContext: ParayanaReturnContext = {
    viewMode: "normal",
    pageNumber: currentPage,
  };
  const finderReturnContext: ParayanaReturnContext = {
    viewMode,
    pageNumber: currentPage,
    finderOpen: isFinderOpen,
  };

  return (
    <div dir={languageOption.dir} className="space-y-2.5 sm:space-y-3">
      {/* Breadcrumb */}
      <nav
        ref={breadcrumbRef}
        aria-label={t("kandas.breadcrumbLabel")}
        className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-serif text-maroon-800 dark:text-[#D7CBB8]"
      >
        <div className="flex items-center gap-2">
          <Link href="/" className="hover:text-[#B89550] transition-colors">
            {t("kandas.breadcrumbHome")}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
          <span className="font-semibold text-maroon-900 dark:text-[#F5EFE4]">
            {t("nav.sargaParayana")}
          </span>
        </div>

        {viewMode === "normal" && (
          <button
            type="button"
            onClick={() => {
              setViewMode("book");
              setIsOpen(true);
            }}
            data-testid="parayana-open-as-book"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FAF5E9] dark:bg-[#261B17] hover:bg-[#F3E9D2] border border-[#B89550]/60 font-cinzel text-xs font-bold text-[#8C6A18] dark:text-[#E5C55D] transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{t("parayana.openAsBook")}</span>
          </button>
        )}
      </nav>

      {/* NORMAL READING VIEW */}
      {viewMode === "normal" && (
        <div data-testid="parayana-normal-view" className="space-y-8">
          {/* Hero */}
          <header
            data-testid="parayana-hero"
            className="rounded-3xl bg-gradient-to-b from-[#FAF5E9] via-[#FFFDF7] to-[#FAF5E9] dark:from-[#261B17] dark:via-[#1E1613] dark:to-[#261B17] border-2 border-[#B89550]/55 px-6 py-8 sm:px-10 text-center shadow-sm space-y-4"
          >
            <div className="flex items-center justify-center gap-3">
              <span className="h-[1px] w-12 sm:w-20 bg-[#B89550]/60" />
              <span aria-hidden="true" className="text-[#B89550] dark:text-[#E5C55D] text-2xl font-serif">
                ॐ
              </span>
              <span className="h-[1px] w-12 sm:w-20 bg-[#B89550]/60" />
            </div>
            <p className="font-serif text-2xl sm:text-3xl font-bold text-maroon-900 dark:text-[#F5EFE4]">
              {t("parayana.coverTitle")}
            </p>
            <p className="font-serif text-base sm:text-lg font-semibold text-[#8C6A18] dark:text-[#E5C55D]">
              {t("parayana.coverSubtitle")}
            </p>
            <h1 className="font-cinzel text-xl sm:text-2xl font-bold text-maroon-900 dark:text-[#F5EFE4] max-w-3xl mx-auto leading-snug">
              {t("parayana.heroTitleEn")}
            </h1>
            <p className="font-cinzel text-sm font-semibold tracking-wide text-[#8C6A18] dark:text-[#E5C55D]">
              {t("parayana.heroThemes")}
            </p>
            <p className="font-serif italic text-sm sm:text-base text-maroon-800/85 dark:text-[#D7CBB8]">
              {t("parayana.heroSubtitle")}
            </p>
          </header>

          {/* Introduction + Caution Note */}
          <section className="rounded-3xl bg-[#FFFDF7]/95 dark:bg-[#1E1613] border border-[#B89550]/45 p-6 sm:p-8 space-y-4">
            <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-maroon-900 dark:text-[#F5EFE4]">
              {t("parayana.introTitle")}
            </h2>
            <p className="font-serif text-base sm:text-lg text-maroon-900/90 dark:text-[#D7CBB8] leading-[1.7]">
              {t("parayana.introBody")}
            </p>
            <div
              data-testid="parayana-caution-note"
              className="rounded-2xl bg-[#FAF5E9]/85 dark:bg-[#261B17] border border-[#B89550]/35 px-4 py-3 flex items-start gap-2.5 text-sm sm:text-base font-serif text-maroon-800/90 dark:text-[#D7CBB8] leading-relaxed"
            >
              <Info className="w-5 h-5 text-[#8C6A18] dark:text-[#E5C55D] shrink-0 mt-0.5" />
              <p>
                <strong className="font-semibold text-maroon-900 dark:text-[#F5EFE4] mr-1">
                  {t("parayana.cautionLabel")}
                </strong>
                {t("parayana.cautionBody")}
              </p>
            </div>
          </section>

          {/* Finder */}
          <section
            data-testid="parayana-finder"
            className="rounded-3xl bg-[#FAF5E9]/90 dark:bg-[#261B17] border-2 border-[#B89550]/50 p-5 sm:p-7 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <Compass className="w-5 h-5 text-[#8C6A18] dark:text-[#E5C55D]" />
              <h2 className="font-cinzel text-lg sm:text-xl font-bold text-maroon-900 dark:text-[#F5EFE4]">
                {t("parayana.finderTitle")}
              </h2>
            </div>
            <div className="flex items-center gap-2 rounded-2xl bg-[#FFFDF7] dark:bg-[#1E1613] border border-[#B89550]/55 px-4 py-2.5">
              <Search className="w-4 h-4 text-[#8C6A18] dark:text-[#E5C55D] shrink-0" />
              <input
                type="text"
                value={finderQuery}
                onChange={(e) => setFinderQuery(e.target.value)}
                placeholder={t("parayana.finderPlaceholder")}
                aria-label={t("parayana.finderTitle")}
                data-testid="parayana-finder-input"
                className="flex-1 min-w-0 bg-transparent text-base font-serif text-maroon-950 dark:text-[#F5EFE4] placeholder:text-maroon-800/55 dark:placeholder:text-[#D7CBB8]/60 focus:outline-none"
              />
              {finderQuery && (
                <button
                  type="button"
                  onClick={() => setFinderQuery("")}
                  data-testid="parayana-finder-clear"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/45 text-sm font-cinzel font-bold text-maroon-900 dark:text-[#F5EFE4]"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t("parayana.finderClear")}</span>
                </button>
              )}
            </div>
            {finderQuery.trim() && (
              <div data-testid="parayana-finder-results" className="space-y-3">
                {finderResults.length === 0 ? (
                  <p className="font-serif text-base text-maroon-800/85 dark:text-[#D7CBB8]">
                    {t("parayana.finderNoResults", { query: finderQuery.trim() })}
                  </p>
                ) : (
                  <>
                    <p className="font-cinzel text-sm font-bold text-[#8C6A18] dark:text-[#E5C55D]">
                      {t("parayana.finderMatches", { count: finderResults.length })}
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {finderResults.map((res) => (
                        <div
                          key={res.id}
                          className="rounded-2xl bg-[#FFFDF7] dark:bg-[#1E1613] border border-[#B89550]/40 p-4 space-y-2"
                        >
                          <p className="font-cinzel text-xs font-bold uppercase text-[#8C6A18] dark:text-[#E5C55D]">
                            {isTe ? res.categoryTitleTe : res.categoryTitleEn}
                          </p>
                          <p className="font-serif text-base font-semibold text-maroon-900 dark:text-[#F5EFE4]">
                            {isTe ? res.item.situationTe : res.item.situation}
                          </p>
                          <p className="font-serif text-sm text-maroon-800/85 dark:text-[#D7CBB8]">
                            {isTe ? res.item.episodeTe : res.item.episode}
                          </p>
                          <SargaBadgeLink
                            kandaNumber={res.item.kandaNumber}
                            sargaDisplay={res.item.sargaDisplay}
                            primarySarga={res.item.primarySarga}
                            verifiedInLocalCorpus={res.item.verifiedInLocalCorpus}
                            editionDependent={res.item.editionDependent}
                            fallbackHref={res.item.secondaryHref}
                            editionNote={editionNote}
                            returnContext={normalReturnContext}
                          />
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          {/* Section 1: 7 Kandas */}
          <section id="sec-kandas" className="space-y-4">
            <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-maroon-900 dark:text-[#F5EFE4]">
              {t("parayana.sec1Title")}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {PARAYANA_KANDAS.map((k) => (
                <Link
                  key={k.kandaNumber}
                  href={`/kandas/${k.kandaSlug}`}
                  className="rounded-2xl bg-[#FFFDF7] dark:bg-[#1E1613] border border-[#B89550]/40 p-5 space-y-2 hover:bg-[#FAF5E9] dark:hover:bg-[#261B17]"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-cinzel text-lg font-bold text-maroon-900 dark:text-[#F5EFE4]">
                      {k.kandaNumber}. {t(`kanda.${k.kandaNumber}.name` as TranslationKey)}
                    </h3>
                    <ArrowUpRight className="w-4 h-4 text-[#B89550]" />
                  </div>
                  <p className="font-serif text-base text-maroon-800/90 dark:text-[#D7CBB8]">
                    <strong>{t("parayana.colMainThemes")}:</strong> {isTe ? k.themesTe : k.themes}
                  </p>
                  <p className="font-serif text-base text-maroon-900 dark:text-[#F5EFE4]">
                    <strong>{t("parayana.colLifeApp")}:</strong> {isTe ? k.applicationTe : k.application}
                  </p>
                </Link>
              ))}
            </div>
          </section>

          {/* Sections 2-11 */}
          {PARAYANA_CATEGORIES.map((category) => {
            const Icon = CATEGORY_ICONS[category.iconName];
            return (
              <section
                key={category.id}
                id={category.id}
                className="rounded-3xl bg-gradient-to-b from-[#FAF5E9]/95 via-[#FFFDF7] to-[#FAF5E9]/85 dark:from-[#261B17] dark:via-[#1E1613] dark:to-[#261B17] border-2 border-[#B89550]/55 p-6 space-y-4"
              >
                <div className="flex items-center gap-3 border-b border-[#B89550]/30 pb-3">
                  <Icon className="w-6 h-6 text-[#8C6A18] dark:text-[#E5C55D]" />
                  <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-maroon-900 dark:text-[#F5EFE4]">
                    {t(category.titleKey as TranslationKey)}
                  </h2>
                </div>
                <div className="space-y-3">
                  {category.items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-[#FFFDF7] dark:bg-[#1E1613] border border-[#B89550]/35 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap justify-between gap-2">
                        <p className="font-serif text-base sm:text-lg font-bold text-maroon-900 dark:text-[#F5EFE4]">
                          {item.no}. {isTe ? item.situationTe : item.situation}
                        </p>
                        <span className="font-cinzel text-sm font-bold text-[#8C6A18] dark:text-[#E5C55D]">
                          {t(`kanda.${item.kandaNumber}.name` as TranslationKey)}
                        </span>
                      </div>
                      <p className="font-serif text-base text-maroon-800/90 dark:text-[#D7CBB8]">
                        {isTe ? item.episodeTe : item.episode}
                      </p>
                      <SargaBadgeLink
                        kandaNumber={item.kandaNumber}
                        sargaDisplay={item.sargaDisplay}
                        primarySarga={item.primarySarga}
                        verifiedInLocalCorpus={item.verifiedInLocalCorpus}
                        editionDependent={item.editionDependent}
                        fallbackHref={item.secondaryHref}
                        editionNote={editionNote}
                        returnContext={normalReturnContext}
                      />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}

          {/* Section 12 */}
          <section id="sec-12" className="space-y-4">
            <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-maroon-900 dark:text-[#F5EFE4]">
              {t("parayana.sec12Title")}
            </h2>
            <div className="space-y-2.5">
              {TRADITIONAL_EPISODES.map((ep) => (
                <div
                  key={ep.no}
                  className="rounded-2xl bg-[#FFFDF7] dark:bg-[#1E1613] border border-[#B89550]/35 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-serif text-base sm:text-lg font-semibold text-maroon-900 dark:text-[#F5EFE4]">
                      {ep.no}. {isTe ? ep.episodeNameTe : ep.episodeName}
                    </p>
                    <p className="font-cinzel text-sm text-[#8C6A18] dark:text-[#E5C55D]">
                      {t(`kanda.${ep.kandaNumber}.name` as TranslationKey)}
                    </p>
                  </div>
                  <SargaBadgeLink
                    kandaNumber={ep.kandaNumber}
                    sargaDisplay={ep.sargaDisplay}
                    primarySarga={ep.primarySarga}
                    verifiedInLocalCorpus={ep.verifiedInLocalCorpus}
                    editionDependent={ep.editionDependent}
                    editionNote={editionNote}
                    returnContext={normalReturnContext}
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Section 13 */}
          <section id="sec-13" className="space-y-4">
            <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-maroon-900 dark:text-[#F5EFE4]">
              {t("parayana.sec13Title")}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {QUICK_REFERENCES.map((qr) => (
                <div
                  key={qr.id}
                  className="rounded-2xl bg-[#FFFDF7] dark:bg-[#1E1613] border border-[#B89550]/35 p-4 flex flex-wrap items-center justify-between gap-2"
                >
                  <p className="font-serif text-base font-medium text-maroon-900 dark:text-[#F5EFE4]">
                    {isTe ? qr.intentionTe : qr.intention}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {qr.targets.map((tgt, idx) => (
                      <SargaBadgeLink
                        key={`${qr.id}-${idx}`}
                        kandaNumber={tgt.kandaNumber}
                        sargaDisplay={isTe ? tgt.labelTe : tgt.label}
                        primarySarga={tgt.primarySarga}
                        verifiedInLocalCorpus={tgt.verifiedInLocalCorpus}
                        editionDependent={tgt.editionDependent}
                        fallbackHref={tgt.kandaFallbackHref}
                        editionNote={editionNote}
                        returnContext={normalReturnContext}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 14 */}
          <section id="sec-14" className="space-y-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#8C6A18] dark:text-[#E5C55D]" />
              <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-maroon-900 dark:text-[#F5EFE4]">
                {t("parayana.sec14Title")}
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {SEVEN_DAY_PARAYANAM.map((dayItem) => {
                const readingLabel = isTe ? dayItem.readingTe : dayItem.reading;
                const selectionBaseHref = resolveParayanaSelectionRoute(
                  dayItem.kandaNumber,
                  dayItem.reading,
                  true
                );
                const selectionHref = selectionBaseHref
                  ? buildSargaSelectionHref(selectionBaseHref, normalReturnContext)
                  : null;
                const directHref = resolveParayanaSargaRoute(
                  dayItem.kandaNumber,
                  dayItem.primarySarga,
                  true
                );
                const href = selectionHref || directHref;
                return (
                  <div
                    key={dayItem.day}
                    className="rounded-2xl bg-[#FFFDF7] dark:bg-[#1E1613] border border-[#B89550]/40 p-4 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <span className="font-cinzel text-sm font-bold text-[#8C6A18] dark:text-[#E5C55D]">
                        {t("parayana.dayLabel", { day: dayItem.day })} · {readingLabel}
                      </span>
                      <p className="font-serif text-base text-maroon-800/90 dark:text-[#D7CBB8]">
                        {isTe ? dayItem.intentionTe : dayItem.intention}
                      </p>
                    </div>
                    {href && (
                      <Link
                        href={href}
                        className="inline-flex items-center gap-1 text-sm font-cinzel font-bold text-[#8C6A18] dark:text-[#E5C55D] hover:underline"
                      >
                        <span>
                          {selectionHref
                            ? readingLabel
                            : t("parayana.openSarga", { num: dayItem.primarySarga })}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 15 */}
          <section id="sec-15" className="space-y-4">
            <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-maroon-900 dark:text-[#F5EFE4]">
              {t("parayana.sec15Title")}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {DAILY_PRACTICE_STEPS.map((st) => (
                <div
                  key={st.step}
                  className="rounded-2xl bg-[#FFFDF7] dark:bg-[#1E1613] border border-[#B89550]/35 p-4 flex items-start gap-3"
                >
                  <span className="w-8 h-8 rounded-full bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/50 font-cinzel text-sm font-bold text-[#8C6A18] dark:text-[#E5C55D] flex items-center justify-center shrink-0">
                    {st.step}
                  </span>
                  <p className="font-serif text-base text-maroon-900 dark:text-[#F5EFE4] leading-relaxed">
                    {isTe ? st.textTe : st.text}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Section 17 Closing */}
          <section
            data-testid="parayana-closing"
            className="rounded-3xl bg-gradient-to-b from-[#FAF5E9] via-[#FFFDF7] to-[#FAF5E9] dark:from-[#261B17] dark:via-[#1E1613] dark:to-[#261B17] border-2 border-[#B89550]/55 px-6 py-8 text-center space-y-4"
          >
            <p className="font-serif text-lg sm:text-xl font-bold text-maroon-900 dark:text-[#F5EFE4]">
              ధర్మాన్ని ఆచరించు – ధైర్యంగా ముందుకు సాగు – భగవంతునిపై విశ్వాసం ఉంచు – కర్తవ్యాన్ని విజయవంతంగా నిర్వహించు.
            </p>
            <p className="font-serif italic text-base text-[#8C6A18] dark:text-[#E5C55D]">
              {t("parayana.closingEn")}
            </p>
          </section>
        </div>
      )}

      {/* DIGITAL BOOK: CLOSED COVER */}
      {viewMode === "book" && !isOpen && (
        <div className="parayana-book-stage flex flex-col items-center justify-center py-1 sm:py-2 overflow-x-hidden space-y-2.5">
          <div
            data-testid="parayana-book-cover"
            onClick={handleOpenBook}
            role="region"
            aria-label={`${t("parayana.coverTitle")} — ${t("parayana.coverSubtitle")}`}
            style={
              measuredBookHeight
                ? { height: `${Math.min(640, measuredBookHeight)}px` }
                : undefined
            }
            className={`parayana-book-cover ${
              isOpening ? "parayana-book-cover-opening" : ""
            } relative cursor-pointer select-none w-full max-w-lg h-[min(640px,calc(100dvh-180px))] min-h-[400px] rounded-r-2xl rounded-l-md p-6 sm:p-10 flex flex-col justify-between text-center`}
          >
            {/* Left Book Spine Ridge */}
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-5 sm:w-6 rounded-l-md bg-gradient-to-r from-[#1D0405] via-[#4A0E12] to-transparent border-r border-[#E5C55D]/30"
            />

            {/* Right Cream Page-Edges Illusion */}
            <div
              aria-hidden="true"
              className="parayana-page-edges-right absolute inset-y-3 -right-2 w-2.5 rounded-r-sm border-y border-r border-[#B89550]/65 shadow-sm"
            />

            {/* Outer & Inner Antique-Gold Ornamental Borders */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 sm:inset-5 left-7 sm:left-8 rounded-lg border-2 border-[#D4AF37]/65"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-5 sm:inset-6 left-8 sm:left-9 rounded-md border border-[#E5C55D]/35"
            />

            {/* Top Motif */}
            <div className="relative z-10 pl-3 pt-4 space-y-3">
              <div className="flex items-center justify-center gap-3">
                <span className="h-[1px] w-10 bg-[#D4AF37]/65" />
                <span aria-hidden="true" className="text-[#E5C55D] text-2xl font-serif">
                  ॐ
                </span>
                <span className="h-[1px] w-10 bg-[#D4AF37]/65" />
              </div>
              <p className="font-cinzel text-xs uppercase tracking-[0.22em] text-[#E5C55D]/90">
                {t("header.brand")}
              </p>
            </div>

            {/* Center Logo, Title & Subtitle */}
            <div className="relative z-10 pl-3 my-auto space-y-4 px-2">
              <div className="mx-auto w-24 h-24 sm:w-28 sm:h-28 p-1 rounded-full bg-[#FFFDF7] border-2 border-[#D4AF37] ring-4 ring-[#D4AF37]/25 flex items-center justify-center shadow-[0_0_24px_rgba(212,175,55,0.35)] overflow-hidden">
                <img
                  src="/images/bala-rama-logo.jpg"
                  alt="Srimad Valmiki Ramayanam Logo"
                  data-testid="parayana-cover-logo"
                  className="w-full h-full object-contain rounded-full"
                />
              </div>

              <div className="space-y-3">
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#FFFDF7] leading-snug tracking-wide">
                  {t("parayana.coverTitle")}
                </h1>
                <p className="font-serif text-base sm:text-xl font-semibold text-[#E5C55D] leading-relaxed">
                  {t("parayana.coverSubtitle")}
                </p>
              </div>

              <div className="flex items-center justify-center gap-2">
                <span className="h-[1px] w-8 bg-[#D4AF37]/50" />
                <span className="text-[#D4AF37] text-xs">✦</span>
                <span className="h-[1px] w-8 bg-[#D4AF37]/50" />
              </div>

              <p className="font-cinzel text-sm text-[#F5EFE4]/85 leading-relaxed">
                {t("parayana.heroSubtitle")}
              </p>
            </div>

            {/* Tap to Open CTA */}
            <div className="relative z-10 pl-3 pb-4">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenBook();
                }}
                data-testid="parayana-book-open-btn"
                aria-label={t("parayana.tapToOpen")}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#C89F3D] via-[#E5C55D] to-[#C89F3D] text-[#2B0608] font-cinzel text-sm font-bold tracking-wider shadow-md hover:brightness-105 active:scale-95 transition-all"
              >
                <BookOpen className="w-4 h-4" />
                <span>{t("parayana.tapToOpen")}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setViewMode("normal")}
            data-testid="parayana-cover-read-normally"
            aria-label={t("parayana.readNormally")}
            className="parayana-read-normally-btn inline-flex items-center justify-center gap-2.5 min-h-[44px] px-7 py-3 sm:px-8 sm:py-3.5 rounded-full border-2 border-[#B89550] font-cinzel text-sm sm:text-base font-extrabold tracking-widest uppercase shadow-lg hover:brightness-105 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B89550] focus-visible:ring-offset-2 active:scale-[0.98] transition-all"
          >
            <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-[#2B0608] shrink-0" aria-hidden="true" />
            <span>READ</span>
          </button>
        </div>
      )}

      {/* DIGITAL BOOK: OPENED SPREAD / SINGLE PAGE */}
      {viewMode === "book" && isOpen && (
        <div className="space-y-2.5 max-w-[1440px] mx-auto w-full" data-testid="parayana-book-open">
          {/* Top Book Controls Bar (Outside Paper Area) */}
          <div
            ref={toolbarRef}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/50 px-3 py-1.5 shadow-xs"
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleBackToCover}
                data-testid="parayana-back-to-cover"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFDF7] dark:bg-[#1E1613] hover:bg-[#F3E9D2] border border-[#B89550]/50 font-cinzel text-xs sm:text-sm font-bold text-maroon-900 dark:text-[#F5EFE4] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#8C6A18] dark:text-[#E5C55D]" />
                <span>{t("parayana.backToCover")}</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("normal")}
                data-testid="parayana-read-normally"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFDF7] dark:bg-[#1E1613] hover:bg-[#F3E9D2] border border-[#B89550]/50 font-cinzel text-xs sm:text-sm font-bold text-maroon-900 dark:text-[#F5EFE4] transition-colors"
              >
                <FileText className="w-3.5 h-3.5 text-[#8C6A18] dark:text-[#E5C55D]" />
                <span>{t("parayana.readNormally")}</span>
              </button>

              <button
                type="button"
                onClick={() => handleJumpToPage(3)}
                data-testid="parayana-toc-jump"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFDF7] dark:bg-[#1E1613] hover:bg-[#F3E9D2] border border-[#B89550]/50 font-cinzel text-xs sm:text-sm font-bold text-maroon-900 dark:text-[#F5EFE4] transition-colors"
              >
                <List className="w-3.5 h-3.5 text-[#8C6A18] dark:text-[#E5C55D]" />
                <span>{t("parayana.tocTitle")}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsFinderOpen((v) => !v)}
                data-testid="parayana-finder-toggle"
                aria-expanded={isFinderOpen}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-cinzel text-xs sm:text-sm font-bold transition-colors ${
                  isFinderOpen
                    ? "bg-[#B89550] text-[#FFFDF7] border-[#B89550]"
                    : "bg-[#FFFDF7] dark:bg-[#1E1613] hover:bg-[#F3E9D2] text-maroon-900 dark:text-[#F5EFE4] border-[#B89550]/50"
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{t("parayana.finderTitle")}</span>
              </button>
            </div>

            <div
              data-testid="parayana-page-indicator"
              className="font-cinzel text-xs sm:text-sm font-bold text-[#8C6A18] dark:text-[#E5C55D] px-2"
            >
              {pageLabel}
            </div>
          </div>

          {/* Interactive Life-Situation Finder Drawer */}
          {isFinderOpen && (
            <section
              data-testid="parayana-finder"
              aria-labelledby="finder-heading"
              className="rounded-2xl bg-[#FAF5E9] dark:bg-[#261B17] border-2 border-[#B89550]/55 p-4 sm:p-5 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Compass className="w-5 h-5 text-[#8C6A18] dark:text-[#E5C55D]" />
                  <h2
                    id="finder-heading"
                    className="font-cinzel text-base sm:text-lg font-bold text-maroon-900 dark:text-[#F5EFE4]"
                  >
                    {t("parayana.finderTitle")}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFinderOpen(false)}
                  aria-label={t("parayana.finderClear")}
                  className="p-1.5 rounded-lg hover:bg-[#F3E9D2] dark:hover:bg-[#31231E] text-maroon-900 dark:text-[#F5EFE4]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-[#FFFDF7] dark:bg-[#1E1613] border border-[#B89550]/55 px-3.5 py-2.5">
                <Search className="w-4 h-4 text-[#8C6A18] dark:text-[#E5C55D] shrink-0" />
                <input
                  type="text"
                  value={finderQuery}
                  onChange={(e) => setFinderQuery(e.target.value)}
                  placeholder={t("parayana.finderPlaceholder")}
                  aria-label={t("parayana.finderTitle")}
                  data-testid="parayana-finder-input"
                  className="flex-1 min-w-0 bg-transparent text-base font-serif text-maroon-950 dark:text-[#F5EFE4] placeholder:text-maroon-800/55 dark:placeholder:text-[#D7CBB8]/60 focus:outline-none"
                />
                {finderQuery && (
                  <button
                    type="button"
                    onClick={() => setFinderQuery("")}
                    data-testid="parayana-finder-clear"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/45 text-sm font-cinzel font-bold text-maroon-900 dark:text-[#F5EFE4]"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{t("parayana.finderClear")}</span>
                  </button>
                )}
              </div>

              {finderQuery.trim() && (
                <div data-testid="parayana-finder-results" className="space-y-2.5">
                  {finderResults.length === 0 ? (
                    <p
                      data-testid="parayana-finder-empty"
                      className="font-serif text-base text-maroon-800/85 dark:text-[#D7CBB8]"
                    >
                      {t("parayana.finderNoResults", { query: finderQuery.trim() })}
                    </p>
                  ) : (
                    <>
                      <p className="font-cinzel text-sm font-bold text-[#8C6A18] dark:text-[#E5C55D]">
                        {t("parayana.finderMatches", { count: finderResults.length })}
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
                        {finderResults.map((res) => {
                          const catEntry = PARAYANA_TOC_ENTRIES.find(
                            (e) => e.id === `cat-${res.item.categoryNumber}`
                          );
                          const targetPageNum = catEntry?.pageNumber ?? 4;
                          return (
                            <div
                              key={res.id}
                              data-testid={`parayana-finder-item-${res.id}`}
                              className="rounded-xl bg-[#FFFDF7] dark:bg-[#1E1613] border border-[#B89550]/40 p-3.5 flex flex-col justify-between gap-2"
                            >
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="font-cinzel text-xs font-bold uppercase text-[#8C6A18] dark:text-[#E5C55D]">
                                    {isTe ? res.categoryTitleTe : res.categoryTitleEn}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleJumpToPage(targetPageNum);
                                      setIsFinderOpen(false);
                                    }}
                                    className="font-cinzel text-xs font-bold text-[#8C6A18] dark:text-[#E5C55D] hover:underline shrink-0"
                                  >
                                    {t("parayana.pageShort", { num: targetPageNum })}
                                  </button>
                                </div>
                                <p className="font-serif text-base font-semibold text-maroon-900 dark:text-[#F5EFE4]">
                                  {isTe ? res.item.situationTe : res.item.situation}
                                </p>
                                <p className="font-serif text-sm text-maroon-800/85 dark:text-[#D7CBB8]">
                                  {isTe ? res.item.episodeTe : res.item.episode}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#B89550]/20">
                                <span className="font-cinzel text-sm font-bold text-maroon-900 dark:text-[#F5EFE4]">
                                  {t(`kanda.${res.item.kandaNumber}.name` as TranslationKey)}
                                </span>
                                <SargaBadgeLink
                                  kandaNumber={res.item.kandaNumber}
                                  sargaDisplay={res.item.sargaDisplay}
                                  primarySarga={res.item.primarySarga}
                                  verifiedInLocalCorpus={res.item.verifiedInLocalCorpus}
                                  editionDependent={res.item.editionDependent}
                                  fallbackHref={res.item.secondaryHref}
                                  editionNote={editionNote}
                                  returnContext={finderReturnContext}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}
            </section>
          )}

          {/* PHYSICAL BOOK STAGE */}
          <div
            className="parayana-book-stage overflow-x-hidden"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div
              data-testid="parayana-book-viewport-box"
              style={
                measuredBookHeight ? { minHeight: `${measuredBookHeight}px` } : undefined
              }
              className="parayana-book-binding relative rounded-2xl border-4 border-[#3E0A0D] p-2 sm:p-3 flex items-stretch min-h-[calc(100dvh-215px)]"
            >
              {/* Left Layered Page Edges */}
              <div
                aria-hidden="true"
                className="parayana-page-edges-left hidden sm:block w-3 sm:w-4 shrink-0 rounded-l-sm border-y border-l border-[#B89550]/55"
              />

              {/* Main Book Pages Area */}
              <div className="relative flex-1 min-w-0">
                {isDesktopSpread ? (
                  <div
                    data-testid="parayana-book-spread"
                    className="grid grid-cols-2 relative min-h-full"
                  >
                    {/* Center Book Binding Crease */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[6px] z-20 bg-gradient-to-b from-[#B89550]/55 via-[#4A0E12]/50 to-[#B89550]/55"
                    />
                    <SargaParayanaPageRenderer
                      page={leftPage}
                      side="left"
                      isTe={isTe}
                      t={t}
                      onJumpToPage={handleJumpToPage}
                      onBackToCover={handleBackToCover}
                      activePageNumber={currentPage}
                    />
                    <SargaParayanaPageRenderer
                      page={rightPage}
                      side="right"
                      isTe={isTe}
                      t={t}
                      onJumpToPage={handleJumpToPage}
                      onBackToCover={handleBackToCover}
                      activePageNumber={currentPage}
                    />
                  </div>
                ) : (
                  <div data-testid="parayana-book-single" className="max-w-2xl mx-auto min-h-full">
                    <SargaParayanaPageRenderer
                      page={singlePage}
                      side="single"
                      isTe={isTe}
                      t={t}
                      onJumpToPage={handleJumpToPage}
                      onBackToCover={handleBackToCover}
                      activePageNumber={currentPage}
                    />
                  </div>
                )}

                {/* REALISTIC 3D FOLDING LEAF OVERLAY */}
                {turnDirection && (
                  <div
                    key={turnKey}
                    aria-hidden="true"
                    data-testid="parayana-turning-leaf"
                    className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
                  >
                    {/* Moving shadow across the book */}
                    <div
                      className="parayana-leaf-shadow absolute inset-0 bg-gradient-to-r from-black/25 via-transparent to-black/25"
                    />
                    {/* Folding 3D page leaf */}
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
                      <div className="parayana-turning-leaf-face parayana-book-paper absolute inset-0 border border-[#B89550]/50 shadow-2xl" />
                      <div className="parayana-turning-leaf-back parayana-book-paper absolute inset-0 border border-[#B89550]/50 shadow-2xl" />
                    </div>
                  </div>
                )}
              </div>

              {/* Right Layered Page Edges */}
              <div
                aria-hidden="true"
                className="parayana-page-edges-right hidden sm:block w-3 sm:w-4 shrink-0 rounded-r-sm border-y border-r border-[#B89550]/55"
              />
            </div>
          </div>

          {/* BOTTOM PAGE NAVIGATION CONTROLS (OUTSIDE PAPER AREA) */}
          <div
            ref={bottomNavRef}
            className="flex items-center justify-between gap-3 rounded-2xl bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/50 px-3.5 py-2 shadow-xs"
          >
            <button
              type="button"
              onClick={handlePrevPage}
              disabled={isFirstPage}
              data-testid="parayana-prev-page"
              aria-label={t("parayana.prevPage")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFFDF7] dark:bg-[#1E1613] hover:bg-[#F3E9D2] border border-[#B89550]/55 font-cinzel text-xs sm:text-sm font-bold text-maroon-900 dark:text-[#F5EFE4] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4 text-[#8C6A18] dark:text-[#E5C55D]" />
              <span>{t("parayana.prevPage")}</span>
            </button>

            <span
              data-testid="parayana-page-indicator-bottom"
              className="font-cinzel text-xs sm:text-sm font-bold text-[#8C6A18] dark:text-[#E5C55D] text-center"
            >
              {pageLabel}
            </span>

            <button
              type="button"
              onClick={handleNextPage}
              disabled={isLastPage}
              data-testid="parayana-next-page"
              aria-label={t("parayana.nextPage")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFFDF7] dark:bg-[#1E1613] hover:bg-[#F3E9D2] border border-[#B89550]/55 font-cinzel text-xs sm:text-sm font-bold text-maroon-900 dark:text-[#F5EFE4] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <span>{t("parayana.nextPage")}</span>
              <ChevronRight className="w-4 h-4 text-[#8C6A18] dark:text-[#E5C55D]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
