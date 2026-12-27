"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Mic,
  MicOff,
  X,
  Volume2,
  VolumeX,
  Loader2,
  Search,
  Compass,
  Sparkles,
  AlertCircle,
  Send,
  BookOpen,
} from "lucide-react";
import { useVoiceAssistant } from "@/lib/voice/useVoiceAssistant";
import {
  detectSpokenLanguage,
  extractVisiblePageContent,
  parseGlobalVoiceCommand,
  type GlobalVoiceLang,
} from "@/lib/voice/global-voice-commands";
import type { GlobalSearchResultItem } from "@/lib/search/global-search";

interface GlobalVoiceAssistantModalProps {
  open: boolean;
  onClose: () => void;
}

const UI_COPY: Record<
  GlobalVoiceLang,
  {
    title: string;
    subtitle: string;
    listening: string;
    processing: string;
    speaking: string;
    ready: string;
    startMic: string;
    stopMic: string;
    stopVoice: string;
    placeholder: string;
    recognizedLabel: string;
    responseLabel: string;
    examplesTitle: string;
    examples: string[];
    navigatedPrefix: string;
    searchPrefix: string;
    noSearchResults: string;
    noReadContent: string;
    stoppedSpeaking: string;
    scrolledDown: string;
    scrolledUp: string;
    wentBack: string;
    nothingToRepeat: string;
    questionError: string;
    voiceUnavailableNotice: string;
  }
> = {
  en: {
    title: "Global Ramayana Voice Assistant",
    subtitle: "Navigate, search, read aloud, or ask any Valmiki Ramayana question.",
    listening: "Listening... Speak your command or question",
    processing: "Processing...",
    speaking: "Speaking response...",
    ready: "Ready",
    startMic: "Start Listening",
    stopMic: "Stop Listening",
    stopVoice: "Stop Speaking",
    placeholder: "Or type a command / question (e.g., Open Kandas, Search Hanuman, Who is Sita?)",
    recognizedLabel: "Recognized Input",
    responseLabel: "Assistant Response",
    examplesTitle: "Example Voice Commands",
    examples: [
      "Open Home",
      "Open Kandas and Slokas",
      "Open Nitya Prerana",
      "Search Hanuman",
      "Who is Sita?",
      "Read this shloka",
      "Scroll down",
      "Go back",
    ],
    navigatedPrefix: "Opening",
    searchPrefix: "Search results for",
    noSearchResults: "No matching pages or entries found for",
    noReadContent: "No readable text found on this section of the page.",
    stoppedSpeaking: "Stopped speaking.",
    scrolledDown: "Scrolled down.",
    scrolledUp: "Scrolled up.",
    wentBack: "Returning to the previous page.",
    nothingToRepeat: "There is no previous response to repeat yet.",
    questionError: "Unable to process your question right now. Please try again.",
    voiceUnavailableNotice:
      "Browser speech voice for this language is unavailable; showing text response.",
  },
  te: {
    title: "గ్లోబల్ రామాయణ వాయిస్ అసిస్టెంట్",
    subtitle: "వెబ్‌సైట్ నావిగేషన్, వెతుకులాట, పఠనం లేదా రామాయణ ప్రశ్నలు అడగండి.",
    listening: "వింటోంది... మీ ఆదేశం లేదా ప్రశ్న చెప్పండి",
    processing: "పరిశీలిస్తోంది...",
    speaking: "సమాధానం చదువుతోంది...",
    ready: "సిద్ధంగా ఉంది",
    startMic: "మాట్లాడటం ప్రారంభించండి",
    stopMic: "వినడం ఆపండి",
    stopVoice: "మాట్లాడటం ఆపండి",
    placeholder: "లేదా ఇక్కడ టైప్ చేయండి (ఉదా: హోమ్ తెరవండి, హనుమాన్ వెతకండి)",
    recognizedLabel: "గుర్తించిన మాట",
    responseLabel: "సమాధానం",
    examplesTitle: "ఉదాహరణ వాయిస్ ఆదేశాలు",
    examples: [
      "హోమ్ తెరవండి",
      "కాండలు మరియు శ్లోకాలు",
      "నిత్య ప్రేరణ తెరవండి",
      "హనుమాన్ వెతకండి",
      "Who is Sita?",
      "శ్లోకం చదవండి",
    ],
    navigatedPrefix: "తెరుస్తోంది:",
    searchPrefix: "శోధన ఫలితాలు:",
    noSearchResults: "ఫలితాలు కనుగొనబడలేదు:",
    noReadContent: "ఈ పేజీలో చదవడానికి తగిన పాఠ్యం లేదు.",
    stoppedSpeaking: "మాట్లాడటం ఆపివేయబడింది.",
    scrolledDown: "క్రిందికి స్క్రోల్ చేయబడింది.",
    scrolledUp: "పైకి స్క్రోల్ చేయబడింది.",
    wentBack: "మునుపటి పేజీకి వెళ్తోంది.",
    nothingToRepeat: "మళ్ళీ చెప్పడానికి మునుపటి సమాధానం లేదు.",
    questionError: "ప్రశ్నను ప్రాసెస్ చేయలేకపోయాము. దయచేసి మళ్ళీ ప్రయత్నించండి.",
    voiceUnavailableNotice:
      "ఈ పరికరంలో ఈ భాష వాయిస్ అందుబాటులో లేదు; టెక్స్ట్ సమాధానం క్రింద ఉంది.",
  },
  hi: {
    title: "ग्लोबल रामायण वॉयस असिस्टेंट",
    subtitle: "वेबसाइट नेविगेशन, खोज, पाठ सुनने या रामायण प्रश्न पूछने के लिए बोलें।",
    listening: "सुन रहा है... अपना आदेश या प्रश्न बोलें",
    processing: "प्रक्रिया जारी है...",
    speaking: "उत्तर पढ़ रहा है...",
    ready: "तैयार",
    startMic: "बोलना शुरू करें",
    stopMic: "सुनना बंद करें",
    stopVoice: "बोलना बंद करें",
    placeholder: "या यहाँ टाइप करें (उदा: होम खोलें, हनुमान खोजें, Who is Sita?)",
    recognizedLabel: "पहचाना गया वाक्य",
    responseLabel: "सहायक उत्तर",
    examplesTitle: "उदाहरण वॉयस कमांड",
    examples: [
      "होम खोलें",
      "काण्ड और श्लोक खोलें",
      "नित्य प्रेरणा खोलें",
      "हनुमान खोजें",
      "Who is Sita?",
      "श्लोक पढ़ें",
    ],
    navigatedPrefix: "खोल रहा है:",
    searchPrefix: "खोज परिणाम:",
    noSearchResults: "कोई परिणाम नहीं मिला:",
    noReadContent: "इस पृष्ठ पर पढ़ने के लिए पाठ उपलब्ध नहीं है।",
    stoppedSpeaking: "बोलना बंद कर दिया गया है।",
    scrolledDown: "नीचे स्क्रॉल किया गया।",
    scrolledUp: "ऊपर स्क्रॉल किया गया।",
    wentBack: "पिछले पृष्ठ पर वापस जा रहे हैं।",
    nothingToRepeat: "दोहराने के लिए कोई पिछला उत्तर नहीं है।",
    questionError: "अभी प्रश्न संसाधित नहीं हो सका। कृपया पुनः प्रयास करें।",
    voiceUnavailableNotice:
      "इस ब्राउज़र में इस भाषा की आवाज़ उपलब्ध नहीं है; पाठ उत्तर नीचे दिखाया गया है।",
  },
};

export const GlobalVoiceAssistantModal: React.FC<GlobalVoiceAssistantModalProps> = ({
  open,
  onClose,
}) => {
  const router = useRouter();
  const pathname = usePathname() || "/";

  const [lang, setLang] = useState<GlobalVoiceLang>("en");
  const [textInput, setTextInput] = useState("");
  const [recognizedText, setRecognizedText] = useState("");
  const [responseText, setResponseText] = useState("");
  const [responseCitation, setResponseCitation] = useState("");
  const [searchResults, setSearchResults] = useState<GlobalSearchResultItem[]>([]);
  const [clarifyOptions, setClarifyOptions] = useState<
    Array<{ route: string; label: Record<GlobalVoiceLang, string> }>
  >([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [actionError, setActionError] = useState("");

  const lastSpokenRef = useRef("");
  const lastHandledSeqRef = useRef(0);

  const voice = useVoiceAssistant(lang);
  const copy = UI_COPY[lang];

  const speakResponse = useCallback(
    (text: string, targetLang: GlobalVoiceLang = lang) => {
      if (!text.trim()) return;
      lastSpokenRef.current = text;
      voice.speakText(text, targetLang === "te" ? "te" : targetLang === "hi" ? "hi" : "en");
    },
    [lang, voice]
  );

  const executeCommand = useCallback(
    async (rawInput: string) => {
      const trimmed = rawInput.trim();
      if (!trimmed) return;

      const activeLang = detectSpokenLanguage(trimmed, lang);
      const activeCopy = UI_COPY[activeLang];
      setRecognizedText(trimmed);
      setActionError("");
      setSearchResults([]);
      setClarifyOptions([]);
      setResponseCitation("");

      const cmd = parseGlobalVoiceCommand(trimmed);
      if (!cmd) return;

      if (cmd.type === "CONTROL") {
        if (cmd.action === "stop_speaking") {
          voice.stopSpeaking();
          setResponseText(activeCopy.stoppedSpeaking);
          return;
        }
        if (cmd.action === "scroll_down") {
          window.scrollBy({ top: 420, behavior: "smooth" });
          setResponseText(activeCopy.scrolledDown);
          speakResponse(activeCopy.scrolledDown, activeLang);
          return;
        }
        if (cmd.action === "scroll_up") {
          window.scrollBy({ top: -420, behavior: "smooth" });
          setResponseText(activeCopy.scrolledUp);
          speakResponse(activeCopy.scrolledUp, activeLang);
          return;
        }
        if (cmd.action === "go_back") {
          setResponseText(activeCopy.wentBack);
          speakResponse(activeCopy.wentBack, activeLang);
          router.back();
          return;
        }
        if (cmd.action === "go_home") {
          const msg = `${activeCopy.navigatedPrefix} ${UI_COPY[activeLang].examples[0]}`;
          setResponseText(msg);
          if (pathname !== "/") router.push("/");
          return;
        }
        if (cmd.action === "repeat") {
          if (lastSpokenRef.current) {
            setResponseText(lastSpokenRef.current);
            speakResponse(lastSpokenRef.current, activeLang);
          } else {
            setResponseText(activeCopy.nothingToRepeat);
          }
          return;
        }
        if (cmd.action === "close") {
          voice.cancelListening();
          voice.stopSpeaking();
          onClose();
          return;
        }
      }

      if (cmd.type === "NAVIGATE") {
        const destLabel = cmd.label[activeLang];
        const msg = `${activeCopy.navigatedPrefix} ${destLabel}.`;
        setResponseText(msg);
        speakResponse(msg, activeLang);
        if (pathname !== cmd.route) {
          router.push(cmd.route);
        }
        return;
      }

      if (cmd.type === "CLARIFY_MATCHES") {
        const labels = cmd.options.map((o) => o.label[activeLang]).join(", ");
        const msg =
          activeLang === "te"
            ? `"${cmd.query}" కు సరిపోయే అనేక పేజీలు ఉన్నాయి: ${labels}. దయచేసి ఒకదాన్ని ఎంచుకోండి.`
            : activeLang === "hi"
            ? `"${cmd.query}" से कई पृष्ठ मेल खाते हैं: ${labels}। कृपया एक चुनें।`
            : `Multiple pages match "${cmd.query}": ${labels}. Please choose one below.`;
        setClarifyOptions(cmd.options);
        setResponseText(msg);
        speakResponse(msg, activeLang);
        return;
      }

      if (cmd.type === "READ_ALOUD") {
        const content = extractVisiblePageContent(document, cmd.target);
        if (!content) {
          setResponseText(activeCopy.noReadContent);
          speakResponse(activeCopy.noReadContent, activeLang);
          return;
        }
        setResponseText(content);
        speakResponse(content, activeLang);
        return;
      }

      if (cmd.type === "SEARCH") {
        setIsProcessing(true);
        try {
          const res = await fetch(
            `/api/search?q=${encodeURIComponent(cmd.query)}&limit=6`
          );
          const data = await res.json();
          const results: GlobalSearchResultItem[] = Array.isArray(data?.results)
            ? data.results
            : [];
          setSearchResults(results);
          if (results.length > 0) {
            const msg = `${activeCopy.searchPrefix} "${cmd.query}" (${results.length}).`;
            setResponseText(msg);
            speakResponse(msg, activeLang);
          } else {
            const msg = `${activeCopy.noSearchResults} "${cmd.query}".`;
            setResponseText(msg);
            speakResponse(msg, activeLang);
          }
        } catch {
          setActionError(activeCopy.questionError);
        } finally {
          setIsProcessing(false);
        }
        return;
      }

      if (cmd.type === "QUESTION") {
        setIsProcessing(true);
        try {
          const res = await fetch("/api/ask", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question: cmd.question }),
          });
          const data = await res.json();
          const p3 = data?.phase3Answer;
          const inc = p3?.relevantIncidents?.[0];
          const text =
            inc?.completeRelevantStory ||
            inc?.whatActuallyHappened ||
            p3?.clarificationQuestion ||
            data?.answer?.directAnswer ||
            data?.answer?.story ||
            activeCopy.questionError;
          setResponseText(text);
          if (inc?.kandaName && inc?.exactShlokaRef) {
            setResponseCitation(`${inc.kandaName} · ${inc.exactShlokaRef}`);
          }
          speakResponse(text, activeLang);
        } catch {
          setActionError(activeCopy.questionError);
        } finally {
          setIsProcessing(false);
        }
      }
    },
    [lang, onClose, pathname, router, speakResponse, voice]
  );

  // Trigger command execution when a new final speech result arrives
  useEffect(() => {
    if (!open) return;
    if (voice.finalResultSeq > 0 && voice.finalResultSeq !== lastHandledSeqRef.current) {
      lastHandledSeqRef.current = voice.finalResultSeq;
      const spoken = voice.finalTranscript.trim();
      if (spoken) {
        voice.clearTranscripts();
        void executeCommand(spoken);
      }
    }
  }, [open, voice, executeCommand]);

  // Cleanup recognition and speech on close or unmount
  useEffect(() => {
    if (!open) {
      voice.cancelListening();
      voice.stopSpeaking();
    }
  }, [open, voice]);

  useEffect(() => {
    return () => {
      voice.cancelListening();
      voice.stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!open) return null;

  const statusLabel = voice.isListening
    ? copy.listening
    : isProcessing
    ? copy.processing
    : voice.isSpeaking
    ? copy.speaking
    : copy.ready;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      data-testid="global-voice-assistant-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#FFFDF7] dark:bg-[#1E1613] border-2 border-[#B89550]/60 shadow-2xl p-4 sm:p-6 space-y-4 text-[#2C1810] dark:text-[#F5E6D3]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#B89550]/25 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#8C2D19] to-[#6B1D0E] text-[#F7E7B4] flex items-center justify-center shadow-xs flex-shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-cinzel text-base sm:text-lg font-bold text-[#6B1D0E] dark:text-[#E5C55D]">
                {copy.title}
              </h2>
              <p className="text-xs text-[#6E5340] dark:text-[#C8B29C]">{copy.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              voice.cancelListening();
              voice.stopSpeaking();
              onClose();
            }}
            aria-label="Close Global Voice Assistant"
            data-testid="global-voice-close-button"
            className="p-2 rounded-xl border border-[#B89550]/40 hover:bg-[#FAF5E9] dark:hover:bg-[#2A1F1A] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Language Selector & Status Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/40 p-1">
            {(
              [
                { code: "en", label: "English" },
                { code: "te", label: "తెలుగు" },
                { code: "hi", label: "हिन्दी" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLang(opt.code)}
                data-testid={`global-voice-lang-${opt.code}`}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                  lang === opt.code
                    ? "bg-[#8C2D19] text-[#FFFDF7]"
                    : "text-[#6E5340] dark:text-[#C8B29C] hover:bg-[#F3E9D2]/60"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span
            data-testid="global-voice-status"
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
              voice.isListening
                ? "bg-red-50 text-red-800 border-red-300 dark:bg-red-950/40 dark:text-red-200"
                : isProcessing
                ? "bg-amber-50 text-amber-900 border-amber-300"
                : voice.isSpeaking
                ? "bg-emerald-50 text-emerald-900 border-emerald-300"
                : "bg-[#FAF5E9] text-[#6E5340] border-[#B89550]/40 dark:bg-[#261B17] dark:text-[#E5C55D]"
            }`}
          >
            {isProcessing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : voice.isListening ? (
              <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
            ) : voice.isSpeaking ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : null}
            <span>{statusLabel}</span>
          </span>
        </div>

        {/* Mic Controls & Text Command Bar */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (voice.isListening) {
                  voice.stopListening();
                } else {
                  voice.clearTranscripts();
                  voice.startListening();
                }
              }}
              data-testid="global-voice-mic-toggle"
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-xs transition-colors ${
                voice.isListening
                  ? "bg-red-700 hover:bg-red-800 text-white"
                  : "bg-[#8C2D19] hover:bg-[#6B1D0E] text-[#FFFDF7]"
              }`}
            >
              {voice.isListening ? (
                <>
                  <MicOff className="w-4 h-4" />
                  <span>{copy.stopMic}</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  <span>{copy.startMic}</span>
                </>
              )}
            </button>

            {voice.isSpeaking && (
              <button
                type="button"
                onClick={() => voice.stopSpeaking()}
                data-testid="global-voice-stop-speaking"
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#B89550]/50 bg-[#FAF5E9] hover:bg-[#F3E9D2] text-xs font-semibold text-[#6B1D0E]"
              >
                <VolumeX className="w-4 h-4" />
                <span>{copy.stopVoice}</span>
              </button>
            )}
          </div>

          <form
            className="flex-1 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!textInput.trim()) return;
              const q = textInput;
              setTextInput("");
              void executeCommand(q);
            }}
          >
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={copy.placeholder}
              data-testid="global-voice-text-input"
              className="flex-1 min-w-0 rounded-xl border border-[#B89550]/50 bg-white dark:bg-[#261B17] px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#8C2D19]"
            />
            <button
              type="submit"
              aria-label="Run voice command"
              data-testid="global-voice-submit"
              className="px-3.5 py-2 rounded-xl bg-[#B89550]/20 hover:bg-[#B89550]/35 border border-[#B89550]/50 text-[#6B1D0E] dark:text-[#E5C55D]"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Errors / Unsupported Voice Notice */}
        {(voice.recognitionError || actionError) && (
          <div
            role="alert"
            data-testid="global-voice-error"
            className="flex items-start gap-2 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-800 px-3.5 py-2.5 text-xs sm:text-sm text-red-900 dark:text-red-200"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{voice.recognitionError || actionError}</span>
          </div>
        )}

        {!voice.hasCompatibleTtsVoice && responseText && lang !== "te" && (
          <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-300/60 rounded-xl px-3 py-2">
            {copy.voiceUnavailableNotice}
          </p>
        )}

        {/* Live Interim / Recognized Speech */}
        {(voice.interimTranscript || recognizedText) && (
          <div
            data-testid="global-voice-recognized"
            className="rounded-2xl bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/35 px-4 py-2.5"
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6A18] dark:text-[#E5C55D]">
              {copy.recognizedLabel}
            </p>
            <p className="text-sm font-serif mt-0.5">
              {voice.interimTranscript || recognizedText}
            </p>
          </div>
        )}

        {/* Assistant Response */}
        {responseText && (
          <div
            data-testid="global-voice-response"
            className="rounded-2xl bg-white dark:bg-[#261B17] border border-[#B89550]/50 p-4 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#8C2D19] dark:text-[#E5C55D]">
                {copy.responseLabel}
              </span>
              {responseCitation && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-[#FAF5E9] dark:bg-[#33241F] border border-[#B89550]/40">
                  <BookOpen className="w-3 h-3" />
                  {responseCitation}
                </span>
              )}
            </div>
            <p className="text-sm font-serif leading-relaxed">{responseText}</p>
          </div>
        )}

        {/* Clarification Page Options */}
        {clarifyOptions.length > 0 && (
          <div data-testid="global-voice-clarify-options" className="flex flex-wrap gap-2">
            {clarifyOptions.map((opt) => (
              <button
                key={opt.route}
                type="button"
                onClick={() => {
                  if (pathname !== opt.route) router.push(opt.route);
                  onClose();
                }}
                className="px-3.5 py-2 rounded-xl border border-[#B89550]/50 bg-[#FAF5E9] hover:bg-[#F3E9D2] dark:bg-[#261B17] dark:hover:bg-[#33241F] text-xs sm:text-sm font-semibold text-[#6B1D0E] dark:text-[#E5C55D] transition-colors"
              >
                {opt.label[lang]}
              </button>
            ))}
          </div>
        )}

        {/* Global Search Results */}
        {searchResults.length > 0 && (
          <div data-testid="global-voice-search-results" className="space-y-2">
            {searchResults.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => onClose()}
                className="flex items-start gap-2.5 rounded-xl border border-[#B89550]/35 bg-[#FAF5E9]/70 hover:bg-[#FAF5E9] dark:bg-[#261B17] dark:hover:bg-[#33241F] px-3.5 py-2.5 transition-colors"
              >
                <Search className="w-4 h-4 text-[#8C2D19] dark:text-[#E5C55D] mt-0.5 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold truncate">{item.title}</p>
                  <p className="text-xs text-[#6E5340] dark:text-[#C8B29C] line-clamp-1">
                    {item.subtitle}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Example Commands */}
        <div className="pt-1 border-t border-[#B89550]/20">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#6E5340] dark:text-[#C8B29C] mb-2">
            <Compass className="w-3.5 h-3.5" />
            <span>{copy.examplesTitle}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {copy.examples.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => void executeCommand(ex)}
                className="px-2.5 py-1 rounded-full text-xs bg-[#FAF5E9] hover:bg-[#F3E9D2] dark:bg-[#261B17] dark:hover:bg-[#33241F] border border-[#B89550]/35 transition-colors"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
