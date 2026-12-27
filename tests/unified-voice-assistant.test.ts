import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  VOICE_ASSISTANT_LANGUAGES,
  VOICE_EXAMPLE_PROMPTS,
  isUnclearVoiceTranscript,
  extractVoiceAnswerSummary,
  resolveVoiceAssistantLanguage,
} from "@/components/VoiceAssistantModal";
import { AVAILABLE_UI_LANGUAGES, type SupportedLanguage } from "@/lib/i18n/languages";
import { getGreetingForLanguage, hasVoiceGreetingSupport } from "@/lib/voice/useVoiceAssistant";
import { resolveHeaderVoiceQuestion } from "@/lib/voice/header-voice-qa";
import { POST as askPost } from "@/app/api/ask/route";

const ROOT = process.cwd();

const EXPECTED_GREETINGS: Record<string, string> = {
  en: "Welcome to Shrimad Valmiki Ramayana. How can I help you today?",
  te: "శ్రీమద్ వాల్మీకి రామాయణంలోకి మీకు స్వాగతం. ఈ రోజు నేను మీకు ఎలా సహాయపడగలను?",
  hi: "श्रीमद् वाल्मीकि रामायण में आपका स्वागत है। आज मैं आपकी कैसे सहायता कर सकता हूँ?",
};

const NON_GREETING_LANGS = ["ta", "kn", "bn", "mr", "gu", "ml", "pa"] as const;

describe("Unified Ramayana Voice Assistant (Header & Ask Page)", () => {
  it("restricts Voice Assistant dropdown to Telugu, English, and Hindi (defaulting to Telugu) while keeping 10 website UI languages", () => {
    expect(VOICE_ASSISTANT_LANGUAGES.map((l) => l.code)).toEqual(["te", "en", "hi"]);
    expect(resolveVoiceAssistantLanguage(undefined)).toBe("te");
    expect(resolveVoiceAssistantLanguage("ta")).toBe("te");
    expect(resolveVoiceAssistantLanguage("en")).toBe("en");
    expect(resolveVoiceAssistantLanguage("hi")).toBe("hi");

    const modalSrc = fs.readFileSync(path.join(ROOT, "components/VoiceAssistantModal.tsx"), "utf8");
    expect(modalSrc).toContain("VOICE_ASSISTANT_LANGUAGES.map");
    expect(modalSrc).not.toContain("AVAILABLE_UI_LANGUAGES");

    expect(AVAILABLE_UI_LANGUAGES).toHaveLength(10);
  });

  it("supports Voice Assistant greeting ONLY for Telugu, English, and Hindi while keeping all 10 UI languages", () => {
    expect(AVAILABLE_UI_LANGUAGES).toHaveLength(10);
    for (const code of ["en", "te", "hi"] as const) {
      expect(hasVoiceGreetingSupport(code)).toBe(true);
      const greeting = getGreetingForLanguage(code);
      expect(greeting.supported).toBe(true);
      expect(greeting.text).toBe(EXPECTED_GREETINGS[code]);
    }
    for (const code of NON_GREETING_LANGS) {
      expect(hasVoiceGreetingSupport(code as SupportedLanguage)).toBe(false);
      const greeting = getGreetingForLanguage(code as SupportedLanguage);
      expect(greeting.supported).toBe(false);
      expect(greeting.text).toBe("");
    }
  });

  it("connects both Header and QuestionInput entry points to VoiceAssistantModal with text-only answers", () => {
    const headerSrc = fs.readFileSync(path.join(ROOT, "components/Header.tsx"), "utf8");
    const questionInputSrc = fs.readFileSync(path.join(ROOT, "components/QuestionInput.tsx"), "utf8");
    const modalSrc = fs.readFileSync(path.join(ROOT, "components/VoiceAssistantModal.tsx"), "utf8");
    const askPageSrc = fs.readFileSync(path.join(ROOT, "app/ask/page.tsx"), "utf8");

    expect(headerSrc).toContain("<VoiceAssistantModal");
    expect(questionInputSrc).toContain("<VoiceAssistantModal");
    expect(modalSrc).toContain('tVoice("voiceModal.title")');
    expect(modalSrc).toContain('tVoice("voiceModal.multiLanguage")');
    expect(modalSrc).toContain('tVoice("voiceModal.speakSubtitle")');
    expect(modalSrc).toContain('data-testid="voice-language-select"');
    expect(modalSrc).toContain('data-testid="voice-central-mic"');
    expect(modalSrc).toContain('data-testid="voice-example-prompts"');
    expect(modalSrc).toContain("speakWelcome");

    // Answers must be text-only (no answer audio playback or answer TTS controls)
    expect(modalSrc).not.toContain("speakText(");
    expect(modalSrc).not.toContain('data-testid="voice-answer-display"');
    expect(modalSrc).not.toContain('data-testid="voice-speak-answer"');
    expect(modalSrc).not.toContain('data-testid="voice-pause-answer"');
    expect(modalSrc).not.toContain('data-testid="voice-resume-answer"');
    expect(modalSrc).not.toContain('data-testid="voice-stop-answer"');
    expect(askPageSrc).not.toContain("speakText(");
    expect(askPageSrc).not.toContain('data-testid="ask-voice-answer-bar"');
    expect(questionInputSrc).toContain("onSubmitQuestion");
  });

  it("produces identical /api/ask response structure for manually typed vs voice-submitted equivalent questions", async () => {
    const query = "How can I overcome fear and anxiety?";
    const makeReq = () =>
      new Request("http://localhost:3000/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: query, previousPhase3Answer: null }),
      });

    const manualRes = await askPost(makeReq() as any);
    const voiceRes = await askPost(makeReq() as any);
    expect(manualRes.status).toBe(200);
    expect(voiceRes.status).toBe(200);

    const manualJson = await manualRes.json();
    const voiceJson = await voiceRes.json();
    expect(voiceJson.phase3Answer).toEqual(manualJson.phase3Answer);
    expect(voiceJson.answer).toEqual(manualJson.answer);
  });

  it("validates example prompts and routes voice questions through /api/ask", async () => {
    expect(VOICE_EXAMPLE_PROMPTS).toHaveLength(4);
    expect(isUnclearVoiceTranscript("uh")).toBe(true);
    expect(isUnclearVoiceTranscript("How can I overcome fear and anxiety?")).toBe(false);

    const resolved = await resolveHeaderVoiceQuestion(
      VOICE_EXAMPLE_PROMPTS[0],
      "en",
      null,
      [],
      {
        ask: async (body) => {
          const req = new Request("http://localhost:3000/api/ask", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          const res = await askPost(req as any);
          const data = await res.json();
          return { ok: res.ok, data };
        },
        character: async () => ({ ok: false, data: {} }),
        incidents: async () => ({ ok: false, data: {} }),
      }
    );

    expect(resolved.ok).toBe(true);
    expect(resolved.result?.spokenSummary).toBeTruthy();
    expect(typeof extractVoiceAnswerSummary).toBe("function");
  });
});
