"use client";

import React, { useRef, useState, useEffect } from "react";
import {
  Shield,
  Flame,
  Sparkles,
  HeartCrack,
  Users,
  Crown,
  Award,
  Scale,
  CloudRain,
  Hourglass,
  Compass,
  HeartHandshake,
  Eye,
  Target,
  Handshake,
  GitBranch,
  Feather,
  MessageCircle,
  Sword,
  CheckCircle2,
  Lock,
  Sliders,
  Sun,
  Briefcase,
  Gavel,
  Heart,
  BookmarkCheck,
  Brain,
  Star,
  Sunrise,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { LIFE_TOPICS, type LifeTopicItem } from "@/lib/topics/life-topics";
import { Phase3AnswerView } from "@/components/Phase3AnswerView";
import { AnswerSection } from "@/components/AnswerSection";
import { Footer } from "@/components/Footer";
import { useI18n } from "@/lib/i18n/I18nContext";
import { resolveAvailableUILanguage, type SupportedLanguage } from "@/lib/i18n/languages";
import type { RamayanaAnswer } from "@/lib/validation";
import type { Phase3Answer } from "@/lib/phase3/types";

const ICON_MAP: Record<LifeTopicItem["iconName"], React.ComponentType<{ className?: string }>> = {
  shield: Shield,
  flame: Flame,
  sparkles: Sparkles,
  "heart-crack": HeartCrack,
  users: Users,
  crown: Crown,
  award: Award,
  scale: Scale,
  "cloud-rain": CloudRain,
  hourglass: Hourglass,
  compass: Compass,
  "heart-handshake": HeartHandshake,
  eye: Eye,
  target: Target,
  handshake: Handshake,
  "git-branch": GitBranch,
  feather: Feather,
  "message-circle": MessageCircle,
  sword: Sword,
  "check-circle": CheckCircle2,
  lock: Lock,
  sliders: Sliders,
  sun: Sun,
  briefcase: Briefcase,
  gavel: Gavel,
  heart: Heart,
  "bookmark-check": BookmarkCheck,
  brain: Brain,
  star: Star,
  sunrise: Sunrise,
};

export const TopicsClient: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { language, t } = useI18n();
  const [answerLang, setAnswerLang] = useState<SupportedLanguage>(() =>
    resolveAvailableUILanguage(language)
  );
  const [selectedTopic, setSelectedTopic] = useState<LifeTopicItem | null>(null);
  const [activeQuestion, setActiveQuestion] = useState<string>("");
  const [answer, setAnswer] = useState<RamayanaAnswer | null>(null);
  const [phase3Answer, setPhase3Answer] = useState<Phase3Answer | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const answerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAnswerLang(resolveAvailableUILanguage(language));
  }, [language]);

  const queryDharmaEngine = async (questionText: string, isFollowUp = false) => {
    setActiveQuestion(questionText);
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: questionText,
          previousPhase3Answer: isFollowUp ? phase3Answer : null,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to retrieve an answer from Ramayana Dharma Samadhana.");
      }
      setAnswer(data.answer ?? null);
      setPhase3Answer(data.phase3Answer ?? null);
      setTimeout(() => {
        answerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (err) {
      setErrorMessage((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectTopic = (topic: LifeTopicItem) => {
    setSelectedTopic(topic);
    queryDharmaEngine(topic.question, false);
  };

  const handleReset = () => {
    setSelectedTopic(null);
    setActiveQuestion("");
    setAnswer(null);
    setPhase3Answer(null);
    setErrorMessage(null);
  };

  const content = (
    <div className={embedded ? "space-y-8" : "flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8"}>
        {/* Page Header */}
        <header className="text-center space-y-3">
          <h1 className="font-cinzel text-2xl sm:text-4xl font-bold text-maroon-900 tracking-wide">
            {t("topics.title")}
          </h1>
          <p className="max-w-2xl mx-auto font-serif text-sm sm:text-base text-maroon-800/90 leading-relaxed">
            {t("topics.subtitle")}
          </p>
        </header>

        {/* 30 Principles Grid */}
        <section aria-label="Life Principles Grid">
          <div
            data-testid="topics-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5"
          >
            {LIFE_TOPICS.map((topic) => {
              const Icon = ICON_MAP[topic.iconName];
              const isSelected = selectedTopic?.code === topic.code;
              return (
                <button
                  key={topic.code}
                  type="button"
                  data-testid={`topic-card-${topic.code}`}
                  disabled={isLoading}
                  onClick={() => handleSelectTopic(topic)}
                  className={`group text-left rounded-2xl p-4 sm:p-5 border transition-all flex items-start gap-3.5 shadow-xs ${
                    isSelected
                      ? "bg-[#FAF5E9] border-[#B89550] ring-2 ring-[#B89550]/30"
                      : "bg-[#FFFDF7] border-[#B89550]/40 hover:bg-[#FAF5E9]/85 hover:border-[#B89550]"
                  } disabled:opacity-70`}
                >
                  <div className="w-10 h-10 rounded-xl bg-[#FAF5E9] border border-[#B89550]/45 flex items-center justify-center shrink-0 text-[#8C6A18] group-hover:bg-[#F3E9D2] transition-colors">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0 flex items-center justify-between gap-2.5 self-center">
                    <h2 className="font-serif text-sm sm:text-base font-semibold text-maroon-900 leading-snug">
                      {t(`topic.${topic.number}` as import("@/lib/i18n/translations").TranslationKey)}
                    </h2>
                    <ArrowRight className="w-3.5 h-3.5 text-[#B89550] opacity-70 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Loading / Error / Dharma Samadhana Answer Section */}
        {isLoading && (
          <div
            role="status"
            data-testid="topics-loading"
            className="max-w-3xl mx-auto rounded-2xl bg-[#FFFDF7] border border-[#B89550]/45 px-5 py-4 flex items-center justify-center gap-3 text-sm font-serif text-maroon-900 shadow-xs"
          >
            <Loader2 className="w-4 h-4 animate-spin text-[#B89550]" />
            <span>
              Consulting Ramayana Dharma Samadhana for{" "}
              <strong>{selectedTopic?.title}</strong>...
            </span>
          </div>
        )}

        {errorMessage && (
          <div className="max-w-3xl mx-auto rounded-2xl bg-red-50 border border-red-300 p-4 text-sm font-serif text-red-900 flex items-center justify-between gap-3">
            <span>{errorMessage}</span>
            {selectedTopic && (
              <button
                type="button"
                onClick={() => handleSelectTopic(selectedTopic)}
                className="px-3 py-1 rounded-full bg-maroon-800 text-cream-50 text-xs font-medium"
              >
                {t("ask.submit")}
              </button>
            )}
          </div>
        )}

        {(phase3Answer || answer) && (
          <section ref={answerRef} data-testid="topics-answer-section" className="pt-2 space-y-4">
            {selectedTopic && (
              <div className="max-w-4xl mx-auto rounded-2xl bg-[#FAF5E9] border border-[#B89550]/45 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-cinzel font-bold uppercase tracking-widest text-[#8C6A18]">
                    Topic {selectedTopic.code} · {selectedTopic.title}
                  </p>
                  <p className="font-serif text-sm text-maroon-900 mt-0.5">
                    {activeQuestion}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#B89550]/45 text-xs font-cinzel font-semibold text-maroon-900 hover:bg-[#F3E9D2]"
                >
                  Clear Selection
                </button>
              </div>
            )}

            {phase3Answer ? (
              <Phase3AnswerView
                phase3={phase3Answer}
                submittedQuestion={activeQuestion}
                answerLanguage={answerLang}
                onAnswerLanguageChange={(nextLang) => setAnswerLang(nextLang)}
                onFollowUp={(q) => queryDharmaEngine(q, true)}
                onAskAnother={handleReset}
                isLoading={isLoading}
              />
            ) : (
              answer && <AnswerSection answer={answer} onAskAnother={handleReset} />
            )}
          </section>
        )}
    </div>
  );

  if (embedded) return content;

  return (
    <div className="flex-1 flex flex-col">
      <main className="flex-1 flex flex-col">{content}</main>
      <Footer />
    </div>
  );
};
