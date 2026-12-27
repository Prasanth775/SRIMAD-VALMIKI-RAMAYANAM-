"use client";

import React, { useState, useEffect, forwardRef } from "react";
import dynamic from "next/dynamic";
import { ArrowRight, Loader2, Mic } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";

const VoiceAssistantModal = dynamic(
  () => import("./VoiceAssistantModal").then((mod) => mod.VoiceAssistantModal),
  { ssr: false }
);

export interface AskSubmitOptions {
  source?: "voice" | "text";
}

interface QuestionInputProps {
  onAsk: (question: string, options?: AskSubmitOptions) => void;
  isLoading?: boolean;
  externalQuestion?: string;
}

export const QuestionInput = forwardRef<HTMLInputElement, QuestionInputProps>(
  ({ onAsk, isLoading, externalQuestion }, ref) => {
    const [question, setQuestion] = useState(externalQuestion || "");
    const [voiceModalOpen, setVoiceModalOpen] = useState(false);
    const { languageOption, t } = useI18n();

    useEffect(() => {
      if (typeof externalQuestion === "string" && externalQuestion.trim().length > 0) {
        setQuestion(externalQuestion);
      }
    }, [externalQuestion]);

    const submitQuestion = (rawText: string, source: "text" | "voice") => {
      const textToSubmit = rawText.trim();
      if (!textToSubmit || isLoading) return;
      onAsk(textToSubmit, { source });
    };

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      submitQuestion(question, "text");
    };

    return (
      <div
        dir={languageOption.dir}
        className="w-full max-w-4xl mx-auto px-4 sm:px-6 mt-3 mb-6 sm:mt-4 sm:mb-8"
      >
        <div className="relative group/gateway">
          {/* Subtle Ambient Golden Aura */}
          <div
            aria-hidden="true"
            className="question-gateway-glow pointer-events-none absolute -inset-1 rounded-full bg-gradient-to-r from-[#B89550]/15 via-[#E5C55D]/25 to-[#B89550]/15 dark:from-[#B89550]/10 dark:via-[#E5C55D]/20 dark:to-[#B89550]/10 blur-md transition-opacity duration-300 group-focus-within/gateway:opacity-100"
          />

          {/* Subtle Border Shimmer Wrapper */}
          <div className="question-gateway-shimmer relative rounded-full p-[1px]">
            <form
              onSubmit={handleSubmit}
              data-testid="question-input-form"
              className="relative flex items-center gap-2 sm:gap-2.5 bg-[#FFFDF7] dark:bg-[#1E1613] rounded-full border border-[#B89550]/65 dark:border-[#B89550]/55 shadow-[0_10px_32px_-12px_rgba(140,106,24,0.28)] hover:border-[#B89550] focus-within:-translate-y-0.5 focus-within:border-[#B89550] dark:focus-within:border-[#E5C55D] focus-within:ring-4 focus-within:ring-[#B89550]/20 dark:focus-within:ring-[#E5C55D]/20 focus-within:shadow-[0_14px_36px_-10px_rgba(184,149,80,0.38)] transition-all duration-300 p-2 sm:p-2.5"
            >
              {/* Devotional Om Emblem & Hairline Divider */}
              <div className="pl-2.5 sm:pl-3.5 flex items-center gap-2.5 shrink-0">
                <span
                  aria-hidden="true"
                  className="question-om-pulse font-serif text-lg sm:text-xl leading-none text-[#B89550] dark:text-[#E5C55D] select-none"
                >
                  ॐ
                </span>
                <span
                  aria-hidden="true"
                  className="h-5 w-px bg-[#B89550]/35 dark:bg-[#E5C55D]/30"
                />
              </div>

              {/* Editable Question Input */}
              <input
                ref={ref}
                type="text"
                dir={languageOption.dir}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={t("ask.placeholder")}
                disabled={isLoading}
                maxLength={500}
                aria-label={t("ask.placeholder")}
                className="w-full min-w-0 bg-transparent px-1 sm:px-2 py-2 text-sm sm:text-base lg:text-lg text-maroon-950 dark:text-[#F5EFE4] placeholder:text-maroon-800/55 dark:placeholder:text-[#D7CBB8]/65 focus:outline-none disabled:opacity-50 font-serif"
              />

              {/* Unified Ramayana Voice Assistant Trigger */}
              <button
                type="button"
                onClick={() => setVoiceModalOpen(true)}
                disabled={isLoading}
                data-testid="ask-mic-button"
                aria-label={t("voiceModal.title")}
                title={`${t("voiceModal.title")} (${languageOption.nativeName})`}
                className="flex-shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/55 text-[#8C6A18] dark:text-[#E5C55D] hover:bg-[#F3E9D2] dark:hover:bg-[#31231E] hover:border-[#B89550] hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B89550] flex items-center justify-center transition-all duration-200 disabled:opacity-40"
              >
                <Mic className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              {/* Golden Devotional Send Button */}
              <button
                type="submit"
                disabled={!question.trim() || isLoading}
                data-testid="ask-submit-button"
                aria-label={t("ask.submit")}
                className="group/send flex-shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-gradient-to-br from-[#D4AF37] via-[#B89550] to-[#8C6A18] hover:from-[#E5C55D] hover:via-[#C6A253] hover:to-[#9F7E3D] text-[#FFFDF7] flex items-center justify-center shadow-md hover:-translate-y-0.5 hover:shadow-[0_8px_20px_-4px_rgba(184,149,80,0.55)] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C55D] disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:shadow-md disabled:cursor-not-allowed transition-all duration-200"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin text-[#FFFDF7]" />
                ) : (
                  <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-[#FFFDF7] group-hover/send:translate-x-0.5 transition-transform duration-200" />
                )}
              </button>
            </form>
          </div>
        </div>

        <VoiceAssistantModal
          open={voiceModalOpen}
          onClose={() => setVoiceModalOpen(false)}
          onSubmitQuestion={(recognizedQuestion) => {
            setQuestion(recognizedQuestion);
            submitQuestion(recognizedQuestion, "voice");
          }}
        />
      </div>
    );
  }
);

QuestionInput.displayName = "QuestionInput";
