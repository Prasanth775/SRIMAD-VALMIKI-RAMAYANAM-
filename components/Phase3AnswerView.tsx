"use client";

import React, { useState, useEffect, useMemo } from "react";
import { SanskritThreeScriptDisplay } from "@/components/SanskritThreeScriptDisplay";
import { Phase3Answer, Phase3IncidentCard } from "@/lib/phase3/types";
import { useI18n } from "@/lib/i18n/I18nContext";
import {
  AVAILABLE_UI_LANGUAGES,
  SupportedLanguage,
  getLanguageOption,
  resolveAvailableUILanguage,
} from "@/lib/i18n/languages";
import type {
  LocalAnswerTranslationResult,
  resolveLocalAnswerTranslation as ResolveFn,
} from "@/lib/translation/answerTranslator";
import {
  BookOpen,
  HelpCircle,
  HeartHandshake,
  Info,
  Languages,
  Scroll,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

interface Phase3AnswerViewProps {
  phase3: Phase3Answer;
  submittedQuestion?: string;
  answerLanguage?: SupportedLanguage;
  onAnswerLanguageChange?: (lang: SupportedLanguage) => void;
  onFollowUp?: (followUpQuery: string) => void;
  onAskAnother?: () => void;
  isLoading?: boolean;
}

export const Phase3AnswerView: React.FC<Phase3AnswerViewProps> = ({
  phase3,
  submittedQuestion,
  answerLanguage,
  onAnswerLanguageChange,
}) => {
  const { language: globalLanguage, t } = useI18n();

  // Independent answer-level language selector, initialized from global language
  const [internalAnswerLang, setInternalAnswerLang] =
    useState<SupportedLanguage>(() => resolveAvailableUILanguage(globalLanguage));

  const answerLang = resolveAvailableUILanguage(answerLanguage ?? internalAnswerLang);
  const handleAnswerLangChange = (nextLang: SupportedLanguage) => {
    const resolved = resolveAvailableUILanguage(nextLang);
    setInternalAnswerLang(resolved);
    onAnswerLanguageChange?.(resolved);
  };

  const originalQuestion = (submittedQuestion || phase3.yourQuestion || "").trim();

  // Sync internal answerLang when global language changes
  useEffect(() => {
    setInternalAnswerLang(resolveAvailableUILanguage(globalLanguage));
  }, [globalLanguage]);

  const effectivePhase3 = useMemo<Phase3Answer>(() => {
    if (
      (phase3.responseType === "NO_MATCH" || phase3.relevantIncidents.length === 0) &&
      phase3.defaultStoriesFallback?.stories?.length
    ) {
      const stories = phase3.defaultStoriesFallback.stories;
      const mappedIncidents: Phase3IncidentCard[] = stories.map((story) => ({
        rank: story.rank,
        incidentId: story.incidentId,
        incidentTitle: story.titleEn,
        kandaName: story.kandaName,
        sargaNumber: story.sargaNumber,
        exactShlokaRef: story.exactShlokaRef,
        relevanceClassification: "THEMATIC_MATCH" as Phase3IncidentCard["relevanceClassification"],
        contextualScore: 1,
        verificationStatus: "Verified against local corpus" as Phase3IncidentCard["verificationStatus"],
        whatActuallyHappened: story.narrativeEn,
        completeRelevantStory: story.narrativeEn,
        charactersInvolved: [],
        backgroundContext: "",
        importantActionsAndDecisions: [],
        consequencesAndOutcome: "",
        originalSanskritShloka: story.originalSanskritShloka,
        englishMeaning: story.englishMeaning,
        englishMeaningStatus: story.englishMeaning
          ? "Available (Verified)"
          : "Unavailable in local source",
        teluguMeaning: story.teluguMeaning,
        teluguMeaningStatus: story.teluguMeaning
          ? "Available (Verified)"
          : "Unavailable in local source",
        scripturalPrinciple: story.lifeLessonEn,
        connectionToUserSituation: "",
        practicalLifeLesson: story.lifeLessonEn,
        practicalSolutionGuidance: {
          scripturalPrinciple: story.lifeLessonEn,
          modernPracticalSteps: [],
          limitationNote: "",
        },
        modernPracticalSteps: [],
        limitationsOfComparison: [],
      }));

      return {
        ...phase3,
        responseType: "GUIDANCE",
        relevantIncidents: mappedIncidents,
        finalGuidance: phase3.generalGuidanceFallback
          ? {
              scripturalBasis: stories[0]?.lifeLessonEn || "",
              modernPracticalSuggestions: phase3.generalGuidanceFallback.steps,
              separationNotice: phase3.generalGuidanceFallback.notice,
              mostImportantLesson: stories[0]?.lifeLessonEn || "",
              strongestMatchAndWhy: "",
              combinedLimitations: [],
              teluguSummary: stories[0]?.lifeLessonTe || "",
            }
          : phase3.finalGuidance,
      };
    }
    return phase3;
  }, [phase3]);

  const [translatorFn, setTranslatorFn] = useState<typeof ResolveFn | null>(null);

  useEffect(() => {
    if (answerLang === "en" || translatorFn) return;
    let active = true;
    import("@/lib/translation/answerTranslator").then((mod) => {
      if (active) setTranslatorFn(() => mod.resolveLocalAnswerTranslation);
    });
    return () => {
      active = false;
    };
  }, [answerLang, translatorFn]);

  const localTranslation = useMemo<LocalAnswerTranslationResult>(() => {
    if (answerLang !== "en" && translatorFn) {
      return translatorFn(effectivePhase3, answerLang, originalQuestion);
    }
    return {
      targetLanguage: "en",
      isFullyTranslatedLocally: true,
      hasVerifiedTeluguMeanings: true,
      originalQuestion,
      incidents: effectivePhase3.relevantIncidents.map((inc) => {
        const principle = inc.practicalSolutionGuidance?.scripturalPrinciple || "";
        const lim = inc.practicalSolutionGuidance?.limitationNote || "";
        const steps = inc.practicalSolutionGuidance?.modernPracticalSteps || [];
        return {
          incidentId: inc.incidentId,
          incidentTitle: inc.incidentTitle,
          completeRelevantStory: inc.completeRelevantStory || inc.whatActuallyHappened,
          shlokaMeaning: inc.englishMeaning || "",
          shlokaMeaningAvailableInTarget: Boolean(inc.englishMeaning?.trim()),
          shlokaMeaningIsVerifiedSource: inc.englishMeaningStatus === "Available (Verified)",
          scripturalPrinciple: principle,
          modernPracticalSteps: steps,
          limitationNote: lim,
          fieldAvailability: {
            incidentTitle: "verified",
            story: "verified",
            shlokaMeaning: inc.englishMeaning?.trim() ? "verified" : "unavailable",
            scripturalPrinciple: principle ? "verified" : "unavailable",
            modernPracticalSteps: steps.length > 0 ? "verified" : "unavailable",
            limitationNote: lim ? "verified" : "unavailable",
          },
        };
      }),
      finalGuidance: effectivePhase3.finalGuidance
        ? {
            mostImportantLesson: effectivePhase3.finalGuidance.mostImportantLesson || "",
            modernPracticalSuggestions:
              effectivePhase3.finalGuidance.modernPracticalSuggestions || [],
            combinedLimitations: effectivePhase3.finalGuidance.combinedLimitations || [],
            separationNotice: effectivePhase3.finalGuidance.separationNotice || "",
            teluguSummary: effectivePhase3.finalGuidance.teluguSummary || "",
            availability: {
              mostImportantLesson: effectivePhase3.finalGuidance.mostImportantLesson
                ? "verified"
                : "unavailable",
              modernPracticalSuggestions:
                (effectivePhase3.finalGuidance.modernPracticalSuggestions?.length ?? 0) > 0
                  ? "verified"
                  : "unavailable",
              combinedLimitations:
                (effectivePhase3.finalGuidance.combinedLimitations?.length ?? 0) > 0
                  ? "verified"
                  : "unavailable",
              teluguSummary: effectivePhase3.finalGuidance.teluguSummary
                ? "verified"
                : "unavailable",
            },
          }
        : null,
    };
  }, [effectivePhase3, answerLang, originalQuestion, translatorFn]);

  const answerLangOption = getLanguageOption(answerLang);
  const isEnglish = answerLang === "en";
  const unavailableLabel = t("daily.translationUnavailable");

  const renderTranslationControlBar = () => (
    <div
      data-testid="entire-answer-translation-bar"
      className="rounded-2xl bg-cream-50/95 border border-gold-500/40 px-4 sm:px-5 py-3.5 shadow-sm space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-serif text-maroon-900">
          <Languages className="w-4 h-4 text-maroon-700 flex-shrink-0" />
          <label
            htmlFor="entire-answer-language-select"
            className="font-semibold"
          >
            {t("answer.translateEntire")}
          </label>
        </div>

        <div className="flex items-center gap-2">
          <select
            id="entire-answer-language-select"
            data-testid="entire-answer-language-select"
            value={answerLang}
            onChange={(e) =>
              handleAnswerLangChange(e.target.value as SupportedLanguage)
            }
            className="rounded-full border border-gold-500/50 bg-white px-3.5 py-1.5 text-xs sm:text-sm font-serif text-maroon-950 focus:outline-none focus:border-maroon-700"
          >
            {AVAILABLE_UI_LANGUAGES.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeName} ({opt.englishName})
              </option>
            ))}
          </select>
        </div>
      </div>

      {!isEnglish && !localTranslation.isFullyTranslatedLocally && (
        <div
          role="status"
          data-testid="answer-local-translation-notice"
          className="flex items-start gap-2 text-xs sm:text-sm font-serif text-amber-950 bg-amber-50/90 rounded-xl px-3 py-2 border border-amber-300/70"
        >
          <Info className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
          <span>
            {t("answer.localTranslationUnavailable", {
              lang: answerLangOption.nativeName,
            })}
          </span>
        </div>
      )}
    </div>
  );

  // Follow-up response card
  if (effectivePhase3.responseType === "FOLLOW_UP" && effectivePhase3.followUpAnswer) {
    return (
      <section
        dir={answerLangOption.dir}
        className="max-w-5xl mx-auto px-4 sm:px-6 my-8 space-y-5"
      >
        {renderTranslationControlBar()}

        <div className="rounded-3xl bg-cream-50 border-2 border-gold-500/50 shadow-divine p-6 sm:p-8 space-y-5">
          <div className="border-b border-gold-500/20 pb-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-maroon-700 mb-1">
              {t("answer.yourQuestion")}
            </p>
            <h2 className="font-cinzel text-lg sm:text-xl font-bold text-maroon-900">
              &ldquo;{originalQuestion}&rdquo;
            </h2>
          </div>

          <div className="font-serif text-maroon-950 whitespace-pre-line leading-relaxed text-base">
            {isEnglish ? effectivePhase3.followUpAnswer.replyText : unavailableLabel}
          </div>

          {effectivePhase3.followUpAnswer.referencedShlokas &&
            effectivePhase3.followUpAnswer.referencedShlokas.length > 0 && (
              <div className="space-y-3">
                {effectivePhase3.followUpAnswer.referencedShlokas.map((sh, i) => (
                  <div
                    key={i}
                    className="rounded-2xl bg-white/80 border border-gold-500/30 p-4 space-y-2"
                  >
                    <p className="text-xs font-bold text-maroon-800">{sh.ref}</p>
                    <p
                      className="font-serif text-lg text-maroon-950 leading-relaxed"
                      lang="sa"
                    >
                      {sh.sanskrit}
                    </p>
                    <p className="text-sm font-serif text-maroon-800">
                      <strong>{t("answer.translation")}:</strong>{" "}
                      {isEnglish
                        ? sh.englishMeaning
                        : answerLang === "te"
                        ? sh.teluguMeaning
                        : unavailableLabel}
                    </p>
                  </div>
                ))}
              </div>
            )}
        </div>
      </section>
    );
  }

  // Clarification UI
  if (phase3.responseType === "CLARIFICATION") {
    return (
      <section
        dir={answerLangOption.dir}
        className="max-w-4xl mx-auto px-4 sm:px-6 my-8 space-y-5"
      >
        {renderTranslationControlBar()}
        <div className="rounded-3xl bg-cream-100 border-2 border-amber-500/40 p-6 sm:p-8 shadow-divine space-y-4">
          <div className="flex items-center gap-2 text-maroon-900">
            <HelpCircle className="w-5 h-5 text-amber-700" />
            <h2 className="font-cinzel text-lg font-bold">
              {t("answer.yourQuestion")}
            </h2>
          </div>
          <p className="text-base font-serif text-maroon-950">
            &ldquo;{originalQuestion}&rdquo;
          </p>
          <div className="p-4 rounded-2xl bg-white/80 border border-amber-400/40 font-serif text-base text-maroon-950">
            {isEnglish ? phase3.clarificationQuestion : unavailableLabel}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      dir={answerLangOption.dir}
      data-testid="phase3-answer-view"
      className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 my-8 space-y-6 animate-fadeIn"
    >
      {/* 1. YOUR QUESTION (Complete Original User-Submitted Question) */}
      <div
        data-testid="answer-your-question"
        className="rounded-3xl bg-gradient-to-r from-maroon-900 via-maroon-800 to-maroon-900 px-6 sm:px-8 py-5 text-cream-50 border-2 border-gold-500/70 shadow-divine"
      >
        <div className="flex items-center gap-2 text-gold-300 text-xs font-semibold uppercase tracking-wider mb-1.5">
          <Scroll className="w-4 h-4 text-gold-400" />
          <span>{t("answer.yourQuestion")}</span>
        </div>
        <h2 className="font-cinzel text-lg sm:text-xl font-bold text-cream-50 leading-snug">
          &ldquo;{originalQuestion}&rdquo;
        </h2>
      </div>

      {/* 2. LOCAL ANSWER LANGUAGE SELECTOR */}
      {renderTranslationControlBar()}

      {/* 3. INTENT-BASED ANSWER RENDERING */}
      {(effectivePhase3.answerIntent === "DIRECT_FACTUAL" ||
        effectivePhase3.answerIntent === "PERSON_IDENTITY" ||
        effectivePhase3.answerIntent === "PERSON_DESCRIPTION" ||
        effectivePhase3.answerIntent === "CHARACTER_QUALITIES" ||
        effectivePhase3.answerIntent === "RELATIONSHIP") &&
      effectivePhase3.relevantIncidents.length > 0 ? (
        (() => {
          const inc = effectivePhase3.relevantIncidents[0];
          const localInc = localTranslation.incidents[0];
          const directBody = isEnglish
            ? inc.whatActuallyHappened
            : (localInc?.fieldAvailability.story !== "unavailable" &&
                localInc?.completeRelevantStory) ||
              (localInc?.shlokaMeaningAvailableInTarget && localInc?.shlokaMeaning) ||
              unavailableLabel;
          const hasNumericSarga = /\d+/.test(String(inc.sargaNumber || ""));
          const sourceLabel = isEnglish
            ? hasNumericSarga
              ? `${inc.kandaName}, Sarga ${inc.sargaNumber}`
              : inc.kandaName
            : (localInc?.fieldAvailability.incidentTitle !== "unavailable" &&
                localInc?.incidentTitle) ||
              (hasNumericSarga
                ? `${inc.kandaName}, Sarga ${inc.sargaNumber}`
                : inc.kandaName);
          return (
            <article
              data-testid="direct-factual-answer"
              className="rounded-3xl bg-cream-50 border-2 border-gold-500/40 shadow-divine p-6 sm:p-8 space-y-4"
            >
              <div className="flex flex-wrap items-center gap-2.5 border-b border-gold-500/20 pb-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-maroon-800/10 text-maroon-900 text-xs sm:text-sm font-bold">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{sourceLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/15 text-maroon-900 text-xs sm:text-sm font-mono font-bold">
                  <Sparkles className="w-3.5 h-3.5 text-gold-700" />
                  <span>{inc.exactShlokaRef}</span>
                </span>
              </div>
              <p
                data-testid="direct-factual-answer-body"
                className="text-sm sm:text-base font-serif text-maroon-950 leading-relaxed"
              >
                {directBody}
              </p>
            </article>
          );
        })()
      ) : effectivePhase3.answerIntent === "SHLOKA_EXPLANATION" &&
        effectivePhase3.relevantIncidents.length > 0 ? (
        (() => {
          const inc = effectivePhase3.relevantIncidents[0];
          const localInc = localTranslation.incidents[0];
          const primaryShloka = inc.mostRelevantShlokas?.[0];
          const sanskritText =
            primaryShloka?.originalSanskrit || inc.originalSanskritShloka;
          const shlokaRef = primaryShloka
            ? `${primaryShloka.kandaName} · Sarga ${primaryShloka.sargaNumber} · Shloka ${primaryShloka.shlokaNumber} (${primaryShloka.coordinate})`
            : `${inc.kandaName} · Sarga ${inc.sargaNumber} · ${inc.exactShlokaRef}`;
          const englishTrans =
            primaryShloka?.englishMeaning || inc.englishMeaning;
          const teluguExp =
            (primaryShloka?.teluguAvailable && primaryShloka.teluguMeaning) ||
            (inc.teluguMeaningStatus === "Available (Verified)" && inc.teluguMeaning) ||
            (localInc?.shlokaMeaningAvailableInTarget && localInc.shlokaMeaning) ||
            "";
          return (
            <article
              data-testid="shloka-explanation-answer"
              className="rounded-3xl bg-cream-50 border-2 border-gold-500/40 shadow-divine p-6 sm:p-8 space-y-5"
            >
              <div className="flex flex-wrap items-center gap-2 border-b border-gold-500/20 pb-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-maroon-800/10 text-maroon-900 text-xs sm:text-sm font-bold">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{shlokaRef}</span>
                </span>
              </div>

              {sanskritText && (
                <SanskritThreeScriptDisplay
                  sanskrit={sanskritText}
                  preferredLang={answerLang}
                  compact
                  sanskritTestId="incident-sanskrit-verse"
                  heading={t("answer.originalSanskrit")}
                />
              )}

              {englishTrans && (
                <div className="space-y-1">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-maroon-700">
                    {t("shloka.englishTranslation")}
                  </h4>
                  <p className="text-sm sm:text-base font-serif text-maroon-950 leading-relaxed">
                    {englishTrans}
                  </p>
                </div>
              )}

              <div className="space-y-1">
                <h4 className="text-xs font-bold uppercase tracking-wider text-maroon-700">
                  {t("shloka.meaningExplanation")}
                </h4>
                <p className="text-sm sm:text-base font-serif text-maroon-950 leading-relaxed">
                  {inc.whatActuallyHappened || inc.practicalSolutionGuidance?.scripturalPrinciple || inc.practicalLifeLesson}
                </p>
              </div>

              {teluguExp && (
                <div className="rounded-2xl bg-amber-50/70 border border-amber-300/60 p-4 space-y-1">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-maroon-900">
                    తెలుగు వివరణ
                  </h4>
                  <p className="text-sm sm:text-base font-serif text-maroon-950 leading-relaxed">
                    {teluguExp}
                  </p>
                </div>
              )}
            </article>
          );
        })()
      ) : (
      <>
      {/* 4–6. RELEVANT VALMIKI RAMAYANA INCIDENTS */}
      <div className="space-y-5">
        <h3 className="font-cinzel text-lg sm:text-xl font-bold text-maroon-900 px-1">
          {t("answer.incidentsHeading")}
        </h3>

        {effectivePhase3.relevantIncidents.map((inc, idx) => {
          const localInc =
            localTranslation.incidents.find(
              (ti) => ti.incidentId === inc.incidentId
            ) || localTranslation.incidents[idx];

          const hasTeluguVerified =
            inc.teluguMeaningStatus === "Available (Verified)" &&
            Boolean(inc.teluguMeaning?.trim());
          const hasEnglishVerified = Boolean(inc.englishMeaning?.trim());

          return (
            <article
              key={inc.incidentId}
              data-testid="incident-card"
              className="rounded-3xl bg-cream-50 border-2 border-gold-500/40 shadow-divine p-5 sm:p-7 space-y-5"
            >
              {/* A. Source Reference & Title (No Verified badge) */}
              <div className="space-y-2 border-b border-gold-500/20 pb-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-maroon-800/10 text-maroon-900 text-xs sm:text-sm font-bold">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>
                      {inc.kandaName}, Sarga {inc.sargaNumber}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/15 text-maroon-900 text-xs sm:text-sm font-mono font-bold">
                    <Sparkles className="w-3.5 h-3.5 text-gold-700" />
                    <span>{inc.exactShlokaRef}</span>
                  </span>
                </div>

                {(isEnglish
                  ? inc.incidentTitle
                  : localInc.incidentTitle) && (
                  <h4 className="font-cinzel text-base sm:text-lg font-bold text-maroon-950 pt-1">
                    {isEnglish ? inc.incidentTitle : localInc.incidentTitle}
                  </h4>
                )}
              </div>

              {/* B. Complete Relevant Story (Always Before Sanskrit Shloka) */}
              <div data-testid="incident-story" className="space-y-1.5">
                <h5 className="text-xs font-bold uppercase tracking-wider text-maroon-700">
                  {t("answer.completeStory")}
                </h5>
                {localInc.fieldAvailability.story !== "unavailable" &&
                localInc.completeRelevantStory ? (
                  <p className="text-sm sm:text-base font-serif text-maroon-950 leading-relaxed">
                    {localInc.completeRelevantStory}
                  </p>
                ) : (
                  <p
                    data-testid="incident-story-unavailable"
                    className="text-sm font-serif text-amber-900 italic"
                  >
                    {unavailableLabel}
                  </p>
                )}
              </div>

              {/* C. Most Relevant Shlokas (Top 3 Semantically Ranked) + D. Local Translation Directly Below Each */}
              {inc.mostRelevantShlokas && inc.mostRelevantShlokas.length > 0 ? (
                <div
                  data-testid="incident-shloka-block"
                  className="space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-maroon-700">
                      Most Relevant Shlokas ({inc.mostRelevantShlokas.length})
                    </h5>
                  </div>

                  {inc.mostRelevantShlokas.map((shlokaItem) => {
                    return (
                      <div
                        key={`${shlokaItem.coordinate}-${shlokaItem.rank}`}
                        data-testid={`relevant-shloka-card-${shlokaItem.rank}`}
                        className="rounded-2xl bg-white/90 border border-gold-500/30 p-4 sm:p-5 space-y-4"
                      >
                        <div className="space-y-1">
                          <p className="text-xs font-bold uppercase tracking-wider text-maroon-700">
                            {shlokaItem.rank}. {shlokaItem.kandaName} · Sarga {shlokaItem.sargaNumber} · Shloka {shlokaItem.shlokaNumber} ({shlokaItem.coordinate})
                          </p>
                          {shlokaItem.relevanceReason && (
                            <p className="text-xs font-serif text-maroon-800/85">
                              {shlokaItem.relevanceReason}
                            </p>
                          )}
                        </div>

                        <SanskritThreeScriptDisplay
                          sanskrit={shlokaItem.originalSanskrit}
                          preferredLang={answerLang}
                          compact
                          sanskritTestId={shlokaItem.rank === 1 ? "incident-sanskrit-verse" : undefined}
                        />
                      </div>
                    );
                  })}
                </div>
              ) : inc.mostRelevantShlokas && inc.mostRelevantShlokas.length === 0 ? (
                <div
                  data-testid="incident-shloka-block"
                  className="rounded-2xl bg-white/90 border border-gold-500/30 p-4 sm:p-5"
                >
                  <p className="text-xs sm:text-sm font-serif text-amber-800 italic">
                    {unavailableLabel}
                  </p>
                </div>
              ) : (
                inc.originalSanskritShloka && (
                <div
                  data-testid="incident-shloka-block"
                  className="rounded-2xl bg-white/90 border border-gold-500/30 p-4 sm:p-5 space-y-4"
                >
                  <SanskritThreeScriptDisplay
                    sanskrit={inc.originalSanskritShloka}
                    preferredLang={answerLang}
                    compact
                    sanskritTestId="incident-sanskrit-verse"
                    heading={`${t("answer.originalSanskrit")} (${inc.exactShlokaRef})`}
                  />
                </div>
                )
              )}

              {/* E. Practical Solution & Guidance (shown for Dharma / Life Guidance) */}
              {(!effectivePhase3.answerIntent ||
                effectivePhase3.answerIntent === "DHARMA_GUIDANCE") && (
              <div
                data-testid="incident-practical-guidance"
                className="rounded-2xl bg-emerald-50/50 border border-emerald-300/60 p-4 sm:p-5 space-y-3 text-sm font-serif text-maroon-950"
              >
                <h5 className="font-cinzel text-sm sm:text-base font-bold text-maroon-900">
                  {t("answer.practicalGuidance")}
                </h5>

                {localInc.fieldAvailability.scripturalPrinciple !== "unavailable" ||
                localInc.fieldAvailability.modernPracticalSteps !== "unavailable" ? (
                  <>
                    {localInc.scripturalPrinciple && (
                      <p className="leading-relaxed">
                        <strong className="text-maroon-900">
                          {t("answer.scripturalPrinciple")}:
                        </strong>{" "}
                        {localInc.scripturalPrinciple}
                      </p>
                    )}

                    {localInc.modernPracticalSteps.length > 0 && (
                      <div>
                        <strong className="text-maroon-900">
                          {t("answer.modernSteps")}:
                        </strong>
                        <ul className="list-disc pl-5 mt-1 space-y-1 leading-relaxed">
                          {localInc.modernPracticalSteps.map((step, sIdx) => (
                            <li key={sIdx}>{step}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm font-serif text-amber-900 italic">
                    {unavailableLabel}
                  </p>
                )}
              </div>
              )}
            </article>
          );
        })}
      </div>

      {/* 7. FINAL GUIDANCE — Clearly Distinct Final Section (Shown for Dharma / Life Guidance) */}
      {(!effectivePhase3.answerIntent ||
        effectivePhase3.answerIntent === "DHARMA_GUIDANCE") &&
        localTranslation.finalGuidance && (
        <div
          data-testid="answer-final-guidance"
          className="rounded-3xl bg-cream-50 border-2 border-gold-500/50 p-6 sm:p-8 shadow-divine space-y-4"
        >
          <div className="flex items-center gap-2 text-maroon-900">
            <HeartHandshake className="w-5 h-5 text-maroon-700" />
            <h3 className="font-cinzel text-lg font-bold">
              {t("answer.finalGuidanceHeading")}
            </h3>
          </div>

          <div className="space-y-3 text-sm font-serif text-maroon-950">
            {localTranslation.finalGuidance.availability.mostImportantLesson !==
              "unavailable" ||
            localTranslation.finalGuidance.availability
              .modernPracticalSuggestions !== "unavailable" ? (
              <>
                {localTranslation.finalGuidance.mostImportantLesson && (
                  <div className="bg-white/85 rounded-2xl p-4 border border-gold-500/25">
                    <p className="font-bold text-maroon-800 mb-1">
                      {t("answer.scripturalPrinciple")}
                    </p>
                    <p className="leading-relaxed">
                      {localTranslation.finalGuidance.mostImportantLesson}
                    </p>
                  </div>
                )}

                {localTranslation.finalGuidance.modernPracticalSuggestions.length > 0 && (
                  <div className="bg-cream-100/80 rounded-2xl p-4 border border-gold-500/25">
                    <p className="font-bold text-maroon-800 mb-1">
                      {t("answer.modernSteps")}
                    </p>
                    <ul className="list-disc pl-5 space-y-1">
                      {localTranslation.finalGuidance.modernPracticalSuggestions.map(
                        (s, i) => (
                          <li key={i}>{s}</li>
                        )
                      )}
                    </ul>
                  </div>
                )}

                {answerLang === "te" &&
                  localTranslation.finalGuidance.teluguSummary && (
                    <div className="bg-amber-50/70 rounded-2xl p-4 border border-amber-300/60">
                      <p className="font-bold text-maroon-900 mb-1">
                        {t("answer.teluguMeaning")}
                      </p>
                      <p className="leading-relaxed">
                        {localTranslation.finalGuidance.teluguSummary}
                      </p>
                    </div>
                  )}
              </>
            ) : answerLang === "te" && localTranslation.finalGuidance.teluguSummary ? (
              <div className="bg-amber-50/70 rounded-2xl p-4 border border-amber-300/60">
                <p className="font-bold text-maroon-900 mb-1">
                  {t("answer.teluguMeaning")}
                </p>
                <p className="leading-relaxed">
                  {localTranslation.finalGuidance.teluguSummary}
                </p>
              </div>
            ) : (
              <p className="text-sm font-serif text-amber-900 italic">
                {unavailableLabel}
              </p>
            )}
          </div>
        </div>
      )}
      </>
      )}
    </section>
  );
};
