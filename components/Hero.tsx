"use client";

import React from "react";
import { useI18n } from "@/lib/i18n/I18nContext";

export const Hero: React.FC = () => {
  const { t } = useI18n();

  return (
    <section className="relative pt-8 pb-3 sm:pt-12 sm:pb-4 text-center">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#FFFDF7]/95 dark:bg-[#1E1613] border border-[#B89550]/35 px-5 py-7 sm:px-10 sm:py-9 shadow-[0_12px_40px_-18px_rgba(140,106,24,0.22)]">
          {/* Traditional Om & Filigree Top Ornament */}
          <div className="mb-3 flex items-center justify-center gap-3">
            <span className="h-[1px] w-10 sm:w-16 bg-gradient-to-r from-transparent to-[#B89550]/80" />
            <span
              aria-hidden="true"
              className="text-[#B89550] text-xl sm:text-2xl font-serif leading-none"
            >
              ॐ
            </span>
            <span className="h-[1px] w-10 sm:w-16 bg-gradient-to-l from-transparent to-[#B89550]/80" />
          </div>

          {/* Main Prominent Heading */}
          <h1 className="font-cinzel text-2xl sm:text-4xl lg:text-5xl font-bold text-maroon-900 dark:text-[#F5EFE4] tracking-tight leading-tight">
            {t("ask.askTitle")}
          </h1>

          {/* Subtitle */}
          <p className="mt-3 sm:mt-4 text-sm sm:text-base lg:text-lg text-maroon-950/85 dark:text-[#D7CBB8] leading-relaxed font-serif max-w-2xl mx-auto">
            {t("ask.subtitle")}
          </p>

          {/* Subtle Trust / Canonical Corpus Statement */}
          <div className="mt-4 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/45 text-xs font-serif font-semibold text-maroon-900 dark:text-[#F5EFE4] shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0" />
            <span>{t("nav.sourceDesc")}</span>
          </div>

          {/* Centered Circular Bala Rama Logo directly above the Ask GPT search bar */}
          <div className="mt-6 sm:mt-7 flex justify-center">
            <div
              data-testid="ask-hero-logo"
              className="w-24 h-24 sm:w-28 sm:h-28 lg:w-32 lg:h-32 p-1 rounded-full bg-[#FFFDF7] dark:bg-[#261B17] border-2 border-[#B89550]/75 ring-4 ring-[#FAF5E9] dark:ring-[#261B17] shadow-[0_10px_32px_-8px_rgba(184,149,80,0.45)] overflow-hidden flex items-center justify-center"
            >
              <img
                src="/images/bala-rama-logo.jpg"
                alt="Srimad Valmiki Ramayanam Bala Rama Emblem"
                width={128}
                height={128}
                decoding="async"
                className="w-full h-full object-contain rounded-full"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
