"use client";

import React, { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { Hero } from "@/components/Hero";
import { QuestionInput, type AskSubmitOptions } from "@/components/QuestionInput";
import { Footer } from "@/components/Footer";
import { useI18n } from "@/lib/i18n/I18nContext";

const AnswerSection = dynamic(
  () => import("@/components/AnswerSection").then((mod) => mod.AnswerSection),
  { ssr: false }
);
const Phase3AnswerView = dynamic(
  () => import("@/components/Phase3AnswerView").then((mod) => mod.Phase3AnswerView),
  { ssr: false }
);
import {
  resolveAvailableUILanguage,
  type SupportedLanguage,
} from "@/lib/i18n/languages";
import { RamayanaAnswer } from "@/lib/validation";
import { Phase3Answer } from "@/lib/phase3/types";

export default function AskRamayanaPage() {
  const [answer, setAnswer] = useState<RamayanaAnswer | null>(null);
  const [phase3Answer, setPhase3Answer] = useState<Phase3Answer | null>(null);
  const [activeQuestion, setActiveQuestion] = useState<string>("");
  const [conversationHistory, setConversationHistory] = useState<Array<{ question: string; responseType: string }>>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { language, languageOption, t } = useI18n();
  const [answerVoiceLang, setAnswerVoiceLang] = useState<SupportedLanguage>(() =>
    resolveAvailableUILanguage(language)
  );

  useEffect(() => {
    setAnswerVoiceLang(resolveAvailableUILanguage(language));
  }, [language]);

  const inputRef = useRef<HTMLInputElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const handledInitialQueryRef = useRef<string | null>(null);
  const [externalQuestion, setExternalQuestion] = useState<string>("");

  const handleAskQuestion = async (
    queryText: string,
    optionsOrFollowUp?: boolean | AskSubmitOptions
  ) => {
    const isFollowUp = optionsOrFollowUp === true;

    setActiveQuestion(queryText);
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: queryText,
          previousPhase3Answer: isFollowUp ? phase3Answer : null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to retrieve an answer from Ramayana GPT.");
      }

      setAnswer(data.answer);
      if (data.phase3Answer) {
        setPhase3Answer(data.phase3Answer);
        setConversationHistory((prev) => [
          ...prev.slice(-4),
          { question: queryText, responseType: data.phase3Answer.responseType },
        ]);
      } else {
        setPhase3Answer(null);
      }

      setTimeout(() => {
        answerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (err) {
      setErrorMessage((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFollowUp = (followUpQuery: string) => {
    handleAskQuestion(followUpQuery, true);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const qParam = (params.get("q") || "").trim();
    if (!qParam || handledInitialQueryRef.current === qParam) return;
    handledInitialQueryRef.current = qParam;
    setExternalQuestion(qParam);
    window.history.replaceState(null, "", "/ask");
    void handleAskQuestion(qParam, { source: "voice" });
  }, []);

  const handleFocusInput = () => {
    inputRef.current?.focus();
    inputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleAskAnother = () => {
    setActiveQuestion("");
    setAnswer(null);
    setPhase3Answer(null);
    setErrorMessage(null);
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#FFFDF7] dark:bg-[#140F0D]">
      <main className="flex-1">
        <div className="bg-gradient-to-b from-[#FAF5E9]/75 via-[#FFFDF7] to-[#FFFDF7] dark:from-[#140F0D] dark:via-[#140F0D] dark:to-[#140F0D] dark:bg-[#140F0D] pb-2">
          <Hero />

          <div ref={inputRef as any}>
            <QuestionInput
              ref={inputRef}
              onAsk={handleAskQuestion}
              isLoading={isLoading}
              externalQuestion={externalQuestion}
            />
          </div>
        </div>

        {isLoading && (
          <div className="max-w-3xl mx-auto px-4 sm:px-6 my-3">
            <div
              role="status"
              data-testid="ask-preparing-status"
              className="px-4 py-2.5 rounded-full bg-cream-100 border border-gold-400/50 text-maroon-900 text-sm font-serif text-center shadow-sm"
            >
              {t("ask.voicePreparing")}
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="max-w-3xl mx-auto px-4 sm:px-6 my-4">
            <div className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-900 text-sm font-serif flex flex-wrap items-center justify-between gap-3">
              <span>{errorMessage}</span>
              <div className="flex items-center gap-2">
                {activeQuestion && (
                  <button
                    type="button"
                    onClick={() => handleAskQuestion(activeQuestion)}
                    data-testid="ask-retry-button"
                    className="px-3 py-1 rounded-full bg-maroon-800 text-cream-50 hover:bg-maroon-700 text-xs font-medium"
                  >
                    {t("ask.submit")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="text-red-700 hover:text-red-900 font-bold ml-1"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>
        )}

        {conversationHistory.length > 0 && (
          <div
            dir={languageOption.dir}
            className="max-w-4xl mx-auto px-4 sm:px-6 mt-4 flex flex-wrap items-center gap-2 text-xs font-serif text-maroon-800"
          >
            <span className="font-bold">{t("ask.recentQuestions")}</span>
            {conversationHistory.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleAskQuestion(item.question)}
                className="px-2.5 py-1 rounded-full bg-cream-100 border border-gold-500/30 hover:bg-gold-500/20 truncate max-w-[240px]"
              >
                {item.question}
              </button>
            ))}
          </div>
        )}

        {phase3Answer ? (
          <div ref={answerRef}>
            <Phase3AnswerView
              phase3={phase3Answer}
              submittedQuestion={activeQuestion}
              answerLanguage={answerVoiceLang}
              onAnswerLanguageChange={(nextLang) => setAnswerVoiceLang(nextLang)}
              onFollowUp={handleFollowUp}
              onAskAnother={handleAskAnother}
              isLoading={isLoading}
            />
          </div>
        ) : (
          answer && (
            <div ref={answerRef}>
              <AnswerSection answer={answer} onAskAnother={handleAskAnother} />
            </div>
          )
        )}
      </main>

      <Footer />
    </div>
  );
}
