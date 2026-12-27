"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Search, ChevronRight, ArrowRight, ArrowLeft, BookOpen } from "lucide-react";
import type { KandaMetadata, SargaSummary } from "@/lib/corpus/kanda-explorer";
import { useI18n } from "@/lib/i18n/I18nContext";
import type { TranslationKey } from "@/lib/i18n/translations";

interface SargaExplorerClientProps {
  kanda: KandaMetadata;
  sargas: SargaSummary[];
}

export const SargaExplorerClient: React.FC<SargaExplorerClientProps> = ({ kanda, sargas }) => {
  const { t } = useI18n();
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sargas;
    return sargas.filter((s) => {
      const numMatch = String(s.sargaNumber).includes(q) || `sarga ${s.sargaNumber}`.includes(q);
      const titleMatch = s.title ? s.title.toLowerCase().includes(q) : false;
      return numMatch || titleMatch;
    });
  }, [sargas, search]);

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label={t("kandas.breadcrumbLabel")} className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-serif text-maroon-800">
        <Link href="/" className="hover:text-[#B89550] transition-colors">
          {t("kandas.breadcrumbHome")}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
        <Link href="/kandas" className="hover:text-[#B89550] transition-colors">
          {t("kandas.breadcrumbKandas")}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
        <span className="font-semibold text-maroon-900">{t(`kanda.${kanda.kandaNumber}.name` as TranslationKey)}</span>
      </nav>

      {/* Kanda Header */}
      <header className="rounded-3xl bg-[#FFFDF7]/95 border border-[#B89550]/45 p-6 sm:p-8 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-cinzel uppercase tracking-widest text-[#8C6A18] font-bold">
              {t("kandas.sargaExplorerLabel", { num: kanda.kandaNumber })}
            </p>
            <h1 className="font-cinzel text-2xl sm:text-3xl font-bold text-maroon-900 mt-1">
              {t(`kanda.${kanda.kandaNumber}.name` as TranslationKey)}
            </h1>
            <p className="text-sm text-maroon-800/85 mt-0.5">
              <span className="font-sanskrit font-medium">{kanda.sanskritName}</span> ·{" "}
              <span className="font-serif">{kanda.teluguName}</span>
            </p>
          </div>
          <Link
            href="/kandas"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF5E9] border border-[#B89550]/45 text-xs font-cinzel font-semibold text-maroon-900 hover:bg-[#F3E9D2]"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> {t("kandas.allSeven")}
          </Link>
        </div>
        <p className="font-serif text-sm sm:text-base text-maroon-950/85 leading-relaxed">
          {t(`kanda.${kanda.kandaNumber}.desc` as TranslationKey)}
        </p>
        <div className="flex flex-wrap gap-3 text-xs font-semibold text-[#8C6A18] pt-1">
          <span className="px-3 py-1 rounded-full bg-[#FAF5E9] border border-[#B89550]/30">
            {t("kandas.sargasCount", { count: kanda.sargaCount })}
          </span>
          <span className="px-3 py-1 rounded-full bg-[#FAF5E9] border border-[#B89550]/30">
            {t("kandas.shlokasCount", { count: kanda.shlokaCount.toLocaleString() })}
          </span>
        </div>
      </header>

      {/* Search & Display Controls */}
      <div className="rounded-2xl bg-[#FAF5E9]/90 border border-[#B89550]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8C6A18] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("kandas.searchPlaceholder")}
            aria-label={t("kandas.searchPlaceholder")}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#FFFDF7] border border-[#B89550]/40 text-sm font-serif text-maroon-950 focus:outline-none focus:border-[#B89550]"
          />
        </div>

        <div className="flex items-center gap-2 text-xs font-serif">
          <span className="text-maroon-800">
            {t("kandas.showingCount", { visible: filtered.length, total: sargas.length })}
          </span>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#FFFDF7] border border-[#B89550]/35 p-8 text-center font-serif text-maroon-800">
          {t("kandas.noMatch", { query: search, kanda: t(`kanda.${kanda.kandaNumber}.name` as TranslationKey) })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((s) => (
            <Link
              key={s.sargaNumber}
              href={`/kandas/${kanda.slug}/${s.sargaNumber}`}
              data-testid={`sarga-card-${s.sargaNumber}`}
              className="group rounded-2xl bg-[#FFFDF7]/95 hover:bg-[#FAF5E9] border border-[#B89550]/35 p-4 sm:p-5 shadow-xs hover:shadow transition-all flex items-start justify-between gap-3"
            >
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#FAF5E9] border border-[#B89550]/45 font-cinzel text-xs font-bold text-maroon-900 shrink-0">
                    {s.sargaNumber}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-cinzel text-sm font-bold text-maroon-900 group-hover:text-[#8C6A18] transition-colors">
                      {t("kandas.sargaTitle", { num: s.sargaNumber })}
                    </h3>
                    <p className="font-serif text-[11px] text-maroon-800/75 flex items-center gap-1">
                      <BookOpen className="w-3 h-3 text-[#B89550]" />
                      <span>{t("kandas.shlokasCount", { count: s.shlokaCount })}</span>
                    </p>
                  </div>
                </div>
                {s.title && (
                  <p className="font-serif text-xs font-medium text-maroon-900 truncate">{s.title}</p>
                )}
                {s.description && (
                  <p
                    lang="en"
                    data-testid={`sarga-card-desc-${s.sargaNumber}`}
                    className="font-serif text-xs sm:text-[13px] text-maroon-900/80 leading-relaxed line-clamp-3"
                  >
                    {s.description}
                  </p>
                )}
              </div>
              <ArrowRight className="w-4 h-4 text-[#B89550] shrink-0 mt-2 group-hover:translate-x-1 transition-transform" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
