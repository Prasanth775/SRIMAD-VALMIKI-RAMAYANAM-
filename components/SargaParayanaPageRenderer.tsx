"use client";

import React from "react";
import Link from "next/link";
import {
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
  BookOpen,
  Calendar,
  Info,
  ArrowUpRight,
  RotateCcw,
} from "lucide-react";
import type { TranslationKey } from "@/lib/i18n/translations";
import {
  buildSargaSelectionHref,
  resolveParayanaSargaRoute,
  resolveParayanaSelectionRoute,
  type ParayanaCategory,
  type ParayanaReturnContext,
} from "@/lib/parayana/sarga-parayana-guide";
import {
  PARAYANA_TOTAL_PAGES,
  type ParayanaBookPage,
} from "@/lib/parayana/parayana-book-pages";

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

export interface SargaBadgeLinkProps {
  kandaNumber: number;
  sargaDisplay: string;
  primarySarga: number | null;
  verifiedInLocalCorpus: boolean;
  editionDependent: boolean;
  fallbackHref?: string;
  editionNote: string;
  returnContext?: ParayanaReturnContext;
}

export const SargaBadgeLink: React.FC<SargaBadgeLinkProps> = ({
  kandaNumber,
  sargaDisplay,
  primarySarga,
  verifiedInLocalCorpus,
  editionDependent,
  fallbackHref,
  editionNote,
  returnContext,
}) => {
  if (verifiedInLocalCorpus) {
    const trimmedDisplay = sargaDisplay.trim();

    // Comma-separated Sarga list (e.g. "1, 2" or "65, 66, 67, 68") -> individual direct Sarga links
    if (/^\d+(?:\s*,\s*\d+)+$/.test(trimmedDisplay)) {
      const nums = trimmedDisplay.split(/\s*,\s*/).map((n) => Number(n));
      const resolved = nums
        .map((n) => ({
          num: n,
          href: resolveParayanaSargaRoute(kandaNumber, n, true),
        }))
        .filter((x): x is { num: number; href: string } => Boolean(x.href));

      if (resolved.length === nums.length) {
        return (
          <span className="inline-flex flex-wrap items-center gap-1">
            {resolved.map((entry) => (
              <Link
                key={entry.num}
                href={entry.href}
                data-testid={`parayana-sarga-link-${kandaNumber}-${entry.num}`}
                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md parayana-paper-card hover:bg-[#B89550] hover:text-[#FFFDF7] border border-[#B89550]/65 font-cinzel text-[13px] font-bold text-[#8C6A18] transition-colors whitespace-nowrap"
              >
                <span>{entry.num}</span>
                <ArrowUpRight className="w-3 h-3 shrink-0" />
              </Link>
            ))}
          </span>
        );
      }
    }

    // Single Sarga with parenthetical note (e.g. "18 (19 is in the second document)")
    const noteMatch = trimmedDisplay.match(/^(\d+)\s+(\(.+\))$/);
    if (noteMatch) {
      const num = Number(noteMatch[1]);
      const note = noteMatch[2];
      const directHref = resolveParayanaSargaRoute(kandaNumber, num, true);
      if (directHref) {
        return (
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <Link
              href={directHref}
              data-testid={`parayana-sarga-link-${kandaNumber}-${num}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md parayana-paper-card hover:bg-[#B89550] hover:text-[#FFFDF7] border border-[#B89550]/65 font-cinzel text-[13px] font-bold text-[#8C6A18] transition-colors whitespace-nowrap"
            >
              <span>{num}</span>
              <ArrowUpRight className="w-3 h-3 shrink-0" />
            </Link>
            <span className="text-[11px] font-serif text-[#541215]">{note}</span>
          </span>
        );
      }
    }
  }

  const selectionBaseHref = resolveParayanaSelectionRoute(
    kandaNumber,
    sargaDisplay,
    verifiedInLocalCorpus
  );
  const selectionHref = selectionBaseHref
    ? buildSargaSelectionHref(selectionBaseHref, returnContext)
    : null;
  const verifiedHref = resolveParayanaSargaRoute(
    kandaNumber,
    primarySarga,
    verifiedInLocalCorpus
  );
  const href = selectionHref || verifiedHref || fallbackHref || null;

  if (href) {
    return (
      <span className="inline-flex flex-wrap items-center gap-1">
        <Link
          href={href}
          data-testid={`parayana-sarga-link-${kandaNumber}-${sargaDisplay}`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md parayana-paper-card hover:bg-[#B89550] hover:text-[#FFFDF7] border border-[#B89550]/65 font-cinzel text-[13px] font-bold text-[#8C6A18] transition-colors whitespace-nowrap"
        >
          <span>{sargaDisplay}</span>
          <ArrowUpRight className="w-3 h-3 shrink-0" />
        </Link>
      </span>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span
        data-testid={`parayana-sarga-unlinked-${kandaNumber}-${sargaDisplay}`}
        className="inline-flex items-center px-2 py-0.5 rounded-md parayana-paper-elevated border border-[#B89550]/45 font-serif text-[13px] font-semibold text-[#541215] whitespace-nowrap"
      >
        {sargaDisplay}
      </span>
    </span>
  );
};

interface SargaParayanaPageRendererProps {
  page: ParayanaBookPage | null;
  side: "left" | "right" | "single";
  isTe: boolean;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  onJumpToPage: (pageNumber: number) => void;
  onBackToCover: () => void;
  activePageNumber: number;
}

export const SargaParayanaPageRenderer: React.FC<SargaParayanaPageRendererProps> = ({
  page,
  side,
  isTe,
  t,
  onJumpToPage,
  onBackToCover,
  activePageNumber,
}) => {
  const editionNote = t("parayana.editionNote");
  const pageReturnContext: ParayanaReturnContext = {
    viewMode: "book",
    pageNumber: page?.pageNumber ?? activePageNumber,
  };
  const spineClass =
    side === "left"
      ? "parayana-spine-left"
      : side === "right"
        ? "parayana-spine-right"
        : "";

  if (!page) {
    return (
      <article
        aria-hidden="true"
        className={`parayana-book-paper ${spineClass} relative flex flex-col items-center justify-center min-h-full p-6 border border-[#B89550]/45`}
      >
        <div className="pointer-events-none absolute inset-3 border border-[#B89550]/25 rounded-sm" />
        <div className="text-center space-y-3 opacity-60">
          <span className="text-4xl font-serif text-[#8C6A18]">ॐ</span>
          <p className="font-cinzel text-sm tracking-[0.25em] uppercase text-[#8C6A18]">
            {t("parayana.coverTitle")}
          </p>
        </div>
      </article>
    );
  }

  const renderPageBody = () => {
    switch (page.kind) {
      case "title-page":
        return (
          <div className="h-full flex flex-col items-center justify-center text-center px-2 py-4">
            <header
              data-testid="parayana-hero"
              className="w-full rounded-2xl parayana-paper-elevated border-2 border-[#B89550]/60 px-6 py-8 text-center space-y-4"
            >
              <div className="flex items-center justify-center gap-3">
                <span className="h-[1px] w-14 bg-[#B89550]/65" />
                <span aria-hidden="true" className="text-[#8C6A18] text-3xl font-serif">
                  ॐ
                </span>
                <span className="h-[1px] w-14 bg-[#B89550]/65" />
              </div>

              <div className="space-y-2">
                <p className="font-serif text-[26px] sm:text-[32px] font-bold text-[#2B0608] leading-snug">
                  {t("parayana.coverTitle")}
                </p>
                <p className="font-serif text-lg sm:text-xl font-semibold text-[#8C6A18] leading-snug">
                  {t("parayana.coverSubtitle")}
                </p>
              </div>

              <h1 className="font-cinzel text-lg sm:text-xl font-bold text-[#2B0608] leading-snug">
                {t("parayana.heroTitleEn")}
              </h1>

              <p className="font-cinzel text-sm font-semibold tracking-wide text-[#8C6A18]">
                {t("parayana.heroThemes")}
              </p>

              <p className="font-serif italic text-sm sm:text-base text-[#541215]">
                {t("parayana.heroSubtitle")}
              </p>
            </header>
          </div>
        );

      case "intro":
        return (
          <section aria-labelledby="book-intro-heading" className="space-y-4 py-2">
            <h2
              id="book-intro-heading"
              className="font-cinzel text-xl sm:text-2xl font-bold text-[#2B0608] border-b border-[#B89550]/40 pb-2"
            >
              {t("parayana.introTitle")}
            </h2>
            <p className="font-serif text-base sm:text-[18px] text-[#2B0608] leading-[1.7]">
              {t("parayana.introBody")}
            </p>
            <div
              data-testid="parayana-caution-note"
              className="rounded-xl parayana-paper-elevated border border-[#B89550]/45 px-4 py-3.5 flex items-start gap-2.5 text-sm sm:text-[15px] font-serif text-[#541215] leading-[1.65]"
            >
              <Info className="w-5 h-5 text-[#8C6A18] shrink-0 mt-0.5" />
              <p>
                <strong className="font-semibold text-[#2B0608] mr-1">
                  {t("parayana.cautionLabel")}
                </strong>
                {t("parayana.cautionBody")}
              </p>
            </div>
          </section>
        );

      case "toc":
        return (
          <nav aria-label={t("parayana.tocTitle")} data-testid="parayana-toc" className="space-y-2.5">
            <div className="border-b border-[#B89550]/40 pb-1.5 text-center">
              <h2 className="font-cinzel text-lg sm:text-xl font-bold text-[#2B0608]">
                {t("parayana.tocTitle")}
              </h2>
            </div>

            <ul className="divide-y divide-[#B89550]/20">
              {(page.tocEntries ?? []).map((entry) => {
                const isCurrent = activePageNumber === entry.pageNumber;
                return (
                  <li key={`${entry.id}-${entry.labelKey}`}>
                    <button
                      type="button"
                      onClick={() => onJumpToPage(entry.pageNumber)}
                      data-testid={`parayana-toc-item-${entry.id}`}
                      className={`w-full flex items-center justify-between gap-2 py-1 px-2 rounded-md text-left transition-colors ${
                        isCurrent
                          ? "parayana-paper-elevated font-semibold text-[#2B0608]"
                          : "hover:bg-[#F6ECD4]/75 text-[#2B0608]"
                      }`}
                    >
                      <span className="font-serif text-[13px] sm:text-[14px] leading-snug">
                        {entry.rawLabel ?? t(entry.labelKey)}
                      </span>
                      <span className="font-cinzel text-xs font-bold text-[#8C6A18] shrink-0">
                        {t("parayana.pageShort", { num: entry.pageNumber })}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        );

      case "kandas":
        return (
          <section id="sec-kandas" className="space-y-2.5">
            <h2 className="font-cinzel text-lg sm:text-xl font-bold text-[#2B0608] border-b border-[#B89550]/40 pb-1.5 leading-snug">
              {t("parayana.sec1Title")}
            </h2>
            <div className="space-y-2">
              {(page.kandas ?? []).map((k) => (
                <Link
                  key={k.kandaNumber}
                  href={`/kandas/${k.kandaSlug}`}
                  data-testid={`parayana-kanda-card-${k.kandaNumber}`}
                  className="block rounded-xl parayana-paper-card hover:bg-[#F6ECD4] border border-[#B89550]/40 px-3 py-2 transition-colors space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-cinzel text-sm font-bold text-[#2B0608]">
                      {k.kandaNumber}. {t(`kanda.${k.kandaNumber}.name` as TranslationKey)}
                    </h3>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#8C6A18] shrink-0" />
                  </div>
                  <p className="font-serif text-[13px] text-[#541215] leading-snug">
                    <strong className="text-[#8C6A18]">{t("parayana.colMainThemes")}:</strong>{" "}
                    {isTe ? k.themesTe : k.themes}
                  </p>
                  <p className="font-serif text-[13px] text-[#2B0608] leading-snug">
                    <strong className="text-[#8C6A18]">{t("parayana.colLifeApp")}:</strong>{" "}
                    {isTe ? k.applicationTe : k.application}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        );

      case "category": {
        const category = page.category!;
        const Icon = CATEGORY_ICONS[category.iconName];
        const rows = page.categoryItems ?? [];
        return (
          <section
            id={category.id}
            data-testid={`parayana-category-${category.number}`}
            className="space-y-3"
          >
            <div className="rounded-xl parayana-paper-elevated border border-[#B89550]/55 px-3.5 py-2 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg parayana-paper-card border border-[#B89550]/55 flex items-center justify-center text-[#8C6A18] shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <h2 className="font-cinzel text-base sm:text-lg font-bold text-[#2B0608] leading-snug">
                {t(category.titleKey as TranslationKey)}
              </h2>
            </div>

            {/* Desktop Full Table */}
            <div className="hidden md:block overflow-x-auto rounded-xl border border-[#B89550]/45 parayana-paper-card">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="parayana-paper-elevated border-b border-[#B89550]/45 font-cinzel text-xs font-bold uppercase tracking-wider text-[#2B0608]">
                    <th className="px-2.5 py-2 w-10">{t("parayana.colNo")}</th>
                    <th className="px-2.5 py-2">{t("parayana.colSituation")}</th>
                    <th className="px-2.5 py-2">{t("parayana.colKanda")}</th>
                    <th className="px-2.5 py-2">{t("parayana.colSarga")}</th>
                    <th className="px-2.5 py-2">{t("parayana.colEpisode")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#B89550]/25 font-serif text-[13px] lg:text-[14px]">
                  {rows.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F6ECD4]/55 transition-colors">
                      <td className="px-2.5 py-1.5 font-cinzel text-xs font-bold text-[#8C6A18] align-top">
                        {item.no}
                      </td>
                      <td className="px-2.5 py-1.5 font-semibold text-[#2B0608] align-top leading-snug">
                        {isTe ? item.situationTe : item.situation}
                      </td>
                      <td className="px-2.5 py-1.5 text-[#541215] align-top whitespace-nowrap">
                        {t(`kanda.${item.kandaNumber}.name` as TranslationKey)}
                      </td>
                      <td className="px-2.5 py-1.5 align-top">
                        <SargaBadgeLink
                          kandaNumber={item.kandaNumber}
                          sargaDisplay={item.sargaDisplay}
                          primarySarga={item.primarySarga}
                          verifiedInLocalCorpus={item.verifiedInLocalCorpus}
                          editionDependent={item.editionDependent}
                          fallbackHref={item.secondaryHref}
                          editionNote={editionNote}
                          returnContext={pageReturnContext}
                        />
                      </td>
                      <td className="px-2.5 py-1.5 text-[#2B0608] align-top leading-snug">
                        {isTe ? item.episodeTe : item.episode}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Rows */}
            <div className="md:hidden space-y-2">
              {rows.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl parayana-paper-card border border-[#B89550]/40 px-3 py-2 space-y-1"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                    <p className="font-serif text-[14px] font-bold text-[#2B0608] leading-snug">
                      {item.no}. {isTe ? item.situationTe : item.situation}
                    </p>
                    <span className="font-cinzel text-xs font-bold text-[#8C6A18] shrink-0">
                      {t(`kanda.${item.kandaNumber}.name` as TranslationKey)}
                    </span>
                  </div>
                  <p className="font-serif text-[13px] text-[#541215] leading-snug">
                    {isTe ? item.episodeTe : item.episode}
                  </p>
                  <div>
                    <SargaBadgeLink
                      kandaNumber={item.kandaNumber}
                      sargaDisplay={item.sargaDisplay}
                      primarySarga={item.primarySarga}
                      verifiedInLocalCorpus={item.verifiedInLocalCorpus}
                      editionDependent={item.editionDependent}
                      fallbackHref={item.secondaryHref}
                      editionNote={editionNote}
                      returnContext={pageReturnContext}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      }

      case "episodes":
        return (
          <section id="sec-12" className="space-y-3">
            <div className="flex items-center gap-2 border-b border-[#B89550]/40 pb-1.5">
              <BookOpen className="w-5 h-5 text-[#8C6A18] shrink-0" />
              <h2 className="font-cinzel text-base sm:text-lg font-bold text-[#2B0608] leading-snug">
                {t("parayana.sec12Title")}
              </h2>
            </div>

            <div className="hidden md:block overflow-x-auto rounded-xl border border-[#B89550]/45 parayana-paper-card">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="parayana-paper-elevated border-b border-[#B89550]/45 font-cinzel text-xs font-bold uppercase tracking-wider text-[#2B0608]">
                    <th className="px-2.5 py-2 w-10">{t("parayana.colNo")}</th>
                    <th className="px-2.5 py-2">{t("parayana.colKanda")}</th>
                    <th className="px-2.5 py-2">{t("parayana.colSarga")}</th>
                    <th className="px-2.5 py-2">{t("parayana.colTraditionalName")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#B89550]/25 font-serif text-[13px] lg:text-[14px]">
                  {(page.episodes ?? []).map((ep) => (
                    <tr key={ep.no} className="hover:bg-[#F6ECD4]/55">
                      <td className="px-2.5 py-1.5 font-cinzel text-xs font-bold text-[#8C6A18]">
                        {ep.no}
                      </td>
                      <td className="px-2.5 py-1.5 text-[#541215] whitespace-nowrap">
                        {t(`kanda.${ep.kandaNumber}.name` as TranslationKey)}
                      </td>
                      <td className="px-2.5 py-1.5">
                        <SargaBadgeLink
                          kandaNumber={ep.kandaNumber}
                          sargaDisplay={ep.sargaDisplay}
                          primarySarga={ep.primarySarga}
                          verifiedInLocalCorpus={ep.verifiedInLocalCorpus}
                          editionDependent={ep.editionDependent}
                          editionNote={editionNote}
                        />
                      </td>
                      <td className="px-2.5 py-1.5 font-medium text-[#2B0608]">
                        {isTe ? ep.episodeNameTe : ep.episodeName}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden space-y-2">
              {(page.episodes ?? []).map((ep) => (
                <div
                  key={ep.no}
                  className="rounded-xl parayana-paper-card border border-[#B89550]/40 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-serif text-[14px] font-semibold text-[#2B0608]">
                      {ep.no}. {isTe ? ep.episodeNameTe : ep.episodeName}
                    </p>
                    <p className="font-cinzel text-xs font-bold text-[#8C6A18]">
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
                  />
                </div>
              ))}
            </div>
          </section>
        );

      case "quick-ref":
        return (
          <section id="sec-13" className="space-y-3">
            <h2 className="font-cinzel text-base sm:text-lg font-bold text-[#2B0608] border-b border-[#B89550]/40 pb-1.5 leading-snug">
              {t("parayana.sec13Title")}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(page.quickRefs ?? []).map((qr) => (
                <div
                  key={qr.id}
                  data-testid={`parayana-quick-${qr.id}`}
                  className="rounded-xl parayana-paper-card border border-[#B89550]/40 px-3 py-2 flex flex-col justify-between gap-1.5"
                >
                  <p className="font-serif text-[13px] font-semibold text-[#2B0608] leading-snug">
                    {isTe ? qr.intentionTe : qr.intention}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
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
                        returnContext={pageReturnContext}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );

      case "daily-guidance":
        return (
          <div className="space-y-4">
            {/* Section 14 */}
            <section id="sec-14" className="space-y-2">
              <div className="flex items-center gap-2 border-b border-[#B89550]/40 pb-1">
                <Calendar className="w-4 h-4 text-[#8C6A18] shrink-0" />
                <h2 className="font-cinzel text-base sm:text-lg font-bold text-[#2B0608] leading-snug">
                  {t("parayana.sec14Title")}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {(page.sevenDayItems ?? []).map((dayItem) => {
                  const readingLabel = isTe ? dayItem.readingTe : dayItem.reading;
                  const selectionBaseHref = resolveParayanaSelectionRoute(
                    dayItem.kandaNumber,
                    dayItem.reading,
                    true
                  );
                  const selectionHref = selectionBaseHref
                    ? buildSargaSelectionHref(selectionBaseHref, pageReturnContext)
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
                      data-testid={`parayana-day-${dayItem.day}`}
                      className="rounded-lg parayana-paper-card border border-[#B89550]/40 px-2.5 py-1.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-cinzel text-xs font-bold text-[#8C6A18]">
                          {t("parayana.dayLabel", { day: dayItem.day })} ·{" "}
                          <span className="text-[#2B0608]">{readingLabel}</span>
                        </p>
                        <p className="font-serif text-[12px] text-[#541215] leading-snug">
                          {isTe ? dayItem.intentionTe : dayItem.intention}
                        </p>
                      </div>
                      {href && (
                        <Link
                          href={href}
                          data-testid={`parayana-day-link-${dayItem.day}`}
                          className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded parayana-paper-elevated border border-[#B89550]/50 text-[11px] font-cinzel font-bold text-[#8C6A18] hover:bg-[#B89550] hover:text-[#FFFDF7] shrink-0"
                        >
                          <span>
                            {selectionHref
                              ? readingLabel
                              : t("parayana.openSarga", { num: dayItem.primarySarga })}
                          </span>
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Section 15 */}
            <section id="sec-15" className="space-y-2">
              <h2 className="font-cinzel text-base sm:text-lg font-bold text-[#2B0608] border-b border-[#B89550]/40 pb-1 leading-snug">
                {t("parayana.sec15Title")}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {(page.practiceSteps ?? []).map((st) => (
                  <div
                    key={st.step}
                    data-testid={`parayana-practice-step-${st.step}`}
                    className="rounded-lg parayana-paper-card border border-[#B89550]/40 px-2.5 py-1.5 flex items-start gap-2"
                  >
                    <span className="w-5 h-5 rounded-full parayana-paper-elevated border border-[#B89550]/55 font-cinzel text-[11px] font-bold text-[#8C6A18] flex items-center justify-center shrink-0 mt-0.5">
                      {st.step}
                    </span>
                    <p className="font-serif text-[12px] sm:text-[13px] text-[#2B0608] leading-snug">
                      {isTe ? st.textTe : st.text}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        );

      case "closing":
        return (
          <section
            data-testid="parayana-closing"
            className="h-full flex flex-col items-center justify-center text-center py-6 px-3 space-y-6"
          >
            <div className="flex items-center justify-center gap-3">
              <span className="h-[1px] w-14 bg-[#B89550]/65" />
              <span aria-hidden="true" className="text-[#8C6A18] text-3xl font-serif">
                ॐ
              </span>
              <span className="h-[1px] w-14 bg-[#B89550]/65" />
            </div>

            <div className="rounded-2xl parayana-paper-elevated border-2 border-[#B89550]/55 px-6 py-7 space-y-4 max-w-lg">
              <p className="font-serif text-lg sm:text-xl font-bold text-[#2B0608] leading-[1.7]">
                ధర్మాన్ని ఆచరించు – ధైర్యంగా ముందుకు సాగు – భగవంతునిపై విశ్వాసం ఉంచు – కర్తవ్యాన్ని విజయవంతంగా నిర్వహించు.
              </p>

              <div className="h-[1px] w-20 mx-auto bg-[#B89550]/45" />

              <p className="font-serif italic text-base sm:text-lg text-[#8C6A18] leading-[1.7]">
                {t("parayana.closingEn")}
              </p>
            </div>

            <button
              type="button"
              onClick={onBackToCover}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full parayana-paper-card border border-[#B89550]/65 font-cinzel text-sm font-bold text-[#541215] hover:bg-[#B89550] hover:text-[#FFFDF7] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t("parayana.backToCover")}</span>
            </button>
          </section>
        );
    }
  };

  return (
    <article
      data-testid={`parayana-book-page-${page.pageNumber}`}
      className={`parayana-book-paper ${spineClass} relative flex flex-col justify-between min-h-full p-4 sm:p-5 lg:p-6 border border-[#B89550]/45`}
    >
      {/* Subtle inner decorative border */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 border border-[#B89550]/25 rounded-sm"
      />

      {/* Running Book Header */}
      <header className="relative z-10 flex items-center justify-between border-b border-[#B89550]/30 pb-1.5 mb-3 text-xs font-cinzel uppercase tracking-wider text-[#8C6A18] shrink-0">
        <span>{t("parayana.coverTitle")}</span>
        <span className="hidden sm:inline">{t("parayana.bookHeaderSubtitle")}</span>
      </header>

      {/* Main Page Content */}
      <div className="relative z-10 flex-1">{renderPageBody()}</div>

      {/* Running Page Footer */}
      <footer className="relative z-10 flex items-center justify-between border-t border-[#B89550]/30 pt-1.5 mt-3 text-sm font-cinzel text-[#8C6A18] shrink-0">
        <span className="tracking-wider uppercase opacity-80">ॐ</span>
        {page.kind !== "closing" && (
          <span className="font-bold">
            {page.pageNumber} / {PARAYANA_TOTAL_PAGES}
          </span>
        )}
      </footer>
    </article>
  );
};
