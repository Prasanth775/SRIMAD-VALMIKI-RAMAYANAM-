import { runEngine1EnglishSemantic } from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";

export interface CharacterResolutionResult {
  explicitCharacters: string[];
  aliasesMatched: Array<{ alias: string; canonical: string }>;
  speaker: string | null;
  listener: string | null;
  hasPronoun: boolean;
  ambiguous: boolean;
  conflictDetected: boolean;
  notes: string[];
}

const ALIAS_PATTERNS: Array<[RegExp, string, string]> = [
  [/\b(?:raghava|kakutstha|dasarathi|descendant of raghu)\b|राघव|काकुत्स्थ|दाशरथ/i, "Raghava/Kakutstha", "Rama"],
  [/\b(?:janaki|maithili|vaidehi|daughter of janaka)\b|जानकी|मैथिल|वैदेह/i, "Janaki/Maithili", "Sita"],
  [/\b(?:saumitri|son of sumitra)\b|सौमित्र/i, "Saumitri", "Lakshmana"],
  [/\b(?:maruti|anjaneya|son of wind|son of vayu)\b|मारुत|पवनसुत/i, "Maruti/Vayuputra", "Hanuman"],
  [/\b(?:dashagriva|ten-headed|lord of lanka)\b|दशग्रीव|लङ्केश/i, "Dashagriva/Lankesha", "Ravana"],
  [/\b(?:lord of monkeys|monkey king)\b|वानरेन्द्र/i, "Vanarendra", "Vali_or_Sugriva"],
];

export function resolveCharactersWithAmbiguity(
  record: ShlokaInputRecord,
  graph: RamayanaStoryGraph
): CharacterResolutionResult {
  const en = (record.englishExplanation || "").trim();
  const sk = (record.uploadedSanskrit || "").trim();
  const e1 = runEngine1EnglishSemantic(en);
  const turn = graph.coordToDialogue.get(record.coordinate);

  const explicit = new Set<string>(e1.characters);
  const aliasesMatched: Array<{ alias: string; canonical: string }> = [];
  const notes: string[] = [];
  let ambiguous = false;

  for (const [rx, alias, canonical] of ALIAS_PATTERNS) {
    if (rx.test(`${en} ${sk}`)) {
      aliasesMatched.push({ alias, canonical });
      if (canonical === "Vali_or_Sugriva") {
        // Preserve ambiguity unless explicit Vali/Sugriva is present
        if (!explicit.has("Vali") && !explicit.has("Sugriva")) {
          ambiguous = true;
          notes.push("AMBIGUOUS_MONKEY_KING_REFERENCE");
        }
      } else {
        explicit.add(canonical);
      }
    }
  }

  const hasPronoun = /\b(?:he|she|him|her|his|they|them|their|I|my|you|your)\b/i.test(en);
  if (hasPronoun && explicit.size === 0 && !turn?.speaker) {
    ambiguous = true;
    notes.push("UNRESOLVED_PRONOUN_ANTECEDENT");
  }

  return {
    explicitCharacters: Array.from(explicit),
    aliasesMatched,
    speaker: turn?.speaker || null,
    listener: turn?.listener || null,
    hasPronoun,
    ambiguous,
    conflictDetected: false,
    notes,
  };
}
