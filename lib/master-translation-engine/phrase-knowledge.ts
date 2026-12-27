export interface VerifiedPhraseEntry {
  sanskritPattern: string[];
  en: string;
  te: string;
  provenance: "local_verified_epic_grammar";
}

export const VERIFIED_SANSKRIT_PHRASES: VerifiedPhraseEntry[] = [
  { sanskritPattern: ["वाक्यम्", "उवाच"], en: "spoke these words", te: "ఈ మాటలు పలికారు", provenance: "local_verified_epic_grammar" },
  { sanskritPattern: ["वचनम्", "अब्रवीत्"], en: "spoke these words", te: "ఈ మాటలు చెప్పారు", provenance: "local_verified_epic_grammar" },
  { sanskritPattern: ["इदम्", "अब्रवीत्"], en: "said this", te: "ఇలా చెప్పారు", provenance: "local_verified_epic_grammar" },
  { sanskritPattern: ["इति", "उक्त्वा"], en: "having spoken thus", te: "ఇలా పలికి", provenance: "local_verified_epic_grammar" },
  { sanskritPattern: ["वनम्", "जगाम"], en: "went to the forest", te: "అడవికి వెళ్ళారు", provenance: "local_verified_epic_grammar" },
  { sanskritPattern: ["स्वर्गम्", "जगाम"], en: "ascended to heaven", te: "స్వర్గానికి వెళ్ళారు", provenance: "local_verified_epic_grammar" },
  { sanskritPattern: ["अयोध्याम्", "जगाम"], en: "went to Ayodhya", te: "అయోధ్యకు వెళ్ళారు", provenance: "local_verified_epic_grammar" },
  { sanskritPattern: ["लङ्काम्", "जगाम"], en: "went to Lanka", te: "లంకకు వెళ్ళారు", provenance: "local_verified_epic_grammar" },
  { sanskritPattern: ["अञ्जलिम्", "कृत्वा"], en: "joining palms in reverence", te: "నమస్కరించి", provenance: "local_verified_epic_grammar" },
  { sanskritPattern: ["विस्मयम्", "अगमत्"], en: "was filled with wonder", te: "ఆశ్చర్యపోయారు", provenance: "local_verified_epic_grammar" },
  { sanskritPattern: ["प्रणिपत्य", "उवाच"], en: "bowed down and spoke", te: "నమస్కరించి పలికారు", provenance: "local_verified_epic_grammar" },
];

export function matchVerifiedSanskritPhrases(normalizedTokens: string[]): VerifiedPhraseEntry[] {
  const matched: VerifiedPhraseEntry[] = [];
  for (const entry of VERIFIED_SANSKRIT_PHRASES) {
    for (let i = 0; i <= normalizedTokens.length - entry.sanskritPattern.length; i++) {
      let ok = true;
      for (let j = 0; j < entry.sanskritPattern.length; j++) {
        if (normalizedTokens[i + j] !== entry.sanskritPattern[j]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        matched.push(entry);
        break;
      }
    }
  }
  return matched;
}
