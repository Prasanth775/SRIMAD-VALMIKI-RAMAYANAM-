"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { BookOpen } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import { resolveAvailableUILanguage } from "@/lib/i18n/languages";
import { getStotraUiStrings } from "@/lib/stotras/stotra-ui-i18n";
import type { StotraBookId } from "@/lib/stotras/types";

const SriRamaStotraBookClient = dynamic(
  () =>
    import("@/components/SriRamaStotraBookClient").then(
      (mod) => mod.SriRamaStotraBookClient
    ),
  {
    loading: () => (
      <div className="flex-1 flex items-center justify-center py-20 font-serif text-sm text-[#0369A1] dark:text-[#7DD3FC]">
        Loading Sri Rama Stotras...
      </div>
    ),
  }
);

const HanumanStotraBookClient = dynamic(
  () =>
    import("@/components/HanumanStotraBookClient").then(
      (mod) => mod.HanumanStotraBookClient
    ),
  {
    loading: () => (
      <div className="flex-1 flex items-center justify-center py-20 font-serif text-sm text-[#C2410C] dark:text-[#FDBA74]">
        Loading Hanuman Stotras...
      </div>
    ),
  }
);

const RAMA_COVER_META = {
  titleEn: "Sri Rama Stotras",
  titleTe: "శ్రీరామ స్తోత్రములు",
} as const;

const HANUMAN_COVER_META = {
  titleEn: "Hanuman Stotras",
  titleTe: "శ్రీ హనుమాన్ స్తోత్రములు",
} as const;

export const SthothrasTwoBooksClient: React.FC = () => {
  const { language, t } = useI18n();
  const activeLang = resolveAvailableUILanguage(language);
  const ui = getStotraUiStrings(activeLang);

  const [activeBook, setActiveBook] = useState<{
    id: StotraBookId;
    mode: "book" | "normal";
  } | null>(null);
  const [openingId, setOpeningId] = useState<StotraBookId | null>(null);

  const handleOpenCover = (bookId: StotraBookId) => {
    if (openingId) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setActiveBook({ id: bookId, mode: "book" });
      return;
    }
    setOpeningId(bookId);
    window.setTimeout(() => {
      setOpeningId(null);
      setActiveBook({ id: bookId, mode: "book" });
    }, 420);
  };

  if (activeBook) {
    return activeBook.id === "rama" ? (
      <SriRamaStotraBookClient
        key={`rama-${activeBook.mode}`}
        initialOpen={activeBook.mode === "book"}
        initialViewMode={activeBook.mode}
        onBackToBooks={() => setActiveBook(null)}
      />
    ) : (
      <HanumanStotraBookClient
        key={`hanuman-${activeBook.mode}`}
        initialOpen={activeBook.mode === "book"}
        initialViewMode={activeBook.mode}
        onBackToBooks={() => setActiveBook(null)}
      />
    );
  }

  return (
    <section
      aria-label="Sacred Stotra Digital Books"
      data-testid="stotra-two-books-stage"
      className="flex-1 flex flex-col items-center justify-center w-full max-w-6xl mx-auto px-4 sm:px-8 py-4 sm:py-6"
    >
      <div className="parayana-book-stage w-full grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 items-start justify-items-center">
        {/* LEFT BOOK: Sri Rama Stotras — Light Blue Theme */}
        <div className="w-full max-w-[400px] flex flex-col items-center space-y-3">
          <div
            data-testid="stotra-book-cover-rama"
            onClick={() => handleOpenCover("rama")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleOpenCover("rama");
              }
            }}
            aria-label={`${ui.ramaTitle} — ${ui.tapToOpen}`}
            className={`stotra-book-cover-rama ${
              openingId === "rama" ? "parayana-book-cover-opening" : ""
            } relative cursor-pointer select-none w-full min-h-[420px] md:h-[min(520px,calc(100dvh-190px))] rounded-r-2xl rounded-l-md p-6 sm:p-8 flex flex-col justify-between text-center hover:-translate-y-1 transition-transform`}
          >
            {/* Left Book Spine Ridge */}
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-5 rounded-l-md bg-gradient-to-r from-black/45 via-black/20 to-transparent border-r border-[#BAE6FD]/30"
            />
            {/* Right Layered Page Edges */}
            <div
              aria-hidden="true"
              className="parayana-page-edges-right absolute inset-y-3 -right-2 w-2.5 rounded-r-sm border-y border-r border-[#93C5FD]/70 shadow-sm"
            />
            {/* Outer & Inner Cream/Gold Ornamental Borders */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 left-7 rounded-lg border-2 border-[#E0F2FE]/55"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-5 left-8 rounded-md border border-[#FDE68A]/35"
            />

            {/* Top Motif */}
            <div className="relative z-10 pl-3 pt-2 space-y-1.5">
              <div className="flex items-center justify-center gap-3">
                <span className="h-[1px] w-8 bg-[#BAE6FD]/60" />
                <span aria-hidden="true" className="text-[#BAE6FD] text-xl font-serif">
                  ॐ
                </span>
                <span className="h-[1px] w-8 bg-[#BAE6FD]/60" />
              </div>
              <p className="font-cinzel text-[11px] uppercase tracking-[0.2em] text-[#BAE6FD]/90">
                {t("header.brand")}
              </p>
            </div>

            {/* Center Emblem & Title */}
            <div className="relative z-10 pl-3 my-auto space-y-3 px-1">
              <div
                data-testid="rama-book-logo-frame"
                className="mx-auto w-20 h-20 sm:w-24 sm:h-24 p-1 rounded-full bg-[#FFFDF7] border-2 border-[#BAE6FD] ring-4 ring-[#7DD3FC]/30 flex items-center justify-center shadow-lg overflow-hidden"
              >
                <img
                  src="/images/bala-rama-logo.jpg"
                  alt={RAMA_COVER_META.titleEn}
                  data-testid="rama-book-cover-logo"
                  className="w-full h-full object-contain rounded-full"
                />
              </div>

              <div className="space-y-1.5">
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#FFFDF7] leading-snug">
                  {activeLang === "te" ? RAMA_COVER_META.titleTe : ui.ramaTitle}
                </h2>
                {activeLang !== "te" && (
                  <p className="font-serif text-sm font-semibold text-[#BAE6FD]">
                    {RAMA_COVER_META.titleTe}
                  </p>
                )}
              </div>

              <p className="font-serif text-xs sm:text-sm text-[#E0F2FE]/90 leading-relaxed">
                {ui.ramaSubtitle}
              </p>

              <p className="font-cinzel text-[11px] uppercase tracking-widest text-[#FDE68A]/90">
                {ui.sacredStotrasCount}
              </p>
            </div>

            {/* Tap to Open CTA */}
            <div className="relative z-10 pl-3 pb-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenCover("rama");
                }}
                data-testid="stotra-open-btn-rama"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#7DD3FC] via-[#E0F2FE] to-[#7DD3FC] text-[#08243E] font-cinzel text-xs sm:text-sm font-bold tracking-wider shadow-md hover:brightness-105 active:scale-95 transition-all"
              >
                <BookOpen className="w-4 h-4" />
                <span>{ui.tapToOpen}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveBook({ id: "rama", mode: "normal" })}
            data-testid="stotra-read-btn-rama"
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-6 py-2 rounded-full border-2 border-[#38BDF8] bg-gradient-to-r from-[#BAE6FD] via-[#E0F2FE] to-[#93C5FD] text-[#08243E] font-cinzel text-xs sm:text-sm font-extrabold tracking-widest uppercase shadow-md hover:brightness-105 active:scale-[0.98] transition-all"
          >
            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{ui.read}</span>
          </button>
        </div>

        {/* RIGHT BOOK: Hanuman Stotras — Light Orange / Saffron Theme */}
        <div className="w-full max-w-[400px] flex flex-col items-center space-y-3">
          <div
            data-testid="stotra-book-cover-hanuman"
            onClick={() => handleOpenCover("hanuman")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleOpenCover("hanuman");
              }
            }}
            aria-label={`${ui.hanumanTitle} — ${ui.tapToOpen}`}
            className={`stotra-book-cover-hanuman ${
              openingId === "hanuman" ? "parayana-book-cover-opening" : ""
            } relative cursor-pointer select-none w-full min-h-[420px] md:h-[min(520px,calc(100dvh-190px))] rounded-r-2xl rounded-l-md p-6 sm:p-8 flex flex-col justify-between text-center hover:-translate-y-1 transition-transform`}
          >
            {/* Left Book Spine Ridge */}
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-5 rounded-l-md bg-gradient-to-r from-black/45 via-black/20 to-transparent border-r border-[#FED7AA]/30"
            />
            {/* Right Layered Page Edges */}
            <div
              aria-hidden="true"
              className="parayana-page-edges-right absolute inset-y-3 -right-2 w-2.5 rounded-r-sm border-y border-r border-[#FDBA74]/70 shadow-sm"
            />
            {/* Outer & Inner Cream/Gold Ornamental Borders */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 left-7 rounded-lg border-2 border-[#FFEDD5]/55"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-5 left-8 rounded-md border border-[#FDE68A]/35"
            />

            {/* Top Motif */}
            <div className="relative z-10 pl-3 pt-2 space-y-1.5">
              <div className="flex items-center justify-center gap-3">
                <span className="h-[1px] w-8 bg-[#FED7AA]/60" />
                <span aria-hidden="true" className="text-[#FED7AA] text-xl font-serif">
                  ॐ
                </span>
                <span className="h-[1px] w-8 bg-[#FED7AA]/60" />
              </div>
              <p className="font-cinzel text-[11px] uppercase tracking-[0.2em] text-[#FED7AA]/90">
                {t("header.brand")}
              </p>
            </div>

            {/* Center Emblem & Title (Matches Sri Rama circular frame exactly) */}
            <div className="relative z-10 pl-3 my-auto space-y-3 px-1">
              <div
                data-testid="hanuman-book-logo-frame"
                className="mx-auto w-20 h-20 sm:w-24 sm:h-24 p-1 rounded-full bg-[#FFFDF7] border-2 border-[#FED7AA] ring-4 ring-[#FB923C]/30 flex items-center justify-center shadow-lg overflow-hidden"
              >
                <img
                  src="/images/hanuman-book-logo.jpg"
                  alt={HANUMAN_COVER_META.titleEn}
                  data-testid="hanuman-book-cover-logo"
                  className="w-full h-full object-cover object-center rounded-full"
                />
              </div>

              <div className="space-y-1.5">
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#FFFDF7] leading-snug">
                  {activeLang === "te" ? HANUMAN_COVER_META.titleTe : ui.hanumanTitle}
                </h2>
                {activeLang !== "te" && (
                  <p className="font-serif text-sm font-semibold text-[#FED7AA]">
                    {HANUMAN_COVER_META.titleTe}
                  </p>
                )}
              </div>

              <p className="font-serif text-xs sm:text-sm text-[#FFEDD5]/90 leading-relaxed">
                {ui.hanumanSubtitle}
              </p>

              <p className="font-cinzel text-[11px] uppercase tracking-widest text-[#FDE68A]/90">
                {ui.sacredStotrasCount}
              </p>
            </div>

            {/* Tap to Open CTA */}
            <div className="relative z-10 pl-3 pb-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenCover("hanuman");
                }}
                data-testid="stotra-open-btn-hanuman"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FDBA74] via-[#FFEDD5] to-[#FDBA74] text-[#431407] font-cinzel text-xs sm:text-sm font-bold tracking-wider shadow-md hover:brightness-105 active:scale-95 transition-all"
              >
                <BookOpen className="w-4 h-4" />
                <span>{ui.tapToOpen}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveBook({ id: "hanuman", mode: "normal" })}
            data-testid="stotra-read-btn-hanuman"
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-6 py-2 rounded-full border-2 border-[#FB923C] bg-gradient-to-r from-[#FED7AA] via-[#FFEDD5] to-[#FDBA74] text-[#431407] font-cinzel text-xs sm:text-sm font-extrabold tracking-widest uppercase shadow-md hover:brightness-105 active:scale-[0.98] transition-all"
          >
            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{ui.read}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
