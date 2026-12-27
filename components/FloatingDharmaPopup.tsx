"use client";

import React, { useEffect, useRef, useState } from "react";
import { Minus, X, Send, Sparkles, Loader2, Scale, Languages, Info } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import {
  AVAILABLE_UI_LANGUAGES,
  getLanguageOption,
  resolveAvailableUILanguage,
  type SupportedLanguage,
} from "@/lib/i18n/languages";
import type { LocalAnswerTranslationResult } from "@/lib/translation/answerTranslator";
import type { RamayanaAnswer } from "@/lib/validation";
import type { Phase3Answer } from "@/lib/phase3/types";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  userQuestion?: string;
  phase3?: Phase3Answer | null;
  reference?: string;
  sanskrit?: string;
  meaning?: string;
  lesson?: string;
  showTranslation?: boolean;
  targetLang?: SupportedLanguage;
  translationResult?: LocalAnswerTranslationResult | null;
}

function formatAssistantMessage(
  data: { answer?: RamayanaAnswer; phase3Answer?: Phase3Answer | null }
): Omit<ChatMessage, "id" | "role"> {
  const p3 = data.phase3Answer;
  const ans = data.answer;

  if (p3) {
    if (p3.responseType === "FOLLOW_UP" && p3.followUpAnswer?.replyText) {
      return {
        text: p3.followUpAnswer.replyText,
        phase3: p3,
        reference: p3.bestMatch
          ? `${p3.bestMatch.kandaAndSarga} · ${p3.bestMatch.shlokaRef}`
          : undefined,
      };
    }

    const topIncident = p3.relevantIncidents?.[0];
    if (topIncident) {
      const meaning =
        topIncident.englishMeaningStatus === "Available (Verified)"
          ? topIncident.englishMeaning
          : undefined;
      const lesson = p3.finalGuidance?.mostImportantLesson;

      return {
        text:
          topIncident.completeRelevantStory ||
          topIncident.whatActuallyHappened ||
          ans?.sectionB_Story ||
          "",
        phase3: p3,
        reference: `${topIncident.kandaName} · ${topIncident.exactShlokaRef}`,
        sanskrit: topIncident.originalSanskritShloka || undefined,
        meaning,
        lesson: lesson || ans?.sectionF_LifeLesson || undefined,
      };
    }

    if (p3.defaultStoriesFallback?.stories?.length) {
      const storiesText = p3.defaultStoriesFallback.stories
        .map(
          (s) =>
            `${s.kandaName}, Sarga ${s.sargaNumber} · ${s.exactShlokaRef}\n${s.titleEn}\n${s.narrativeEn}\n${s.originalSanskritShloka}\n${s.englishMeaning}\n${s.lifeLessonEn}`
        )
        .join("\n\n");
      const guidance = p3.generalGuidanceFallback?.steps?.length
        ? `\n\n• ${p3.generalGuidanceFallback.steps.join("\n• ")}`
        : "";
      return {
        text: `${storiesText}${guidance}`,
        phase3: p3,
      };
    }

    const fallbackText =
      p3.clarificationQuestion ||
      ans?.sectionB_Story ||
      ans?.story ||
      "";
    if (fallbackText) {
      return { text: fallbackText, phase3: p3 };
    }
  }

  if (ans) {
    const meaning = ans.sectionE_MeaningEnglish || ans.slokaMeaning;
    return {
      text: ans.sectionB_Story || ans.story || "",
      phase3: null,
      reference: ans.sectionH_SourceReference || ans.sources?.join(" · ") || undefined,
      sanskrit: ans.sectionC_SanskritShloka || ans.sloka || undefined,
      meaning: meaning || undefined,
      lesson: ans.sectionF_LifeLesson || ans.lifeLesson || undefined,
    };
  }

  return { text: "Please try asking a specific question about Srimad Valmiki Ramayanam." };
}

export const FloatingDharmaPopup: React.FC = () => {
  const { language, languageOption, t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [lastPhase3, setLastPhase3] = useState<Phase3Answer | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const defaultTranslateLang: SupportedLanguage =
    resolveAvailableUILanguage(language) === "en"
      ? "te"
      : resolveAvailableUILanguage(language);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading, isOpen]);

  const handleMinimize = () => {
    setIsOpen(false);
  };

  const handleClose = () => {
    setIsOpen(false);
    setQuestion("");
    setMessages([]);
    setLastPhase3(null);
    setErrorMessage(null);
  };

  const handleToggleTranslation = async (msgId: string, nextLang?: SupportedLanguage) => {
    const targetMsg = messages.find((m) => m.id === msgId);
    if (!targetMsg) return;
    const langToUse = nextLang ?? targetMsg.targetLang ?? defaultTranslateLang;
    const shouldShow = nextLang ? true : !targetMsg.showTranslation;

    if (!shouldShow) {
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, showTranslation: false } : m))
      );
      return;
    }

    let translationResult: LocalAnswerTranslationResult | null = null;
    if (targetMsg.phase3) {
      const { resolveLocalAnswerTranslation } = await import(
        "@/lib/translation/answerTranslator"
      );
      translationResult = resolveLocalAnswerTranslation(
        targetMsg.phase3,
        langToUse,
        targetMsg.userQuestion || ""
      );
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              showTranslation: true,
              targetLang: langToUse,
              translationResult,
            }
          : m
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setQuestion("");
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          previousPhase3Answer: lastPhase3,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to retrieve an answer from Ramayana GPT.");
      }

      if (data.phase3Answer) {
        setLastPhase3(data.phase3Answer);
      }

      const formatted = formatAssistantMessage(data);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          userQuestion: trimmed,
          showTranslation: false,
          ...formatted,
        },
      ]);
    } catch (err) {
      setErrorMessage((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Launcher (Bottom-Right Corner, Animated Golden Flame Ring + Header Scale Icon) */}
      {!isOpen && (
        <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 dharma-launcher-enter pb-[env(safe-area-inset-bottom)]">
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label={t("popup.dharmaTitle")}
            title={t("popup.dharmaTitle")}
            data-testid="floating-dharma-launcher"
            className="group relative w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B89550]"
          >
            {/* Soft Illuminated Golden/Saffron Aura */}
            <span
              aria-hidden="true"
              className="dharma-flame-glow absolute inset-0 rounded-full bg-gradient-to-tr from-amber-400/50 via-[#E5C55D]/45 to-amber-200/35 blur-md group-hover:opacity-100 transition-opacity"
            />

            {/* Continuously Rotating Golden Flame Ring + Orbiting Ember Particles */}
            <span
              aria-hidden="true"
              className="dharma-flame-ring absolute inset-0.5 rounded-full p-[3px] shadow-[0_0_18px_rgba(212,175,55,0.45)] group-hover:shadow-[0_0_24px_rgba(245,158,11,0.65)] transition-shadow"
            >
              <span className="dharma-spark absolute -top-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(245,158,11,0.9)]" />
              <span
                className="dharma-spark absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-[#E5C55D] shadow-[0_0_6px_rgba(229,197,93,0.9)]"
                style={{ animationDelay: "0.9s" }}
              />
              <span
                className="dharma-spark absolute top-1/2 -left-0.5 -translate-y-1/2 w-1 h-1 rounded-full bg-amber-200 shadow-[0_0_5px_rgba(251,191,36,0.9)]"
                style={{ animationDelay: "1.7s" }}
              />
            </span>

            {/* Central Cream/Ivory Emblem with Preserved Scale Symbol */}
            <span className="relative z-10 w-10 h-10 sm:w-[52px] sm:h-[52px] rounded-full bg-[#FFFDF7] group-hover:bg-[#FAF5E9] border border-[#B89550]/85 shadow-md group-hover:scale-105 active:scale-95 transition-all duration-200 flex items-center justify-center">
              <Scale className="w-5 h-5 sm:w-6 sm:h-6 text-[#8C6A18] dark:text-[#E5C55D]" />
            </span>
          </button>
        </div>
      )}

      {/* Compact Right-Side Chat Popup */}
      <div
        role="dialog"
        aria-modal="false"
        aria-label="Ramayana Dharma Samadhana"
        data-testid="floating-dharma-popup"
        className={`fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-50 w-[calc(100vw-1.5rem)] sm:w-[390px] max-h-[85dvh] flex flex-col rounded-2xl bg-[#FFFDF7] border border-[#B89550]/65 shadow-2xl overflow-hidden transition-all duration-200 origin-bottom-right ${
          isOpen
            ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
            : "opacity-0 scale-95 translate-y-3 pointer-events-none"
        }`}
        aria-hidden={!isOpen}
      >
        {/* Popup Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-[#FAF5E9] via-[#FFFDF7] to-[#FAF5E9] border-b border-[#B89550]/35 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 p-0.5 rounded-full bg-[#FFFDF7] border border-[#B89550]/60 overflow-hidden shrink-0">
              <img
                src="/images/bala-rama-logo.jpg"
                alt="Ramayana GPT"
                className="w-full h-full object-contain rounded-full"
              />
            </div>
            <div className="min-w-0">
              <h2 className="font-cinzel text-xs sm:text-sm font-bold text-maroon-900 truncate">
                {t("popup.dharmaTitle")}
              </h2>
              <p className="font-serif text-[10px] text-[#8C6A18] truncate">
                {t("nav.sourceTitle")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleMinimize}
              aria-label={t("popup.minimize")}
              title={t("popup.minimize")}
              data-testid="floating-dharma-minimize"
              className="p-1.5 rounded-lg text-maroon-800/75 hover:text-maroon-950 hover:bg-[#FAF5E9] transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label={t("popup.close")}
              title={t("popup.close")}
              data-testid="floating-dharma-close"
              className="p-1.5 rounded-lg text-maroon-800/75 hover:text-maroon-950 hover:bg-[#FAF5E9] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Chat Messages Area */}
        <div
          dir={languageOption.dir}
          className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3 bg-[#FFFDF7] min-h-[220px]"
        >
          {messages.length === 0 ? (
            <div className="rounded-xl bg-[#FAF5E9]/85 border border-[#B89550]/35 p-3.5 space-y-1.5 text-center">
              <Sparkles className="w-5 h-5 text-[#B89550] mx-auto" />
              <p className="font-cinzel text-xs font-bold text-maroon-900">
                {t("ask.askTitle")}
              </p>
              <p className="font-serif text-xs text-maroon-900/80 leading-relaxed">
                {t("ask.subtitle")}
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const activeLang = msg.targetLang ?? defaultTranslateLang;
              const activeLangOpt = getLanguageOption(activeLang);
              const tr = msg.translationResult;
              const trIncident = tr?.incidents?.[0];
              const trLesson =
                activeLang === "te"
                  ? tr?.finalGuidance?.teluguSummary || tr?.finalGuidance?.mostImportantLesson
                  : tr?.finalGuidance?.mostImportantLesson;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  {msg.role === "user" ? (
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#8C6A18] text-white px-3.5 py-2 font-serif text-xs sm:text-sm leading-relaxed shadow-xs">
                      {msg.text}
                    </div>
                  ) : (
                    <div className="w-full rounded-2xl rounded-bl-sm bg-[#FAF5E9]/90 border border-[#B89550]/40 p-3.5 space-y-2 text-maroon-950 shadow-xs">
                      {msg.reference && (
                        <p className="font-cinzel text-[10px] font-bold uppercase tracking-wider text-[#8C6A18]">
                          {msg.reference}
                        </p>
                      )}
                      {msg.text && (
                        <p className="font-serif text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                          {msg.text}
                        </p>
                      )}
                      {msg.sanskrit && (
                        <p className="font-sanskrit text-xs sm:text-sm text-maroon-900 bg-[#FFFDF7] border border-[#B89550]/25 rounded-xl px-3 py-2 whitespace-pre-line">
                          {msg.sanskrit}
                        </p>
                      )}
                      {msg.meaning && (
                        <p className="font-serif text-xs text-maroon-900/90 leading-relaxed">
                          {msg.meaning}
                        </p>
                      )}
                      {msg.lesson && (
                        <p className="font-serif text-xs italic text-[#8C6A18] border-t border-[#B89550]/20 pt-1.5">
                          {msg.lesson}
                        </p>
                      )}

                      {/* On-Demand Translate Controls (shown only after answer appears) */}
                      <div className="pt-2 border-t border-[#B89550]/25 flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleTranslation(msg.id)}
                          data-testid="floating-dharma-translate-btn"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFFDF7] hover:bg-[#F3E9D2] border border-[#B89550]/50 text-[11px] font-serif font-semibold text-maroon-900 transition-colors"
                        >
                          <Languages className="w-3.5 h-3.5 text-[#8C6A18]" />
                          <span>{msg.showTranslation ? t("popup.hideTranslation") : t("popup.translate")}</span>
                        </button>

                        {msg.showTranslation && (
                          <select
                            aria-label="Translation language"
                            data-testid="floating-dharma-translate-lang"
                            value={activeLang}
                            onChange={(e) =>
                              handleToggleTranslation(msg.id, e.target.value as SupportedLanguage)
                            }
                            className="px-2 py-1 rounded-lg bg-[#FFFDF7] border border-[#B89550]/45 text-[11px] font-serif text-maroon-950 focus:outline-none"
                          >
                            {AVAILABLE_UI_LANGUAGES.map((opt) => (
                              <option key={opt.code} value={opt.code}>
                                {opt.nativeName}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      {/* Translated Content Panel (shown only after clicking Translate) */}
                      {msg.showTranslation && (
                        <div
                          dir={activeLangOpt.dir}
                          data-testid="floating-dharma-translated-panel"
                          className="mt-2 rounded-xl bg-[#FFFDF7] border border-[#B89550]/40 p-3 space-y-1.5"
                        >
                          <p className="font-cinzel text-[10px] font-bold uppercase tracking-wider text-[#8C6A18]">
                            {activeLangOpt.nativeName} ({activeLangOpt.englishName})
                          </p>

                          {msg.phase3?.defaultStoriesFallback?.stories?.length && activeLang === "te" ? (
                            <div className="space-y-3 font-serif text-xs text-maroon-950 leading-relaxed">
                              {msg.phase3.defaultStoriesFallback.stories.map((s) => (
                                <div key={s.incidentId} className="space-y-1 border-t border-[#B89550]/20 pt-2 first:border-t-0 first:pt-0">
                                  <p className="font-cinzel text-[10px] font-bold uppercase tracking-wider text-[#8C6A18]">
                                    {s.kandaName} · Sarga {s.sargaNumber} · {s.exactShlokaRef}
                                  </p>
                                  <p className="font-bold text-maroon-900">{s.titleTe}</p>
                                  <p className="whitespace-pre-line">{s.narrativeTe}</p>
                                  {s.originalSanskritShloka && (
                                    <p className="font-sanskrit text-xs text-maroon-900 bg-[#FAF5E9]/70 rounded-lg px-2.5 py-1.5 whitespace-pre-line">
                                      {s.originalSanskritShloka}
                                    </p>
                                  )}
                                  {s.teluguMeaning && (
                                    <p className="text-maroon-900/90">{s.teluguMeaning}</p>
                                  )}
                                  <p className="italic text-[#8C6A18]">{s.lifeLessonTe}</p>
                                </div>
                              ))}
                            </div>
                          ) : !tr ? (
                            <p className="flex items-start gap-1.5 font-serif text-xs text-amber-900">
                              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                              <span>
                                {t("answer.localTranslationUnavailable", {
                                  lang: activeLangOpt.nativeName,
                                })}
                              </span>
                            </p>
                          ) : (
                            <>
                              {!tr.isFullyTranslatedLocally && (
                                <p className="flex items-start gap-1.5 font-serif text-[11px] text-amber-900 bg-amber-50/80 rounded-lg px-2 py-1.5 border border-amber-200">
                                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                                  <span>
                                    {t("answer.localTranslationUnavailable", {
                                      lang: activeLangOpt.nativeName,
                                    })}
                                  </span>
                                </p>
                              )}

                              {trIncident?.completeRelevantStory && (
                                <p className="font-serif text-xs text-maroon-950 leading-relaxed whitespace-pre-line">
                                  {trIncident.completeRelevantStory}
                                </p>
                              )}

                              {trIncident?.shlokaMeaning && (
                                <p className="font-serif text-xs text-maroon-900/90 leading-relaxed">
                                  {trIncident.shlokaMeaning}
                                </p>
                              )}

                              {trLesson && (
                                <p className="font-serif text-xs italic text-[#8C6A18] border-t border-[#B89550]/20 pt-1">
                                  {trLesson}
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {isLoading && (
            <div className="flex items-center gap-2 text-xs font-serif text-[#8C6A18] px-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{t("ask.voicePreparing")}</span>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-serif text-red-900">
              {errorMessage}
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Compact Question Input Footer */}
        <form
          onSubmit={handleSubmit}
          className="p-2.5 bg-[#FAF5E9]/90 border-t border-[#B89550]/30 flex items-center gap-2 shrink-0"
        >
          <input
            ref={inputRef}
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t("ask.placeholder")}
            disabled={isLoading}
            data-testid="floating-dharma-input"
            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#B89550]/45 text-xs sm:text-sm font-serif text-maroon-950 placeholder:text-maroon-800/50 focus:outline-none focus:border-[#8C6A18]"
          />
          <button
            type="submit"
            disabled={!question.trim() || isLoading}
            aria-label={t("ask.submit")}
            data-testid="floating-dharma-submit"
            className="h-9 px-3 rounded-xl bg-[#8C6A18] hover:bg-[#735612] text-white inline-flex items-center justify-center disabled:opacity-45 transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </>
  );
};
