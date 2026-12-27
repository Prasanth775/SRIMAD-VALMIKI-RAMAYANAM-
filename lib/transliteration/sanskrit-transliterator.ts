/**
 * Deterministic Sanskrit Script Transliteration (Devanagari -> IAST & Telugu Script).
 * Preserves exact original Sanskrit words, pronunciation distinctions (visarga, anusvara,
 * candrabindu, avagraha, long vowels, conjuncts), word order, and verse structure.
 * Strictly transliteration (reading/pronunciation), never translation/meaning.
 */

const INDEPENDENT_VOWELS_IAST: Record<string, string> = {
  अ: "a", आ: "ā", इ: "i", ई: "ī", उ: "u", ऊ: "ū",
  ऋ: "ṛ", ॠ: "ṝ", ऌ: "ḷ", ॡ: "ḹ",
  ए: "e", ऐ: "ai", ओ: "o", औ: "au",
};

const MATRAS_IAST: Record<string, string> = {
  "ा": "ā", "ि": "i", "ी": "ī", "ु": "u", "ू": "ū",
  "ृ": "ṛ", "ॄ": "ṝ", "ॢ": "ḷ", "ॣ": "ḹ",
  "े": "e", "ै": "ai", "ो": "o", "ौ": "au",
};

const CONSONANTS_IAST: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "ṅ",
  च: "c", छ: "ch", ज: "j", झ: "jh", ञ: "ñ",
  ट: "ṭ", ठ: "ṭh", ड: "ḍ", ढ: "ḍh", ण: "ṇ",
  त: "t", थ: "th", द: "d", ध: "dh", न: "n",
  प: "p", फ: "ph", ब: "b", भ: "bh", म: "m",
  य: "y", र: "r", ऱ: "ṟ", ल: "l", ळ: "ḻ", व: "v",
  श: "ś", ष: "ṣ", स: "s", ह: "h",
};

const MARKS_IAST: Record<string, string> = {
  "ं": "ṃ",
  "ः": "ḥ",
  "ँ": "m̐",
  "ऽ": "'",
  "ॐ": "oṃ",
};

const DEVANAGARI_DIGITS: Record<string, string> = {
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
  "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
};

const DEVA_TO_TELUGU_CHAR: Record<string, string> = {
  // Independent vowels (Sanskrit ए/ओ are always long -> ఏ/ఓ in Telugu)
  अ: "అ", आ: "ఆ", इ: "ఇ", ई: "ఈ", उ: "ఉ", ऊ: "ఊ",
  ऋ: "ఋ", ॠ: "ౠ", ऌ: "ఌ", ॡ: "ౡ",
  ए: "ఏ", ऐ: "ఐ", ओ: "ఓ", औ: "ఔ",
  // Matras
  "ा": "ా", "ि": "ి", "ी": "ీ", "ु": "ు", "ू": "ూ",
  "ृ": "ృ", "ॄ": "ౄ", "ॢ": "ౢ", "ॣ": "ౣ",
  "े": "ే", "ै": "ై", "ो": "ో", "ौ": "ౌ",
  // Virama
  "्": "్",
  // Consonants
  क: "క", ख: "ఖ", ग: "గ", घ: "ఘ", ङ: "ఙ",
  च: "చ", छ: "ఛ", ज: "జ", झ: "ఝ", ञ: "ఞ",
  ट: "ట", ठ: "ఠ", ड: "డ", ढ: "ఢ", ण: "ణ",
  त: "త", थ: "థ", द: "ద", ध: "ధ", न: "న",
  प: "ప", फ: "ఫ", ब: "బ", भ: "భ", म: "మ",
  य: "య", र: "ర", ऱ: "ఱ", ल: "ల", ळ: "ళ", व: "వ",
  श: "శ", ष: "ష", स: "స", ह: "హ",
  // Marks & Avagraha
  "ं": "ం",
  "ः": "ః",
  "ँ": "ఁ",
  "ऽ": "ఽ",
  "ॐ": "ఓం",
  // Digits -> readable ASCII digits
  ...DEVANAGARI_DIGITS,
};

const TELUGU_TO_DEVA_CHAR: Record<string, string> = Object.fromEntries(
  Object.entries(DEVA_TO_TELUGU_CHAR)
    .filter(([deva]) => !DEVANAGARI_DIGITS[deva])
    .map(([deva, te]) => [te, deva])
);

const VIRAMA = "्";

function normalizeWhitespacePreservingLines(text: string): string {
  return text
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .trim();
}

/**
 * Formats verse punctuation and line breaks cleanly without altering any Sanskrit
 * words or compounds:
 * - Normalizes double-danda `।।` to `॥` (or `||` in IAST).
 * - Ensures spaces around dandas and puts each hemistich / header on its own readable line.
 */
export function formatSanskritVerseDisplay(text: string, style: "indic" | "iast"): string {
  if (!text) return "";
  const single = style === "iast" ? "|" : "।";
  const dbl = style === "iast" ? "||" : "॥";

  let s = text;
  if (style === "indic") {
    s = s.replace(/।।/g, "॥");
  } else {
    s = s.replace(/\|\|/g, "||").replace(/।।/g, "||").replace(/॥/g, "||").replace(/।/g, "|");
  }

  const dblEsc = dbl.replace(/\|/g, "\\|");
  const singleEsc = single.replace(/\|/g, "\\|");

  // Put newline after header marker `॥ header ॥text` or `|| header ||text`
  s = s.replace(
    new RegExp(`^\\s*${dblEsc}\\s*([^\\n]+?)\\s*${dblEsc}\\s*(?=\\S)`),
    `${dbl} $1 ${dbl}\n`
  );

  // Put newline after single danda when followed by the second hemistich (never split double-danda `||`)
  s = s.replace(new RegExp(`(?<!${singleEsc})\\s*${singleEsc}(?!${singleEsc})\\s*(?=\\S)`, "g"), ` ${single}\n`);

  // Ensure space around double-danda + verse number
  s = s.replace(new RegExp(`(\\S)${dblEsc}`, "g"), `$1 ${dbl}`);
  s = s.replace(new RegExp(`${dblEsc}(\\S)`, "g"), `${dbl} $1`);

  return normalizeWhitespacePreservingLines(s);
}

/**
 * Transliterates Devanagari Sanskrit into Roman IAST, preserving line breaks,
 * visarga, anusvara, candrabindu, avagraha, long vowels, and conjuncts.
 */
export function devanagariToRomanIAST(input: string): string {
  return devanagariToRomanIASTWithDiagnostics(input).text;
}

export function devanagariToRomanIASTWithDiagnostics(input: string): {
  text: string;
  unsupportedCharacters: string[];
} {
  if (!input || input === "Unavailable in local source") {
    return { text: "", unsupportedCharacters: [] };
  }
  const chars = Array.from(input.normalize("NFC"));
  let out = "";
  const unsupported = new Set<string>();

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (CONSONANTS_IAST[ch]) {
      const next = chars[i + 1];
      if (next === VIRAMA) {
        out += CONSONANTS_IAST[ch];
        i++;
      } else if (next && MATRAS_IAST[next]) {
        out += CONSONANTS_IAST[ch] + MATRAS_IAST[next];
        i++;
      } else {
        out += CONSONANTS_IAST[ch] + "a";
      }
    } else if (INDEPENDENT_VOWELS_IAST[ch]) {
      out += INDEPENDENT_VOWELS_IAST[ch];
    } else if (MARKS_IAST[ch]) {
      out += MARKS_IAST[ch];
    } else if (DEVANAGARI_DIGITS[ch]) {
      out += DEVANAGARI_DIGITS[ch];
    } else if (ch === "।") {
      out += "|";
    } else if (ch === "॥") {
      out += "||";
    } else if (/[\u0900-\u097F]/.test(ch) && ch !== VIRAMA && !MATRAS_IAST[ch]) {
      unsupported.add(ch);
      out += ch; // Preserve rather than silently omitting
    } else if (ch !== VIRAMA && !MATRAS_IAST[ch]) {
      out += ch;
    }
  }

  return {
    text: formatSanskritVerseDisplay(out, "iast"),
    unsupportedCharacters: Array.from(unsupported),
  };
}

/**
 * Transliterates Devanagari Sanskrit directly into Telugu script, preserving
 * every consonant, vowel length, conjunct (virama + consonant), anusvara,
 * visarga, candrabindu, avagraha (ఽ), and verse punctuation.
 */
export function devanagariToTeluguScript(input: string): string {
  return devanagariToTeluguScriptWithDiagnostics(input).text;
}

export function devanagariToTeluguScriptWithDiagnostics(input: string): {
  text: string;
  unsupportedCharacters: string[];
} {
  if (!input || input === "Unavailable in local source") {
    return { text: "", unsupportedCharacters: [] };
  }
  const chars = Array.from(input.normalize("NFC"));
  let out = "";
  const unsupported = new Set<string>();

  for (const ch of chars) {
    if (DEVA_TO_TELUGU_CHAR[ch]) {
      out += DEVA_TO_TELUGU_CHAR[ch];
    } else if (ch === "।" || ch === "॥") {
      out += ch;
    } else if (/[\u0900-\u097F]/.test(ch)) {
      unsupported.add(ch);
      out += ch; // Preserve rather than silently omitting
    } else {
      out += ch;
    }
  }

  return {
    text: formatSanskritVerseDisplay(out, "indic"),
    unsupportedCharacters: Array.from(unsupported),
  };
}

/**
 * Round-trip helper: converts Telugu-script Sanskrit transliteration back to Devanagari.
 */
export function teluguScriptToDevanagari(input: string): string {
  if (!input) return "";
  const chars = Array.from(input.normalize("NFC"));
  let out = "";
  for (const ch of chars) {
    out += TELUGU_TO_DEVA_CHAR[ch] ?? ch;
  }
  return normalizeWhitespacePreservingLines(out);
}

export interface ShlokaThreeScripts {
  devanagari: string;
  formattedDevanagari: string;
  iast: string;
  telugu: string;
  unsupportedCharacters: string[];
}

export function transliterateSanskritShloka(devanagari: string): ShlokaThreeScripts {
  const iastRes = devanagariToRomanIASTWithDiagnostics(devanagari);
  const teRes = devanagariToTeluguScriptWithDiagnostics(devanagari);
  const unsupported = Array.from(
    new Set([...iastRes.unsupportedCharacters, ...teRes.unsupportedCharacters])
  );
  return {
    devanagari,
    formattedDevanagari: formatSanskritVerseDisplay(devanagari, "indic"),
    iast: iastRes.text,
    telugu: teRes.text,
    unsupportedCharacters: unsupported,
  };
}
