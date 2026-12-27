import type { AnalyzedToken } from "./types";

/**
 * Module 6: Verb-Root (Dhatu) & Tense/Mood (Lakara) Identifier
 */
export interface VerbAnalysis {
  token: AnalyzedToken;
  dhatu: string | null;
  lakara: string | null;
  isSpeechVerb: boolean;
  isCommandMood: boolean;
  teAction: string | null;
}

const SPEECH_DHATUS = new Set(["वच्", "ब्रू", "प्र+वच्", "अह्", "भाष्", "प्रछ्", "परि+प्रछ्"]);

export function analyzeVerbToken(token: AnalyzedToken): VerbAnalysis | null {
  const m = token.bestMorph;
  if (!m || m.pos !== "verb") return null;
  const dhatu = m.dhatu || null;
  const lakara = m.lakara || null;
  return {
    token,
    dhatu,
    lakara,
    isSpeechVerb: Boolean(dhatu && SPEECH_DHATUS.has(dhatu)),
    isCommandMood: lakara === "Lot" || lakara === "Vidhilin",
    teAction: token.teMeaning,
  };
}
