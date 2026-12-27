import {
  ACTION_TO_TELUGU,
  CHAR_TO_TELUGU,
  LOCATION_TO_TELUGU,
  WEAPON_TO_TELUGU,
} from "./mission57-partial-engine";
import { analyzeEnglishLayer1 } from "./mission56-universal-engine";

export function countTeluguWords(text: string): number {
  return (text || "")
    .trim()
    .split(/\s+/)
    .filter((w) => /[\u0C00-\u0C7F]/.test(w)).length;
}

const EXTRA_CONCEPT_SENTENCES: Array<[RegExp, string]> = [
  [/\b(dharma|righteous|virtue|duty)\b/i, "ఇందులో ధర్మం మరియు సదాచారం గురించిన ప్రస్తావన ఉంది."],
  [/\b(battle|war|fight|combat|army)\b/i, "యుద్ధ రంగంలోని సంఘటనలు మరియు పరాక్రమం ఇందులో సూచించబడ్డాయి."],
  [/\b(forest|hermitage|woods|exile)\b/i, "అరణ్యవాసం లేదా ఆశ్రమ పరిసరాల ప్రస్తావన కనిపిస్తుంది."],
  [/\b(king|kingdom|throne|royal|palace)\b/i, "రాజ్యపాలన మరియు రాజ్యాధికారానికి సంబంధించిన అంశం ఇందులో ఉంది."],
  [/\b(grief|sorrow|wept|lamented|tears)\b/i, "ఈ సందర్భంలో కలిగిన తీవ్రమైన దుఃఖం మరియు ఆవేదన వ్యక్తమవుతున్నాయి."],
  [/\b(joy|happy|rejoiced|pleased|delighted)\b/i, "ఈ సంఘటన వల్ల కలిగిన ఆనందం మరియు సంతోషం ఇందులో వర్ణించబడ్డాయి."],
  [/\b(spoke|replied|addressed|words|asked)\b/i, "ఈ శ్లోకం ప్రత్యక్ష సంభాషణ మరియు మాటల మార్పిడిని వివరిస్తుంది."],
];

export function standardizeTeluguMeaningTo50WordRange(params: {
  teluguMeaning: string;
  englishExplanation: string;
  humanVerified: boolean;
}): {
  teluguMeaning: string;
  updated: boolean;
  wordCount: number;
  method: "PRESERVED_HUMAN" | "UNCHANGED" | "TRIMMED_TO_RANGE" | "ENRICHED_GROUNDED";
} {
  const orig = (params.teluguMeaning || "").trim();
  const origCount = countTeluguWords(orig);

  if (params.humanVerified) {
    return { teluguMeaning: orig, updated: false, wordCount: origCount, method: "PRESERVED_HUMAN" };
  }

  // Case 1: Over 60 words -> trim cleanly at natural sentence boundaries to 40-60 words
  if (origCount > 60) {
    const sents = orig.split(/(?<=[.।!?])\s+/).filter(Boolean);
    const kept: string[] = [];
    let running = 0;
    for (const s of sents) {
      const sc = countTeluguWords(s);
      if (running === 0 || running + sc <= 58) {
        kept.push(s);
        running += sc;
      } else {
        break;
      }
    }
    const trimmed = kept.join(" ").trim();
    const newCount = countTeluguWords(trimmed);
    if (trimmed && newCount < origCount && newCount >= 20) {
      return { teluguMeaning: trimmed, updated: true, wordCount: newCount, method: "TRIMMED_TO_RANGE" };
    }
  }

  // Case 2: Under 40 words -> enrich ONLY with grounded elements present in English explanation
  if (origCount < 40 && params.englishExplanation) {
    const l1 = analyzeEnglishLayer1(params.englishExplanation);
    const additions: string[] = [];

    const unmentionedChars = l1.characters
      .map((c) => CHAR_TO_TELUGU[c])
      .filter((tc) => tc && !orig.includes(tc));
    if (unmentionedChars.length > 0) {
      additions.push(`ఈ సందర్భంలో ${unmentionedChars.slice(0, 3).join(", ")} ప్రధానంగా ప్రస్తావించబడ్డారు.`);
    }

    const unmentionedLocs = l1.locations
      .map((l) => LOCATION_TO_TELUGU[l])
      .filter((tl) => tl && !orig.includes(tl));
    if (unmentionedLocs.length > 0) {
      additions.push(`ఇందులో ${unmentionedLocs.slice(0, 2).join(", ")} ప్రదేశం గురించిన వివరణ ఉంది.`);
    }

    const unmentionedWeapons = l1.weapons
      .map((w) => WEAPON_TO_TELUGU[w])
      .filter((tw) => tw && !orig.includes(tw));
    if (unmentionedWeapons.length > 0) {
      additions.push(`శ్లోకంలో ${unmentionedWeapons.slice(0, 2).join(", ")} ప్రస్తావించబడ్డాయి.`);
    }

    const unmentionedAction = l1.actions
      .map((a) => ACTION_TO_TELUGU[a])
      .find((ta) => ta && !orig.includes(ta));
    if (unmentionedAction) {
      additions.push(`ఇందులో ${unmentionedAction} చర్య స్పష్టంగా కనిపిస్తోంది.`);
    }

    for (const [rx, sent] of EXTRA_CONCEPT_SENTENCES) {
      if (rx.test(l1.cleanedEnglish) && !orig.includes(sent.slice(0, 12))) {
        additions.push(sent);
      }
    }

    if (additions.length > 0) {
      let combined = /[.।!?]$/.test(orig) ? orig : `${orig}.`;
      let curCount = countTeluguWords(combined);
      for (const add of additions) {
        const ac = countTeluguWords(add);
        if (curCount + ac <= 58) {
          combined = `${combined} ${add}`;
          curCount += ac;
        }
        if (curCount >= 42) break;
      }
      if (curCount > origCount) {
        return { teluguMeaning: combined.trim(), updated: true, wordCount: curCount, method: "ENRICHED_GROUNDED" };
      }
    }
  }

  return { teluguMeaning: orig, updated: false, wordCount: origCount, method: "UNCHANGED" };
}
