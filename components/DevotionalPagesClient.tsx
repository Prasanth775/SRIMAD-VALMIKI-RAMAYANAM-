"use client";

import React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ChevronRight,
  ArrowRight,
  Sparkles,
  MapPin,
  BookOpen,
  Award,
  HeartHandshake,
  ExternalLink,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import { ALL_SRI_RAMA_KSHETHRAS } from "@/lib/kshethras/sri-rama-kshethras";
import { KshethraImage } from "@/components/KshethraImage";
import { Footer } from "@/components/Footer";

const SthothrasTwoBooksClient = dynamic(
  () =>
    import("@/components/SthothrasTwoBooksClient").then(
      (mod) => mod.SthothrasTwoBooksClient
    ),
  { ssr: true }
);

export const SthothrasKshethrasView: React.FC = () => {
  const { t } = useI18n();

  return (
    <div className="flex-1 flex flex-col">
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        <nav aria-label={t("kandas.breadcrumbLabel")} className="flex items-center gap-2 text-xs sm:text-sm font-serif text-maroon-800">
          <Link href="/" className="hover:text-[#B89550] transition-colors">
            {t("kandas.breadcrumbHome")}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
          <span className="font-semibold text-maroon-900">{t("nav.sthothrasKshethras")}</span>
        </nav>

        <header className="rounded-3xl bg-[#FFFDF7]/95 border border-[#B89550]/45 p-6 sm:p-8 shadow-sm space-y-2">
          <h1 className="font-cinzel text-2xl sm:text-3xl font-bold text-maroon-900">
            {t("nav.sthothrasKshethras")}
          </h1>
          <p className="font-serif text-sm sm:text-base text-maroon-800/90 max-w-3xl">
            {t("devotional.overviewSubtitle")}
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link
            href="/sthothras"
            data-testid="overview-card-sthothras"
            className="group rounded-3xl bg-[#FAF5E9]/95 hover:bg-[#FFFDF7] border border-[#B89550]/45 p-6 sm:p-8 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-5"
          >
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#FFFDF7] border border-[#B89550]/50 flex items-center justify-center text-[#B89550]">
                <Sparkles className="w-6 h-6" />
              </div>
              <h2 className="font-cinzel text-xl font-bold text-maroon-900 group-hover:text-[#8C6A18] transition-colors">
                {t("nav.sthothras")}
              </h2>
              <p className="font-serif text-sm text-maroon-900/85 leading-relaxed">
                {t("devotional.sthothrasCardDesc")}
              </p>
            </div>
            <div className="flex items-center justify-end pt-3 border-t border-[#B89550]/20 text-xs font-cinzel font-bold text-[#8C6A18]">
              <span className="inline-flex items-center gap-1.5 group-hover:translate-x-1 transition-transform">
                {t("devotional.openSthothras")} <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Link>

          <Link
            href="/sri-rama-kshethras"
            data-testid="overview-card-kshethras"
            className="group rounded-3xl bg-[#FAF5E9]/95 hover:bg-[#FFFDF7] border border-[#B89550]/45 p-6 sm:p-8 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-5"
          >
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#FFFDF7] border border-[#B89550]/50 flex items-center justify-center text-[#B89550]">
                <MapPin className="w-6 h-6" />
              </div>
              <h2 className="font-cinzel text-xl font-bold text-maroon-900 group-hover:text-[#8C6A18] transition-colors">
                {t("nav.sriRamaKshethras")}
              </h2>
              <p className="font-serif text-sm text-maroon-900/85 leading-relaxed">
                {t("devotional.kshethrasCardDesc")}
              </p>
            </div>
            <div className="flex items-center justify-end pt-3 border-t border-[#B89550]/20 text-xs font-cinzel font-bold text-[#8C6A18]">
              <span className="inline-flex items-center gap-1.5 group-hover:translate-x-1 transition-transform">
                {t("devotional.openKshethras")} <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Link>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export const SthothrasView: React.FC = () => {
  return (
    <div className="flex-1 flex flex-col">
      <main className="flex-1 flex flex-col w-full">
        <SthothrasTwoBooksClient />
      </main>
      <Footer />
    </div>
  );
};

export const SriRamaKshethrasView: React.FC = () => {
  const { t } = useI18n();

  return (
    <div className="flex-1 flex flex-col bg-[#FFFDF7]">
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-12">
        <nav
          aria-label={t("kandas.breadcrumbLabel")}
          className="flex items-center gap-2 text-xs sm:text-sm font-serif text-[#66564B]"
        >
          <Link href="/" className="hover:text-[#B89550] transition-colors">
            {t("kandas.breadcrumbHome")}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
          <Link
            href="/sthothras-kshethras"
            className="hover:text-[#B89550] transition-colors"
          >
            {t("nav.sthothrasKshethras")}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
          <span className="font-semibold text-[#4A2520]">{t("nav.sriRamaKshethras")}</span>
        </nav>

        <header className="relative rounded-3xl bg-[#FAF5E9] border border-[#D9C18B] shadow-[0_14px_40px_-20px_rgba(110,32,40,0.22)] overflow-hidden">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3 w-6 h-6 border-t-2 border-l-2 border-[#B89550]/70 rounded-tl-lg"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 right-3 w-6 h-6 border-t-2 border-r-2 border-[#B89550]/70 rounded-tr-lg"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-3 w-6 h-6 border-b-2 border-l-2 border-[#B89550]/70 rounded-bl-lg"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 right-3 w-6 h-6 border-b-2 border-r-2 border-[#B89550]/70 rounded-br-lg"
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 px-6 py-8 sm:px-10 sm:py-11 text-center lg:text-left space-y-4">
              <p className="font-serif text-sm sm:text-base font-bold tracking-wider text-[#6E2028]">
                ॥ శ్రీరామ జయమ్ ॥
              </p>

              <div className="space-y-1.5">
                <p className="font-serif text-2xl sm:text-3xl font-bold text-[#B89550] tracking-wide">
                  {t("nav.sriRamaKshethras")}
                </p>
                <h1 className="font-cinzel text-2xl sm:text-4xl font-bold text-[#4A2520] tracking-wide leading-tight">
                  {t("devotional.kshethrasHeroTitle")}
                </h1>
              </div>

              <div className="flex items-center justify-center lg:justify-start gap-3 py-1">
                <span className="h-[1px] w-14 bg-[#D9C18B]" />
                <span
                  aria-hidden="true"
                  className="text-[#B89550] text-base leading-none drop-shadow-[0_0_6px_rgba(184,149,80,0.45)]"
                >
                  🪷
                </span>
                <span className="h-[1px] w-14 bg-[#D9C18B]" />
              </div>

              <p className="font-serif text-sm sm:text-base text-[#66564B] max-w-xl mx-auto lg:mx-0 leading-relaxed">
                {t("devotional.kshethrasHeroDesc")}
              </p>
            </div>

            <div className="lg:col-span-5 h-56 sm:h-72 lg:h-full min-h-[260px] relative border-t lg:border-t-0 lg:border-l border-[#D9C18B]">
              <img
                src="/images/ramayana-bg.jpg"
                alt="Sri Rama Pattabhishekam Devotional Artwork"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#FAF5E9]/70 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#FAF5E9]/45 lg:via-transparent" />
            </div>
          </div>
        </header>

        {(() => {
          const firstRowIds = ["vontimitta", "ayodhya", "bhadrachalam"] as const;
          const firstRow = firstRowIds
            .map((id) => ALL_SRI_RAMA_KSHETHRAS.find((temple) => temple.id === id))
            .filter((t): t is (typeof ALL_SRI_RAMA_KSHETHRAS)[number] => Boolean(t));
          const remaining = ALL_SRI_RAMA_KSHETHRAS.filter(
            (temple) => !firstRowIds.includes(temple.id as (typeof firstRowIds)[number])
          );
          const orderedTemples = [...firstRow, ...remaining];

          return (
            <div
              data-testid="kshethras-grid"
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {orderedTemples.map((temple) => (
                <article
                  key={temple.id}
                  data-testid={`kshethra-card-${temple.id}`}
                  className="group rounded-2xl bg-[#FFFDF7] border border-[#D9C18B] shadow-[0_6px_22px_-12px_rgba(74,37,32,0.18)] hover:shadow-[0_14px_30px_-14px_rgba(110,32,40,0.28)] hover:-translate-y-1 transition-all duration-200 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <a
                      href={temple.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`kshethra-image-link-${temple.id}`}
                      className="block relative aspect-[16/10] w-full overflow-hidden bg-[#FAF5E9]"
                    >
                      <KshethraImage
                        src={temple.imagePath}
                        alt={temple.imageAlt}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </a>

                    <div className="p-5 space-y-2.5">
                      {temple.noteBadge && (
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FAF5E9] border border-[#D9C18B] text-[11px] font-serif font-semibold text-[#6E2028]">
                          {temple.noteBadge}
                        </span>
                      )}

                      <h3 className="font-cinzel text-base sm:text-lg font-bold text-[#4A2520] leading-snug">
                        <a
                          href={temple.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid={`kshethra-title-link-${temple.id}`}
                          className="hover:text-[#6E2028] transition-colors"
                        >
                          {temple.name}
                        </a>
                      </h3>

                      <p className="flex items-start gap-1.5 text-xs font-serif font-semibold text-[#6E2028]">
                        <MapPin className="w-3.5 h-3.5 text-[#B89550] shrink-0 mt-0.5" />
                        <span>{temple.location}</span>
                      </p>

                      <p className="font-serif text-xs sm:text-sm text-[#66564B] leading-relaxed">
                        {temple.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-2">
                    <a
                      href={temple.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`kshethra-link-${temple.id}`}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF5E9] hover:bg-[#B89550] border border-[#B89550] text-[#4A2520] hover:text-[#FFFDF7] font-cinzel text-xs font-bold tracking-wider transition-colors"
                    >
                      <span>
                        {temple.linkType === "official_temple"
                          ? t("devotional.visitWebsite")
                          : t("devotional.viewDetails")}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          );
        })()}

        <section
          data-testid="kshethras-closing"
          className="rounded-2xl bg-[#FAF5E9] border border-[#D9C18B] px-6 py-5 text-center space-y-2"
        >
          <div className="flex items-center justify-center gap-3">
            <span className="h-[1px] w-12 bg-[#D9C18B]" />
            <p className="font-serif text-base sm:text-lg font-bold text-[#6E2028]">
              ॥ జయ శ్రీ రామ్ ॥
            </p>
            <span className="h-[1px] w-12 bg-[#D9C18B]" />
          </div>
          <p className="font-serif text-xs sm:text-sm text-[#66564B]">
            {t("devotional.kshethrasClosing")}
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export const SargaParayanaView: React.FC = () => {
  const { t } = useI18n();

  return (
    <div className="flex-1 flex flex-col">
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        <nav aria-label={t("kandas.breadcrumbLabel")} className="flex items-center gap-2 text-xs sm:text-sm font-serif text-maroon-800">
          <Link href="/" className="hover:text-[#B89550] transition-colors">
            {t("kandas.breadcrumbHome")}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
          <span className="font-semibold text-maroon-900">{t("nav.sargaParayana")}</span>
        </nav>

        <header className="rounded-3xl bg-[#FFFDF7]/95 border border-[#B89550]/45 p-6 sm:p-8 shadow-sm space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-cinzel font-bold uppercase tracking-widest text-[#8C6A18]">
            <BookOpen className="w-4 h-4" />
            <span>{t("devotional.parayanaGuide")}</span>
          </div>
          <h1 className="font-cinzel text-2xl sm:text-3xl font-bold text-maroon-900">
            {t("nav.sargaParayana")}
          </h1>
          <p className="font-serif text-sm sm:text-base text-maroon-800/90 max-w-3xl">
            {t("devotional.parayanaSubtitle")}
          </p>
        </header>

        <section className="rounded-3xl bg-[#FAF5E9]/85 border border-[#B89550]/35 p-6 sm:p-8 space-y-4">
          <h2 className="font-cinzel text-base sm:text-lg font-bold text-maroon-900">
            {t("devotional.parayanaContentTitle")}
          </h2>
          <p className="font-serif text-sm text-maroon-800/85 leading-relaxed">
            {t("devotional.parayanaContentDesc")}
          </p>
          <div>
            <Link
              href="/kandas"
              className="inline-flex items-center gap-1.5 text-xs font-cinzel font-bold text-[#8C6A18] hover:underline"
            >
              {t("devotional.browseKandasSlokas")} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

interface PhalaData {
  kanda?: string;
  sarga?: number;
  exactShlokaReferences?: string[];
  incidentTitle?: { en?: string; te?: string };
  originalSanskritShloka?: string;
  shlokaMeaning?: { en?: string; te?: string };
}

export const PhalastuthiView: React.FC<{ phala: PhalaData | null }> = ({ phala }) => {
  const { language, t } = useI18n();

  return (
    <div className="flex-1 flex flex-col">
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        <nav aria-label={t("kandas.breadcrumbLabel")} className="flex items-center gap-2 text-xs sm:text-sm font-serif text-maroon-800">
          <Link href="/" className="hover:text-[#B89550] transition-colors">
            {t("kandas.breadcrumbHome")}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
          <span className="font-semibold text-maroon-900">{t("nav.phalastuthi")}</span>
        </nav>

        <header className="rounded-3xl bg-[#FFFDF7]/95 border border-[#B89550]/45 p-6 sm:p-8 shadow-sm space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-cinzel font-bold uppercase tracking-widest text-[#8C6A18]">
            <Award className="w-4 h-4" />
            <span>{t("kanda.7.name")} · {t("kandas.sargaTitle", { num: 111 })}</span>
          </div>
          <h1 className="font-cinzel text-2xl sm:text-3xl font-bold text-maroon-900">
            {t("nav.phalastuthi")}
          </h1>
          <p className="font-serif text-sm sm:text-base text-maroon-800/90 max-w-3xl">
            {language === "te"
              ? phala?.incidentTitle?.te || t("devotional.phalastuthiSubtitle")
              : phala?.incidentTitle?.en || t("devotional.phalastuthiSubtitle")}
          </p>
        </header>

        {phala ? (
          <section className="rounded-3xl bg-[#FAF5E9]/90 border border-[#B89550]/45 p-6 sm:p-8 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B89550]/25 pb-3">
              <span className="font-cinzel text-xs font-bold uppercase tracking-wider text-[#8C6A18]">
                {phala.kanda} · {t("kandas.sargaTitle", { num: phala.sarga ?? 111 })} ·{" "}
                {phala.exactShlokaReferences?.[0] || "7.111.11"}
              </span>
              <Link
                href="/kandas/uttara-kanda/111?shloka=11"
                className="inline-flex items-center gap-1 text-xs font-cinzel font-bold text-[#8C6A18] hover:underline"
              >
                {t("devotional.openSargaReader")} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {phala.originalSanskritShloka && (
              <div className="rounded-2xl bg-[#FFFDF7] border border-[#B89550]/35 px-5 py-4 text-center">
                <p className="font-sanskrit text-base sm:text-lg text-maroon-950 whitespace-pre-line leading-relaxed">
                  {phala.originalSanskritShloka}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {phala.shlokaMeaning?.en && (
                <div className="rounded-2xl bg-[#FFFDF7] border border-[#B89550]/30 p-4 space-y-1.5">
                  <p className="font-cinzel text-[11px] font-bold uppercase tracking-wider text-[#8C6A18]">
                    {t("devotional.englishMeaningLabel")}
                  </p>
                  <p className="font-serif text-sm text-maroon-950 leading-relaxed">
                    {phala.shlokaMeaning.en}
                  </p>
                </div>
              )}

              {phala.shlokaMeaning?.te && (
                <div className="rounded-2xl bg-[#FFFDF7] border border-[#B89550]/30 p-4 space-y-1.5">
                  <p className="font-cinzel text-[11px] font-bold uppercase tracking-wider text-[#8C6A18]">
                    {t("devotional.teluguMeaningLabel")}
                  </p>
                  <p className="font-serif text-sm text-maroon-950 leading-relaxed">
                    {phala.shlokaMeaning.te}
                  </p>
                </div>
              )}
            </div>
          </section>
        ) : (
          <section className="rounded-3xl bg-[#FAF5E9]/85 border border-[#B89550]/35 p-6 sm:p-8">
            <p className="font-serif text-sm text-maroon-800/85">
              {t("devotional.phalastuthiPlaceholder")}
            </p>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
};

export const AcknowledgementView: React.FC = () => {
  const { t } = useI18n();

  return (
    <div className="flex-1 flex flex-col">
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        <nav aria-label={t("kandas.breadcrumbLabel")} className="flex items-center gap-2 text-xs sm:text-sm font-serif text-maroon-800">
          <Link href="/" className="hover:text-[#B89550] transition-colors">
            {t("kandas.breadcrumbHome")}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
          <span className="font-semibold text-maroon-900">{t("nav.acknowledgement")}</span>
        </nav>

        <header className="rounded-3xl bg-[#FFFDF7]/95 border border-[#B89550]/45 p-6 sm:p-8 shadow-sm space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-cinzel font-bold uppercase tracking-widest text-[#8C6A18]">
            <HeartHandshake className="w-4 h-4" />
            <span>{t("devotional.ackBadge")}</span>
          </div>
          <h1 className="font-cinzel text-2xl sm:text-3xl font-bold text-maroon-900">
            {t("nav.acknowledgement")}
          </h1>
          <p className="font-serif text-sm sm:text-base text-maroon-800/90 max-w-3xl">
            {t("devotional.ackSubtitle")}
          </p>
        </header>

        <section className="rounded-3xl bg-[#FAF5E9]/85 border border-[#B89550]/35 p-6 sm:p-8 space-y-3">
          <h2 className="font-cinzel text-base sm:text-lg font-bold text-maroon-900">
            {t("devotional.ackContentTitle")}
          </h2>
          <p className="font-serif text-sm text-maroon-900/90 leading-relaxed">
            {t("devotional.ackContentDesc")}
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
};
