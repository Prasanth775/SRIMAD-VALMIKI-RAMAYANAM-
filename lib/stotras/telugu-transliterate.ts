import type { SupportedLanguage } from "@/lib/i18n/languages";

/**
 * Offline, deterministic, pronunciation-preserving Sanskrit/Telugu transliteration
 * across all 10 website header languages. Never modifies original source data.
 */

export interface TransliterationScriptOption {
  code: SupportedLanguage;
  label: string;
  scriptName: string;
  lossless: boolean;
}

export const TRANSLITERATION_SCRIPT_OPTIONS: readonly TransliterationScriptOption[] = [
  { code: "te", label: "తెలుగు (తెలుగు లిపి)", scriptName: "Original Telugu", lossless: true },
  { code: "en", label: "English (Latin / IAST)", scriptName: "IAST", lossless: true },
  { code: "hi", label: "हिन्दी (देवनागरी लिपि)", scriptName: "Devanagari", lossless: true },
  { code: "ta", label: "தமிழ் (தமிழ் எழுத்து)", scriptName: "Tamil (Grantha + Varga)", lossless: false },
  { code: "kn", label: "ಕನ್ನಡ (ಕನ್ನಡ ಲಿಪಿ)", scriptName: "Kannada", lossless: true },
  { code: "bn", label: "বাংলা (বাংলা লিপি)", scriptName: "Bengali", lossless: true },
  { code: "mr", label: "मराठी (देवनागरी लिपि)", scriptName: "Devanagari", lossless: true },
  { code: "gu", label: "ગુજરાતી (ગુજરાતી લિપિ)", scriptName: "Gujarati", lossless: true },
  { code: "ml", label: "മലയാളം (മലയാളം ലിപി)", scriptName: "Malayalam", lossless: true },
  { code: "pa", label: "ਪੰਜਾਬੀ (ਗੁਰਮੁਖੀ ਲਿਪੀ)", scriptName: "Gurmukhi", lossless: false },
] as const;

const TE_INDEPENDENT_VOWELS_IAST: Record<string, string> = {
  "అ": "a", "ఆ": "ā", "ఇ": "i", "ఈ": "ī", "ఉ": "u", "ఊ": "ū",
  "ఋ": "ṛ", "ౠ": "ṝ", "ఎ": "e", "ఏ": "ē", "ఐ": "ai", "ఒ": "o", "ఓ": "ō", "ఔ": "au",
};

const TE_VOWEL_SIGNS_IAST: Record<string, string> = {
  "ా": "ā", "ి": "i", "ీ": "ī", "ు": "u", "ూ": "ū", "ృ": "ṛ", "ౄ": "ṝ",
  "ె": "e", "ే": "ē", "ై": "ai", "ొ": "o", "ో": "ō", "ౌ": "au",
};

const TE_CONSONANTS_IAST: Record<string, string> = {
  "క": "k", "ఖ": "kh", "గ": "g", "ఘ": "gh", "ఙ": "ṅ",
  "చ": "c", "ఛ": "ch", "జ": "j", "ఝ": "jh", "ఞ": "ñ",
  "ట": "ṭ", "ఠ": "ṭh", "డ": "ḍ", "ఢ": "ḍh", "ణ": "ṇ",
  "త": "t", "థ": "th", "ద": "d", "ధ": "dh", "న": "n",
  "ప": "p", "ఫ": "ph", "బ": "b", "భ": "bh", "మ": "m",
  "య": "y", "ర": "r", "ఱ": "ṟ", "ల": "l", "ళ": "ḷ",
  "వ": "v", "శ": "ś", "ష": "ṣ", "స": "s", "హ": "h",
};

const TE_OTHER_IAST: Record<string, string> = {
  "ం": "ṃ", "ః": "ḥ", "ఁ": "m̐", "ఽ": "'", "।": "|", "॥": "||",
  "౦": "0", "౧": "1", "౨": "2", "౩": "3", "౪": "4",
  "౫": "5", "౬": "6", "౭": "7", "౮": "8", "౯": "9",
};

export function teluguToIast(input: string): string {
  const chars = Array.from(input);
  let out = "";
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (TE_INDEPENDENT_VOWELS_IAST[ch]) {
      out += TE_INDEPENDENT_VOWELS_IAST[ch];
      continue;
    }
    if (TE_CONSONANTS_IAST[ch]) {
      const base = TE_CONSONANTS_IAST[ch];
      const next = chars[i + 1];
      if (next === "్") {
        out += base;
        i++;
      } else if (next && TE_VOWEL_SIGNS_IAST[next]) {
        out += base + TE_VOWEL_SIGNS_IAST[next];
        i++;
      } else {
        out += base + "a";
      }
      continue;
    }
    if (TE_VOWEL_SIGNS_IAST[ch]) {
      out += TE_VOWEL_SIGNS_IAST[ch];
      continue;
    }
    if (ch === "్") continue;
    if (TE_OTHER_IAST[ch]) {
      out += TE_OTHER_IAST[ch];
      continue;
    }
    out += ch;
  }
  return out;
}

function buildCharMapper(map: Record<string, string>) {
  return (input: string): string => {
    let out = "";
    for (const ch of input) {
      out += map[ch] ?? ch;
    }
    return out;
  };
}

const TE_TO_DEVA: Record<string, string> = {
  "అ": "अ", "ఆ": "आ", "ఇ": "इ", "ఈ": "ई", "ఉ": "उ", "ఊ": "ऊ",
  "ఋ": "ऋ", "ౠ": "ॠ", "ఎ": "ए", "ఏ": "ए", "ఐ": "ऐ", "ఒ": "ओ", "ఓ": "ओ", "ఔ": "औ",
  "ా": "ा", "ి": "ि", "ీ": "ी", "ు": "ु", "ూ": "ू", "ృ": "ृ", "ౄ": "ॄ",
  "ె": "े", "ే": "े", "ై": "ै", "ొ": "ो", "ో": "ो", "ౌ": "ौ",
  "్": "्", "ం": "ं", "ః": "ः", "ఁ": "ँ", "ఽ": "ऽ",
  "క": "क", "ఖ": "ख", "గ": "ग", "ఘ": "घ", "ఙ": "ङ",
  "చ": "च", "ఛ": "छ", "జ": "ज", "ఝ": "झ", "ఞ": "ञ",
  "ట": "ट", "ఠ": "ठ", "డ": "ड", "ఢ": "ढ", "ణ": "ण",
  "త": "त", "థ": "थ", "ద": "द", "ధ": "ध", "న": "न",
  "ప": "प", "ఫ": "फ", "బ": "ब", "భ": "भ", "మ": "म",
  "య": "य", "ర": "र", "ఱ": "ऱ", "ల": "ल", "ళ": "ळ",
  "వ": "व", "శ": "श", "ష": "ष", "స": "स", "హ": "ह",
  "౦": "०", "౧": "१", "౨": "२", "౩": "३", "౪": "४",
  "౫": "५", "౬": "६", "౭": "७", "౮": "८", "౯": "९",
};

const TE_TO_KANNADA: Record<string, string> = {
  "అ": "ಅ", "ఆ": "ಆ", "ఇ": "ಇ", "ఈ": "ಈ", "ఉ": "ಉ", "ఊ": "ಊ",
  "ఋ": "ಋ", "ౠ": "ೠ", "ఎ": "ಎ", "ఏ": "ಏ", "ఐ": "ಐ", "ఒ": "ಒ", "ఓ": "ಓ", "ఔ": "ಔ",
  "ా": "ಾ", "ి": "ಿ", "ీ": "ೀ", "ు": "ು", "ూ": "ೂ", "ృ": "ೃ", "ౄ": "ೄ",
  "ె": "ೆ", "ే": "ೇ", "ై": "ೈ", "ొ": "ೊ", "ో": "ೋ", "ౌ": "ೌ",
  "్": "್", "ం": "ಂ", "ః": "ಃ", "ఁ": "ಁ", "ఽ": "ಽ",
  "క": "ಕ", "ఖ": "ಖ", "గ": "ಗ", "ఘ": "ಘ", "ఙ": "ಙ",
  "చ": "ಚ", "ఛ": "ಛ", "జ": "ಜ", "ఝ": "ಝ", "ఞ": "ಞ",
  "ట": "ಟ", "ఠ": "ಠ", "డ": "ಡ", "ఢ": "ಢ", "ణ": "ಣ",
  "త": "ತ", "థ": "ಥ", "ద": "ದ", "ధ": "ಧ", "న": "ನ",
  "ప": "ಪ", "ఫ": "ಫ", "బ": "ಬ", "భ": "ಭ", "మ": "ಮ",
  "య": "ಯ", "ర": "ರ", "ఱ": "ಱ", "ల": "ಲ", "ళ": "ಳ",
  "వ": "ವ", "శ": "ಶ", "ష": "ಷ", "స": "ಸ", "హ": "ಹ",
  "౦": "೦", "౧": "೧", "౨": "೨", "౩": "೩", "౪": "೪",
  "౫": "೫", "౬": "೬", "౭": "೭", "౮": "೮", "౯": "೯",
};

const TE_TO_BENGALI: Record<string, string> = {
  "అ": "অ", "ఆ": "আ", "ఇ": "ই", "ఈ": "ঈ", "ఉ": "উ", "ఊ": "ঊ",
  "ఋ": "ঋ", "ౠ": "ৠ", "ఎ": "এ", "ఏ": "এ", "ఐ": "ঐ", "ఒ": "ও", "ఓ": "ও", "ఔ": "ঔ",
  "ా": "া", "ి": "ি", "ీ": "ী", "ు": "ু", "ూ": "ূ", "ృ": "ৃ", "ౄ": "ৄ",
  "ె": "ে", "ే": "ে", "ై": "ৈ", "ొ": "ো", "ో": "ো", "ౌ": "ৌ",
  "్": "্", "ం": "ং", "ః": "ঃ", "ఁ": "ঁ", "ఽ": "ঽ",
  "క": "ক", "ఖ": "খ", "గ": "গ", "ఘ": "ঘ", "ఙ": "ঙ",
  "చ": "চ", "ఛ": "ছ", "జ": "জ", "ఝ": "ঝ", "ఞ": "ঞ",
  "ట": "ট", "ఠ": "ঠ", "డ": "ড", "ఢ": "ঢ", "ణ": "ণ",
  "త": "ত", "థ": "থ", "ద": "দ", "ధ": "ধ", "న": "ন",
  "ప": "প", "ఫ": "ফ", "బ": "ব", "భ": "ভ", "మ": "ম",
  "య": "য", "ర": "র", "ఱ": "র", "ల": "ল", "ళ": "ল",
  "వ": "ব", "శ": "শ", "ష": "ষ", "స": "স", "హ": "হ",
  "౦": "০", "౧": "১", "౨": "২", "౩": "৩", "౪": "৪",
  "౫": "৫", "౬": "৬", "౭": "৭", "౮": "৮", "౯": "৯",
};

const TE_TO_GUJARATI: Record<string, string> = {
  "అ": "અ", "ఆ": "આ", "ఇ": "ઇ", "ఈ": "ઈ", "ఉ": "ઉ", "ఊ": "ઊ",
  "ఋ": "ઋ", "ౠ": "ૠ", "ఎ": "એ", "ఏ": "એ", "ఐ": "ઐ", "ఒ": "ઓ", "ఓ": "ઓ", "ఔ": "ઔ",
  "ా": "ા", "ి": "િ", "ీ": "ી", "ు": "ુ", "ూ": "ૂ", "ృ": "ૃ", "ౄ": "ૄ",
  "ె": "ે", "ే": "ે", "ై": "ૈ", "ొ": "ો", "ో": "ો", "ౌ": "ૌ",
  "్": "્", "ం": "ં", "ః": "ઃ", "ఁ": "ઁ", "ఽ": "ઽ",
  "క": "ક", "ఖ": "ખ", "గ": "ગ", "ఘ": "ઘ", "ఙ": "ઙ",
  "చ": "ચ", "ఛ": "છ", "జ": "જ", "ఝ": "ઝ", "ఞ": "ઞ",
  "ట": "ટ", "ఠ": "ઠ", "డ": "ડ", "ఢ": "ઢ", "ణ": "ણ",
  "త": "ત", "థ": "થ", "ద": "દ", "ధ": "ધ", "న": "ન",
  "ప": "પ", "ఫ": "ફ", "బ": "બ", "భ": "ભ", "మ": "મ",
  "య": "ય", "ర": "ર", "ఱ": "ર", "ల": "લ", "ళ": "ળ",
  "వ": "વ", "శ": "શ", "ష": "ષ", "స": "સ", "హ": "હ",
  "౦": "૦", "౧": "૧", "౨": "૨", "౩": "૩", "౪": "૪",
  "౫": "૫", "౬": "૬", "౭": "૭", "౮": "૮", "౯": "૯",
};

const TE_TO_MALAYALAM: Record<string, string> = {
  "అ": "അ", "ఆ": "ആ", "ఇ": "ഇ", "ఈ": "ഈ", "ఉ": "ഉ", "ఊ": "ഊ",
  "ఋ": "ഋ", "ౠ": "ൠ", "ఎ": "എ", "ఏ": "ഏ", "ఐ": "ഐ", "ఒ": "ഒ", "ఓ": "ഓ", "ఔ": "ഔ",
  "ా": "ാ", "ి": "ി", "ీ": "ീ", "ు": "ു", "ూ": "ൂ", "ృ": "ൃ", "ౄ": "ൄ",
  "ె": "െ", "ే": "േ", "ై": "ൈ", "ొ": "ൊ", "ో": "ോ", "ౌ": "ൗ",
  "్": "്", "ం": "ം", "ః": "ഃ", "ఁ": "ം", "ఽ": "ഽ",
  "క": "ക", "ఖ": "ഖ", "గ": "ഗ", "ఘ": "ഘ", "ఙ": "ങ",
  "చ": "ച", "ఛ": "ഛ", "జ": "ജ", "ఝ": "ഝ", "ఞ": "ഞ",
  "ట": "ട", "ఠ": "ഠ", "డ": "ഡ", "ఢ": "ഢ", "ణ": "ണ",
  "త": "ത", "థ": "ഥ", "ద": "ദ", "ధ": "ധ", "న": "ന",
  "ప": "പ", "ఫ": "ഫ", "బ": "ബ", "భ": "ഭ", "మ": "മ",
  "య": "യ", "ర": "ര", "ఱ": "റ", "ల": "ല", "ళ": "ള",
  "వ": "വ", "శ": "ശ", "ష": "ഷ", "స": "സ", "హ": "ഹ",
  "౦": "൦", "౧": "൧", "౨": "൨", "౩": "൩", "౪": "൪",
  "౫": "൫", "౬": "൬", "౭": "൭", "౮": "൮", "౯": "൯",
};

// Tamil Sanskrit-in-Tamil (Grantha + traditional varga markers ² ³ ⁴ for aspirated/voiced stops)
const TE_TO_TAMIL: Record<string, string> = {
  "అ": "அ", "ఆ": "ஆ", "ఇ": "இ", "ఈ": "ஈ", "ఉ": "உ", "ఊ": "ஊ",
  "ఋ": "ரி", "ౠ": "ரீ", "ఎ": "எ", "ఏ": "ஏ", "ఐ": "ஐ", "ఒ": "ஒ", "ఓ": "ஓ", "ఔ": "ஔ",
  "ా": "ா", "ి": "ி", "ీ": "ீ", "ు": "ு", "ూ": "ூ", "ృ": "்ரி", "ౄ": "்ரீ",
  "ె": "ெ", "ే": "ே", "ై": "ை", "ొ": "ொ", "ో": "ோ", "ౌ": "ௌ",
  "్": "்", "ం": "ம்", "ః": "ஃ", "ఁ": "ம்", "ఽ": "'",
  "క": "க", "ఖ": "க²", "గ": "க³", "ఘ": "க⁴", "ఙ": "ங",
  "చ": "ச", "ఛ": "ச²", "జ": "ஜ", "ఝ": "ஜ²", "ఞ": "ஞ",
  "ట": "ட", "ఠ": "ட²", "డ": "ட³", "ఢ": "ட⁴", "ణ": "ண",
  "త": "த", "థ": "த²", "ద": "த³", "ధ": "த⁴", "న": "ந",
  "ప": "ப", "ఫ": "ப²", "బ": "ப³", "భ": "ப⁴", "మ": "ம",
  "య": "ய", "ర": "ர", "ఱ": "ற", "ల": "ல", "ళ": "ள",
  "వ": "வ", "శ": "ஶ", "ష": "ஷ", "స": "ஸ", "హ": "ஹ",
  "౦": "0", "౧": "1", "౨": "2", "౩": "3", "౪": "4",
  "౫": "5", "౬": "6", "౭": "7", "౮": "8", "౯": "9",
};

// Gurmukhi (Punjabi) Sanskrit mapping
const TE_TO_GURMUKHI: Record<string, string> = {
  "అ": "ਅ", "ఆ": "ਆ", "ఇ": "ਇ", "ఈ": "ਈ", "ఉ": "ਉ", "ఊ": "ਊ",
  "ఋ": "ਰਿ", "ౠ": "ਰੀ", "ఎ": "ਏ", "ఏ": "ਏ", "ఐ": "ਐ", "ఒ": "ਓ", "ఓ": "ਓ", "ఔ": "ਔ",
  "ా": "ਾ", "ి": "ਿ", "ీ": "ੀ", "ు": "ੁ", "ూ": "ੂ", "ృ": "੍ਰਿ", "ౄ": "੍ਰੁ",
  "ె": "ੇ", "ే": "ੇ", "ై": "ੈ", "ొ": "ੋ", "ో": "ੋ", "ౌ": "ੌ",
  "్": "੍", "ం": "ੰ", "ః": "ਃ", "ఁ": "ਂ", "ఽ": "'",
  "క": "ਕ", "ఖ": "ਖ", "గ": "ਗ", "ఘ": "ਘ", "ఙ": "ਙ",
  "చ": "ਚ", "ఛ": "ਛ", "జ": "ਜ", "ఝ": "ਝ", "ఞ": "ਞ",
  "ట": "ਟ", "ఠ": "ਠ", "డ": "ਡ", "ఢ": "ਢ", "ణ": "ਣ",
  "త": "ਤ", "థ": "ਥ", "ద": "ਦ", "ధ": "ਧ", "న": "ਨ",
  "ప": "ਪ", "ఫ": "ਫ", "బ": "ਬ", "భ": "ਭ", "మ": "ਮ",
  "య": "ਯ", "ర": "ਰ", "ఱ": "ਰ", "ల": "ਲ", "ళ": "ਲ਼",
  "వ": "ਵ", "శ": "ਸ਼", "ష": "ਸ਼", "స": "ਸ", "హ": "ਹ",
  "౦": "੦", "౧": "੧", "౨": "੨", "౩": "੩", "౪": "੪",
  "౫": "੫", "౬": "੬", "౭": "੭", "౮": "੮", "౯": "੯",
};

export const teluguToDevanagari = buildCharMapper(TE_TO_DEVA);
export const teluguToKannada = buildCharMapper(TE_TO_KANNADA);
export const teluguToBengali = buildCharMapper(TE_TO_BENGALI);
export const teluguToGujarati = buildCharMapper(TE_TO_GUJARATI);
export const teluguToMalayalam = buildCharMapper(TE_TO_MALAYALAM);
export const teluguToTamil = buildCharMapper(TE_TO_TAMIL);
export const teluguToGurmukhi = buildCharMapper(TE_TO_GURMUKHI);

/**
 * Transliterates a Telugu-script Sanskrit line into any of the 10 website header scripts.
 * Preserves punctuation, verse numbering, sacred symbols, and original Sanskrit pronunciation.
 */
export function transliterateTeluguToScript(line: string, langCode: SupportedLanguage): string {
  switch (langCode) {
    case "te":
      return line;
    case "en":
      return teluguToIast(line);
    case "hi":
    case "mr":
      return teluguToDevanagari(line);
    case "kn":
      return teluguToKannada(line);
    case "bn":
      return teluguToBengali(line);
    case "gu":
      return teluguToGujarati(line);
    case "ml":
      return teluguToMalayalam(line);
    case "ta":
      return teluguToTamil(line);
    case "pa":
      return teluguToGurmukhi(line);
    default:
      return line;
  }
}

export type TransliterationTarget = "iast" | "devanagari" | "telugu" | "unsupported";

const DEVANAGARI_LANGS = new Set(["hi", "sa", "ne", "mr"]);
const LATIN_LANGS = new Set(["en", "fr", "de", "es", "pt", "it", "id", "tr", "vi", "nl", "pl", "ro", "sv"]);

export function getTransliterationTarget(langCode: string): TransliterationTarget {
  if (langCode === "te") return "telugu";
  if (DEVANAGARI_LANGS.has(langCode)) return "devanagari";
  if (LATIN_LANGS.has(langCode)) return "iast";
  return "unsupported";
}

export function transliterateTeluguLine(line: string, langCode: string): string | null {
  const target = getTransliterationTarget(langCode);
  if (target === "telugu") return line;
  if (target === "devanagari") return teluguToDevanagari(line);
  if (target === "iast") return teluguToIast(line);
  return null;
}
