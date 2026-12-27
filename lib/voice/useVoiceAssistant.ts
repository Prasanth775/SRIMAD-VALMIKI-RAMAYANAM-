"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getLanguageOption, type SupportedLanguage } from "../i18n/languages";
import { synthesizeTeluguSpeechWav } from "./piper-telugu-tts";

export const VOICE_RATE_STORAGE_KEY = "rgpt_voice_rate";

export interface VoiceMatchResult {
  voice: SpeechSynthesisVoice | null;
  exactLocaleMatch: boolean;
  anyCompatibleMatch: boolean;
}

export function selectCompatibleVoice(
  voices: SpeechSynthesisVoice[],
  targetLocale: string
): VoiceMatchResult {
  const lowerLocale = targetLocale.toLowerCase();
  const baseLang = lowerLocale.split("-")[0];

  const exact = voices.find((v) => v.lang.toLowerCase() === lowerLocale) || null;
  if (exact) {
    return { voice: exact, exactLocaleMatch: true, anyCompatibleMatch: true };
  }

  const prefix =
    voices.find((v) => v.lang.toLowerCase().startsWith(`${baseLang}-`)) ||
    voices.find((v) => v.lang.toLowerCase() === baseLang) ||
    null;

  return {
    voice: prefix,
    exactLocaleMatch: false,
    anyCompatibleMatch: Boolean(prefix),
  };
}

export const VOICE_GREETING_LANGUAGES = new Set<SupportedLanguage>(["en", "te", "hi"]);

export function hasVoiceGreetingSupport(lang: SupportedLanguage): boolean {
  return VOICE_GREETING_LANGUAGES.has(lang);
}

export function getGreetingForLanguage(lang: SupportedLanguage): {
  locale: string;
  text: string;
  englishName: string;
  nativeName: string;
  supported: boolean;
} {
  const found = getLanguageOption(lang);
  const supported = hasVoiceGreetingSupport(lang);
  return {
    locale: found.locale,
    text: supported ? found.voiceGreeting : "",
    englishName: found.englishName,
    nativeName: found.nativeName,
    supported,
  };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function useVoiceAssistant(language: SupportedLanguage) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [rate, setRateState] = useState<number>(0.95);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [isLoadingLocalVoice, setIsLoadingLocalVoice] = useState(false);
  const [ttsEngineLabel, setTtsEngineLabel] = useState<string>("");
  const localAudioRef = useRef<HTMLAudioElement | null>(null);
  const localAudioUrlRef = useRef<string | null>(null);
  const piperSpeakSeqRef = useRef(0);
  const speechWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Speech recognition state
  const [recognitionSupported, setRecognitionSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const [languageChangedWhileListening, setLanguageChangedWhileListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [finalTranscript, setFinalTranscript] = useState("");
  const [finalResultSeq, setFinalResultSeq] = useState(0);
  const [recognitionError, setRecognitionError] = useState("");
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    try {
      const savedRate = Number(localStorage.getItem(VOICE_RATE_STORAGE_KEY));
      if (Number.isFinite(savedRate) && savedRate >= 0.6 && savedRate <= 1.5) {
        setRateState(savedRate);
      }
    } catch {
      // ignore
    }

    if (typeof window !== "undefined") {
      if ("speechSynthesis" in window) {
        setIsSupported(true);
        const loadVoices = () => {
          const list = window.speechSynthesis.getVoices() || [];
          setVoices(list);
        };
        loadVoices();
        window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
      }

      const SpeechRec =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      setRecognitionSupported(Boolean(SpeechRec));
    }

    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (localAudioRef.current) {
        localAudioRef.current.pause();
        localAudioRef.current = null;
      }
      if (localAudioUrlRef.current) {
        URL.revokeObjectURL(localAudioUrlRef.current);
        localAudioUrlRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  // Stop speech and active mic when language changes to prevent mixed-language playback
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      setIsListening(false);
      setIsRequestingPermission(false);
      setInterimTranscript("");
      setLanguageChangedWhileListening(true);
    }
  }, [language]);

  const setRate = useCallback((nextRate: number) => {
    const clamped = Math.max(0.6, Math.min(1.5, nextRate));
    setRateState(clamped);
    try {
      localStorage.setItem(VOICE_RATE_STORAGE_KEY, String(clamped));
    } catch {
      // ignore
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    piperSpeakSeqRef.current += 1;
    if (speechWatchdogRef.current) {
      clearTimeout(speechWatchdogRef.current);
      speechWatchdogRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (localAudioRef.current) {
      try {
        localAudioRef.current.pause();
        localAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      localAudioRef.current = null;
    }
    if (localAudioUrlRef.current) {
      URL.revokeObjectURL(localAudioUrlRef.current);
      localAudioUrlRef.current = null;
    }
    setIsLoadingLocalVoice(false);
    setIsSpeaking(false);
    setIsPaused(false);
  }, []);

  const pauseSpeaking = useCallback(() => {
    if (localAudioRef.current && !localAudioRef.current.paused) {
      localAudioRef.current.pause();
      setIsPaused(true);
      return;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, []);

  const resumeSpeaking = useCallback(() => {
    if (localAudioRef.current && localAudioRef.current.paused) {
      void localAudioRef.current.play();
      setIsPaused(false);
      return;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  }, []);

  const speakWithLocalPiperTelugu = useCallback(
    (trimmed: string, unavailableTemplate?: string) => {
      const seq = ++piperSpeakSeqRef.current;
      setIsLoadingLocalVoice(true);
      setStatusMessage("తెలుగు ఆఫ్‌లైన్ వాయిస్ సిద్ధమవుతోంది...");
      setTtsEngineLabel("Local Piper Neural (te_IN-padmavathi-medium)");

      void (async () => {
        try {
          const { wavBuffer } = await synthesizeTeluguSpeechWav(trimmed, rate);
          if (piperSpeakSeqRef.current !== seq) return;

          const blob = new Blob([wavBuffer], { type: "audio/wav" });
          const url = URL.createObjectURL(blob);
          if (localAudioUrlRef.current) {
            URL.revokeObjectURL(localAudioUrlRef.current);
          }
          localAudioUrlRef.current = url;

          const audio = new Audio(url);
          localAudioRef.current = audio;

          audio.onplay = () => {
            if (piperSpeakSeqRef.current !== seq) return;
            setIsLoadingLocalVoice(false);
            setIsSpeaking(true);
            setIsPaused(false);
            setStatusMessage("");
          };
          audio.onended = () => {
            if (piperSpeakSeqRef.current !== seq) return;
            setIsSpeaking(false);
            setIsPaused(false);
          };
          audio.onerror = () => {
            if (piperSpeakSeqRef.current !== seq) return;
            setIsLoadingLocalVoice(false);
            setIsSpeaking(false);
            setIsPaused(false);
            setStatusMessage(
              (unavailableTemplate || "తెలుగు వాయిస్ ప్లే చేయడంలో సమస్య ఏర్పడింది.").replace(
                "{lang}",
                "తెలుగు"
              )
            );
          };

          await audio.play();
        } catch (err: any) {
          if (piperSpeakSeqRef.current !== seq) return;
          setIsLoadingLocalVoice(false);
          setIsSpeaking(false);
          setIsPaused(false);
          const isAutoplayBlocked =
            err?.name === "NotAllowedError" ||
            /notallowed|interact|autoplay|user gesture/i.test(String(err?.message || ""));
          if (isAutoplayBlocked) {
            setStatusMessage("స్వాగత సందేశాన్ని వినడానికి 'Tap to Play' పై నొక్కండి.");
            return;
          }
          // Fallback to browser SpeechSynthesis if a compatible Telugu voice is available
          if (typeof window !== "undefined" && "speechSynthesis" in window) {
            const synthVoices = window.speechSynthesis.getVoices() || [];
            const teMatch = selectCompatibleVoice(synthVoices, "te-IN");
            if (teMatch.anyCompatibleMatch) {
              const u = new SpeechSynthesisUtterance(trimmed);
              u.lang = "te-IN";
              u.rate = rate;
              if (teMatch.voice) u.voice = teMatch.voice;
              u.onstart = () => {
                setIsSpeaking(true);
                setStatusMessage("");
              };
              u.onend = () => setIsSpeaking(false);
              u.onerror = () => setIsSpeaking(false);
              window.speechSynthesis.speak(u);
              return;
            }
          }
          setStatusMessage(
            (unavailableTemplate || "తెలుగు ఆఫ్‌లైన్ వాయిస్ లోడ్ కాలేదు. టెక్స్ట్ సమాధానం క్రింద ఉంది.").replace(
              "{lang}",
              "తెలుగు"
            )
          );
        }
      })();
      return true;
    },
    [rate]
  );

  const speakText = useCallback(
    (textToSpeak: string, unavailableTemplate?: string) => {
      const trimmed = (textToSpeak || "").trim();
      if (!trimmed) return false;

      // Cancel any active speech before starting new utterance
      stopSpeaking();

      const meta = getLanguageOption(language);
      const hasSpeechSynth =
        typeof window !== "undefined" && "speechSynthesis" in window;
      const currentVoices = hasSpeechSynth
        ? voices.length > 0
          ? voices
          : window.speechSynthesis.getVoices() || []
        : [];
      const match = selectCompatibleVoice(currentVoices, meta.locale);

      // For Telugu without a compatible browser te-IN voice, use local offline Piper neural TTS
      if (language === "te" && !match.anyCompatibleMatch) {
        return speakWithLocalPiperTelugu(trimmed, unavailableTemplate);
      }

      if (!hasSpeechSynth) {
        setStatusMessage(
          unavailableTemplate || "Speech synthesis is not supported in this browser."
        );
        return false;
      }

      // Never silently use an unrelated English voice for a non-English language
      if (
        (currentVoices.length > 0 && !match.anyCompatibleMatch) ||
        (currentVoices.length === 0 && language !== "en")
      ) {
        const msg = (
          unavailableTemplate ||
          `No compatible ${meta.englishName} (${meta.locale}) voice is installed on this device.`
        ).replace("{lang}", meta.nativeName);
        setStatusMessage(msg);
        return false;
      }

      setTtsEngineLabel("Browser SpeechSynthesis");
      const utterance = new SpeechSynthesisUtterance(trimmed);
      utterance.lang = meta.locale;
      utterance.rate = rate;
      if (match.voice) {
        utterance.voice = match.voice;
      }

      let started = false;
      utterance.onstart = () => {
        started = true;
        if (speechWatchdogRef.current) {
          clearTimeout(speechWatchdogRef.current);
          speechWatchdogRef.current = null;
        }
        setIsSpeaking(true);
        setIsPaused(false);
        setStatusMessage("");
      };
      utterance.onend = () => {
        if (speechWatchdogRef.current) {
          clearTimeout(speechWatchdogRef.current);
          speechWatchdogRef.current = null;
        }
        setIsSpeaking(false);
        setIsPaused(false);
      };
      utterance.onerror = () => {
        if (speechWatchdogRef.current) {
          clearTimeout(speechWatchdogRef.current);
          speechWatchdogRef.current = null;
        }
        setIsSpeaking(false);
        setIsPaused(false);
        const msg = (
          unavailableTemplate ||
          `Unable to play ${meta.englishName} voice on this device.`
        ).replace("{lang}", meta.nativeName);
        setStatusMessage(msg);
      };

      window.speechSynthesis.speak(utterance);
      // If mobile/desktop browser blocks autoplay outside user gesture, clear stuck state and prompt tap
      speechWatchdogRef.current = setTimeout(() => {
        speechWatchdogRef.current = null;
        if (!started && typeof window !== "undefined" && !window.speechSynthesis.speaking) {
          setIsSpeaking(false);
          setIsPaused(false);
          setStatusMessage("Tap 'Tap to Play' to hear the welcome message.");
        }
      }, 900);
      return true;
    },
    [language, rate, voices, stopSpeaking, speakWithLocalPiperTelugu]
  );

  const speakWelcome = useCallback(
    (unavailableTemplate?: string) => {
      const greeting = getGreetingForLanguage(language);
      if (!greeting.supported || !greeting.text) {
        return false;
      }
      return speakText(greeting.text, unavailableTemplate);
    },
    [language, speakText]
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
    setIsRequestingPermission(false);
  }, []);

  const cancelListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setIsRequestingPermission(false);
    setInterimTranscript("");
    setFinalTranscript("");
    setRecognitionError("");
  }, []);

  const clearLanguageNotice = useCallback(() => {
    setLanguageChangedWhileListening(false);
  }, []);

  const startListening = useCallback(
    (errorMessages?: {
      unsupported?: string;
      permission?: string;
      noSpeech?: string;
      failed?: string;
      continuous?: boolean;
    }) => {
      if (typeof window === "undefined") return false;
      const SpeechRec =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRec) {
        setRecognitionError(
          errorMessages?.unsupported ||
            "Speech recognition is not supported in this browser."
        );
        return false;
      }

      // Prevent simultaneous microphone sessions
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }

      // Stop speaking before listening so mic does not capture TTS output
      stopSpeaking();

      const meta = getLanguageOption(language);
      const isMobileUa =
        typeof navigator !== "undefined" &&
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      const rec: SpeechRecognitionInstance = new SpeechRec();
      rec.lang = meta.locale;
      rec.interimResults = true;
      rec.continuous = isMobileUa ? false : Boolean(errorMessages?.continuous);
      rec.maxAlternatives = 3;

      setRecognitionError("");
      setInterimTranscript("");
      setLanguageChangedWhileListening(false);
      setIsRequestingPermission(true);

      let lastProcessedFinal = "";

      rec.onstart = () => {
        if (recognitionRef.current !== rec) return;
        setIsRequestingPermission(false);
        setIsListening(true);
      };

      rec.onresult = (event: any) => {
        if (recognitionRef.current !== rec) return;
        let interim = "";
        let finalStr = "";
        const startIdx = typeof event.resultIndex === "number" ? event.resultIndex : 0;
        for (let i = startIdx; i < event.results.length; i++) {
          const chunk = event.results[i]?.[0]?.transcript || "";
          if (event.results[i]?.isFinal) {
            finalStr += (finalStr ? " " : "") + chunk.trim();
          } else {
            interim += (interim ? " " : "") + chunk.trim();
          }
        }
        if (interim) {
          setInterimTranscript(interim.trim());
        }
        const cleanFinal = finalStr.trim();
        if (cleanFinal && cleanFinal !== lastProcessedFinal) {
          lastProcessedFinal = cleanFinal;
          setFinalTranscript((prev) => (prev ? `${prev} ${cleanFinal}` : cleanFinal));
          setFinalResultSeq((seq) => seq + 1);
          setInterimTranscript("");
        }
      };

      rec.onerror = (event: any) => {
        if (recognitionRef.current !== rec) return;
        setIsRequestingPermission(false);
        setIsListening(false);
        recognitionRef.current = null;
        const errCode = event?.error || "";
        if (errCode === "not-allowed" || errCode === "service-not-allowed") {
          setRecognitionError(
            errorMessages?.permission || "Microphone permission denied."
          );
        } else if (errCode === "audio-capture") {
          setRecognitionError(
            errorMessages?.permission || "No microphone detected. Please check device permissions."
          );
        } else if (errCode === "no-speech") {
          setRecognitionError(
            errorMessages?.noSpeech || "No speech detected. Please try again."
          );
        } else if (errCode !== "aborted") {
          setRecognitionError(
            errorMessages?.failed || "Speech recognition failed. Please retry."
          );
        }
      };

      rec.onend = () => {
        if (recognitionRef.current !== rec) return;
        setIsRequestingPermission(false);
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      try {
        rec.start();
        return true;
      } catch {
        setIsRequestingPermission(false);
        setIsListening(false);
        recognitionRef.current = null;
        setRecognitionError(
          errorMessages?.failed || "Unable to start microphone."
        );
        return false;
      }
    },
    [language, stopSpeaking]
  );

  const clearTranscripts = useCallback(() => {
    setInterimTranscript("");
    setFinalTranscript("");
    setRecognitionError("");
  }, []);

  const clearStatus = useCallback(() => setStatusMessage(""), []);

  const activeLocale = getLanguageOption(language).locale;
  const hasCompatibleTtsVoice = selectCompatibleVoice(voices, activeLocale).anyCompatibleMatch;

  return {
    isSpeaking,
    isPaused,
    isLoadingLocalVoice,
    ttsEngineLabel,
    isSupported,
    voices,
    activeLocale,
    hasCompatibleTtsVoice,
    rate,
    setRate,
    statusMessage,
    clearStatus,
    speakWelcome,
    speakText,
    pauseSpeaking,
    resumeSpeaking,
    stopSpeaking,
    recognitionSupported,
    isListening,
    isRequestingPermission,
    languageChangedWhileListening,
    clearLanguageNotice,
    interimTranscript,
    finalTranscript,
    finalResultSeq,
    setFinalTranscript,
    recognitionError,
    startListening,
    stopListening,
    cancelListening,
    clearTranscripts,
  };
}
