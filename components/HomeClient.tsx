"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { BookOpen, Sparkles, ArrowRight, Scroll, Sun } from "lucide-react";
import type { CorpusCoverageStats } from "@/lib/corpus/kanda-explorer";
import { useI18n } from "@/lib/i18n/I18nContext";
import { DharmaSamadhanaSection } from "@/components/DharmaSamadhanaSection";
import { Footer } from "@/components/Footer";

const KandasClient = dynamic(
  () => import("@/components/KandasClient").then((mod) => mod.KandasClient),
  {
    loading: () => (
      <div className="h-48 rounded-3xl bg-[#FFFDF7] border border-[#B89550]/30 animate-pulse" />
    ),
  }
);
const TopicsClient = dynamic(
  () => import("@/components/TopicsClient").then((mod) => mod.TopicsClient),
  {
    loading: () => (
      <div className="h-48 rounded-3xl bg-[#FFFDF7] border border-[#B89550]/30 animate-pulse" />
    ),
  }
);
const FloatingDharmaPopup = dynamic(
  () =>
    import("@/components/FloatingDharmaPopup").then(
      (mod) => mod.FloatingDharmaPopup
    ),
  { ssr: false }
);

const DailyInspirationClient = dynamic(
  () =>
    import("@/components/DailyInspirationClient").then(
      (mod) => mod.DailyInspirationClient
    ),
  {
    loading: () => (
      <div className="rounded-3xl bg-[#FFFDF7] border border-[#B89550]/40 p-8 text-center font-serif text-sm text-maroon-800/80 animate-pulse">
        …
      </div>
    ),
  }
);

export const HomeClient: React.FC<{ stats: CorpusCoverageStats }> = ({ stats }) => {
  const { t } = useI18n();

  useEffect(() => {
    const hash = window.location.hash?.replace(/^#/, "");
    if (hash) {
      const el = document.getElementById(hash);
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 80);
      }
    }
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      window.history.replaceState(null, "", id === "home" ? "/" : `/#${id}`);
    }
  };

  return (
    <div className="flex-1 flex flex-col">
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 xl:px-10 py-6 sm:py-10 space-y-14 sm:space-y-20">
        {/* SECTION 1 — HOME */}
        <section id="home" className="scroll-mt-24 space-y-10 rgpt-fade-in">
          {/* Hero / Welcome Banner */}
          <div className="rounded-3xl bg-[#FFFDF7]/95 border border-[#B89550]/45 shadow-sm overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
              <div className="lg:col-span-7 p-6 sm:p-10 space-y-5">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#FAF5E9] border border-[#B89550]/40 text-xs font-semibold text-maroon-900">
                  <span className="text-[#B89550]">ॐ</span>
                  <span>{t("home.badge")}</span>
                </div>

                <div>
                  <h1 className="font-cinzel text-3xl sm:text-4xl lg:text-5xl font-bold tracking-wide text-maroon-900 leading-tight">
                    {t("home.title")}
                  </h1>
                  <p className="mt-2 font-serif italic text-xl sm:text-2xl text-[#8C6A18]">
                    {t("home.subtitle")}
                  </p>
                </div>

                <p className="font-serif text-base sm:text-lg text-maroon-950/85 leading-relaxed">
                  {t("home.description", {
                    sargas: stats.totalSargas.toLocaleString(),
                    shlokas: stats.totalShlokas.toLocaleString(),
                  })}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <Link
                    href="/#kandas-slokas"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection("kandas-slokas");
                    }}
                    className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#B89550] hover:bg-[#9F7E3D] text-[#FFFDF7] font-cinzel text-sm font-bold tracking-wider shadow-sm transition-all"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>{t("home.exploreCta")}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <Link
                    href="/#dharma-samadhana"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection("dharma-samadhana");
                    }}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#FAF5E9] hover:bg-[#F3E9D2] text-maroon-900 border border-[#B89550]/50 font-cinzel text-sm font-semibold tracking-wide transition-all"
                  >
                    <Sparkles className="w-4 h-4 text-[#B89550]" />
                    <span>{t("home.askCta")}</span>
                  </Link>
                </div>
              </div>

              {/* Devotional Artwork Frame */}
              <div className="lg:col-span-5 h-72 sm:h-80 lg:h-full min-h-[300px] lg:min-h-[380px] relative bg-[#FAF5E9] dark:bg-[#1E1613] border-t lg:border-t-0 lg:border-l border-[#B89550]/30 overflow-hidden">
                <img
                  src="/images/ramayana-bg.jpg"
                  alt="Srimad Valmiki Ramayanam — Sri Rama Pattabhishekam"
                  data-testid="home-hero-artwork"
                  className="w-full h-full object-cover object-center block"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#FAF5E9]/85 via-[#FAF5E9]/30 to-transparent dark:from-[#1E1613]/90 dark:via-[#1E1613]/35 dark:to-transparent"
                />
                <div className="absolute bottom-4 left-4 right-4 z-10 rounded-2xl bg-[#FFFDF7]/92 dark:bg-[#1E1613]/92 backdrop-blur-xs border border-[#B89550]/45 px-4 py-3 text-center shadow-sm">
                  <p className="font-sanskrit text-sm font-semibold text-maroon-900 dark:text-[#F5EFE4]">
                    रामो विग्रहवान् धर्मः
                  </p>
                  <p className="font-serif text-xs text-[#8C6A18] dark:text-[#E5C55D] mt-0.5">
                    {t("home.artworkCaption")}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Daily Inspiration Quick Banner */}
          <div>
            <Link
              href="/#nitya-prerana"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("nitya-prerana");
              }}
              className="group rounded-2xl bg-[#FAF5E9]/90 hover:bg-[#FFFDF7] border border-[#B89550]/45 px-6 py-4 shadow-xs hover:shadow-sm transition-all flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFFDF7] border border-[#B89550]/50 flex items-center justify-center text-[#B89550]">
                  <Sun className="w-5 h-5" />
                </div>
                <span className="font-cinzel text-sm sm:text-base font-bold text-maroon-900">
                  {t("home.dailyBannerTitle")}
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-cinzel font-bold text-[#8C6A18] group-hover:translate-x-1 transition-transform">
                <span>{t("home.dailyBannerAction")}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          </div>

          {/* Primary Navigation Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Link
              href="/#kandas-slokas"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("kandas-slokas");
              }}
              className="group rounded-3xl bg-[#FAF5E9]/90 hover:bg-[#FFFDF7] border border-[#B89550]/40 p-6 sm:p-8 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#FFFDF7] border border-[#B89550]/50 flex items-center justify-center text-[#B89550] shadow-xs">
                  <Scroll className="w-6 h-6" />
                </div>
                <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-maroon-900 group-hover:text-[#8C6A18] transition-colors">
                  {t("home.card1Title")}
                </h2>
                <p className="font-serif text-sm sm:text-base text-maroon-900/85 leading-relaxed">
                  {t("home.card1Desc")}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#B89550]/20 text-xs font-semibold text-[#8C6A18]">
                <span>
                  {t("home.statsSummary", {
                    kandas: stats.kandas.length,
                    sargas: stats.totalSargas,
                    shlokas: stats.totalShlokas.toLocaleString(),
                  })}
                </span>
                <span className="inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  {t("home.card1Action")} <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>

            <Link
              href="/#dharma-samadhana"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("dharma-samadhana");
              }}
              className="group rounded-3xl bg-[#FAF5E9]/90 hover:bg-[#FFFDF7] border border-[#B89550]/40 p-6 sm:p-8 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#FFFDF7] border border-[#B89550]/50 flex items-center justify-center text-[#B89550] shadow-xs">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-maroon-900 group-hover:text-[#8C6A18] transition-colors">
                  {t("home.card2Title")}
                </h2>
                <p className="font-serif text-sm sm:text-base text-maroon-900/85 leading-relaxed">
                  {t("home.card2Desc")}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#B89550]/20 text-xs font-semibold text-[#8C6A18]">
                <span>{t("nav.sourceTitle")}</span>
                <span className="inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  {t("home.card2Action")} <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          </div>
        </section>

        {/* SECTION 2 — RAMAYANA DHARMA SAMADHANA */}
        <section
          id="dharma-samadhana"
          className="scroll-mt-24 pt-6 border-t border-[#B89550]/25"
        >
          <DharmaSamadhanaSection />
        </section>

        {/* SECTION 3 — KANDAS AND SHLOKAS */}
        <section
          id="kandas-slokas"
          className="scroll-mt-24 pt-6 border-t border-[#B89550]/25"
        >
          <KandasClient
            kandas={stats.kandas}
            totalSargas={stats.totalSargas}
            totalShlokas={stats.totalShlokas}
            embedded
          />
        </section>

        {/* SECTION 4 — TOPICS */}
        <section
          id="topics"
          className="scroll-mt-24 pt-6 border-t border-[#B89550]/25"
        >
          <TopicsClient embedded />
        </section>

        {/* SECTION 5 — RAMAYANA NITYA PRERANA */}
        <section
          id="nitya-prerana"
          className="scroll-mt-24 pt-6 border-t border-[#B89550]/25"
        >
          <DailyInspirationClient />
        </section>
      </main>

      {/* SECTION 6 — FOOTER */}
      <Footer />

      {/* Homepage-Only Floating Ramayana Dharma Samadhana Launcher & Popup */}
      <FloatingDharmaPopup />
    </div>
  );
};
