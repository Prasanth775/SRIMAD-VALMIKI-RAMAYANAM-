"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, List, BookOpen, Languages } from "lucide-react";
import type { ExplorerShlokaItem, KandaMetadata } from "@/lib/corpus/kanda-explorer";
import { useI18n } from "@/lib/i18n/I18nContext";
import { SanskritThreeScriptDisplay } from "@/components/SanskritThreeScriptDisplay";

/**
 * Resolves the active 0-based Shloka index from URL parameters.
 * Prefers unique 1-based `pos` (supporting duplicate shlokaNumber entries in a Sarga),
 * while preserving backward compatibility with `?shloka=N` deep links.
 */
export function resolveShlokaIndexFromParams(
  shlokas: ExplorerShlokaItem[],
  posParam: string | null,
  shlokaParam: string | null
): number {
  if (posParam) {
    const pos = Number(posParam);
    if (Number.isInteger(pos) && pos >= 1 && pos <= shlokas.length) {
      return pos - 1;
    }
  }
  if (shlokaParam) {
    const targetNum = Number(shlokaParam);
    const foundIdx = shlokas.findIndex((s) => s.shlokaNumber === targetNum);
    if (foundIdx >= 0) {
      return foundIdx;
    }
  }
  return 0;
}

interface ShlokaDetailClientProps {
  kanda: KandaMetadata;
  sargaNumber: number;
  sargaDescription?: string;
  shlokas: ExplorerShlokaItem[];
  prevSarga: number | null;
  nextSarga: number | null;
}

export const ShlokaDetailClient: React.FC<ShlokaDetailClientProps> = ({
  kanda,
  sargaNumber,
  sargaDescription,
  shlokas,
  prevSarga,
  nextSarga,
}) => {
  const { language, t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const readerRef = useRef<HTMLElement | null>(null);
  const [showTranslationPanel, setShowTranslationPanel] = useState(false);
  const [scriptLang, setScriptLang] = useState<"en" | "te">(() =>
    language === "te" ? "te" : "en"
  );
  const [activeIndex, setActiveIndex] = useState(0);

  // Sync script preference with global UI language when set to English or Telugu
  useEffect(() => {
    if (language === "te" || language === "en") {
      setScriptLang(language);
    }
  }, [language]);

  // Sync active Shloka from ?pos= (unique) or ?shloka= (deep link) for browser back/forward navigation
  useEffect(() => {
    const posParam = searchParams?.get("pos") ?? null;
    const shlokaParam = searchParams?.get("shloka") ?? null;
    setActiveIndex(resolveShlokaIndexFromParams(shlokas, posParam, shlokaParam));
  }, [searchParams, shlokas]);

  const active = shlokas[activeIndex] || shlokas[0];

  const selectShlokaByIndex = (idx: number, shouldScrollToReader = false) => {
    if (idx < 0 || idx >= shlokas.length) return;
    setActiveIndex(idx);
    const targetShloka = shlokas[idx].shlokaNumber;
    router.push(`/kandas/${kanda.slug}/${sargaNumber}?pos=${idx + 1}&shloka=${targetShloka}`, {
      scroll: false,
    });
    if (shouldScrollToReader) {
      readerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  if (!active) {
    return (
      <div className="rounded-3xl bg-[#FFFDF7] border border-[#B89550]/40 p-8 text-center font-serif text-maroon-800">
        No Shlokas found for {kanda.name} Sarga {sargaNumber} in the local source.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <header className="rounded-3xl bg-[#FFFDF7]/95 border border-[#B89550]/45 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 md:gap-6">
          <div className="shrink-0">
            <p className="text-xs font-cinzel uppercase tracking-widest text-[#8C6A18] font-bold">
              {kanda.name} · {kanda.sanskritName}
            </p>
            <h1 className="font-cinzel text-2xl sm:text-3xl font-bold text-maroon-900 mt-1">
              {t("kandas.sargaTitle", { num: sargaNumber })}
            </h1>
            <p className="font-serif text-sm text-maroon-800/85 mt-0.5">
              {t("kandas.shlokasCount", { count: shlokas.length })}
            </p>
          </div>

          {sargaDescription && (
            <div className="md:flex-1 flex items-center justify-center gap-3 sm:gap-4 min-w-0">
              <span
                aria-hidden="true"
                className="text-[20px] sm:text-[24px] leading-none text-[#B89550] shrink-0 select-none"
              >
                ॐ
              </span>
              <p
                lang="en"
                data-testid="sarga-detail-description"
                title={sargaDescription}
                className="font-serif text-xs sm:text-[13px] text-maroon-800/85 leading-relaxed text-center line-clamp-2 max-w-3xl min-w-0"
              >
                {sargaDescription}
              </p>
              <span
                aria-hidden="true"
                className="text-[20px] sm:text-[24px] leading-none text-[#B89550] shrink-0 select-none"
              >
                ॐ
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Dynamic Breadcrumb including active Shloka */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-serif text-maroon-800">
        <Link href="/" className="hover:text-[#B89550] transition-colors">
          {t("kandas.breadcrumbHome")}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
        <Link href="/kandas" className="hover:text-[#B89550] transition-colors">
          {t("kandas.breadcrumbKandas")}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
        <Link href={`/kandas/${kanda.slug}`} className="hover:text-[#B89550] transition-colors">
          {kanda.name}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
        <Link href={`/kandas/${kanda.slug}/${sargaNumber}`} className="hover:text-[#B89550] transition-colors">
          {t("kandas.sargaTitle", { num: sargaNumber })}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
        <span className="font-semibold text-maroon-900">
          Shloka {active.shlokaNumber}
        </span>
      </nav>

      {/* Single Horizontal Row: LEFT Previous Sarga | MIDDLE Browse Sarga | RIGHT Next Sarga */}
      <nav
        aria-label={t("shloka.sargaNavLabel")}
        data-testid="sarga-navigation-bar"
        className="rounded-2xl bg-[#FAF5E9]/95 border border-[#B89550]/45 p-3 sm:p-4 flex flex-wrap sm:grid sm:grid-cols-3 items-center justify-between gap-2 sm:gap-3 shadow-2xs"
      >
        {/* LEFT: Previous Sarga */}
        <div className="flex justify-start min-w-0">
          {prevSarga !== null ? (
            <Link
              href={`/kandas/${kanda.slug}/${prevSarga}`}
              data-testid="sarga-prev-link"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-[#FFFDF7] border border-[#B89550]/45 text-[11px] sm:text-xs font-cinzel font-semibold text-maroon-900 hover:bg-[#F3E9D2] transition-colors max-w-full"
            >
              <ChevronLeft className="w-3.5 h-3.5 text-[#8C6A18] shrink-0" />
              <span className="truncate">{t("shloka.prevSarga")}</span>
            </Link>
          ) : (
            <button
              type="button"
              disabled
              aria-disabled="true"
              data-testid="sarga-prev-disabled"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-[#FFFDF7]/60 border border-[#B89550]/25 text-[11px] sm:text-xs font-cinzel font-semibold text-maroon-900/40 cursor-not-allowed max-w-full"
            >
              <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t("shloka.prevSarga")}</span>
            </button>
          )}
        </div>

        {/* MIDDLE: Browse Sarga */}
        <div className="flex justify-center min-w-0">
          <Link
            href={`/kandas/${kanda.slug}`}
            data-testid="sarga-browse-link"
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#FFFDF7] border border-[#B89550]/55 text-[11px] sm:text-xs font-cinzel font-bold text-[#8C6A18] hover:bg-[#F3E9D2] transition-colors shadow-2xs max-w-full"
          >
            <List className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t("kandas.browseSarga")}</span>
          </Link>
        </div>

        {/* RIGHT: Next Sarga */}
        <div className="flex justify-end min-w-0">
          {nextSarga !== null ? (
            <Link
              href={`/kandas/${kanda.slug}/${nextSarga}`}
              data-testid="sarga-next-link"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-[#FFFDF7] border border-[#B89550]/45 text-[11px] sm:text-xs font-cinzel font-semibold text-maroon-900 hover:bg-[#F3E9D2] transition-colors max-w-full"
            >
              <span className="truncate">{t("shloka.nextSarga")}</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#8C6A18] shrink-0" />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              aria-disabled="true"
              data-testid="sarga-next-disabled"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-[#FFFDF7]/60 border border-[#B89550]/25 text-[11px] sm:text-xs font-cinzel font-semibold text-maroon-900/40 cursor-not-allowed"
            >
              <span className="truncate">{t("shloka.nextSarga")}</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </nav>

      {/* Jump to Shloka Selector */}
      <div className="flex items-center justify-end gap-2 text-xs font-serif text-maroon-900">
        <label htmlFor="shloka-jump" className="font-semibold">
          {t("shloka.label")}
        </label>
        <select
          id="shloka-jump"
          value={activeIndex}
          onChange={(e) => selectShlokaByIndex(Number(e.target.value))}
          className="rounded-lg bg-[#FFFDF7] border border-[#B89550]/45 px-2.5 py-1.5 text-xs font-serif text-maroon-950 focus:outline-none focus:border-[#B89550]"
        >
          {shlokas.map((s, idx) => (
            <option key={`${s.recordId}-${idx}`} value={idx}>
              Shloka {s.shlokaNumber}
            </option>
          ))}
        </select>
        <span className="text-maroon-700">({activeIndex + 1} / {shlokas.length})</span>
      </div>

      {/* Focused Shloka Reader Card */}
      {(() => {
        let activeOccurrenceIndex = 0;
        for (let i = 0; i <= activeIndex; i++) {
          if (shlokas[i]?.recordId === active.recordId) {
            activeOccurrenceIndex++;
          }
        }
        const occurrenceLabel =
          activeOccurrenceIndex > 1
            ? `${active.recordId} (#${activeOccurrenceIndex})`
            : active.recordId;
        const lookupKey =
          activeOccurrenceIndex > 1
            ? `${active.recordId}#${activeOccurrenceIndex}`
            : active.recordId;

        return (
      <article ref={readerRef} className="rounded-3xl bg-[#FFFDF7]/95 border border-[#B89550]/50 shadow-sm overflow-hidden scroll-mt-6">
        <div className="bg-[#FAF5E9] px-6 py-4 border-b border-[#B89550]/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-[#B89550]" />
            <h2 className="font-cinzel text-base sm:text-lg font-bold text-maroon-900">
              {kanda.name} · Sarga {sargaNumber} · Shloka {active.shlokaNumber}
            </h2>
            <span className="text-xs font-serif text-[#8C6A18] bg-[#FFFDF7] px-2.5 py-0.5 rounded-full border border-[#B89550]/35">
              {occurrenceLabel}
            </span>
          </div>

          {/* Translation Tab & Conditional English / తెలుగు Script Selector (at former Select language position) */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="shloka-translation-tab"
              aria-expanded={showTranslationPanel}
              onClick={() => setShowTranslationPanel((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-cinzel text-xs font-bold transition-colors ${
                showTranslationPanel
                  ? "bg-[#B89550] text-[#FFFDF7] shadow-2xs"
                  : "bg-[#FFFDF7] hover:bg-[#F3E9D2] border border-[#B89550]/50 text-maroon-900"
              }`}
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{t("shloka.translation")}</span>
            </button>

            {showTranslationPanel && (
              <div
                role="group"
                aria-label="Sanskrit Script Selector"
                data-testid="shloka-header-script-selector"
                className="inline-flex items-center gap-1.5 p-1 rounded-full bg-[#FFFDF7] border border-[#B89550]/45"
              >
                <button
                  type="button"
                  data-testid="shloka-script-lang-en"
                  aria-pressed={scriptLang === "en"}
                  onClick={() => setScriptLang("en")}
                  className={`px-3 py-1 rounded-full font-cinzel text-xs font-bold transition-colors ${
                    scriptLang === "en"
                      ? "bg-[#B89550] text-[#FFFDF7] shadow-2xs"
                      : "text-maroon-900 hover:bg-[#FAF5E9]"
                  }`}
                >
                  {t("shloka.langEnglish")}
                </button>
                <button
                  type="button"
                  data-testid="shloka-script-lang-te"
                  aria-pressed={scriptLang === "te"}
                  onClick={() => setScriptLang("te")}
                  className={`px-3 py-1 rounded-full font-cinzel text-xs font-bold transition-colors ${
                    scriptLang === "te"
                      ? "bg-[#B89550] text-[#FFFDF7] shadow-2xs"
                      : "text-maroon-900 hover:bg-[#FAF5E9]"
                  }`}
                >
                  {t("shloka.langTelugu")}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Sanskrit Reading (Original Devanagari + Conditional English/Telugu Transliteration) */}
          <div data-testid="shloka-transliteration-section">
            <SanskritThreeScriptDisplay
              sanskrit={active.originalSanskrit}
              hideInternalToggle
              externalSelectedScript={showTranslationPanel ? scriptLang : null}
              heading={`${t("shloka.originalSanskrit")} · Devanagari`}
            />
          </div>

          {/* Source Transliteration */}
          <div
            data-testid="shloka-source-transliteration-section"
            className="rounded-2xl bg-[#FAF5E9]/70 border border-[#B89550]/30 p-5 space-y-1.5"
          >
            <h3 className="font-cinzel text-xs font-bold uppercase tracking-wider text-[#8C6A18]">
              {t("shloka.transliterationShort")}
            </h3>
            <p className="font-serif text-sm sm:text-base text-maroon-900/90 whitespace-pre-line leading-relaxed">
              {active.transliteration || "Transliteration unavailable in the local source."}
            </p>
          </div>

          {/* English Translation Section */}
          <div
            data-testid="shloka-source-translation-section"
            className="rounded-2xl bg-[#FFFDF7] border border-[#B89550]/35 p-5 space-y-2.5"
          >
            <h3 className="font-cinzel text-xs font-bold uppercase tracking-wider text-[#8C6A18]">
              {t("shloka.englishTranslation")}
            </h3>
            <p
              data-testid="shloka-translation-body"
              className="font-serif text-sm sm:text-base text-maroon-950 whitespace-pre-line leading-relaxed"
            >
              {active.sourceTranslation || "English translation unavailable in the local source."}
            </p>
          </div>

          {/* Meaning / Explanation Section (English / తెలుగు) */}
          <div
            data-testid="shloka-source-explanation-section"
            className="rounded-2xl bg-[#FFFDF7] border border-[#B89550]/35 p-5 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-cinzel text-xs font-bold uppercase tracking-wider text-[#8C6A18]">
                {t("shloka.meaningExplanation")}
              </h3>
              <div
                role="group"
                aria-label="Meaning Explanation Language"
                className="inline-flex items-center gap-1 p-0.5 rounded-full bg-[#FAF5E9] border border-[#B89550]/40"
              >
                <button
                  type="button"
                  data-testid="explanation-lang-btn-en"
                  aria-pressed={scriptLang === "en"}
                  onClick={() => setScriptLang("en")}
                  className={`px-2.5 py-0.5 rounded-full font-cinzel text-[11px] font-bold transition-colors ${
                    scriptLang === "en"
                      ? "bg-[#B89550] text-[#FFFDF7]"
                      : "text-maroon-900 hover:bg-[#FFFDF7]"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  data-testid="explanation-lang-btn-te"
                  aria-pressed={scriptLang === "te"}
                  onClick={() => setScriptLang("te")}
                  className={`px-2.5 py-0.5 rounded-full font-cinzel text-[11px] font-bold transition-colors ${
                    scriptLang === "te"
                      ? "bg-[#B89550] text-[#FFFDF7]"
                      : "text-maroon-900 hover:bg-[#FFFDF7]"
                  }`}
                >
                  తెలుగు
                </button>
              </div>
            </div>
            <p
              data-testid="shloka-explanation-body"
              className="font-serif text-sm sm:text-base text-maroon-950 whitespace-pre-line leading-relaxed"
            >
              {scriptLang === "te"
                ? active.teluguExplanation || "తెలుగు అర్థం అందుబాటులో లేదు"
                : active.sourceExplanation || "English explanation unavailable in the local source."}
            </p>
          </div>

          {/* Previous / Next Shloka Controls */}
          <div className="flex items-center justify-between pt-2 border-t border-[#B89550]/20">
            <button
              type="button"
              disabled={activeIndex <= 0}
              onClick={() => selectShlokaByIndex(activeIndex - 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF5E9] hover:bg-[#F3E9D2] border border-[#B89550]/45 text-xs font-cinzel font-semibold text-maroon-900 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" /> {t("shloka.prevShloka")}
            </button>
            <button
              type="button"
              disabled={activeIndex >= shlokas.length - 1}
              onClick={() => selectShlokaByIndex(activeIndex + 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF5E9] hover:bg-[#F3E9D2] border border-[#B89550]/45 text-xs font-cinzel font-semibold text-maroon-900 disabled:opacity-40"
            >
              {t("shloka.nextShloka")} <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </article>
        );
      })()}

      {/* Complete Sarga Shloka List in Exact Source Order */}
      <section className="rounded-3xl bg-[#FFFDF7]/95 border border-[#B89550]/40 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-cinzel text-base sm:text-lg font-bold text-maroon-900">
            {t("shloka.allInSarga", { num: sargaNumber })} ({shlokas.length})
          </h3>
          <span className="text-xs font-serif text-[#8C6A18]">Exact source order</span>
        </div>

        <div className="space-y-3" data-testid="sarga-shloka-list">
          {shlokas.map((item, idx) => {
            const isCurrent = idx === activeIndex;

            return (
              <div
                key={`${item.recordId}-${idx}`}
                data-testid="sarga-shloka-card"
                className={`rounded-2xl border p-4 transition-all cursor-pointer ${
                  isCurrent
                    ? "bg-[#FAF5E9] border-[#B89550] shadow-xs"
                    : "bg-[#FFFDF7] border-[#B89550]/25 hover:border-[#B89550]/60"
                }`}
                onClick={() => selectShlokaByIndex(idx, true)}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-cinzel text-xs font-bold text-[#8C6A18]">
                    Shloka {item.shlokaNumber} ({item.recordId})
                  </span>
                  <div className="flex items-center gap-1.5 text-[11px] font-serif">
                    {item.englishAvailable && (
                      <span className="px-2 py-0.5 rounded-full bg-[#FAF5E9] border border-[#B89550]/35 text-maroon-900">
                        EN
                      </span>
                    )}
                    {item.teluguAvailable && (
                      <span className="px-2 py-0.5 rounded-full bg-[#FAF5E9] border border-[#B89550]/35 text-maroon-900">
                        TE
                      </span>
                    )}
                  </div>
                </div>
                <SanskritThreeScriptDisplay
                  sanskrit={item.originalSanskrit}
                  hideInternalToggle
                  externalSelectedScript={showTranslationPanel ? scriptLang : null}
                  compact
                />
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
