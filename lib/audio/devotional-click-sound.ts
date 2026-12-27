"use client";

import { getLanguageOption } from "@/lib/i18n/languages";
import { selectCompatibleVoice } from "@/lib/voice/useVoiceAssistant";

export const JAI_SRI_RAM_PHRASE = "Jai Sri Ram";
export const JAI_SRI_RAM_RATE = 1.0;
export const JAI_SRI_RAM_PITCH = 1.05;
export const DEVOTIONAL_CLICK_SOUND_KEY = "rgpt:devotional-click-sound";
export const DEVOTIONAL_SOUND_CHANGE_EVENT = "rgpt:devotional-sound-change";

const MALE_VOICE_PATTERN = /\b(david|mark|george|daniel|ravi|hemant|prabhat|james|richard|ryan|male)\b/i;
const FEMALE_EN_IN_PATTERN = /\b(neerja|heera|priya|kanya|aditi|raveena|kalpana|swara|female|woman)\b/i;

let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesListenerAttached = false;
let lastPlayTimestamp = 0;

function loadBrowserVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [];
  }
  const list = window.speechSynthesis.getVoices() || [];
  if (list.length > 0) {
    cachedVoices = list;
  }
  return cachedVoices;
}

/**
 * Registers the `speechSynthesis` `voiceschanged` listener so the browser's
 * English-India female greeting voice is ready when the user interacts.
 */
export function initDevotionalVoices(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  loadBrowserVoices();
  if (!voicesListenerAttached) {
    voicesListenerAttached = true;
    window.speechSynthesis.addEventListener?.("voiceschanged", loadBrowserVoices);
  }
}

/**
 * Selects a sweet, clear female English-India (`en-IN`) voice compatible with
 * the Welcome greeting, never selecting Microsoft David or other male voices.
 */
export function selectDevotionalFemaleVoice(
  voices: SpeechSynthesisVoice[],
  targetLocale: string
): { voice: SpeechSynthesisVoice | null; anyCompatibleMatch: boolean } {
  const nonMaleVoices = voices.filter((v) => !MALE_VOICE_PATTERN.test(v.name));
  const lowerLocale = targetLocale.toLowerCase();

  // 1. Prefer a clearly identified female en-IN voice
  const femaleEnIn =
    nonMaleVoices.find(
      (v) => v.lang.toLowerCase() === lowerLocale && FEMALE_EN_IN_PATTERN.test(v.name)
    ) || null;
  if (femaleEnIn) {
    return { voice: femaleEnIn, anyCompatibleMatch: true };
  }

  // 2. Reuse the Welcome greeting's selectCompatibleVoice over non-male voices
  const match = selectCompatibleVoice(nonMaleVoices, targetLocale);
  if (match.voice) {
    return { voice: match.voice, anyCompatibleMatch: match.anyCompatibleMatch };
  }

  return { voice: null, anyCompatibleMatch: false };
}

/**
 * Resolves the Jai Sri Ram speech configuration: `en-IN` female greeting voice,
 * natural 1.0x speech rate, and gentle 1.05 pitch (independent of Welcome greeting rate).
 */
export function resolveGreetingVoiceConfig(): {
  locale: string;
  rate: number;
  pitch: number;
  voice: SpeechSynthesisVoice | null;
  anyCompatibleMatch: boolean;
  voicesLoaded: boolean;
} {
  const meta = getLanguageOption("en");
  const voices = loadBrowserVoices();
  const match = selectDevotionalFemaleVoice(voices, meta.locale);

  return {
    locale: meta.locale,
    rate: JAI_SRI_RAM_RATE,
    pitch: JAI_SRI_RAM_PITCH,
    voice: match.voice,
    anyCompatibleMatch: match.anyCompatibleMatch,
    voicesLoaded: voices.length > 0,
  };
}

export function isDevotionalSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const stored = window.localStorage.getItem(DEVOTIONAL_CLICK_SOUND_KEY);
    return stored === null ? true : stored !== "false";
  } catch {
    return true;
  }
}

export function setDevotionalSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEVOTIONAL_CLICK_SOUND_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
  if (!enabled && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speechSynthesis cancel errors
    }
  }
  window.dispatchEvent(
    new CustomEvent(DEVOTIONAL_SOUND_CHANGE_EVENT, { detail: { enabled } })
  );
}

/**
 * Determines whether a DOM click target represents an intentional interactive
 * action that should speak "Jai Sri Ram".
 */
export function shouldPlayDevotionalClick(target: EventTarget | null): boolean {
  if (!target || typeof Element === "undefined" || !(target instanceof Element)) {
    return false;
  }

  // Never play when typing or interacting with text inputs, textareas, or selects
  if (target.closest("input, textarea, select, [contenteditable='true']")) {
    return false;
  }

  // Never play if explicitly opted out (e.g., Digital Book page-turn paper sound)
  if (target.closest("[data-no-devotional-sound='true']")) {
    return false;
  }

  // Find the nearest interactive control
  const actionable = target.closest(
    "a[href], button, [role='button'], [role='menuitem'], [role='tab'], [role='option'], summary"
  );
  if (!actionable) return false;

  // Never play for disabled controls
  if (
    actionable.hasAttribute("disabled") ||
    actionable.getAttribute("aria-disabled") === "true"
  ) {
    return false;
  }

  // Ignore if finishing a text selection drag
  if (typeof window !== "undefined") {
    const sel = window.getSelection?.()?.toString();
    if (sel && sel.trim().length > 0) {
      return false;
    }
  }

  return true;
}

function speakJaiSriRamWithConfig(
  config: ReturnType<typeof resolveGreetingVoiceConfig>
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (typeof SpeechSynthesisUtterance === "undefined") return;

  if (config.voice && MALE_VOICE_PATTERN.test(config.voice.name)) {
    return;
  }
  if (config.voicesLoaded && !config.anyCompatibleMatch) {
    return;
  }

  try {
    // Prevent overlapping speech on rapid clicks
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(JAI_SRI_RAM_PHRASE);
    utterance.lang = config.locale;
    utterance.rate = config.rate;
    utterance.pitch = config.pitch;
    if (config.voice) {
      utterance.voice = config.voice;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speechSynthesis errors in restricted browsers
  }
}

/**
 * Speaks "Jai Sri Ram" in a sweet, natural (1.0x) female en-IN voice via browser
 * `speechSynthesis`. Must be called from a user gesture.
 */
export function playDevotionalClickSound(force = false): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (!force && !isDevotionalSoundEnabled()) return;

  const now = Date.now();
  if (!force && now - lastPlayTimestamp < 120) {
    return;
  }
  lastPlayTimestamp = now;

  initDevotionalVoices();
  const config = resolveGreetingVoiceConfig();

  // If browser voices haven't populated yet, wait once for onvoiceschanged
  if (!config.voicesLoaded) {
    const handleVoicesReady = () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", handleVoicesReady);
      speakJaiSriRamWithConfig(resolveGreetingVoiceConfig());
    };
    window.speechSynthesis.addEventListener?.("voiceschanged", handleVoicesReady);
    return;
  }

  speakJaiSriRamWithConfig(config);
}
