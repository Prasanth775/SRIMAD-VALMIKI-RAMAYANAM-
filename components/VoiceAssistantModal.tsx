"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Volume2,
  Square,
  Send,
  RotateCcw,
  X,
  Loader2,
  BookOpen,
  Globe,
  Sparkles,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import {
  getLanguageOption,
  translateKey,
  type SupportedLanguage,
} from "@/lib/i18n/translations";
import {
  getGreetingForLanguage,
  hasVoiceGreetingSupport,
  useVoiceAssistant,
} from "@/lib/voice/useVoiceAssistant";
import {
  extractVoiceAnswerSummary,
  resolveHeaderVoiceQuestion,
  type VoiceBackendResult,
} from "@/lib/voice/header-voice-qa";

export { extractVoiceAnswerSummary };

interface VoiceAssistantModalProps {
  open: boolean;
  onClose: () => void;
}

export const VOICE_SILENCE_AUTO_SUBMIT_MS = 4000;

export const VOICE_ASSISTANT_LANGUAGE_CODES = ["te", "en", "hi"] as const;
export type VoiceAssistantLanguage = (typeof VOICE_ASSISTANT_LANGUAGE_CODES)[number];

export const VOICE_ASSISTANT_LANGUAGES = VOICE_ASSISTANT_LANGUAGE_CODES.map((code) =>
  getLanguageOption(code)
);

export function resolveVoiceAssistantLanguage(
  code: string | null | undefined
): VoiceAssistantLanguage {
  if (code === "te" || code === "en" || code === "hi") {
    return code;
  }
  return "te";
}

export const VOICE_EXAMPLE_PROMPTS = [
  "How can I overcome fear and anxiety?",
  "How can I control sudden anger?",
  "What does Srimad Valmiki Ramayanam teach about true friendship?",
  "జీవితంలో భయాన్ని ఎలా అధిగమించాలి?",
] as const;

const FILLER_ONLY_RE = /^(uh+|um+|ah+|er+|hm+|hmm+|oh+|ok+|okay|hello|hi|hey|ఆ+|ఉమ్+|అంటే|ఏమో|హలో)$/i;

/**
 * Returns true if the recognized speech transcript is too short, noisy,
 * or unclear to represent a meaningful Ramayana question.
 */
export function isUnclearVoiceTranscript(raw: string): boolean {
  const cleaned = (raw || "").replace(/[.,!?;:'"(){}\[\]\-–—]/g, " ").trim();
  if (!cleaned) return true;
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  if (words.length === 1) {
    const w = words[0];
    if (w.length < 3 || FILLER_ONLY_RE.test(w)) return true;
  }
  return cleaned.length < 3;
}

export const VoiceAssistantModal: React.FC<VoiceAssistantModalProps> = ({
  open,
  onClose,
}) => {
  const { language, setLanguage } = useI18n();
  const [voiceLang, setVoiceLang] = useState<VoiceAssistantLanguage>(() =>
    resolveVoiceAssistantLanguage(language)
  );

  // Keep local voice language synced when global site language changes (defaults to Telugu if unsupported in Voice Assistant)
  useEffect(() => {
    setVoiceLang(resolveVoiceAssistantLanguage(language));
  }, [language]);

  const voiceLangOption = getLanguageOption(voiceLang);
  const greeting = getGreetingForLanguage(voiceLang);
  const greetingSupported = hasVoiceGreetingSupport(voiceLang);
  const tVoice = (key: Parameters<typeof translateKey>[1], vars?: Record<string, string | number>) =>
    translateKey(voiceLang, key, vars);

  const {
    isSpeaking,
    isLoadingLocalVoice,
    rate,
    setRate,
    statusMessage,
    clearStatus,
    speakWelcome,
    stopSpeaking,
    recognitionSupported,
    isListening,
    isRequestingPermission,
    interimTranscript,
    finalTranscript,
    finalResultSeq,
    setFinalTranscript,
    recognitionError,
    startListening,
    stopListening,
    clearTranscripts,
  } = useVoiceAssistant(voiceLang);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState("");
  const [result, setResult] = useState<VoiceBackendResult | null>(null);
  const [history, setHistory] = useState<Array<{ question: string; responseType: string }>>([]);

  const greetedLangRef = useRef<string | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const manualStopRef = useRef(false);
  const hasSpeechInSessionRef = useRef(false);
  const submittedSessionRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const lastSeqRef = useRef(finalResultSeq);
  const speakWelcomeRef = useRef(speakWelcome);
  speakWelcomeRef.current = speakWelcome;

  function clearSilenceTimer() {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }

  // Play greeting automatically when modal opens or when voice language changes (never on listening state toggles)
  useEffect(() => {
    if (!open) {
      greetedLangRef.current = null;
      clearSilenceTimer();
      manualStopRef.current = true;
      hasSpeechInSessionRef.current = false;
      stopSpeaking();
      stopListening();
      return;
    }
    if (greetedLangRef.current !== voiceLang) {
      greetedLangRef.current = voiceLang;
      if (greetingSupported) {
        speakWelcomeRef.current(
          translateKey(voiceLang, "voiceModal.noVoiceInstalled", {
            lang: voiceLangOption.nativeName,
          })
        );
      } else {
        stopSpeaking();
        clearStatus();
      }
    }
  }, [open, voiceLang, greetingSupported, voiceLangOption.nativeName, stopSpeaking, clearStatus, stopListening]);

  // Cleanup on unmount
  useEffect(() => {
    return () => clearSilenceTimer();
  }, []);

  async function submitQuestionText(rawQuestion: string) {
    const q = rawQuestion.trim();
    if (!q || isSubmittingRef.current) return;

    clearSilenceTimer();
    submittedSessionRef.current = true;
    hasSpeechInSessionRef.current = false;
    isSubmittingRef.current = true;

    if (isListening) stopListening();
    stopSpeaking();

    setIsSubmitting(true);
    setApiError("");

    try {
      const resolved = await resolveHeaderVoiceQuestion(q, voiceLang, result, history);
      if (!resolved.ok || !resolved.result) {
        setApiError(resolved.error || tVoice("ask.errorNetwork"));
        return;
      }

      const extracted = resolved.result;
      setResult(extracted);
      setHistory((prev) => [
        ...prev,
        {
          question: q,
          responseType: extracted.phase3Answer?.responseType || "ANSWER",
        },
      ]);
    } catch {
      setApiError(tVoice("ask.errorNetwork"));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  // 4-second silence auto-submit after final speech segment
  useEffect(() => {
    if (
      !open ||
      !hasSpeechInSessionRef.current ||
      manualStopRef.current ||
      submittedSessionRef.current ||
      isSubmittingRef.current
    ) {
      return;
    }

    const combined = `${finalTranscript} ${interimTranscript}`.trim();
    if (!combined) return;

    if (finalResultSeq !== lastSeqRef.current) {
      lastSeqRef.current = finalResultSeq;
    }

    clearSilenceTimer();
    silenceTimerRef.current = setTimeout(() => {
      silenceTimerRef.current = null;
      if (manualStopRef.current || submittedSessionRef.current || isSubmittingRef.current) {
        return;
      }
      const readyText = (finalTranscript || interimTranscript).trim();
      if (!readyText) return;

      if (isUnclearVoiceTranscript(readyText)) {
        submittedSessionRef.current = true;
        hasSpeechInSessionRef.current = false;
        stopListening();
        setApiError(tVoice("voiceModal.unclearSpeech"));
        return;
      }

      void submitQuestionText(readyText);
    }, VOICE_SILENCE_AUTO_SUBMIT_MS);

    return () => clearSilenceTimer();
  }, [open, isListening, finalTranscript, interimTranscript, finalResultSeq, voiceLang]);

  if (!open) return null;

  function handleClose() {
    clearSilenceTimer();
    manualStopRef.current = true;
    hasSpeechInSessionRef.current = false;
    stopSpeaking();
    stopListening();
    onClose();
  }

  function handleLanguageChange(nextLang: VoiceAssistantLanguage) {
    clearSilenceTimer();
    if (isListening) stopListening();
    stopSpeaking();
    clearStatus();
    setVoiceLang(nextLang);
    setLanguage(nextLang);
  }

  function handleMicToggle() {
    if (isListening || isRequestingPermission) {
      manualStopRef.current = true;
      hasSpeechInSessionRef.current = false;
      clearSilenceTimer();
      stopListening();
    } else {
      setApiError("");
      clearStatus();
      clearSilenceTimer();
      clearTranscripts();
      stopSpeaking();
      manualStopRef.current = false;
      submittedSessionRef.current = false;
      hasSpeechInSessionRef.current = true;
      startListening({
        unsupported: tVoice("voiceModal.unsupportedBrowser"),
        permission: tVoice("voiceModal.permissionDenied"),
        noSpeech: tVoice("voiceModal.noSpeechDetected"),
        failed: tVoice("voiceModal.recognitionFailed"),
        continuous: true,
      });
    }
  }

  async function handleSubmitQuestion(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const q = (finalTranscript || interimTranscript).trim();
    if (!q || isSubmittingRef.current) return;
    if (isUnclearVoiceTranscript(q)) {
      setApiError("Could not clearly understand your question. Please repeat or type a clearer Ramayana question.");
      return;
    }
    await submitQuestionText(q);
  }

  function handleSelectExample(prompt: string) {
    if (isSubmittingRef.current) return;
    setFinalTranscript(prompt);
    void submitQuestionText(prompt);
  }

  function handleAskAnother() {
    clearSilenceTimer();
    manualStopRef.current = true;
    hasSpeechInSessionRef.current = false;
    submittedSessionRef.current = false;
    stopSpeaking();
    stopListening();
    clearTranscripts();
    setResult(null);
    setApiError("");
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tVoice("voiceModal.title")}
      data-testid="voice-assistant-modal"
      className="fixed inset-0 z-50 bg-[#1A1310]/45 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <div className="max-w-2xl w-full rounded-2xl sm:rounded-3xl bg-[#FFFDF7] border-2 border-[#B89550]/65 shadow-2xl overflow-hidden my-1 sm:my-4 flex flex-col max-h-[92dvh] sm:max-h-[90dvh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 bg-[#FAF5E9] border-b border-[#B89550]/35 flex items-start justify-between gap-2.5 sm:gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FFFDF7] border border-[#B89550]/55 flex items-center justify-center text-[#8C6A18] shadow-2xs shrink-0 mt-0.5">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-cinzel text-lg sm:text-xl font-bold text-maroon-900">
                  {tVoice("voiceModal.title")}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FFFDF7] border border-[#B89550]/55 font-cinzel text-[10px] font-bold tracking-wider uppercase text-[#8C6A18]">
                  {tVoice("voiceModal.multiLanguage")}
                </span>
              </div>
              <p className="font-serif text-xs sm:text-sm text-maroon-800/85 mt-0.5">
                {tVoice("voiceModal.speakSubtitle")}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            data-testid="voice-modal-close"
            aria-label={tVoice("daily.close")}
            className="p-1.5 rounded-xl text-maroon-800 hover:bg-[#FFFDF7] border border-transparent hover:border-[#B89550]/40 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Voice Language Selector Bar */}
        <div className="px-5 sm:px-6 py-3 bg-[#FFFDF7] border-b border-[#B89550]/25 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#8C6A18]" />
            <label
              htmlFor="voice-language-select"
              className="font-cinzel text-xs font-bold uppercase tracking-wider text-maroon-900"
            >
              {tVoice("voiceModal.voiceLanguageLabel")}
            </label>
            <select
              id="voice-language-select"
              data-testid="voice-language-select"
              value={voiceLang}
              onChange={(e) => handleLanguageChange(resolveVoiceAssistantLanguage(e.target.value))}
              className="rounded-xl bg-[#FAF5E9] border border-[#B89550]/50 px-3 py-1.5 text-xs sm:text-sm font-serif font-semibold text-maroon-950 focus:outline-none focus:border-[#B89550]"
            >
              {VOICE_ASSISTANT_LANGUAGES.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.nativeName} ({opt.englishName})
                </option>
              ))}
            </select>
          </div>

          {/* Speed & Greeting Replay Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center gap-1 rounded-full bg-[#FAF5E9] border border-[#B89550]/35 px-2 py-0.5 text-[11px] font-cinzel">
              {[0.8, 0.95, 1.15].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setRate(spd)}
                  aria-label={`Voice speed ${spd}x`}
                  className={`px-2 py-0.5 rounded-full font-bold transition-colors ${
                    Math.abs(rate - spd) < 0.05
                      ? "bg-[#B89550] text-[#FFFDF7]"
                      : "text-maroon-900/75 hover:text-maroon-950"
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
            {greetingSupported && (
              <button
                type="button"
                data-testid="voice-replay-greeting"
                onClick={() =>
                  speakWelcome(
                    translateKey(voiceLang, "voiceModal.noVoiceInstalled", {
                      lang: voiceLangOption.nativeName,
                    })
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF5E9] hover:bg-[#F3E9D2] border border-[#B89550]/45 text-xs font-cinzel font-bold text-maroon-900 transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#8C6A18]" />
                <span>{tVoice("voiceModal.replayGreeting")}</span>
              </button>
            )}
            {isSpeaking && (
              <button
                type="button"
                data-testid="voice-stop-greeting"
                onClick={stopSpeaking}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFDF7] border border-[#B89550]/45 text-xs font-cinzel font-bold text-maroon-900"
              >
                <Square className="w-3 h-3" />
                <span>{tVoice("voiceModal.stopSpeaking")}</span>
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Greeting Text Banner (shown only for Telugu, English, and Hindi) */}
          {greetingSupported && greeting.text && (
            <div
              dir={voiceLangOption.dir}
              className="rounded-2xl bg-[#FAF5E9]/85 border border-[#B89550]/35 px-4 py-3 text-center"
            >
              <p
                data-testid="voice-greeting-text"
                className="font-serif text-sm sm:text-base text-maroon-950 leading-relaxed"
              >
                {greeting.text}
              </p>
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              className="rounded-xl bg-[#FAF5E9] border border-[#B89550]/45 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-serif text-maroon-900"
            >
              <span>{statusMessage}</span>
              <div className="flex items-center gap-2">
                {greetingSupported && (
                  <button
                    type="button"
                    onClick={() =>
                      speakWelcome(
                        translateKey(voiceLang, "voiceModal.noVoiceInstalled", {
                          lang: voiceLangOption.nativeName,
                        })
                      )
                    }
                    className="px-2.5 py-1 rounded-full bg-[#B89550] text-[#FFFDF7] font-cinzel text-[11px] font-bold"
                  >
                    Tap to Play
                  </button>
                )}
                <button type="button" onClick={clearStatus} className="text-[#8C6A18] font-bold">
                  {tVoice("daily.close")}
                </button>
              </div>
            </div>
          )}

          {/* Large Central Microphone Button */}
          <div className="flex flex-col items-center justify-center py-2 space-y-3">
            <button
              type="button"
              data-testid="voice-central-mic"
              onClick={handleMicToggle}
              disabled={isSubmitting}
              aria-pressed={isListening}
              aria-label={
                isListening ? tVoice("voiceModal.stopListening") : tVoice("voiceModal.startListening")
              }
              className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-lg disabled:opacity-50 ${
                isListening
                  ? "bg-red-700 hover:bg-red-800 text-white ring-4 ring-red-300/60 animate-pulse"
                  : isRequestingPermission
                  ? "bg-amber-600 text-white ring-4 ring-amber-300/60"
                  : "bg-[#B89550] hover:bg-[#9F7E3D] text-[#FFFDF7] ring-4 ring-[#FAF5E9] hover:scale-105"
              }`}
            >
              {isSubmitting ? (
                <Loader2 className="w-8 h-8 animate-spin" />
              ) : isListening ? (
                <MicOff className="w-8 h-8" />
              ) : (
                <Mic className="w-8 h-8" />
              )}
            </button>

            <div className="text-center space-y-1">
              <p className="font-cinzel text-xs sm:text-sm font-bold text-maroon-900">
                {isSubmitting
                  ? tVoice("voiceModal.processing")
                  : isListening
                  ? tVoice("voiceModal.stopListening")
                  : isRequestingPermission
                  ? tVoice("ask.voicePermission")
                  : tVoice("voiceModal.startListening")}
              </p>
              {isListening && (
                <p className="text-xs font-serif text-[#8C6A18] animate-pulse">
                  {tVoice("voiceModal.listeningStatus")}
                </p>
              )}
              {!isListening && (isLoadingLocalVoice || isSpeaking) && (
                <p className="text-xs font-serif text-[#8C6A18] flex items-center justify-center gap-1.5">
                  {isLoadingLocalVoice ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                  )}
                  <span>{isLoadingLocalVoice ? "Loading voice..." : "Speaking greeting..."}</span>
                </p>
              )}
            </div>
          </div>

          {!recognitionSupported && (
            <p className="text-xs font-serif text-center text-maroon-800/80">
              {tVoice("voiceModal.unsupportedBrowser")}
            </p>
          )}

          {recognitionError && (
            <p className="text-xs font-serif text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2 text-center">
              {recognitionError}
            </p>
          )}

          {/* Transcription / Question Input */}
          <form onSubmit={handleSubmitQuestion} className="space-y-2.5">
            {interimTranscript && (
              <div
                dir={voiceLangOption.dir}
                className="rounded-xl bg-[#FAF5E9]/80 border border-[#B89550]/35 px-4 py-2 text-xs font-serif text-maroon-800"
              >
                <strong className="uppercase tracking-wider text-[10px] block text-[#8C6A18]">
                  {tVoice("voiceModal.liveTranscript")}
                </strong>
                <span>{interimTranscript}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                dir={voiceLangOption.dir}
                value={finalTranscript}
                onChange={(e) => {
                  clearSilenceTimer();
                  hasSpeechInSessionRef.current = false;
                  setFinalTranscript(e.target.value);
                }}
                placeholder={tVoice("voiceModal.textFallbackPlaceholder")}
                aria-label={tVoice("voiceModal.recognizedQuestion")}
                disabled={isSubmitting}
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#B89550]/45 text-sm font-serif text-maroon-950 focus:outline-none focus:border-[#B89550]"
              />
              <button
                type="submit"
                data-testid="voice-submit-btn"
                disabled={isSubmitting || !(finalTranscript || interimTranscript).trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-maroon-800 hover:bg-maroon-900 text-[#FFFDF7] font-cinzel text-xs font-bold disabled:opacity-45 transition-colors"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{tVoice("voiceModal.processing")}</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>{tVoice("voiceModal.submitQuestion")}</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {apiError && (
            <div className="rounded-xl bg-red-50 border border-red-300 px-4 py-3 text-xs font-serif text-red-800">
              {apiError}
            </div>
          )}

          {/* Answer Display (Text Only — No Answer Audio) */}
          {result && (
            <section
              data-testid="voice-answer-display"
              dir={voiceLangOption.dir}
              className="rounded-2xl bg-[#FAF5E9]/85 border border-[#B89550]/45 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B89550]/25 pb-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#B89550]" />
                  <span className="font-cinzel text-xs font-bold uppercase tracking-wider text-maroon-900">
                    {tVoice("nav.sourceTitle")}
                  </span>
                </div>
              </div>

              {result.citations.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {result.citations.map((c) => (
                    <span
                      key={c}
                      className="px-2.5 py-0.5 rounded-full bg-[#FFFDF7] border border-[#B89550]/40 font-cinzel text-[11px] font-bold text-[#8C6A18]"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              )}

              {result.sanskrit && (
                <div className="rounded-xl bg-[#FFFDF7] border border-[#B89550]/30 p-3.5">
                  <p className="font-sanskrit text-sm sm:text-base text-maroon-950 whitespace-pre-line leading-relaxed">
                    {result.sanskrit}
                  </p>
                </div>
              )}

              {voiceLang !== "en" && voiceLang !== "te" && (
                <p className="text-[11px] font-serif italic text-[#8C6A18]">
                  {tVoice("voiceModal.translationDisclaimer")}
                </p>
              )}

              {result.translation && (
                <p className="font-serif text-sm text-maroon-900 leading-relaxed">
                  {result.translation}
                </p>
              )}

              <p className="font-serif text-sm text-maroon-950/90 leading-relaxed whitespace-pre-line">
                {result.spokenSummary}
              </p>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleAskAnother}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFFDF7] border border-[#B89550]/50 text-xs font-cinzel font-bold text-maroon-900 hover:bg-[#F3E9D2]"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#8C6A18]" />
                  <span>{tVoice("voiceModal.askAnother")}</span>
                </button>
              </div>
            </section>
          )}

          {/* Example Voice Prompts */}
          <div
            data-testid="voice-example-prompts"
            className="pt-3 border-t border-[#B89550]/25 space-y-2.5"
          >
            <p className="flex items-center gap-1.5 font-cinzel text-[11px] font-bold uppercase tracking-wider text-[#8C6A18]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Try asking by voice or tap an example</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {VOICE_EXAMPLE_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleSelectExample(prompt)}
                  className="px-3 py-1.5 rounded-full bg-[#FAF5E9] hover:bg-[#F3E9D2] border border-[#B89550]/45 text-xs font-serif text-maroon-900 transition-colors disabled:opacity-50"
                >
                  &ldquo;{prompt}&rdquo;
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
