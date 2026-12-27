"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Check,
  ChevronRight,
  Copy,
  Globe,
  Share2,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import { Footer } from "@/components/Footer";
import {
  KUTUMBA_VRUDDHI_SHLOKA_LINES,
  KUTUMBA_VRUDDHI_SHLOKA_TEXT,
  PHALASTUTHI_IMAGE,
  PHALASTUTHI_LANGUAGES,
  PHALASTUTHI_SANSKRIT_HEADER,
  PHALASTUTHI_SOURCE,
  resolvePhalastuthiTranslation,
  type PhalastuthiLanguageCode,
} from "@/lib/devotional/phalastuthi-data";

export function PhalastuthiClient() {
  const { t } = useI18n();
  const [selectedLang, setSelectedLang] = useState<PhalastuthiLanguageCode>("en");
  const [copiedShloka, setCopiedShloka] = useState(false);
  const [copiedPronunciation, setCopiedPronunciation] = useState(false);
  const [sharedFeedback, setSharedFeedback] = useState(false);

  const { translation, isFallback } = resolvePhalastuthiTranslation(selectedLang);
  const pronunciationText = translation.pronunciationLines.join("\n");

  const copyText = async (
    text: string,
    setFlag: React.Dispatch<React.SetStateAction<boolean>>
  ) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setFlag(true);
      window.setTimeout(() => setFlag(false), 2200);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleShare = async () => {
    const sharePayload = [
      `${translation.pageTitle} — ${translation.sectionTitle}`,
      `${PHALASTUTHI_SOURCE.text} · ${PHALASTUTHI_SOURCE.kanda} · ${PHALASTUTHI_SOURCE.reference}`,
      "",
      KUTUMBA_VRUDDHI_SHLOKA_TEXT,
      "",
      translation.meaningIntro,
      ...translation.meaningBullets.map((b) => `• ${b}`),
    ].join("\n");

    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: `${translation.pageTitle} — ${translation.sectionTitle}`,
          text: sharePayload,
          url: typeof window !== "undefined" ? window.location.href : undefined,
        });
        setSharedFeedback(true);
        window.setTimeout(() => setSharedFeedback(false), 2200);
        return;
      }
    } catch {
      // Fallback to clipboard copy when share is cancelled or unsupported
    }

    await copyText(sharePayload, setSharedFeedback);
  };

  return (
    <div className="flex-1 flex flex-col">
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
        {/* Breadcrumb */}
        <nav
          aria-label={t("kandas.breadcrumbLabel")}
          className="flex items-center gap-2 text-xs sm:text-sm font-serif text-maroon-800 dark:text-[#DEC9A4]"
        >
          <Link
            href="/"
            className="hover:text-[#B89550] dark:hover:text-[#E8C57B] transition-colors"
          >
            {translation.breadcrumbHome}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[#B89550] dark:text-[#E8C57B]" />
          <span className="font-semibold text-maroon-900 dark:text-[#F8ECD4]">
            {translation.sectionTitle}
          </span>
        </nav>

        {/* Hero Artwork & Headings */}
        <header className="rounded-3xl bg-[#FFFDF7] dark:bg-[#1B130E] border border-[#B89550]/45 dark:border-[#D4AF37]/35 p-5 sm:p-8 shadow-sm space-y-6">
          {/* Prominent Foreground Devotional Artwork */}
          <div className="rounded-2xl overflow-hidden border-2 border-[#B89550]/65 dark:border-[#D4AF37]/50 bg-[#FFFDF9] dark:bg-[#140E0A] shadow-md p-2 sm:p-3">
            <Image
              src={PHALASTUTHI_IMAGE.src}
              alt={PHALASTUTHI_IMAGE.alt}
              width={PHALASTUTHI_IMAGE.width}
              height={PHALASTUTHI_IMAGE.height}
              priority
              className="w-full h-auto object-contain rounded-xl"
            />
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
            <div className="space-y-2">
              <h1 className="font-serif text-2xl sm:text-4xl font-bold text-maroon-900 dark:text-[#F9EED7] leading-tight">
                {translation.pageTitle}
              </h1>
              <p className="font-serif text-xl sm:text-2xl font-semibold text-[#8C6A18] dark:text-[#E8C57B]">
                {translation.sectionTitle}
              </p>
              <p className="font-serif text-sm sm:text-base text-maroon-800/90 dark:text-[#DEC9A4] max-w-2xl">
                {translation.subtitle}
              </p>
            </div>

            {/* Translation Dropdown & Share Action */}
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="phalastuthi-language-select"
                className="flex items-center gap-2 rounded-xl border border-[#B89550]/50 dark:border-[#D4AF37]/40 bg-[#FAF5E9] dark:bg-[#241A13] px-3 py-2 text-xs sm:text-sm font-serif text-maroon-900 dark:text-[#F6EAD4] shadow-xs"
              >
                <Globe className="w-4 h-4 text-[#8C6A18] dark:text-[#E8C57B] shrink-0" />
                <span className="sr-only">{translation.translateLabel}</span>
                <select
                  id="phalastuthi-language-select"
                  aria-label={translation.translateLabel}
                  value={selectedLang}
                  onChange={(e) =>
                    setSelectedLang(e.target.value as PhalastuthiLanguageCode)
                  }
                  className="bg-transparent font-medium text-maroon-900 dark:text-[#F6EAD4] focus:outline-none cursor-pointer pr-1"
                >
                  {PHALASTUTHI_LANGUAGES.map((lang) => (
                    <option
                      key={lang.code}
                      value={lang.code}
                      className="bg-[#FFFDF7] text-maroon-900 dark:bg-[#1B130E] dark:text-[#F6EAD4]"
                    >
                      {lang.label} ({lang.nativeLabel})
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-2 rounded-xl border border-[#B89550]/55 dark:border-[#D4AF37]/45 bg-[#FAF5E9] dark:bg-[#241A13] hover:bg-[#F3E9D2] dark:hover:bg-[#312319] px-3.5 py-2 text-xs sm:text-sm font-cinzel font-bold text-maroon-900 dark:text-[#F6EAD4] transition-colors cursor-pointer"
              >
                {sharedFeedback ? (
                  <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <Share2 className="w-4 h-4 text-[#8C6A18] dark:text-[#E8C57B]" />
                )}
                <span>
                  {sharedFeedback
                    ? translation.sharedLabel
                    : translation.shareLabel}
                </span>
              </button>
            </div>
          </div>

          {isFallback && (
            <p className="rounded-xl border border-amber-400/50 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-2.5 text-xs sm:text-sm font-serif text-amber-900 dark:text-amber-200">
              {translation.translationUnavailableNotice}
            </p>
          )}
        </header>

        {/* Centered Shlokam Section Heading */}
        <div className="text-center pt-1">
          <h2 className="font-cinzel text-xl sm:text-2xl font-bold tracking-wide text-maroon-900 dark:text-[#F3DFB2]">
            Phalasruthi Shlokam
          </h2>
          <div className="mt-2 mx-auto h-px w-28 bg-gradient-to-r from-transparent via-[#B89550] to-transparent dark:via-[#D4AF37]" />
        </div>

        {/* Traditional Palm-Leaf Manuscript (Tadapatra / తాళపత్రం) */}
        <section
          aria-labelledby="kutumba-vruddhi-heading"
          className="max-w-4xl mx-auto w-full py-2"
        >
          <div
            data-testid="phalastuthi-palm-leaf-card"
            className="phalastuthi-palm-leaf relative w-full px-10 pt-14 pb-11 sm:px-20 sm:py-12 md:px-24 overflow-hidden text-[#14532D] dark:text-[#4ADE80]"
          >
            {/* Organic Tapered Palm-Leaf Silhouette, Fibers & Binding Holes */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1200 420"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              <defs>
                <linearGradient id="tadapatra-body-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--leaf-base-end)" />
                  <stop offset="22%" stopColor="var(--leaf-base-start)" />
                  <stop offset="52%" stopColor="var(--leaf-base-mid)" />
                  <stop offset="80%" stopColor="var(--leaf-base-start)" />
                  <stop offset="100%" stopColor="var(--leaf-base-end)" />
                </linearGradient>
                <radialGradient id="tadapatra-age-vignette" cx="50%" cy="50%" r="60%">
                  <stop offset="55%" stopColor="transparent" />
                  <stop offset="100%" stopColor="rgba(68, 44, 14, 0.24)" />
                </radialGradient>
                <clipPath id="tadapatra-leaf-clip">
                  <path d="M 10,210 C 26,112 96,46 235,28 C 430,8 785,12 985,32 C 1112,46 1172,110 1190,206 C 1172,306 1108,370 980,386 C 780,410 425,408 232,388 C 94,372 26,306 10,210 Z" />
                </clipPath>
              </defs>

              {/* Base Organic Palm Leaf */}
              <path
                d="M 10,210 C 26,112 96,46 235,28 C 430,8 785,12 985,32 C 1112,46 1172,110 1190,206 C 1172,306 1108,370 980,386 C 780,410 425,408 232,388 C 94,372 26,306 10,210 Z"
                fill="url(#tadapatra-body-grad)"
                stroke="var(--leaf-edge-stroke)"
                strokeWidth="2.5"
              />

              {/* Subtle Edge Darkening & Natural Age Marks */}
              <g clipPath="url(#tadapatra-leaf-clip)">
                <rect x="0" y="0" width="1200" height="420" fill="url(#tadapatra-age-vignette)" />
                {/* Horizontal Palm-Leaf Veins / Fibers */}
                <path
                  d="M 15,155 Q 600,142 1185,156 M 12,185 Q 600,176 1188,186 M 10,210 Q 600,205 1190,210 M 12,240 Q 600,248 1188,238 M 18,272 Q 600,282 1182,270 M 40,105 Q 600,88 1160,108 M 40,320 Q 600,336 1160,318"
                  fill="none"
                  stroke="var(--leaf-vein-color)"
                  strokeWidth="1.4"
                />
                {/* Subtle Age Spots */}
                <ellipse cx="195" cy="92" rx="34" ry="12" fill="rgba(92, 62, 22, 0.08)" />
                <ellipse cx="1010" cy="322" rx="42" ry="14" fill="rgba(92, 62, 22, 0.08)" />
              </g>

              {/* Left Traditional Manuscript Binding Hole & Cord */}
              <g>
                <path
                  d="M 62,208 Q 86,216 98,210"
                  fill="none"
                  stroke="var(--leaf-cord-color)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  opacity="0.72"
                />
                <circle
                  cx="104"
                  cy="210"
                  r="11"
                  fill="var(--leaf-hole-fill)"
                  stroke="var(--leaf-hole-rim)"
                  strokeWidth="2.5"
                />
              </g>

              {/* Right Traditional Manuscript Binding Hole & Cord */}
              <g>
                <path
                  d="M 1102,210 Q 1118,216 1138,208"
                  fill="none"
                  stroke="var(--leaf-cord-color)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  opacity="0.72"
                />
                <circle
                  cx="1096"
                  cy="210"
                  r="11"
                  fill="var(--leaf-hole-fill)"
                  stroke="var(--leaf-hole-rim)"
                  strokeWidth="2.5"
                />
              </g>
            </svg>

            {/* Fine CSS Fiber Grain Overlay */}
            <div
              aria-hidden="true"
              className="phalastuthi-palm-fibers pointer-events-none absolute inset-3 sm:inset-4 opacity-80"
            />

            {/* Unobtrusive Top-Right Copy Shloka Button (copies only the 4 shloka lines) */}
            <button
              type="button"
              aria-label={translation.copyShlokaLabel}
              onClick={() => copyText(KUTUMBA_VRUDDHI_SHLOKA_TEXT, setCopiedShloka)}
              className="absolute top-5 right-8 sm:top-7 sm:right-16 z-10 inline-flex items-center gap-1.5 rounded-full border border-[#8A6A38]/60 dark:border-[#C9A35E]/55 bg-[#EFE0B9]/90 dark:bg-[#2A1D10]/90 hover:bg-[#E4CF9C] dark:hover:bg-[#3A2817] px-2.5 py-1 text-[11px] font-cinzel font-bold text-[#14532D] dark:text-[#4ADE80] shadow-xs transition-colors cursor-pointer"
            >
              {copiedShloka ? (
                <Check aria-hidden="true" className="w-3.5 h-3.5 shrink-0 text-[#14532D] dark:text-[#4ADE80]" />
              ) : (
                <Copy aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {copiedShloka
                  ? translation.copiedLabel
                  : translation.copyShlokaLabel}
              </span>
            </button>

            {/* Centered Sanskrit Content */}
            <div className="relative z-[1] text-center space-y-4 sm:space-y-5 text-[#14532D] dark:text-[#4ADE80] rgpt-wrap-safe">
              <div className="space-y-1">
                <p className="font-sanskrit text-xs sm:text-sm font-semibold text-[#14532D] dark:text-[#4ADE80] tracking-wide">
                  {PHALASTUTHI_SANSKRIT_HEADER.heading}
                </p>
                <h2
                  id="kutumba-vruddhi-heading"
                  className="font-sanskrit text-base sm:text-lg font-bold text-[#14532D] dark:text-[#4ADE80]"
                >
                  {PHALASTUTHI_SANSKRIT_HEADER.title}
                </h2>
              </div>

              <div className="mx-auto max-w-2xl space-y-2.5 pt-1">
                <p className="font-sanskrit text-xs sm:text-sm font-semibold text-[#14532D] dark:text-[#4ADE80]">
                  {PHALASTUTHI_SANSKRIT_HEADER.label}
                </p>
                <div
                  data-testid="kutumba-vruddhi-shloka-lines"
                  className="space-y-2 sm:space-y-2.5 text-[#14532D] dark:text-[#4ADE80]"
                >
                  {KUTUMBA_VRUDDHI_SHLOKA_LINES.map((line) => (
                    <p
                      key={line}
                      className="font-sanskrit text-base sm:text-2xl font-medium text-[#14532D] dark:text-[#4ADE80] leading-[1.85] tracking-wide break-words"
                    >
                      {line}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pronunciation & Meaning */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pronunciation */}
          <section
            aria-labelledby="phalastuthi-pronunciation-heading"
            className="rounded-3xl bg-[#FFFDF7] dark:bg-[#1B130E] border border-[#B89550]/45 dark:border-[#D4AF37]/35 p-6 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B89550]/25 dark:border-[#D4AF37]/25 pb-3">
              <h2
                id="phalastuthi-pronunciation-heading"
                className="font-serif text-base sm:text-lg font-bold text-maroon-900 dark:text-[#F9EED7]"
              >
                {translation.pronunciationHeading}
              </h2>

              <button
                type="button"
                onClick={() =>
                  copyText(pronunciationText, setCopiedPronunciation)
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#B89550]/50 dark:border-[#D4AF37]/40 bg-[#FAF5E9] dark:bg-[#241A13] hover:bg-[#F3E9D2] dark:hover:bg-[#312319] px-3 py-1.5 text-xs font-cinzel font-bold text-[#8C6A18] dark:text-[#E8C57B] transition-colors cursor-pointer"
              >
                {copiedPronunciation ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedPronunciation
                    ? translation.copiedLabel
                    : translation.copyPronunciationLabel}
                </span>
              </button>
            </div>

            <div className="rounded-2xl bg-[#FAF5E9]/70 dark:bg-[#241A13] border border-[#B89550]/30 dark:border-[#D4AF37]/25 p-5 space-y-2">
              {translation.pronunciationLines.map((line) => (
                <p
                  key={line}
                  className="font-serif text-base sm:text-lg text-maroon-950 dark:text-[#F6EAD4] leading-relaxed"
                >
                  {line}
                </p>
              ))}
            </div>
          </section>

          {/* Meaning */}
          <section
            aria-labelledby="phalastuthi-meaning-heading"
            className="rounded-3xl bg-[#FFFDF7] dark:bg-[#1B130E] border border-[#B89550]/45 dark:border-[#D4AF37]/35 p-6 shadow-sm space-y-4"
          >
            <div className="border-b border-[#B89550]/25 dark:border-[#D4AF37]/25 pb-3 text-center">
              <h2
                id="phalastuthi-meaning-heading"
                className="font-serif text-base sm:text-lg font-bold text-maroon-900 dark:text-[#F9EED7] text-center"
              >
                {translation.meaningHeading}
              </h2>
            </div>

            <div className="space-y-3 font-serif text-sm sm:text-base text-maroon-900 dark:text-[#F6EAD4] leading-relaxed">
              <p className="font-medium">{translation.meaningIntro}</p>
              <ul className="space-y-2 pl-5 list-disc marker:text-[#B89550] dark:marker:text-[#E8C57B]">
                {translation.meaningBullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
