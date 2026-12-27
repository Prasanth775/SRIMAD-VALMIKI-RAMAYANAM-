import type { SamasaAnalysisResult } from "./types";

/**
 * Module 3: Rule-based Sanskrit Samasa (Compound) Analyzer
 */
const PREFIX_MODIFIERS: Array<{ prefix: string; te: string; en: string; type: SamasaAnalysisResult["samasaType"] }> = [
  { prefix: "महा", te: "మహా ", en: "great ", type: "karmadharaya" },
  { prefix: "परम", te: "పరమ ", en: "supreme ", type: "karmadharaya" },
  { prefix: "सर्व", te: "సమస్త ", en: "all-", type: "karmadharaya" },
  { prefix: "राज", te: "రాజ ", en: "royal ", type: "tatpurusha" },
  { prefix: "धर्म", te: "ధర్మ ", en: "righteous ", type: "tatpurusha" },
  { prefix: "सत्य", te: "సత్య ", en: "truthful ", type: "karmadharaya" },
  { prefix: "देव", te: "దేవ ", en: "divine ", type: "tatpurusha" },
  { prefix: "नर", te: "నర ", en: "foremost of men, ", type: "tatpurusha" },
  { prefix: "वानर", te: "వానర ", en: "vanara ", type: "tatpurusha" },
  { prefix: "राक्षस", te: "రాక్షస ", en: "rakshasa ", type: "tatpurusha" },
  { prefix: "मुनि", te: "ముని ", en: "sage ", type: "tatpurusha" },
  { prefix: "वन", te: "వన ", en: "forest ", type: "tatpurusha" },
  { prefix: "लोक", te: "లోక ", en: "world ", type: "tatpurusha" },
  { prefix: "राम", te: "శ్రీరామ ", en: "Rama's ", type: "tatpurusha" },
  { prefix: "सीता", te: "సీతా ", en: "Sita's ", type: "tatpurusha" },
  { prefix: "दशरथ", te: "దశరథ ", en: "Dasharatha's ", type: "tatpurusha" },
  { prefix: "यथा", te: "యథా ", en: "according to ", type: "avyayibhava" },
  { prefix: "त्रि", te: "త్రి", en: "three ", type: "dvigu" },
  { prefix: "सप्त", te: "సప్త ", en: "seven ", type: "dvigu" },
  { prefix: "सु", te: "సు", en: "noble ", type: "karmadharaya" },
  { prefix: "बल", te: "బల ", en: "strength ", type: "tatpurusha" },
  { prefix: "तेज", te: "తేజో ", en: "radiant ", type: "karmadharaya" },
  { prefix: "शर", te: "శర ", en: "arrow ", type: "tatpurusha" },
  { prefix: "रथ", te: "రథ ", en: "chariot ", type: "tatpurusha" },
  { prefix: "युद्ध", te: "యుద్ధ ", en: "battle ", type: "tatpurusha" },
  { prefix: "पुत्र", te: "పుత్ర ", en: "son ", type: "tatpurusha" },
  { prefix: "वीर", te: "వీర ", en: "heroic ", type: "karmadharaya" },
  { prefix: "अमित", te: "అమిత ", en: "boundless ", type: "karmadharaya" },
  { prefix: "दिव्य", te: "దివ్య ", en: "divine ", type: "karmadharaya" },
  { prefix: "घोर", te: "ఘోర ", en: "fierce ", type: "karmadharaya" },
  { prefix: "भीम", te: "భీమ ", en: "formidable ", type: "karmadharaya" },
  { prefix: "दश", te: "దశ ", en: "ten-", type: "dvigu" },
];

const SUFFIX_HEADS: Array<{ suffix: string; te: string; en: string; type: SamasaAnalysisResult["samasaType"] }> = [
  { suffix: "अधिपः", te: "అధిపతి", en: "lord", type: "tatpurusha" },
  { suffix: "आत्मजा", te: "పుత్రిక", en: "daughter", type: "tatpurusha" },
  { suffix: "पुङ्गवम्", te: "శ్రేష్ఠుని", en: "foremost", type: "tatpurusha" },
  { suffix: "श्रेष्ठः", te: "శ్రేష్ఠుడు", en: "foremost", type: "tatpurusha" },
  { suffix: "पुंगवः", te: "శ్రేష్ఠుడు", en: "foremost", type: "tatpurusha" },
  { suffix: "शार्दूलः", te: "శ్రేష్ఠుడు", en: "lion among", type: "tatpurusha" },
  { suffix: "सत्तमः", te: "శ్రేష్ఠుడు", en: "best", type: "tatpurusha" },
  { suffix: "आत्मजः", te: "కుమారుడు", en: "son", type: "tatpurusha" },
  { suffix: "नन्दनः", te: "పుత్రుడు", en: "son", type: "tatpurusha" },
  { suffix: "सुतः", te: "కుమారుడు", en: "son", type: "tatpurusha" },
  { suffix: "पतिः", te: "అధిపతి", en: "lord", type: "tatpurusha" },
  { suffix: "राजः", te: "రాజు", en: "king", type: "tatpurusha" },
  { suffix: "ईश्वरः", te: "ప్రభువు", en: "lord", type: "tatpurusha" },
  { suffix: "वरः", te: "శ్రేష్ఠుడు", en: "best", type: "tatpurusha" },
  { suffix: "वचनम्", te: "మాటలు", en: "words", type: "tatpurusha" },
  { suffix: "वाक्यम्", te: "మాటలు", en: "words", type: "tatpurusha" },
  { suffix: "पत्नी", te: "భార్య", en: "wife", type: "tatpurusha" },
  { suffix: "पत्नीम्", te: "భార్యను", en: "wife", type: "tatpurusha" },
  { suffix: "सहितः", te: "సహితుడు", en: "accompanied by", type: "bahuvrihi" },
  { suffix: "युक्तः", te: "యుక్తుడు", en: "endowed with", type: "bahuvrihi" },
  { suffix: "सम्पन्नः", te: "సంపన్నుడు", en: "possessing", type: "bahuvrihi" },
  { suffix: "प्रमुखः", te: "ప్రముఖుడు", en: "headed by", type: "bahuvrihi" },
  { suffix: "तुल्यः", te: "తుల్యుడు", en: "equal to", type: "tatpurusha" },
  { suffix: "समः", te: "సమానుడు", en: "like", type: "tatpurusha" },
  { suffix: "अरिन्दमः", te: "శత్రువులను జయించినవాడు", en: "subduer of foes", type: "tatpurusha" },
  { suffix: "जितः", te: "జయించినవాడు", en: "conqueror of", type: "tatpurusha" },
  { suffix: "करः", te: "చేయువాడు", en: "maker of", type: "tatpurusha" },
  { suffix: "धरः", te: "ధరించువాడు", en: "bearer of", type: "tatpurusha" },
  { suffix: "गतः", te: "పొందినవాడు", en: "gone to", type: "tatpurusha" },
  { suffix: "मयः", te: "మయమైనది", en: "full of", type: "tatpurusha" },
  { suffix: "बलः", te: "బలము కలవాడు", en: "mighty", type: "bahuvrihi" },
  { suffix: "बलम्", te: "బలము", en: "strength", type: "tatpurusha" },
  { suffix: "पराक्रमः", te: "పరాక్రమము కలవాడు", en: "valorous", type: "bahuvrihi" },
  { suffix: "सङ्काशः", te: "సమానమైనవాడు", en: "resembling", type: "tatpurusha" },
  { suffix: "वदनः", te: "ముఖము కలవాడు", en: "faced", type: "bahuvrihi" },
  { suffix: "नेत्रः", te: "నేత్రము కలవాడు", en: "eyed", type: "bahuvrihi" },
  { suffix: "अक्षः", te: "కన్నులు కలవాడు", en: "eyed", type: "bahuvrihi" },
  { suffix: "ध्वजः", te: "ధ్వజము కలవాడు", en: "bannered", type: "bahuvrihi" },
  { suffix: "सुतम्", te: "కుమారుని", en: "son", type: "tatpurusha" },
  { suffix: "पतिम्", te: "అధిపతిని", en: "lord", type: "tatpurusha" },
  { suffix: "वरम्", te: "శ్రేష్ఠుని", en: "foremost", type: "tatpurusha" },
  { suffix: "गिरिः", te: "పర్వతం", en: "mountain", type: "tatpurusha" },
  { suffix: "विक्रमः", te: "పరాక్రమము కలవాడు", en: "heroic", type: "bahuvrihi" },
  { suffix: "तेजाः", te: "తేజస్సు కలవాడు", en: "radiant", type: "bahuvrihi" },
  { suffix: "लोचनः", te: "నేత్రములు కలవాడు", en: "eyed", type: "bahuvrihi" },
  { suffix: "बाहुः", te: "బాహువులు కలవాడు", en: "armed", type: "bahuvrihi" },
  { suffix: "गणः", te: "సమూహము", en: "host", type: "tatpurusha" },
  { suffix: "सैन्यम्", te: "సైన్యము", en: "army", type: "tatpurusha" },
  { suffix: "वनम्", te: "వనము", en: "forest", type: "tatpurusha" },
  { suffix: "पुरम्", te: "పురము", en: "city", type: "tatpurusha" },
  { suffix: "लोकः", te: "లోకము", en: "world", type: "tatpurusha" },
  { suffix: "शिराः", te: "శిరస్సు కలవాడు", en: "headed", type: "bahuvrihi" },
  { suffix: "ललाटः", te: "లలాటము కలవాడు", en: "browed", type: "bahuvrihi" },
];

export function analyzeSamasa(token: string): SamasaAnalysisResult {
  const norm = (token || "").normalize("NFC");
  if (norm.length < 5) {
    return { original: norm, isCompound: false, samasaType: "none", components: [norm], teMeaning: null, enMeaning: null, confidence: 0 };
  }

  for (const suf of SUFFIX_HEADS) {
    if (norm === suf.suffix) {
      return {
        original: norm,
        isCompound: true,
        samasaType: suf.type,
        components: [norm],
        teMeaning: suf.te,
        enMeaning: suf.en,
        confidence: 0.85,
      };
    }
  }

  for (const pref of PREFIX_MODIFIERS) {
    if (norm.startsWith(pref.prefix) && norm.length >= pref.prefix.length + 3) {
      const rem = norm.slice(pref.prefix.length);
      for (const suf of SUFFIX_HEADS) {
        if (rem === suf.suffix || rem.endsWith(suf.suffix)) {
          return {
            original: norm,
            isCompound: true,
            samasaType: pref.type,
            components: [pref.prefix, rem],
            teMeaning: `${pref.te}${suf.te}`.trim(),
            enMeaning: `${pref.en}${suf.en}`.trim(),
            confidence: 0.85,
          };
        }
      }
    }
  }

  return {
    original: norm,
    isCompound: false,
    samasaType: "none",
    components: [norm],
    teMeaning: null,
    enMeaning: null,
    confidence: 0,
  };
}
