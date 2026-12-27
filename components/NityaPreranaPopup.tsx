"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X, Sun, Compass, ArrowRight, Sparkles, Languages } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import { translateKey, type TranslationKey } from "@/lib/i18n/translations";
import { toLocalDateKey, type DailyInspirationEntry } from "@/lib/daily/daily-date";

export const NITYA_PRERANA_POPUP_DELAY_MS = 12_000;
export const NITYA_PRERANA_POPUP_SESSION_KEY = "rgpt_nitya_prerana_popup_shown";

export interface PopupLessonContent {
  lang: "en" | "te";
  lessonHeading: string;
  kandaDisplayName: string;
  referenceText: string;
  translationText: string;
  wisdomExplanation: string;
  lessonBody: string;
  teluguUnavailable: boolean;
  unavailableMessage: string;
}

/**
 * Resolves the popup's displayed lesson content from the existing verified
 * DailyInspirationEntry without modifying or fabricating any lesson data.
 */
export function resolvePopupLessonContent(
  entry: DailyInspirationEntry | null,
  popupLang: "en" | "te"
): PopupLessonContent {
  const isTe = popupLang === "te";
  const lessonHeading = translateKey(popupLang, "daily.todayLessonHeading");

  if (!entry) {
    return {
      lang: popupLang,
      lessonHeading,
      kandaDisplayName: "",
      referenceText: "",
      translationText: "",
      wisdomExplanation: "",
      lessonBody: "",
      teluguUnavailable: false,
      unavailableMessage: "",
    };
  }

  const kandaDisplayName = isTe
    ? translateKey("te", `kanda.${entry.kandaNumber}.name` as TranslationKey)
    : entry.kandaName;
  const referenceText = isTe
    ? `${kandaDisplayName} · సర్గ ${entry.sargaNumber}.${entry.shlokaNumber}`
    : `${entry.kandaName} · ${entry.sargaNumber}.${entry.shlokaNumber}`;

  const translationText = isTe
    ? entry.teluguAvailable && entry.teluguTranslation
      ? entry.teluguTranslation
      : ""
    : entry.englishAvailable && entry.englishTranslation
      ? entry.englishTranslation
      : "";

  const rawWisdom = isTe
    ? entry.teluguGuidance?.dailyWisdom || ""
    : entry.dailyWisdom || "";
  const lessonBody = isTe
    ? entry.teluguGuidance?.practicalApplication ||
      entry.teluguGuidance?.dailyWisdom ||
      entry.teluguTranslation ||
      ""
    : entry.practicalApplication || entry.dailyWisdom || "";

  const wisdomExplanation =
    rawWisdom && rawWisdom.trim() !== lessonBody.trim() ? rawWisdom : "";

  const hasAnyTelugu = Boolean(
    (entry.teluguAvailable && entry.teluguTranslation) ||
      entry.teluguGuidance?.practicalApplication ||
      entry.teluguGuidance?.dailyWisdom
  );
  const teluguUnavailable = isTe && !hasAnyTelugu;
  const unavailableMessage = teluguUnavailable
    ? translateKey("te", "daily.translationUnavailable")
    : "";

  return {
    lang: popupLang,
    lessonHeading,
    kandaDisplayName,
    referenceText,
    translationText,
    wisdomExplanation,
    lessonBody,
    teluguUnavailable,
    unavailableMessage,
  };
}

export interface NityaPreranaPopupProps {
  delayMs?: number;
}

export const NityaPreranaPopup: React.FC<NityaPreranaPopupProps> = ({
  delayMs = NITYA_PRERANA_POPUP_DELAY_MS,
}) => {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [entry, setEntry] = useState<DailyInspirationEntry | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [popupLang, setPopupLang] = useState<"en" | "te">("en");
  const triggeredInMemoryRef = useRef(false);

  const markShownInSession = useCallback(() => {
    triggeredInMemoryRef.current = true;
    try {
      window.sessionStorage.setItem(NITYA_PRERANA_POPUP_SESSION_KEY, "1");
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }, []);

  const hasShownInSession = useCallback((): boolean => {
    if (triggeredInMemoryRef.current) return true;
    try {
      return window.sessionStorage.getItem(NITYA_PRERANA_POPUP_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  }, []);

  const handleClose = useCallback(() => {
    markShownInSession();
    setIsOpen(false);
  }, [markShownInSession]);

  useEffect(() => {
    if (hasShownInSession()) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled || hasShownInSession()) return;

      markShownInSession();
      setIsOpen(true);
      setLoading(true);
      setError(false);
      setPopupLang("en");

      try {
        const dateKey = toLocalDateKey(new Date());
        const res = await fetch(`/api/daily-inspiration?date=${encodeURIComponent(dateKey)}`);
        if (!res.ok) throw new Error("Failed to load daily inspiration");
        const data = await res.json();
        if (!cancelled && data?.success && data?.entry) {
          setEntry(data.entry as DailyInspirationEntry);
        } else if (!cancelled) {
          setError(true);
        }
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [delayMs, hasShownInSession, markShownInSession]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, handleClose]);

  if (!isOpen) return null;

  const content = resolvePopupLessonContent(entry, popupLang);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="nitya-prerana-popup-title"
      data-testid="nitya-prerana-popup"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-maroon-950/45 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#FFFDF7] dark:bg-[#1E1613] border border-[#B89550]/60 shadow-2xl text-maroon-950 dark:text-[#F5EFE4]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 bg-gradient-to-r from-[#FAF5E9] via-[#FFFDF7] to-[#FAF5E9] dark:from-[#261B17] dark:via-[#1E1613] dark:to-[#261B17] border-b border-[#B89550]/30">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full bg-[#FFFDF7] border border-[#B89550]/60 p-0.5 flex items-center justify-center shadow-xs overflow-hidden shrink-0">
              <img
                src="/images/bala-rama-logo.jpg"
                alt="Srimad Valmiki Ramayanam"
                className="w-full h-full object-contain rounded-full"
              />
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-cinzel font-bold tracking-widest uppercase text-[#8C6A18] dark:text-[#E5C55D]">
                <Sun className="w-3.5 h-3.5" />
                <span>{entry?.displayDate || t("daily.wisdomBadge")}</span>
              </div>
              <h2
                id="nitya-prerana-popup-title"
                className="font-cinzel text-base sm:text-lg font-bold text-maroon-900 dark:text-[#F5EFE4] leading-snug"
              >
                {t("daily.title")}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label={t("popup.close")}
            data-testid="nitya-prerana-popup-close"
            className="p-2 rounded-full text-maroon-800/75 dark:text-[#D7CBB8] hover:text-maroon-950 hover:bg-[#FAF5E9] dark:hover:bg-[#261B17] border border-transparent hover:border-[#B89550]/40 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 sm:px-6 py-5 space-y-4">
          {loading ? (
            <div className="py-8 text-center space-y-2">
              <Sparkles className="w-6 h-6 text-[#B89550] mx-auto animate-pulse" />
              <p className="font-serif text-sm text-maroon-800/80 dark:text-[#D7CBB8]">
                {t("daily.loading")}
              </p>
            </div>
          ) : error || !entry ? (
            <div className="py-4 text-center space-y-2">
              <p className="font-serif text-sm text-maroon-900/85 dark:text-[#D7CBB8]">
                {t("daily.error")}
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <span className="block font-cinzel text-xs font-bold tracking-wider uppercase text-[#8C6A18] dark:text-[#E5C55D]">
                    {entry.referenceLabel}
                  </span>
                  <span
                    data-testid="nitya-prerana-popup-ref"
                    className="block text-xs font-serif text-maroon-800/80 dark:text-[#D7CBB8]"
                  >
                    {content.referenceText}
                  </span>
                </div>

                {/* On-demand English <-> Telugu Translation Toggle */}
                <button
                  type="button"
                  onClick={() => setPopupLang((prev) => (prev === "en" ? "te" : "en"))}
                  data-testid="nitya-prerana-popup-translate-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF5E9] dark:bg-[#261B17] hover:bg-[#F3E9D2] dark:hover:bg-[#31231E] border border-[#B89550]/60 font-cinzel text-xs font-bold text-[#8C6A18] dark:text-[#E5C55D] transition-colors shrink-0"
                >
                  <Languages className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {popupLang === "en" ? "Translate to Telugu" : "Show English"}
                  </span>
                </button>
              </div>

              {/* Sanskrit Shloka */}
              <div className="rounded-2xl bg-[#FAF5E9]/70 dark:bg-[#261B17] border border-[#B89550]/30 px-4 py-3 text-center">
                <p className="font-sanskrit text-sm sm:text-base text-maroon-950 dark:text-[#F5EFE4] whitespace-pre-line leading-relaxed">
                  {entry.originalSanskrit}
                </p>
              </div>

              {/* Unavailable Telugu Notice (honest fallback) */}
              {content.teluguUnavailable && (
                <div
                  data-testid="nitya-prerana-popup-translation-unavailable"
                  className="rounded-2xl bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/45 px-4 py-3 text-sm font-serif text-maroon-900 dark:text-[#F5EFE4]"
                >
                  {content.unavailableMessage}
                </div>
              )}

              {/* Shloka Translation */}
              {content.translationText && (
                <p
                  data-testid="nitya-prerana-popup-translation"
                  className="font-serif text-sm text-maroon-900/90 dark:text-[#D7CBB8] leading-relaxed"
                >
                  {content.translationText}
                </p>
              )}

              {/* Story / Incident Explanation */}
              {content.wisdomExplanation && (
                <p
                  data-testid="nitya-prerana-popup-wisdom"
                  className="font-serif text-sm text-maroon-800/90 dark:text-[#D7CBB8] leading-relaxed"
                >
                  {content.wisdomExplanation}
                </p>
              )}

              {/* Today's Life Lesson */}
              {content.lessonBody && (
                <div
                  data-testid="nitya-prerana-popup-lesson"
                  className="rounded-2xl bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/45 p-4 space-y-2"
                >
                  <div className="flex items-center gap-2 text-[#8C6A18] dark:text-[#E5C55D]">
                    <Compass className="w-4 h-4 shrink-0" />
                    <h3 className="font-cinzel text-xs font-bold uppercase tracking-widest">
                      {content.lessonHeading}
                    </h3>
                  </div>
                  <p className="font-serif text-sm text-maroon-950 dark:text-[#F5EFE4] leading-relaxed">
                    {content.lessonBody}
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-4 bg-[#FAF5E9]/80 dark:bg-[#261B17] border-t border-[#B89550]/25 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl border border-[#B89550]/45 bg-[#FFFDF7] dark:bg-[#1E1613] text-xs font-serif font-semibold text-maroon-900 dark:text-[#F5EFE4] hover:bg-[#F5EBD6] dark:hover:bg-[#31231E] transition-colors"
          >
            {t("daily.close")}
          </button>
          <Link
            href="/daily"
            onClick={handleClose}
            data-testid="nitya-prerana-popup-open-daily"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C6A18] hover:bg-[#735612] text-white text-xs font-cinzel font-semibold tracking-wide shadow-xs transition-colors"
          >
            <span>{t("daily.openDailyPage")}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
