import registryData from "@/data/knowledge/valmiki-character-registry.json";

export interface RegistryCharacter {
  id: string;
  name: string;
  aliases: string[];
  kandasAppearing: string[];
  sargaRefs: string[];
  primarySource: string;
  verseRef?: string;
  sanskritVerse?: string;
  englishTranslation?: string;
  teluguTranslation?: string;
  summary: string;
  mentionCount: number;
  evidenceLevel: "rich" | "moderate" | "minimal";
}

export type CharacterQuestionKind =
  | "identity"
  | "description"
  | "role"
  | "parents"
  | "relationship"
  | "actions"
  | "qualities"
  | "kandas";

const HONORIFIC_PREFIX_RX =
  /^(?:sri|shri|lord|mata|devi|king|queen|prince|princess|sage|rishi|maharshi|muni|brahmarshi|rajarshi|minister|charioteer|bhagavan|maharaja|maharaj)\s+/i;

export function stripHonorifics(raw: string): string {
  let s = (raw || "").trim();
  while (HONORIFIC_PREFIX_RX.test(s)) {
    s = s.replace(HONORIFIC_PREFIX_RX, "").trim();
  }
  return s;
}

/**
 * Normalizes Sanskrit-English transliteration and spelling variations
 * (e.g., Dasharatha/Dasaratha, Vishwamitra/Viswamitra, Shabari/Sabari, Laxman/Lakshmana).
 */
export function normalizeTranslitKey(raw: string): string {
  let s = stripHonorifics(raw)
    .toLowerCase()
    .replace(/['’`.,?!:;()]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  s = s
    .replace(/x/g, "ksh")
    .replace(/sh/g, "s")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/aa/g, "a")
    .replace(/w/g, "v")
    .replace(/([kctpbtdg])h/g, "$1")
    .replace(/y/g, "i")
    .replace(/ri/g, "r");

  if (s.length > 4 && s.endsWith("a")) {
    s = s.slice(0, -1);
  }
  return s;
}

const CHARACTERS: RegistryCharacter[] = (registryData as { characters: RegistryCharacter[] }).characters || [];

const EXACT_MULTI_INDEX = new Map<string, RegistryCharacter[]>();
const TRANSLIT_MULTI_INDEX = new Map<string, RegistryCharacter[]>();

function pushUnique(map: Map<string, RegistryCharacter[]>, key: string, ch: RegistryCharacter) {
  if (!key) return;
  const list = map.get(key) || [];
  if (!list.some((item) => item.id === ch.id)) {
    list.push(ch);
    map.set(key, list);
  }
}

for (const ch of CHARACTERS) {
  const allNames = [ch.name, ...(ch.aliases || [])];
  for (const n of allNames) {
    const exact = stripHonorifics(n).toLowerCase();
    pushUnique(EXACT_MULTI_INDEX, exact, ch);
    const translit = normalizeTranslitKey(n);
    pushUnique(TRANSLIT_MULTI_INDEX, translit, ch);
  }
}

export function getCharacterRegistry(): RegistryCharacter[] {
  return CHARACTERS;
}

export function findCharacterMatchesInRegistry(rawName: string): RegistryCharacter[] {
  const stripped = (rawName || "")
    .trim()
    .replace(/^[\s"'.,?!:;()\[\]]+|[\s"'.,?!:;()\[\]]+$/g, "");
  const cleaned = stripHonorifics(stripped).replace(/['’]s$/i, "").trim();
  if (!cleaned) return [];

  const exactMatches = EXACT_MULTI_INDEX.get(cleaned.toLowerCase());
  if (exactMatches && exactMatches.length > 0) return exactMatches;

  const translitMatches = TRANSLIT_MULTI_INDEX.get(normalizeTranslitKey(cleaned));
  if (translitMatches && translitMatches.length > 0) return translitMatches;

  return [];
}

export function findCharacterInRegistry(rawName: string): RegistryCharacter | null {
  const matches = findCharacterMatchesInRegistry(rawName);
  return matches.length === 1 ? matches[0] : null;
}

export interface CharacterQueryTarget {
  characterName: string;
  questionKind: CharacterQuestionKind;
  isNameOnly?: boolean;
  isAmbiguous?: boolean;
  ambiguousNames?: string[];
}

export function extractCharacterQueryTarget(
  rawQuery: string
): CharacterQueryTarget | null {
  const clean = (rawQuery || "")
    .trim()
    .replace(/^[\s"'.,?!:;()\[\]]+|[\s"'.,?!:;()\[\]]+$/g, "")
    .replace(/\s+/g, " ");
  if (!clean) return null;

  const patterns: Array<{ rx: RegExp; kind: CharacterQuestionKind }> = [
    // 10. Which Kanda mentions [Character]?
    {
      rx: /^(?:which|in\s+which)\s+kandas?\s+(?:mentions?|does|is|are)\s+(.+?)(?:\s+(?:appear|mentioned|appear\s+in|found))?$/i,
      kind: "kandas",
    },
    // 9. What are the qualities of [Character]? / Describe [Character]'s character
    {
      rx: /^(?:what\s+(?:are|were)|describe|explain)\s+(?:the\s+)?(?:qualities|virtues|traits|attributes|character|nature)\s+of\s+(.+)$/i,
      kind: "qualities",
    },
    {
      rx: /^(?:what\s+(?:are|were)|how\s+(?:is|are)|describe)\s+(.+?)(?:'s|’s)\s+(?:qualities|virtues|traits|attributes|character|nature)$/i,
      kind: "qualities",
    },
    // 5. What is the role of [Character]?
    {
      rx: /^what\s+(?:is|was)\s+(?:the\s+)?role\s+of\s+(.+?)(?:\s+in\s+(?:valmiki\s+)?ramayana)?$/i,
      kind: "role",
    },
    // 6. Who are [Character]'s parents? / Who is [Character]'s father/mother/...?
    {
      rx: /^who\s+(?:is|was|are|were)\s+(.+?)(?:'s|’s)\s+(?:parents|father|mother|wife|husband|spouse|brother|brothers|sister|son|sons|children|teacher|guru)$/i,
      kind: "parents",
    },
    // 7. Who is related to [Character]?
    {
      rx: /^who\s+(?:is|was|are|were)\s+related\s+to\s+(.+)$/i,
      kind: "relationship",
    },
    // 8. What did [Character] do in Ramayana?
    {
      rx: /^what\s+did\s+(.+?)\s+do(?:\s+in\s+(?:the\s+)?(?:valmiki\s+)?ramayana)?$/i,
      kind: "actions",
    },
    // 2, 3, 4. Tell me about / How is / Describe [Character]
    {
      rx: /^(?:tell\s+me\s+about|describe)\s+(.+)$/i,
      kind: "description",
    },
    {
      rx: /^how\s+(?:is|was)\s+(.+)$/i,
      kind: "description",
    },
    // 1. Who is [Character]?
    {
      rx: /^who\s+(?:is|was)\s+(.+)$/i,
      kind: "identity",
    },
  ];

  for (const { rx, kind } of patterns) {
    const m = clean.match(rx);
    if (m && m[1]) {
      const candidate = m[1].trim();
      // Avoid hijacking non-character questions like "Who wrote Ramayana?" or "Tell me about Rama's exile"
      if (/\b(?:exile|war|battle|bridge|bow|forest|story|incident|episode|ramayana|kanda|sarga)\b/i.test(candidate)) {
        continue;
      }
      if (candidate.split(/\s+/).length <= 4) {
        const matches = findCharacterMatchesInRegistry(candidate);
        return {
          characterName: candidate,
          questionKind: kind,
          isAmbiguous: matches.length > 1,
          ambiguousNames: matches.length > 1 ? matches.map((m) => m.name) : undefined,
        };
      }
    }
  }

  // Standalone name-only recognition (entire normalized input matches a canonical name or verified alias)
  if (clean.split(/\s+/).length <= 4) {
    const matches = findCharacterMatchesInRegistry(clean);
    if (matches.length === 1) {
      return { characterName: clean, questionKind: "identity", isNameOnly: true };
    }
    if (matches.length > 1) {
      return {
        characterName: clean,
        questionKind: "identity",
        isNameOnly: true,
        isAmbiguous: true,
        ambiguousNames: matches.map((m) => m.name),
      };
    }
  }

  return null;
}

export function formatRegistryCharacterAnswer(
  ch: RegistryCharacter,
  kind: CharacterQuestionKind
): string {
  const kandas = ch.kandasAppearing.join(", ");
  const refs = ch.sargaRefs.slice(0, 4).join("; ");

  if (kind === "kandas") {
    return `${ch.name} is mentioned in ${kandas} of Srimad Valmiki Ramayana (for example: ${refs}). ${ch.summary}`;
  }
  if (kind === "parents" || kind === "relationship") {
    return `${ch.summary} (Appears in ${kandas}; primary reference: ${ch.primarySource}.)`;
  }
  if (kind === "role" || kind === "actions" || kind === "qualities" || kind === "description") {
    return `${ch.summary} (Mentioned in ${kandas}; references include ${refs}.)`;
  }
  return `${ch.summary} (Appears in ${kandas}; primary source: ${ch.primarySource}.)`;
}
