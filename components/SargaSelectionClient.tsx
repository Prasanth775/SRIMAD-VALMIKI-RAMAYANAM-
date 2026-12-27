"use client";

import React, { useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, BookOpen, ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import type { TranslationKey } from "@/lib/i18n/translations";
import { buildParayanaReturnHref } from "@/lib/parayana/sarga-parayana-guide";

export interface SelectableSargaCard {
  sargaNumber: number;
  href: string;
  description?: string | null;
}

interface SargaSelectionClientProps {
  kandaNumber: number;
  kandaSlug: string;
  startSarga: number;
  endSarga: number;
  sargas: SelectableSargaCard[];
}

export const SargaSelectionClient: React.FC<SargaSelectionClientProps> = ({
  kandaNumber,
  kandaSlug,
  startSarga,
  endSarga,
  sargas,
}) => {
  const router = useRouter();
  const { language, languageOption, t } = useI18n();
  const isTe = language === "te";
  const kandaName = t(`kanda.${kandaNumber}.name` as TranslationKey);
  const kandaBookTitle = t(`kanda.${kandaNumber}.book` as TranslationKey);

  const handleBackToGuide = useCallback(() => {
    if (typeof window === "undefined") {
      router.push("/sarga-parayana-punya-phala");
      return;
    }

    try {
      window.sessionStorage.setItem("rgpt:parayana-restore-pending", "1");
    } catch {
      // Ignore storage errors
    }

    const fallbackHref = buildParayanaReturnHref(window.location.search);
    const hasSameOriginReferrer =
      typeof document !== "undefined" &&
      Boolean(document.referrer) &&
      document.referrer.startsWith(window.location.origin);

    if (window.history.length > 1 && hasSameOriginReferrer) {
      router.back();
      return;
    }

    router.push(fallbackHref);
  }, [router]);

  const renderIntroContent = () => (
    <div className="h-full flex flex-col justify-center text-center space-y-5 py-4 px-2">
      <div className="rounded-2xl parayana-paper-elevated border-2 border-[#B89550]/55 px-5 py-7 space-y-4">
        <div className="flex items-center justify-center gap-3">
          <span className="h-[1px] w-12 bg-[#B89550]/65" />
          <span aria-hidden="true" className="text-[#8C6A18] text-2xl font-serif">
            ॐ
          </span>
          <span className="h-[1px] w-12 bg-[#B89550]/65" />
        </div>

        <div className="space-y-1">
          <p className="font-cinzel text-xs sm:text-sm font-bold uppercase tracking-widest text-[#8C6A18]">
            {kandaName}
          </p>
          <p
            data-testid="sarga-selection-kanda-book"
            className="font-serif italic text-base sm:text-lg font-semibold text-[#541215]"
          >
            {kandaBookTitle}
          </p>
        </div>

        <h1 className="font-cinzel text-2xl sm:text-[28px] font-bold text-[#2B0608] leading-snug">
          {isTe ? "సర్గను ఎంచుకోండి" : "Select a Sarga"}
        </h1>

        <p
          data-testid="sarga-selection-range-label"
          className="font-serif text-base sm:text-lg font-semibold text-[#8C6A18]"
        >
          {isTe
            ? `సర్గలు ${startSarga}–${endSarga} (${sargas.length} సర్గలు)`
            : `Sargas ${startSarga}–${endSarga} (${sargas.length} Sargas)`}
        </p>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleBackToGuide}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full parayana-paper-card hover:bg-[#B89550] hover:text-[#FFFDF7] border border-[#B89550]/60 font-cinzel text-xs font-bold text-[#541215] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>
              {isTe
                ? "సర్గ పారాయణ పుస్తకానికి తిరిగి వెళ్ళండి"
                : "Back to Sarga Parayana Digital Book"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  const renderSelectableList = () => (
    <section aria-label={isTe ? "సర్గలు" : "Sargas"} className="space-y-3">
      <div className="flex items-center justify-between border-b border-[#B89550]/40 pb-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#8C6A18]" />
          <h2 className="font-cinzel text-base sm:text-lg font-bold text-[#2B0608]">
            {isTe ? `సర్గలు ${startSarga}–${endSarga}` : `Sargas ${startSarga}–${endSarga}`}
          </h2>
        </div>
        <span className="font-cinzel text-xs font-bold text-[#8C6A18]">
          {sargas.length}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {sargas.map((item) => (
          <Link
            key={item.sargaNumber}
            href={item.href}
            data-testid={`sarga-selection-card-${item.sargaNumber}`}
            className="group rounded-xl parayana-paper-card hover:bg-[#F6ECD4] border border-[#B89550]/50 hover:border-[#B89550] p-3.5 transition-all flex flex-col justify-between gap-2"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center justify-center px-3 py-0.5 rounded-full parayana-paper-elevated border border-[#B89550]/55 font-cinzel text-sm font-bold text-[#8C6A18]">
                  {item.sargaNumber}
                </span>
                <ArrowUpRight className="w-4 h-4 text-[#8C6A18] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
              </div>
              {item.description && (
                <p className="font-serif text-xs sm:text-[13px] text-[#541215] leading-snug line-clamp-2">
                  {item.description}
                </p>
              )}
            </div>

            <div className="pt-1.5 border-t border-[#B89550]/25 flex items-center justify-between text-[11px] font-cinzel font-bold text-[#8C6A18]">
              <span>{t("parayana.openSarga", { num: item.sargaNumber })}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );

  return (
    <div dir={languageOption.dir} className="space-y-4 max-w-[1280px] mx-auto w-full">
      {/* Breadcrumb */}
      <nav
        aria-label={t("kandas.breadcrumbLabel")}
        className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-serif text-maroon-800 dark:text-[#D7CBB8]"
      >
        <Link href="/" className="hover:text-[#B89550] transition-colors">
          {t("kandas.breadcrumbHome")}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
        <Link
          href="/sarga-parayana-punya-phala"
          className="hover:text-[#B89550] transition-colors"
        >
          {t("nav.sargaParayana")}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
        <span className="font-semibold text-maroon-900 dark:text-[#F5EFE4]">
          {kandaName} · {startSarga}–{endSarga}
        </span>
      </nav>

      {/* Book Toolbar (Matching SargaParayanaGuideClient) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/50 px-3.5 py-2 shadow-xs">
        <button
          type="button"
          onClick={handleBackToGuide}
          data-testid="sarga-selection-back-guide"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFDF7] dark:bg-[#1E1613] hover:bg-[#F3E9D2] border border-[#B89550]/50 font-cinzel text-xs sm:text-sm font-bold text-maroon-900 dark:text-[#F5EFE4] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#8C6A18] dark:text-[#E5C55D]" />
          <span>
            {isTe
              ? "సర్గ పారాయణ పుస్తకానికి"
              : "Back to Sarga Parayana Guide"}
          </span>
        </button>

        <Link
          href={`/kandas/${kandaSlug}`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFDF7] dark:bg-[#1E1613] hover:bg-[#F3E9D2] border border-[#B89550]/50 font-cinzel text-xs sm:text-sm font-bold text-[#8C6A18] dark:text-[#E5C55D] transition-colors"
        >
          <span>{kandaName}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Digital Book Stage */}
      <div className="parayana-book-stage overflow-x-hidden" data-testid="sarga-selection-book">
        <div className="parayana-book-binding relative rounded-2xl border-4 border-[#3E0A0D] p-2 sm:p-3 flex items-stretch min-h-[500px]">
          {/* Left Layered Page Edges */}
          <div
            aria-hidden="true"
            className="parayana-page-edges-left hidden sm:block w-3 sm:w-4 shrink-0 rounded-l-sm border-y border-l border-[#B89550]/55"
          />

          <div className="relative flex-1 min-w-0">
            {/* Desktop Two-Page Spread */}
            <div className="hidden lg:grid grid-cols-2 relative min-h-full">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[6px] z-20 bg-gradient-to-b from-[#B89550]/55 via-[#4A0E12]/50 to-[#B89550]/55"
              />

              {/* Left Page: Kanda, Book Title, Select a Sarga, Range */}
              <article className="parayana-book-paper parayana-spine-left relative flex flex-col justify-between min-h-full p-6 border border-[#B89550]/45">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2 border border-[#B89550]/25 rounded-sm"
                />
                <header className="relative z-10 flex items-center justify-between border-b border-[#B89550]/30 pb-1.5 mb-3 text-xs font-cinzel uppercase tracking-wider text-[#8C6A18]">
                  <span>{t("parayana.coverTitle")}</span>
                  <span>{t("parayana.bookHeaderSubtitle")}</span>
                </header>
                <div className="relative z-10 flex-1">{renderIntroContent()}</div>
                <footer className="relative z-10 flex items-center justify-between border-t border-[#B89550]/30 pt-1.5 mt-3 text-sm font-cinzel text-[#8C6A18]">
                  <span className="tracking-wider uppercase opacity-80">ॐ</span>
                  <span className="font-bold">{kandaName}</span>
                </footer>
              </article>

              {/* Right Page: Individual Selectable Sarga Cards */}
              <article className="parayana-book-paper parayana-spine-right relative flex flex-col justify-between min-h-full p-6 border border-[#B89550]/45">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2 border border-[#B89550]/25 rounded-sm"
                />
                <header className="relative z-10 flex items-center justify-between border-b border-[#B89550]/30 pb-1.5 mb-3 text-xs font-cinzel uppercase tracking-wider text-[#8C6A18]">
                  <span>{kandaBookTitle}</span>
                  <span>
                    {startSarga}–{endSarga}
                  </span>
                </header>
                <div className="relative z-10 flex-1">{renderSelectableList()}</div>
                <footer className="relative z-10 flex items-center justify-between border-t border-[#B89550]/30 pt-1.5 mt-3 text-sm font-cinzel text-[#8C6A18]">
                  <span className="tracking-wider uppercase opacity-80">ॐ</span>
                  <span className="font-bold">
                    {isTe ? "సర్గ ఎంపిక" : "Sarga Selection"}
                  </span>
                </footer>
              </article>
            </div>

            {/* Mobile / Tablet Single Book Page */}
            <div className="lg:hidden max-w-2xl mx-auto min-h-full">
              <article className="parayana-book-paper relative flex flex-col justify-between min-h-full p-4 sm:p-6 border border-[#B89550]/45 space-y-5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2 border border-[#B89550]/25 rounded-sm"
                />
                <header className="relative z-10 flex items-center justify-between border-b border-[#B89550]/30 pb-1.5 text-xs font-cinzel uppercase tracking-wider text-[#8C6A18]">
                  <span>{t("parayana.coverTitle")}</span>
                  <span>{kandaName}</span>
                </header>
                <div className="relative z-10 space-y-5">
                  {renderIntroContent()}
                  {renderSelectableList()}
                </div>
                <footer className="relative z-10 flex items-center justify-between border-t border-[#B89550]/30 pt-1.5 text-sm font-cinzel text-[#8C6A18]">
                  <span className="tracking-wider uppercase opacity-80">ॐ</span>
                  <span className="font-bold">
                    {startSarga}–{endSarga}
                  </span>
                </footer>
              </article>
            </div>
          </div>

          {/* Right Layered Page Edges */}
          <div
            aria-hidden="true"
            className="parayana-page-edges-right hidden sm:block w-3 sm:w-4 shrink-0 rounded-r-sm border-y border-r border-[#B89550]/55"
          />
        </div>
      </div>
    </div>
  );
};
