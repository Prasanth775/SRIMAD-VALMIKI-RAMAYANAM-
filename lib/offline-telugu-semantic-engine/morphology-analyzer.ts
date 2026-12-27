import fs from "node:fs";
import path from "node:path";
import type { AnalyzedToken, LexicalEvidenceLevel, MorphFeature } from "./types";
import { analyzeSandhi } from "./sandhi-analyzer";
import { analyzeSamasa } from "./samasa-analyzer";
import { resolveEnglishTokenMeaning } from "./bilingual-lexicon";
import { lookupIBM1Alignment } from "../master-translation-engine/runtime-intelligence";
import { isSanskritLearnerEnabled, predictGrammarFromLearnedModel } from "./sanskrit-model-runtime";
import { SANSKRIT_VOCABULARY } from "../nlp/shloka-explainer";
import { EXTRA_SANSKRIT_LEXICON } from "../translation/sanskrit-morphology";
import { VERIFIED_SANSKRIT_KNOWLEDGE, inferSubantaFromStem } from "./sanskrit-knowledge-base";
import { analyzeGeneralSanskritMorphology } from "./general-sanskrit-morphology";

/**
 * Module 4: Finite-State Sanskrit Morphological Analyzer & Telugu Epic Lexicon
 */
export const TELUGU_EPIC_LEXICON: Record<
  string,
  Omit<MorphFeature, "confidence" | "rule">
> = {
  // Core Epic Characters & Entities
  "रामः": { stem: "राम", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "శ్రీరాముడు" },
  "रामो": { stem: "राम", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "శ్రీరాముడు" },
  "रामम्": { stem: "राम", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "masculine", teMeaning: "శ్రీరాముని" },
  "रामेण": { stem: "राम", pos: "noun", vibhakti: 3, karaka: "karana", number: "singular", gender: "masculine", teMeaning: "శ్రీరామునిచే" },
  "रामाय": { stem: "राम", pos: "noun", vibhakti: 4, karaka: "sampradana", number: "singular", gender: "masculine", teMeaning: "శ్రీరామునికి" },
  "रामस्य": { stem: "राम", pos: "noun", vibhakti: 6, karaka: "sambandha", number: "singular", gender: "masculine", teMeaning: "శ్రీరాముని యొక్క" },
  "राघवः": { stem: "राघव", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "రాఘవుడైన శ్రీరాముడు" },
  "राघवम्": { stem: "राघव", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "masculine", teMeaning: "రాఘవుని" },
  "दाशरथिः": { stem: "दाशरथि", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "దశరథ కుమారుడైన శ్రీరాముడు" },
  "सीता": { stem: "सीता", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "feminine", teMeaning: "సీతాదేవి" },
  "सीताम्": { stem: "सीता", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "feminine", teMeaning: "సీతాదేవిని" },
  "सीतायाः": { stem: "सीता", pos: "noun", vibhakti: 6, karaka: "sambandha", number: "singular", gender: "feminine", teMeaning: "సీతాదేవి యొక్క" },
  "मैथिली": { stem: "मैथिली", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "feminine", teMeaning: "మైథిలి అయిన సీతాదేవి" },
  "जानकी": { stem: "जानकी", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "feminine", teMeaning: "జానకీదేవి" },
  "वैदेही": { stem: "वैदेही", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "feminine", teMeaning: "వైదేహి అయిన సీతాదేవి" },
  "लक्ष्मणः": { stem: "लक्ष्मण", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "లక్ష్మణుడు" },
  "लक्ष्मणम्": { stem: "लक्ष्मण", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "masculine", teMeaning: "లక్ష్మణుని" },
  "सौमित्रिः": { stem: "सौमित्रि", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "సౌమిత్రి అయిన లక్ష్మణుడు" },
  "हनूमान्": { stem: "हनूमत्", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "హనుమంతుడు" },
  "हनुमान्": { stem: "हनुमत्", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "హనుమంతుడు" },
  "मारुतिः": { stem: "मारुति", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "వాయుపుత్రుడైన హనుమంతుడు" },
  "भरतः": { stem: "भरत", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "భరతుడు" },
  "दशरथः": { stem: "दशरथ", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "దశరథ మహారాజు" },
  "दशरथम्": { stem: "दशरथ", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "masculine", teMeaning: "దశరథ మహారాజును" },
  "रावणः": { stem: "रावण", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "రావణుడు" },
  "रावणम्": { stem: "रावण", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "masculine", teMeaning: "రావణుని" },
  "सुग्रीवः": { stem: "सुग्रीव", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "సుగ్రీవుడు" },
  "सुग्रीवम्": { stem: "सुग्रीव", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "masculine", teMeaning: "సుగ్రీవుని" },
  "विभीषणः": { stem: "विभीषण", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "విభీషణుడు" },
  "वाल्मीकिः": { stem: "वाल्मीकि", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "వాల్మీకి మహర్షి" },
  "नारदः": { stem: "नारद", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "నారద మహర్షి" },
  "नारदम्": { stem: "नारद", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "masculine", teMeaning: "నారద మహర్షిని" },
  "विश्वामित्रः": { stem: "विश्वामित्र", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "విశ్వామిత్ర మహర్షి" },
  "वसिष्ठः": { stem: "वसिष्ठ", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "వసిష్ఠ మహర్షి" },
  "अयोध्याम्": { stem: "अयोध्या", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "feminine", teMeaning: "అయోధ్యకు" },
  "लङ्काम्": { stem: "लङ्का", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "feminine", teMeaning: "లంకకు" },
  "लङ्कायाम्": { stem: "लङ्का", pos: "noun", vibhakti: 7, karaka: "adhikarana", number: "singular", gender: "feminine", teMeaning: "లంకలో" },
  "वनम्": { stem: "वन", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "neuter", teMeaning: "అడవికి" },
  "वने": { stem: "वन", pos: "noun", vibhakti: 7, karaka: "adhikarana", number: "singular", gender: "neuter", teMeaning: "అడవిలో" },
  "राजा": { stem: "राजन्", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "రాజు" },
  "नृपः": { stem: "नृप", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "రాజు" },
  "मुनिः": { stem: "मुनि", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "ముని" },
  "ऋषिः": { stem: "ऋषि", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "ఋషి" },
  "धर्मम्": { stem: "धर्म", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "masculine", teMeaning: "ధర్మాన్ని" },
  "सत्यम्": { stem: "सत्य", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "neuter", teMeaning: "సత్యాన్ని" },
  "वचनम्": { stem: "वचन", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "neuter", teMeaning: "మాటలను" },
  "वाक्यम्": { stem: "वाक्य", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "neuter", teMeaning: "మాటలను" },
  "निरतं": { stem: "निरत", pos: "adjective", vibhakti: 2, number: "singular", gender: "masculine", dhatu: "नि+रम्", teMeaning: "నిరంతరం నిమగ్నమైన" },
  "निरतम्": { stem: "निरत", pos: "adjective", vibhakti: 2, number: "singular", gender: "masculine", dhatu: "नि+रम्", teMeaning: "నిరంతరం నిమగ్నమైన" },
  "तपस्वी": { stem: "तपस्विन्", pos: "adjective", vibhakti: 1, number: "singular", gender: "masculine", teMeaning: "తపస్వి అయిన" },
  "तपस्स्वाध्याय": { stem: "तपस्स्वाध्याय", pos: "noun", vibhakti: 7, number: "singular", teMeaning: "తపస్సు మరియు వేదాధ్యయనంలో" },
  "वरम्": { stem: "वर", pos: "adjective", vibhakti: 2, number: "singular", teMeaning: "శ్రేష్ఠుడైన" },
  "मुनिपुंगवम्": { stem: "मुनिपुंगव", pos: "adjective", vibhakti: 2, number: "singular", teMeaning: "మునీంద్రుడైన" },
  "वाग्विदां": { stem: "वाग्विद्", pos: "noun", vibhakti: 6, number: "plural", teMeaning: "వాగ్విదులలో" },
  "साम्प्रतम्": { stem: "साम्प्रतम्", pos: "indeclinable", teMeaning: "ఇప్పుడు" },
  "साम्प्रतं": { stem: "साम्प्रतम्", pos: "indeclinable", teMeaning: "ఇప్పుడు" },
  "चारित्रेण": { stem: "चारित्र", pos: "noun", vibhakti: 3, karaka: "karana", number: "singular", teMeaning: "సత్ప్రవర్తనతో" },
  "सर्वभूतेषु": { stem: "सर्वभूत", pos: "noun", vibhakti: 7, karaka: "adhikarana", number: "plural", teMeaning: "సకల ప్రాణుల పట్ల" },
  "हितः": { stem: "हित", pos: "adjective", vibhakti: 1, number: "singular", teMeaning: "హితైషి" },
  "विद्वान्": { stem: "विद्वस्", pos: "adjective", vibhakti: 1, number: "singular", dhatu: "विद्", teMeaning: "విద్వాంసుడు" },
  "प्रियदर्शनः": { stem: "प्रियदर्शन", pos: "adjective", vibhakti: 1, number: "singular", teMeaning: "చూడముచ్చటైనవాడు" },
  "एकप्रियदर्शनः": { stem: "एकप्रियदर्शन", pos: "adjective", vibhakti: 1, number: "singular", teMeaning: "అందరికీ ప్రియదర్శనుడు" },
  "कौतूहलम्": { stem: "कौतूहल", pos: "noun", vibhakti: 1, number: "singular", gender: "neuter", teMeaning: "కుతూహలం" },
  "महर्षे": { stem: "महर्षि", pos: "noun", vibhakti: 8, number: "singular", gender: "masculine", teMeaning: "ఓ మహర్షీ" },
  "मुने": { stem: "मुनि", pos: "noun", vibhakti: 8, number: "singular", gender: "masculine", teMeaning: "ఓ మునీ" },
  "ज्ञातुम्": { stem: "ज्ञा", pos: "participle", dhatu: "ज्ञा", teMeaning: "తెలుసుకోవడానికి" },
  "विधम्": { stem: "विध", pos: "adjective", vibhakti: 2, number: "singular", teMeaning: "విధమైన" },
  "नरम्": { stem: "नर", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", teMeaning: "పురుషుని" },
  "बुद्ध्वा": { stem: "बुध्", pos: "participle", dhatu: "बुध्", teMeaning: "ఆలోచించి తెలుసుకొని" },
  "उक्तः": { stem: "उक्त", pos: "adjective", vibhakti: 1, number: "singular", dhatu: "वच्", teMeaning: "చెప్పబడిన" },
  "श्रुतः": { stem: "श्रुत", pos: "adjective", vibhakti: 1, number: "singular", dhatu: "श्रु", teMeaning: "ప్రసిద్ధుడైన" },
  "नियत": { stem: "नियत", pos: "adjective", vibhakti: 1, number: "singular", teMeaning: "నిగ్రహించిన" },
  "वाङ्ग्मी": { stem: "वाग्मिन्", pos: "adjective", vibhakti: 1, number: "singular", teMeaning: "వాగ్మి" },
  "विपुलांसो": { stem: "विपुलांस", pos: "adjective", vibhakti: 1, number: "singular", teMeaning: "విశాలమైన భుజాలు కలవాడు" },
  "कंबु": { stem: "कंबु", pos: "noun", vibhakti: 1, number: "singular", teMeaning: "శంఖము వంటి" },
  "ग्रीवो": { stem: "ग्रीव", pos: "adjective", vibhakti: 1, number: "singular", teMeaning: "కంఠము కలవాడు" },
  "महाहनुः": { stem: "महाहनु", pos: "adjective", vibhakti: 1, number: "singular", teMeaning: "దృఢమైన దవడలు కలవాడు" },
  "सुविक्रमः": { stem: "सुविक्रम", pos: "adjective", vibhakti: 1, number: "singular", teMeaning: "గొప్ప పరాక్రమము కలవాడు" },
  "गुणाः": { stem: "गुण", pos: "noun", vibhakti: 1, number: "plural", teMeaning: "గుణములు" },
  "एतत्": { stem: "एतद्", pos: "pronoun", vibhakti: 2, number: "singular", teMeaning: "దీనిని" },

  // Epic Verbs (Finite & Participles)
  "उवाच": { stem: "वच्", pos: "verb", dhatu: "वच्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "పలికారు" },
  "अब्रवीत्": { stem: "ब्रू", pos: "verb", dhatu: "ब्रू", lakara: "Lan", person: "3rd", number: "singular", teMeaning: "చెప్పారు" },
  "प्रोवाच": { stem: "प्र+वच्", pos: "verb", dhatu: "प्र+वच्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "వివరించారు" },
  "आह": { stem: "अह्", pos: "verb", dhatu: "अह्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "అన్నారు" },
  "ऊचुः": { stem: "वच्", pos: "verb", dhatu: "वच्", lakara: "Lit", person: "3rd", number: "plural", teMeaning: "పలికారు" },
  "अभ्यभाषत": { stem: "अभि+भाष्", pos: "verb", dhatu: "भाष्", lakara: "Lan", person: "3rd", number: "singular", teMeaning: "మాట్లాడారు" },
  "परिपप्रच्छ": { stem: "परि+प्रछ्", pos: "verb", dhatu: "प्रछ्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "ప్రశ్నించారు" },
  "पप्रच्छ": { stem: "प्रछ्", pos: "verb", dhatu: "प्रछ्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "అడిగారు" },
  "ददर्श": { stem: "दृश्", pos: "verb", dhatu: "दृश्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "చూశారు" },
  "पश्यति": { stem: "दृश्", pos: "verb", dhatu: "दृश्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "చూస్తున్నారు" },
  "जगाम": { stem: "गम्", pos: "verb", dhatu: "गम्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "వెళ్ళారు" },
  "जग्मुः": { stem: "गम्", pos: "verb", dhatu: "गम्", lakara: "Lit", person: "3rd", number: "plural", teMeaning: "వెళ్ళారు" },
  "गच्छति": { stem: "गम्", pos: "verb", dhatu: "गम्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "వెళుతున్నారు" },
  "चकार": { stem: "कृ", pos: "verb", dhatu: "कृ", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "చేశారు" },
  "बभूव": { stem: "भू", pos: "verb", dhatu: "भू", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "అయ్యారు" },
  "अभवत्": { stem: "भू", pos: "verb", dhatu: "भू", lakara: "Lan", person: "3rd", number: "singular", teMeaning: "జరిగింది" },
  "आसीत्": { stem: "अस्", pos: "verb", dhatu: "अस्", lakara: "Lan", person: "3rd", number: "singular", teMeaning: "ఉన్నారు" },
  "श्रुत्वा": { stem: "श्रु", pos: "participle", dhatu: "श्रु", teMeaning: "విని" },
  "दृष्ट्वा": { stem: "दृश्", pos: "participle", dhatu: "दृश्", teMeaning: "చూసి" },
  "गत्वा": { stem: "गम्", pos: "participle", dhatu: "गम्", teMeaning: "వెళ్ళి" },
  "उक्त्वा": { stem: "वच्", pos: "participle", dhatu: "वच्", teMeaning: "పలికి" },
  "कृत्वा": { stem: "कृ", pos: "participle", dhatu: "कृ", teMeaning: "చేసి" },
  "छित्वा": { stem: "छिद्", pos: "participle", dhatu: "छिद्", teMeaning: "కత్తిరించి" },
  "ज्ञात्वा": { stem: "ज्ञा", pos: "participle", dhatu: "ज्ञा", teMeaning: "తెలుసుకొని" },
  "प्रविश्य": { stem: "प्र+विश्", pos: "participle", dhatu: "प्र+विश्", teMeaning: "ప్రవేశించి" },
  "आगम्य": { stem: "आ+गम्", pos: "participle", dhatu: "आ+गम्", teMeaning: "వచ్చి" },
  "अपश्यत्": { stem: "दृश्", pos: "verb", dhatu: "दृश्", lakara: "Lan", person: "3rd", number: "singular", teMeaning: "చూశారు" },
  "अगच्छत्": { stem: "गम्", pos: "verb", dhatu: "गम्", lakara: "Lan", person: "3rd", number: "singular", teMeaning: "వెళ్ళారు" },
  "अभवन्": { stem: "भू", pos: "verb", dhatu: "भू", lakara: "Lan", person: "3rd", number: "plural", teMeaning: "అయ్యారు" },
  "भवति": { stem: "भू", pos: "verb", dhatu: "भू", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "అవుతుంది" },
  "गता": { stem: "गम्", pos: "verb", dhatu: "गम्", teMeaning: "వెళ్ళారు" },
  "गते": { stem: "गम्", pos: "participle", dhatu: "गम्", teMeaning: "వెళ్ళినప్పుడు" },
  "कृता": { stem: "कृ", pos: "verb", dhatu: "कृ", teMeaning: "చేయబడింది" },
  "स्थितः": { stem: "स्था", pos: "verb", dhatu: "स्था", teMeaning: "నిలబడ్డారు" },
  "प्राप्तः": { stem: "प्र+आप्", pos: "verb", dhatu: "आप्", teMeaning: "పొందారు" },
  "निहत्य": { stem: "नि+हन्", pos: "participle", dhatu: "हन्", teMeaning: "వధించి" },
  "हत्वा": { stem: "हन्", pos: "participle", dhatu: "हन्", teMeaning: "వధించి" },
  "यः": { stem: "यद्", pos: "pronoun", vibhakti: 1, karaka: "karta", teMeaning: "ఎవరైతే" },
  "ये": { stem: "यद्", pos: "pronoun", vibhakti: 1, number: "plural", karaka: "karta", teMeaning: "ఎవరైతే" },
  "तान्": { stem: "तद्", pos: "pronoun", vibhakti: 2, number: "plural", karaka: "karma", teMeaning: "వారిని" },
  "तस्मिन्": { stem: "तद्", pos: "pronoun", vibhakti: 7, karaka: "adhikarana", teMeaning: "అందులో" },
  "यत्": { stem: "यद्", pos: "pronoun", vibhakti: 1, teMeaning: "ఏదైతే" },
  "येन": { stem: "यद्", pos: "pronoun", vibhakti: 3, karaka: "karana", teMeaning: "ఎవరిచేత" },
  "एते": { stem: "एतद्", pos: "pronoun", vibhakti: 1, number: "plural", karaka: "karta", teMeaning: "వీరు" },
  "केचित्": { stem: "किम्+चित्", pos: "pronoun", vibhakti: 1, number: "plural", teMeaning: "కొందరు" },
  "अयम्": { stem: "इदम्", pos: "pronoun", vibhakti: 1, karaka: "karta", teMeaning: "ఇతడు" },
  "मया": { stem: "अस्मद्", pos: "pronoun", vibhakti: 3, karaka: "karana", teMeaning: "నాచే" },
  "त्वया": { stem: "युष्मद्", pos: "pronoun", vibhakti: 3, karaka: "karana", teMeaning: "నీచే" },
  "यस्य": { stem: "यद्", pos: "pronoun", vibhakti: 6, karaka: "sambandha", teMeaning: "ఎవరి యొక్క" },
  "कश्चित्": { stem: "किम्+चित्", pos: "pronoun", vibhakti: 1, karaka: "karta", teMeaning: "ఎవరైనా" },
  "वर्तते": { stem: "वृत्", pos: "verb", dhatu: "वृत्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "ఉన్నది" },
  "स्यात्": { stem: "अस्", pos: "verb", dhatu: "अस्", lakara: "Lin", person: "3rd", number: "singular", teMeaning: "ఉండవచ్చు" },
  "प्राप्य": { stem: "प्र+आप्", pos: "participle", dhatu: "आप्", teMeaning: "పొంది" },
  "त्यक्त्वा": { stem: "त्यज्", pos: "participle", dhatu: "त्यज्", teMeaning: "విడిచిపెట్టి" },
  "प्रेक्ष्य": { stem: "प्र+ईक्ष्", pos: "participle", dhatu: "ईक्ष्", teMeaning: "చూసి" },
  "निरीक्ष्य": { stem: "नि+ईक्ष्", pos: "participle", dhatu: "ईक्ष्", teMeaning: "పరిశీలించి" },
  "विज्ञाय": { stem: "वि+ज्ञा", pos: "participle", dhatu: "ज्ञा", teMeaning: "తెలుసుకొని" },
  "समादाय": { stem: "सम्+आ+दा", pos: "participle", dhatu: "दा", teMeaning: "తీసుకొని" },
  "विसृज्य": { stem: "वि+सृज्", pos: "participle", dhatu: "सृज्", teMeaning: "విడిచి" },
  "आहूय": { stem: "आ+ह्वे", pos: "participle", dhatu: "ह्वे", teMeaning: "పిలిచి" },
  "वृतः": { stem: "वृ", pos: "adjective", vibhakti: 1, teMeaning: "చుట్టుముట్టబడిన" },
  "कृतः": { stem: "कृ", pos: "verb", dhatu: "कृ", teMeaning: "చేయబడింది" },
  "समन्ततः": { stem: "समन्ततः", pos: "indeclinable", teMeaning: "అన్ని వైపులా" },
  "सर्वतः": { stem: "सर्वतः", pos: "indeclinable", teMeaning: "అంతటా" },
  "लोकस्य": { stem: "लोक", pos: "noun", vibhakti: 6, karaka: "sambandha", teMeaning: "లోకం యొక్క" },
  "भूत्वा": { stem: "भू", pos: "participle", dhatu: "भू", teMeaning: "అయి" },
  "गृहीत्वा": { stem: "ग्रह्", pos: "participle", dhatu: "ग्रह्", teMeaning: "తీసుకొని" },
  "दत्त्वा": { stem: "दा", pos: "participle", dhatu: "दा", teMeaning: "ఇచ్చి" },
  "अस्तु": { stem: "अस्", pos: "verb", dhatu: "अस्", lakara: "Lot", person: "3rd", number: "singular", teMeaning: "అవుగాక" },
  "रोचते": { stem: "रुच्", pos: "verb", dhatu: "रुच्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "ఇష్టంగా ఉంది" },
  "एवम्": { stem: "एवम्", pos: "indeclinable", teMeaning: "ఇలా" },
  "शरैः": { stem: "शर", pos: "noun", vibhakti: 3, karaka: "karana", number: "plural", teMeaning: "బాణాలతో" },
  "समरे": { stem: "समर", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "యుద్ధంలో" },
  "युधि": { stem: "युध्", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "యుద్ధంలో" },
  "भूमौ": { stem: "भूमि", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "భూమిపై" },
  "स्वयम्": { stem: "स्वयम्", pos: "indeclinable", teMeaning: "స్వయంగా" },
  "महात्मना": { stem: "महात्मन्", pos: "noun", vibhakti: 3, karaka: "karana", teMeaning: "మహాత్మునిచే" },
  "तेजसा": { stem: "तेजस्", pos: "noun", vibhakti: 3, karaka: "karana", teMeaning: "తేజస్సుతో" },
  "देवि": { stem: "देवी", pos: "noun", vibhakti: 8, gender: "feminine", teMeaning: "ఓ దేవీ" },
  "सर्वान्": { stem: "सर्व", pos: "pronoun", vibhakti: 2, number: "plural", karaka: "karma", teMeaning: "అందరినీ" },
  "सहस्राणि": { stem: "सहस्र", pos: "noun", vibhakti: 1, number: "plural", teMeaning: "వేలాది" },
  "वयम्": { stem: "अस्मद्", pos: "pronoun", vibhakti: 1, number: "plural", karaka: "karta", teMeaning: "మేము" },
  "काकुत्स्थ": { stem: "काकुत्स्थ", pos: "noun", vibhakti: 8, teMeaning: "ఓ శ్రీరామా" },
  "सीतया": { stem: "सीता", pos: "noun", vibhakti: 3, karaka: "karana", gender: "feminine", teMeaning: "సీతాదేవితో" },
  "साधु": { stem: "साधु", pos: "indeclinable", teMeaning: "మంచిది" },
  "महाबाहो": { stem: "महाबाहु", pos: "noun", vibhakti: 8, teMeaning: "ఓ మహాబాహువా" },
  "बलात्": { stem: "बल", pos: "noun", vibhakti: 5, karaka: "apadana", teMeaning: "బలవంతంగా" },
  "भयात्": { stem: "भय", pos: "noun", vibhakti: 5, karaka: "apadana", teMeaning: "భయంతో" },
  "प्रभाते": { stem: "प्रभात", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "తెల్లవారుజామున" },
  "वचनात्": { stem: "वचन", pos: "noun", vibhakti: 5, karaka: "apadana", teMeaning: "మాట ప్రకారం" },
  "कुरुते": { stem: "कृ", pos: "verb", dhatu: "कृ", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "చేస్తున్నారు" },
  "शोभते": { stem: "शुभ्", pos: "verb", dhatu: "शुभ्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "ప్రకాశిస్తున్నారు" },
  "अर्हति": { stem: "अर्ह्", pos: "verb", dhatu: "अर्ह्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "తగును" },
  "कुरु": { stem: "कृ", pos: "verb", dhatu: "कृ", lakara: "Lot", person: "2nd", number: "singular", teMeaning: "చేయుము" },
  "भित्त्वा": { stem: "भिद्", pos: "participle", dhatu: "भिद्", teMeaning: "చీల్చి" },
  "क्षिप्रम्": { stem: "क्षिप्र", pos: "indeclinable", teMeaning: "త్వరగా" },
  "नूनम्": { stem: "नूनम्", pos: "indeclinable", teMeaning: "నిశ్చయంగా" },
  "पूर्वम्": { stem: "पूर्व", pos: "indeclinable", teMeaning: "పూర్వం" },
  "कपिः": { stem: "कपि", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "వానరుడు" },
  "तानि": { stem: "तद्", pos: "pronoun", vibhakti: 2, number: "plural", karaka: "karma", teMeaning: "వాటిని" },
  "अस्मिन्": { stem: "इदम्", pos: "pronoun", vibhakti: 7, karaka: "adhikarana", teMeaning: "ఇందులో" },
  "इयम्": { stem: "इदम्", pos: "pronoun", vibhakti: 1, gender: "feminine", karaka: "karta", teMeaning: "ఈమె" },
  "जगत्": { stem: "जगत्", pos: "noun", vibhakti: 1, teMeaning: "జగత్తు" },
  "शासनात्": { stem: "शासन", pos: "noun", vibhakti: 5, karaka: "apadana", teMeaning: "ఆజ్ఞ ప్రకారం" },
  "विधिवत्": { stem: "विधि", pos: "indeclinable", teMeaning: "విధివిధానంగా" },
  "यथावत्": { stem: "यथा", pos: "indeclinable", teMeaning: "యథావిధిగా" },
  "अभूत्": { stem: "भू", pos: "verb", dhatu: "भू", lakara: "Lun", person: "3rd", number: "singular", teMeaning: "అయ్యారు" },
  "उपागमत्": { stem: "उप+आ+गम्", pos: "verb", dhatu: "गम्", lakara: "Lan", person: "3rd", number: "singular", teMeaning: "సమీపించారు" },
  "जग्राह": { stem: "ग्रह्", pos: "verb", dhatu: "ग्रह्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "గ్రహించారు" },
  "शेते": { stem: "शी", pos: "verb", dhatu: "शी", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "నిద్రిస్తున్నారు" },
  "भाति": { stem: "भा", pos: "verb", dhatu: "भा", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "ప్రకాశిస్తున్నారు" },
  "प्रतिभाति": { stem: "प्रति+भा", pos: "verb", dhatu: "भा", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "తోచుతోంది" },
  "प्रकाशते": { stem: "प्र+काश्", pos: "verb", dhatu: "काश्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "ప్రకాశిస్తోంది" },
  "जीवति": { stem: "जीव्", pos: "verb", dhatu: "जीव्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "జీవిస్తున్నారు" },
  "तपसा": { stem: "तपस्", pos: "noun", vibhakti: 3, karaka: "karana", teMeaning: "తపస్సుచే" },
  "वेगेन": { stem: "वेग", pos: "noun", vibhakti: 3, karaka: "karana", teMeaning: "వేగంతో" },
  "रक्षसाम्": { stem: "रक्षस्", pos: "noun", vibhakti: 6, number: "plural", karaka: "sambandha", teMeaning: "రాక్షసుల యొక్క" },
  "मध्ये": { stem: "मध्य", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "మధ్యలో" },
  "पुनर्": { stem: "पुनर्", pos: "indeclinable", teMeaning: "మరల" },
  "वैदेह्या": { stem: "वैदेही", pos: "noun", vibhakti: 6, gender: "feminine", karaka: "sambandha", teMeaning: "వైదేహి యొక్క" },
  "सर्वा": { stem: "सर्व", pos: "adjective", vibhakti: 1, gender: "feminine", teMeaning: "సమస్తమైన" },
  "अनुमते": { stem: "अनुमत", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "అనుమతితో" },
  "किंचित्": { stem: "किम्+चित्", pos: "pronoun", teMeaning: "కొంత" },
  "सुमहत्": { stem: "सु+महत्", pos: "adjective", teMeaning: "మిక్కిలి గొప్ప" },
  "तावत्": { stem: "तावत्", pos: "indeclinable", teMeaning: "అంతవరకు" },
  "याति": { stem: "या", pos: "verb", dhatu: "या", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "వెళుతున్నారు" },
  "यान्ति": { stem: "या", pos: "verb", dhatu: "या", lakara: "Lat", person: "3rd", number: "plural", teMeaning: "వెళుతున్నారు" },
  "हन्ति": { stem: "हन्", pos: "verb", dhatu: "हन्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "వధిస్తున్నారు" },
  "हित्वा": { stem: "हा", pos: "participle", dhatu: "हा", teMeaning: "విడిచిపెట్టి" },
  "विदित्वा": { stem: "विद्", pos: "participle", dhatu: "विद्", teMeaning: "తెలుసుకొని" },
  "न्यवेदयत्": { stem: "नि+विद्", pos: "verb", dhatu: "विद्", lakara: "Lan", person: "3rd", number: "singular", teMeaning: "తెలియజేశారు" },
  "नन्दति": { stem: "नन्द्", pos: "verb", dhatu: "नन्द्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "ఆనందిస్తున్నారు" },
  "रोदिति": { stem: "रुद्", pos: "verb", dhatu: "रुद्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "విలపిస్తున్నారు" },
  "तपति": { stem: "तप्", pos: "verb", dhatu: "तप्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "ప్రకాశిస్తున్నారు" },
  "दहति": { stem: "दह्", pos: "verb", dhatu: "दह्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "దహిస్తున్నారు" },
  "क्षिपति": { stem: "क्षिप्", pos: "verb", dhatu: "क्षिप्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "విసురుతున్నారు" },
  "पितुः": { stem: "पितृ", pos: "noun", vibhakti: 6, karaka: "sambandha", teMeaning: "తండ్రి యొక్క" },
  "मातुः": { stem: "मातृ", pos: "noun", vibhakti: 6, gender: "feminine", karaka: "sambandha", teMeaning: "తల్లి యొక్క" },
  "भ्रातुः": { stem: "भ्रातृ", pos: "noun", vibhakti: 6, karaka: "sambandha", teMeaning: "సోదరుని యొక్క" },
  "भुवि": { stem: "भू", pos: "noun", vibhakti: 7, gender: "feminine", karaka: "adhikarana", teMeaning: "భూమిపై" },
  "पुरीम्": { stem: "पुरी", pos: "noun", vibhakti: 2, gender: "feminine", karaka: "karma", teMeaning: "నగరానికి" },
  "दिशः": { stem: "दिश्", pos: "noun", vibhakti: 2, number: "plural", gender: "feminine", karaka: "karma", teMeaning: "దిక్కులను" },
  "त्वयि": { stem: "युष्मद्", pos: "pronoun", vibhakti: 7, karaka: "adhikarana", teMeaning: "నీయందు" },
  "देवी": { stem: "देवी", pos: "noun", vibhakti: 1, gender: "feminine", karaka: "karta", teMeaning: "దేవి" },
  "प्रियम्": { stem: "प्रिय", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "ప్రియమైనదానిని" },
  "सहस्रशः": { stem: "सहस्र", pos: "indeclinable", teMeaning: "వేలకొలదిగా" },
  "सीते": { stem: "सीता", pos: "noun", vibhakti: 8, gender: "feminine", teMeaning: "ఓ సీతా" },
  "महा": { stem: "महत्", pos: "adjective", teMeaning: "గొప్ప" },
  "वर": { stem: "वर", pos: "adjective", teMeaning: "శ్రేష్ఠమైన" },
  "महता": { stem: "महत्", pos: "adjective", vibhakti: 3, teMeaning: "గొప్పదైన" },
  "जघान": { stem: "हन्", pos: "verb", dhatu: "हन्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "సంహరించారు" },
  "ररक्ष": { stem: "रक्ष्", pos: "verb", dhatu: "रक्ष्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "రక్షించారు" },
  "ददौ": { stem: "दा", pos: "verb", dhatu: "दा", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "ఇచ్చారు" },
  "तस्थौ": { stem: "स्था", pos: "verb", dhatu: "स्था", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "నిలిచారు" },
  "उवास": { stem: "वस्", pos: "verb", dhatu: "वस्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "నివసించారు" },
  "प्रविवेश": { stem: "प्र+विश्", pos: "verb", dhatu: "प्र+विश्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "ప్రవేశించారు" },
  "आजगाम": { stem: "आ+गम्", pos: "verb", dhatu: "आ+गम्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "వచ్చారు" },
  "पपात": { stem: "पत्", pos: "verb", dhatu: "पत्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "పడిపోయారు" },
  "तत्याज": { stem: "त्यज्", pos: "verb", dhatu: "त्यज्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "విడిచిపెట్టారు" },
  "जहार": { stem: "हृ", pos: "verb", dhatu: "हृ", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "అపహరించారు" },
  "बभाषे": { stem: "भाष्", pos: "verb", dhatu: "भाष्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "మాట్లాడారు" },
  "सस्मार": { stem: "स्मृ", pos: "verb", dhatu: "स्मृ", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "స్మరించారు" },
  "पूजयामास": { stem: "पूज्", pos: "verb", dhatu: "पूज्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "పూజించారు" },
  "प्राप": { stem: "प्र+आप्", pos: "verb", dhatu: "प्र+आप्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "పొందారు" },
  "प्रशशंस": { stem: "प्र+शंस्", pos: "verb", dhatu: "शंस्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "ప్రశంసించారు" },
  "अस्ति": { stem: "अस्", pos: "verb", dhatu: "अस्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "ఉన్నది" },
  "सन्ति": { stem: "अस्", pos: "verb", dhatu: "अस्", lakara: "Lat", person: "3rd", number: "plural", teMeaning: "ఉన్నాయి" },
  "आसन्": { stem: "अस्", pos: "verb", dhatu: "अस्", lakara: "Lan", person: "3rd", number: "plural", teMeaning: "ఉన్నారు" },
  "बभूवुः": { stem: "भू", pos: "verb", dhatu: "भू", lakara: "Lit", person: "3rd", number: "plural", teMeaning: "అయ్యారు" },
  "भविष्यति": { stem: "भू", pos: "verb", dhatu: "भू", lakara: "Lrt", person: "3rd", number: "singular", teMeaning: "జరుగుతుంది" },
  "करोति": { stem: "कृ", pos: "verb", dhatu: "कृ", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "చేస్తున్నారు" },
  "करिष्यति": { stem: "कृ", pos: "verb", dhatu: "कृ", lakara: "Lrt", person: "3rd", number: "singular", teMeaning: "చేస్తారు" },
  "गमिष्यति": { stem: "गम्", pos: "verb", dhatu: "गम्", lakara: "Lrt", person: "3rd", number: "singular", teMeaning: "వెళతారు" },
  "वक्ष्यामि": { stem: "वच्", pos: "verb", dhatu: "वच्", lakara: "Lrt", person: "1st", number: "singular", teMeaning: "చెబుతాను" },
  "श्रोतुम्": { stem: "श्रु", pos: "participle", dhatu: "श्रु", teMeaning: "వినడానికి" },
  "हन्तुम्": { stem: "हन्", pos: "participle", dhatu: "हन्", teMeaning: "సంహరించడానికి" },
  "द्रष्टुम्": { stem: "दृश्", pos: "participle", dhatu: "दृश्", teMeaning: "చూడడానికి" },
  "कर्तुम्": { stem: "कृ", pos: "participle", dhatu: "कृ", teMeaning: "చేయడానికి" },
  "गन्तुम्": { stem: "गम्", pos: "participle", dhatu: "गम्", teMeaning: "వెళ్ళడానికి" },
  "प्रणम्य": { stem: "प्र+नम्", pos: "participle", dhatu: "प्र+नम्", teMeaning: "నమస్కరించి" },
  "उत्थाय": { stem: "उद्+स्था", pos: "participle", dhatu: "स्था", teMeaning: "లేచి" },
  "आदाय": { stem: "आ+दा", pos: "participle", dhatu: "दा", teMeaning: "తీసుకొని" },
  "निशम्य": { stem: "नि+शम्", pos: "participle", dhatu: "शम्", teMeaning: "విని" },
  "समीक्ष्य": { stem: "सम्+ईक्ष्", pos: "participle", dhatu: "ईक्ष्", teMeaning: "చక్కగా పరిశీలించి" },
  "पुत्रः": { stem: "पुत्र", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "కుమారుడు" },
  "पुत्रम्": { stem: "पुत्र", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "కుమారుని" },
  "भ्राता": { stem: "भ्रातृ", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "సోదరుడు" },
  "भ्रातरम्": { stem: "भ्रातृ", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "సోదరుని" },
  "भार्या": { stem: "भार्या", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "భార్య" },
  "पिता": { stem: "पितृ", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "తండ్రి" },
  "माता": { stem: "मातृ", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "తల్లి" },
  "सखा": { stem: "सखि", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "మిత్రుడు" },
  "शत्रुः": { stem: "शत्रु", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "శత్రువు" },
  "शत्रून्": { stem: "शत्रु", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "శత్రువులను" },
  "बलम्": { stem: "बल", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "బలాన్ని" },
  "तेजः": { stem: "तेजस्", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "తేజస్సు" },
  "बुद्धिः": { stem: "बुद्धि", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "బుద్ధి" },
  "क्रोधः": { stem: "क्रोध", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "కోపం" },
  "भयम्": { stem: "भय", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "భయం" },
  "शोकः": { stem: "शोक", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "దుఃఖం" },
  "हर्षः": { stem: "हर्ष", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "ఆనందం" },
  "युद्धम्": { stem: "युद्ध", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "యుద్ధాన్ని" },
  "युद्धे": { stem: "युद्ध", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "యుద్ధంలో" },
  "राज्यम्": { stem: "राज्य", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "రాజ్యాన్ని" },
  "राज्ये": { stem: "राज्य", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "రాజ్యంలో" },
  "लोके": { stem: "लोक", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "లోకంలో" },
  "हृदि": { stem: "हृद्", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "హృదయంలో" },
  "मनसा": { stem: "मनस्", pos: "noun", vibhakti: 3, karaka: "karana", teMeaning: "మనసుతో" },
  "प्रजाः": { stem: "प्रजा", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", teMeaning: "ప్రజలు" },
  "देवाः": { stem: "देव", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", teMeaning: "దేవతలు" },
  "ऋषयः": { stem: "ऋषि", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", teMeaning: "ఋషులు" },
  "वानराः": { stem: "वानर", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", teMeaning: "వానరులు" },
  "राक्षसाः": { stem: "राक्षस", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", teMeaning: "రాక్షసులు" },
  "धर्मात्मा": { stem: "धर्मात्मन्", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "ధర్మాత్ముడైన" },
  "महातेजाः": { stem: "महातेजस्", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "మహాతేజస్వియైన" },
  "महाबाहुः": { stem: "महाबाहु", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "మహాబాహువైన" },
  "गुणवान्": { stem: "गुणवत्", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "సద్గుణవంతుడు" },
  "वीर्यवान्": { stem: "वीर्यवत्", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "పరాక్రమవంతుడు" },
  "धर्मज्ञः": { stem: "धर्मज्ञ", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "ధర్మజ్ఞుడు" },
  "कृतज्ञः": { stem: "कृतज्ञ", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "కృతజ్ఞత కలవాడు" },
  "सत्यवाक्यः": { stem: "सत्यवाक्य", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "సత్యం పలికేవాడు" },
  "सत्यपराक्रमः": { stem: "सत्यपराक्रम", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "సత్యపరాక్రమవంతుడు" },
  "आसनम्": { stem: "आसन", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "neuter", teMeaning: "ఆసనాన్ని" },
  "हृष्टः": { stem: "हृष्ट", pos: "adjective", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "సంతోషించిన" },
  "पवनसम्भवः": { stem: "पवनसम्भव", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "వాయుపుత్రుడైన హనుమంతుడు" },
  "मारुतात्मजः": { stem: "मारुतात्मज", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "వాయుపుత్రుడైన హనుమంతుడు" },

  // Pronouns & Indeclinables
  "सः": { stem: "तद्", pos: "pronoun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "ఆయన" },
  "सा": { stem: "तद्", pos: "pronoun", vibhakti: 1, karaka: "karta", number: "singular", gender: "feminine", teMeaning: "ఆమె" },
  "तत्": { stem: "तद्", pos: "pronoun", vibhakti: 1, karaka: "karta", number: "singular", gender: "neuter", teMeaning: "అది" },
  "ताम्": { stem: "तद्", pos: "pronoun", vibhakti: 2, karaka: "karma", number: "singular", gender: "feminine", teMeaning: "ఆమెను" },
  "तम्": { stem: "तद्", pos: "pronoun", vibhakti: 2, karaka: "karma", number: "singular", gender: "masculine", teMeaning: "ఆయనను" },
  "तस्य": { stem: "तद्", pos: "pronoun", vibhakti: 6, karaka: "sambandha", number: "singular", gender: "masculine", teMeaning: "ఆయన యొక్క" },
  "तेन": { stem: "तद्", pos: "pronoun", vibhakti: 3, karaka: "karana", number: "singular", gender: "masculine", teMeaning: "ఆయనచే" },
  "अहम्": { stem: "अस्मद्", pos: "pronoun", vibhakti: 1, karaka: "karta", number: "singular", teMeaning: "నేను" },
  "त्वम्": { stem: "युष्मद्", pos: "pronoun", vibhakti: 1, karaka: "karta", number: "singular", teMeaning: "నీవు" },
  "ततः": { stem: "ततः", pos: "indeclinable", teMeaning: "అప్పుడు" },
  "अथ": { stem: "अथ", pos: "indeclinable", teMeaning: "తరువాత" },
  "तदा": { stem: "तदा", pos: "indeclinable", teMeaning: "ఆ సమయంలో" },
  "तत्र": { stem: "तत्र", pos: "indeclinable", karaka: "adhikarana", teMeaning: "అక్కడ" },
  "न": { stem: "न", pos: "indeclinable", teMeaning: "కాదు" },
  "मा": { stem: "मा", pos: "indeclinable", teMeaning: "వద్దు" },
  "च": { stem: "च", pos: "indeclinable", teMeaning: "మరియు" },
  "कः": { stem: "किम्", pos: "pronoun", vibhakti: 1, karaka: "karta", teMeaning: "ఎవరు" },
  "को": { stem: "किम्", pos: "pronoun", vibhakti: 1, karaka: "karta", teMeaning: "ఎవరు" },
  "कश्च": { stem: "किम्", pos: "pronoun", vibhakti: 1, karaka: "karta", teMeaning: "మరియు ఎవరు" },
  "कस्य": { stem: "किम्", pos: "pronoun", vibhakti: 6, karaka: "sambandha", teMeaning: "ఎవరికి" },
  "किम्": { stem: "किम्", pos: "pronoun", vibhakti: 1, karaka: "karta", teMeaning: "ఏమిటి" },
  "कथम्": { stem: "कथम्", pos: "indeclinable", teMeaning: "ఎలా" },
  "धृढव्रतः": { stem: "दृढव्रत", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "దృఢమైన సంకల్పం కలవాడు" },
  "दृढव्रतः": { stem: "दृढव्रत", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "దృఢమైన సంకల్పం కలవాడు" },
  "आत्मवान्": { stem: "आत्मवत्", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "ఆత్మస్థైర్యం కలవాడు" },
  "जितक्रोधः": { stem: "जितक्रोध", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "కోపాన్ని జయించినవాడు" },
  "द्युतिमान्": { stem: "द्युतिमत्", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "దివ్యమైన తేజస్సు కలవాడు" },
  "अनसूयकः": { stem: "अनसूयक", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "అసూయ లేనివాడు" },
  "बिभ्यति": { stem: "भी", pos: "verb", dhatu: "भी", lakara: "Lat", person: "3rd", number: "plural", teMeaning: "భయపడతారు" },
  "जातरोषस्य": { stem: "जातरोष", pos: "adjective", vibhakti: 6, karaka: "sambandha", teMeaning: "కోపం కలిగినప్పుడు" },
  "संयुगे": { stem: "संयुग", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "యుద్ధంలో" },
  "बुद्धिमान्": { stem: "बुद्धिमत्", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "బుద్ధిమంతుడు" },
  "नीतिमान्": { stem: "नीतिमत्", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "నీతిమంతుడు" },
  "श्रीमान्": { stem: "श्रीमत्", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "సంపద మరియు శోభ కలవాడు" },
  "धृतिमान्": { stem: "धृतिमत्", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "ధైర్యం కలవాడు" },
  "शत्रुनिबर्हणः": { stem: "शत्रुनिबर्हण", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "శత్రువులను సంహరించేవాడు" },
  "यदि": { stem: "यदि", pos: "indeclinable", teMeaning: "ఒకవేళ" },
  "यतः": { stem: "यतः", pos: "indeclinable", teMeaning: "ఎందుకంటే" },
  "तस्मात्": { stem: "तस्मात्", pos: "indeclinable", teMeaning: "అందువల్ల" },
  "हि": { stem: "हि", pos: "indeclinable", teMeaning: "ఎందుకంటే" },
  "इक्ष्वाकुवंशप्रभवः": { stem: "इक्ष्वाकुवंशप्रभव", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "ఇక్ష్వాకు వంశంలో జన్మించినవాడు" },
  "इक्ष्वाकु": { stem: "इक्ष्वाकु", pos: "noun", teMeaning: "ఇక్ష్వాకు" },
  "वंश": { stem: "वंश", pos: "noun", teMeaning: "వంశంలో" },
  "प्रभवः": { stem: "प्रभव", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "జన్మించినవాడు" },
  "नाम": { stem: "नामन्", pos: "indeclinable", teMeaning: "పేరుతో" },
  "जनैः": { stem: "जन", pos: "noun", vibhakti: 3, karaka: "karana", number: "plural", teMeaning: "ప్రజలచేత" },
  "नियतात्मा": { stem: "नियतात्मन्", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "నియతమైన మనసు కలవాడు" },
  "महावीर्यः": { stem: "महावीर्य", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "మహా పరాక్రమవంతుడు" },
  "वशी": { stem: "वशिन्", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "ఇంద్రియ నిగ్రహం కలవాడు" },
  "कश्यपः": { stem: "कश्यप", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "కశ్యప మహర్షి" },
  "अत्रिः": { stem: "अत्रि", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "అత్రి మహర్షి" },
  "गौतमः": { stem: "गौतम", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "గౌతమ మహర్షి" },
  "सगौतमः": { stem: "गौतम", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "గౌతమునితో కూడిన" },
  "जमदग्निः": { stem: "जमदग्नि", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "జమదగ్ని మహర్షి" },
  "भरद्वाजः": { stem: "भरद्वाज", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "భరద్వాజ మహర్షి" },
  "सप्तर्षयः": { stem: "सप्तर्षि", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", teMeaning: "సప్తర్షులు (ఏడుగురు మహర్షులు)" },
  "सप्त": { stem: "सप्तन्", pos: "adjective", teMeaning: "ఏడుగురు" },
  "निवासिनः": { stem: "निवासिन्", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", teMeaning: "నివసించేవారు" },
  "महात्मानः": { stem: "महात्मन्", pos: "adjective", vibhakti: 1, karaka: "karta", number: "plural", teMeaning: "మహాత్ములైనవారు" },
  "दिशि": { stem: "दिश्", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "దిక్కులో" },
  "दिशम्": { stem: "दिश्", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "దిక్కుకు" },
  "नित्यम्": { stem: "नित्य", pos: "indeclinable", teMeaning: "నిరంతరం" },
  "कौसल्या": { stem: "कौसल्या", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "కౌసల్యాదేవి" },
  "कौसल्याम्": { stem: "कौसल्या", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "కౌసల్యాదేవిని" },
  "कैकेयी": { stem: "कैकेयी", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "కైకేయి" },
  "कैकेयीम्": { stem: "कैकेयी", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "కైకేయిని" },
  "सुमित्रा": { stem: "सुमित्रा", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "సుమిత్రాదేవి" },
  "सुमित्राम्": { stem: "सुमित्रा", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "సుమిత్రాదేవిని" },
  "लोकम्": { stem: "लोक", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "లోకమును" },
  "प्लवम्": { stem: "प्लव", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "నావను" },
  "शूलम्": { stem: "शूल", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "శూలమును" },
  "तु": { stem: "तु", pos: "indeclinable", teMeaning: "అయితే" },
  "एव": { stem: "एव", pos: "indeclinable", teMeaning: "మాత్రమే" },
  "इति": { stem: "इति", pos: "indeclinable", teMeaning: "అని" },
  "वा": { stem: "वा", pos: "indeclinable", teMeaning: "లేదా" },
  "शत्रुघ्नः": { stem: "शत्रुघ्न", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "శత్రుఘ్నుడు" },
  "जटायुः": { stem: "जटायु", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "జటాయువు" },
  "वाली": { stem: "वालिन्", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "వాలి" },
  "अङ्गदः": { stem: "अङ्गद", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "అంగదుడు" },
  "जाम्बवान्": { stem: "जाम्बवत्", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "జాంబవంతుడు" },
  "कुम्भकर्णः": { stem: "कुम्भकर्ण", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "కుంభకర్ణుడు" },
  "इन्द्रजित्": { stem: "इन्द्रजित्", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "ఇంద్రజిత్తు" },
  "शबरी": { stem: "शबरी", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "శబరి" },
  "महाबलः": { stem: "महाबल", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "మహా బలవంతుడైన" },
  "धीरः": { stem: "धीर", pos: "adjective", vibhakti: 1, karaka: "karta", teMeaning: "ధైర్యవంతుడైన" },
  "कर्म": { stem: "कर्मन्", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "కార్యమును" },
  "दुष्करम्": { stem: "दुष्कर", pos: "adjective", vibhakti: 2, karaka: "karma", teMeaning: "కష్టసాధ్యమైన" },
  "पथि": { stem: "पथिन्", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "మార్గంలో" },
  "केसरी": { stem: "केसरिन्", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "సింహం" },
  "पादपान्": { stem: "पादप", pos: "noun", vibhakti: 2, karaka: "karma", number: "plural", teMeaning: "చెట్లను" },
  "मृगान्": { stem: "मृग", pos: "noun", vibhakti: 2, karaka: "karma", number: "plural", teMeaning: "మృగాలను" },
  "द्विजान्": { stem: "द्विज", pos: "noun", vibhakti: 2, karaka: "karma", number: "plural", teMeaning: "పక్షులను" },
  "यथासुखम्": { stem: "यथासुख", pos: "indeclinable", teMeaning: "సుఖముగా" },
  "पन्नगैः": { stem: "पन्नग", pos: "noun", vibhakti: 3, karaka: "karana", number: "plural", teMeaning: "నాగులతో" },
  "चित्रैः": { stem: "चित्र", pos: "adjective", vibhakti: 3, karaka: "karana", number: "plural", teMeaning: "విచిత్రమైన" },
  "धातुभिः": { stem: "धातु", pos: "noun", vibhakti: 3, karaka: "karana", number: "plural", teMeaning: "ధాతువులతో" },
  // Phase 3 High-Frequency Recurring Unrecoverable Vocabulary & Verbs
  "राम": { stem: "राम", pos: "noun", vibhakti: 8, karaka: "sambodhana", teMeaning: "ఓ రామా" },
  // Phase 3 Deep Sanskrit Parsing Verified Ramayana Vocabulary
  "शिष्यः": { stem: "शिष्य", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "శిష్యుడు" },
  "विनीतः": { stem: "विनीत", pos: "adjective", vibhakti: 1, teMeaning: "వినయవంతుడైన" },
  "श्रुतवान्": { stem: "श्रुतवत्", pos: "adjective", vibhakti: 1, teMeaning: "శాస్త్రజ్ఞానం కల" },
  "गुरोः": { stem: "गुरु", pos: "noun", vibhakti: 6, karaka: "sambandha", teMeaning: "గురువు యొక్క" },
  "कलशम्": { stem: "कलश", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "కలశాన్ని" },
  "पूर्णम्": { stem: "पूर्ण", pos: "adjective", vibhakti: 2, teMeaning: "నిండుగా ఉన్న" },
  "पृष्ठतः": { stem: "पृष्ठतस्", pos: "indeclinable", teMeaning: "వెనుక" },
  "अनुजगाम": { stem: "गम्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "అనుసరించారు" },
  "त्रिलोकज्ञः": { stem: "त्रिलोकज्ञ", pos: "adjective", vibhakti: 1, teMeaning: "ముల్లోకాలను ఎరిగిన" },
  "वाल्मीकेः": { stem: "वाल्मीकि", pos: "noun", vibhakti: 6, karaka: "sambandha", teMeaning: "వాల్మీకి యొక్క" },
  "आमंत्र्य": { stem: "मन्त्र्", pos: "participle", teMeaning: "సంబోధించి" },
  "प्रहृष्टः": { stem: "प्रहृष्ट", pos: "adjective", vibhakti: 1, teMeaning: "అమితమైన ఆనందంతో" },
  "गुणवद्भिः": { stem: "गुणवत्", pos: "adjective", vibhakti: 3, number: "plural", teMeaning: "గుణవంతులైన వారిచేత" },
  "आवृताम्": { stem: "आवृत", pos: "adjective", vibhakti: 2, teMeaning: "ఆవరించబడిన" },
  "द्विजोत्तमैः": { stem: "द्विजोत्तम", pos: "noun", vibhakti: 3, number: "plural", teMeaning: "ద్విజశ్రేష్ఠులతో" },
  "पारगैः": { stem: "पारग", pos: "adjective", vibhakti: 3, number: "plural", teMeaning: "పారంగతులైన" },
  "सत्यरतैः": { stem: "सत्यरत", pos: "adjective", vibhakti: 3, number: "plural", teMeaning: "సత్యనిష్ఠ కల" },
  "केवलैः": { stem: "केवल", pos: "adjective", vibhakti: 3, number: "plural", teMeaning: "నిర్మలమైన" },
  "स्निग्ध": { stem: "स्निग्ध", pos: "adjective", teMeaning: "మృదువైన" },
  "विशालाक्षः": { stem: "विशालाक्ष", pos: "adjective", vibhakti: 1, teMeaning: "విశాలమైన నేత్రాలు కలవాడు" },
  "प्रजानाम्": { stem: "प्रजा", pos: "noun", vibhakti: 6, number: "plural", karaka: "sambandha", teMeaning: "ప్రజల యొక్క" },
  "हिते": { stem: "हित", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "శ్రేయస్సునందు" },
  "रतः": { stem: "रत", pos: "adjective", vibhakti: 1, teMeaning: "నిరతుడైన" },
  "यशस्वी": { stem: "यशस्विन्", pos: "adjective", vibhakti: 1, teMeaning: "కీర్తిమంతుడు" },
  "समाधिमान्": { stem: "समाधिमत्", pos: "adjective", vibhakti: 1, teMeaning: "ఏకాగ్రత కలవాడు" },
  "राजन्": { stem: "राजन्", pos: "noun", vibhakti: 8, karaka: "sambodhana", teMeaning: "ఓ రాజా" },
  "तात": { stem: "तात", pos: "noun", vibhakti: 8, karaka: "sambodhana", teMeaning: "నాయనా" },
  "सौमित्रे": { stem: "सौमित्रि", pos: "noun", vibhakti: 8, karaka: "sambodhana", teMeaning: "ఓ లక్ష్మణా" },
  "सौम्य": { stem: "सौम्य", pos: "adjective", vibhakti: 8, teMeaning: "సౌమ్యుడా" },
  "वीर": { stem: "वीर", pos: "noun", vibhakti: 8, teMeaning: "వీరుడా" },
  "सह": { stem: "सह", pos: "indeclinable", teMeaning: "తో కలిసి" },
  "सहसा": { stem: "सहसा", pos: "indeclinable", teMeaning: "ఒక్కసారిగా" },
  "पुरा": { stem: "पुरा", pos: "indeclinable", teMeaning: "పూర్వకాలంలో" },
  "यत्र": { stem: "यत्र", pos: "indeclinable", teMeaning: "ఎక్కడైతే" },
  "क्वचित्": { stem: "क्वचित्", pos: "indeclinable", teMeaning: "ఎక్కడైనా" },
  "नाना": { stem: "नाना", pos: "adjective", teMeaning: "రకరకాల" },
  "बहु": { stem: "बहु", pos: "adjective", teMeaning: "అనేక" },
  "सर्वम्": { stem: "सर्व", pos: "adjective", vibhakti: 2, teMeaning: "సమస్తమును" },
  "पश्यामि": { stem: "दृश्", pos: "verb", dhatu: "दृश्", lakara: "Lat", person: "1st", number: "singular", teMeaning: "చూస్తున్నాను" },
  "पश्य": { stem: "दृश्", pos: "verb", dhatu: "दृश्", lakara: "Lot", person: "2nd", number: "singular", teMeaning: "చూడుము" },
  "दृश्यते": { stem: "दृश्", pos: "verb", dhatu: "दृश्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "కనిపిస్తోంది" },
  "अर्हसि": { stem: "अर्ह्", pos: "verb", dhatu: "अर्ह्", lakara: "Lat", person: "2nd", number: "singular", teMeaning: "తగుదువు" },
  "भवेत्": { stem: "भू", pos: "verb", dhatu: "भू", lakara: "Vidhilin", person: "3rd", number: "singular", teMeaning: "అవుతుంది" },
  "विद्यते": { stem: "विद्", pos: "verb", dhatu: "विद्", lakara: "Lat", person: "3rd", number: "singular", teMeaning: "ఉన్నది" },
  "असि": { stem: "अस्", pos: "verb", dhatu: "अस्", lakara: "Lat", person: "2nd", number: "singular", teMeaning: "ఉన్నావు" },
  "अस्मि": { stem: "अस्", pos: "verb", dhatu: "अस्", lakara: "Lat", person: "1st", number: "singular", teMeaning: "ఉన్నాను" },
  "गतः": { stem: "गम्", pos: "participle", dhatu: "गम्", vibhakti: 1, teMeaning: "వెళ్ళినవాడు" },
  "कृतम्": { stem: "कृ", pos: "participle", dhatu: "कृ", vibhakti: 1, teMeaning: "చేయబడింది" },
  "संशयः": { stem: "संशय", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "సందేహం" },
  "कार्यम्": { stem: "कार्य", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "కార్యం" },
  "काले": { stem: "काल", pos: "noun", vibhakti: 7, karaka: "adhikarana", teMeaning: "సమయంలో" },
  "महात्मनः": { stem: "महात्मन्", pos: "noun", vibhakti: 6, karaka: "sambandha", teMeaning: "మహాత్ముని యొక్క" },
  "अस्य": { stem: "इदम्", pos: "pronoun", vibhakti: 6, karaka: "sambandha", teMeaning: "ఇతని యొక్క" },
  "तेषाम्": { stem: "तद्", pos: "pronoun", vibhakti: 6, karaka: "sambandha", number: "plural", teMeaning: "వారి యొక్క" },
  "तैः": { stem: "तद्", pos: "pronoun", vibhakti: 3, karaka: "karana", number: "plural", teMeaning: "వారిచేత" },
  "देव": { stem: "देव", pos: "noun", vibhakti: 8, teMeaning: "దేవా" },
  "देवः": { stem: "देव", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "దేవుడు" },
  "नर": { stem: "नर", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "నరుడు" },
  "नरः": { stem: "नर", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "నరుడు" },
  "वीरः": { stem: "वीर", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "వీరుడు" },
  "नृपतिः": { stem: "नृपति", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "రాజు" },
  "महर्षिः": { stem: "महर्षि", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "మహర్షి" },
  "मृग": { stem: "मृग", pos: "noun", vibhakti: 1, teMeaning: "జింక" },
  "लोक": { stem: "लोक", pos: "noun", vibhakti: 1, teMeaning: "లోకం" },
  "सुखम्": { stem: "सुख", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "సుఖాన్ని" },
  "बाणैः": { stem: "बाण", pos: "noun", vibhakti: 3, karaka: "karana", number: "plural", teMeaning: "బాణాలతో" },
  "ताः": { stem: "तद्", pos: "pronoun", vibhakti: 1, gender: "feminine", number: "plural", teMeaning: "ఆమెలు" },
  "तद्": { stem: "तद्", pos: "pronoun", vibhakti: 1, teMeaning: "అది" },
  "यद्": { stem: "यद्", pos: "pronoun", vibhakti: 1, teMeaning: "ఏది" },
  "मयि": { stem: "अस्मद्", pos: "pronoun", vibhakti: 7, karaka: "adhikarana", teMeaning: "నా యందు" },
  "शत": { stem: "शत", pos: "adjective", teMeaning: "నూరు" },
  "दश": { stem: "दश", pos: "adjective", teMeaning: "పది" },
  "स्व": { stem: "स्व", pos: "adjective", teMeaning: "స్వంత" },
  "क्रुद्धः": { stem: "क्रुध्", pos: "adjective", vibhakti: 1, teMeaning: "కోపించినవాడు" },
  "क्रुद्धो": { stem: "क्रुध्", pos: "adjective", vibhakti: 1, teMeaning: "కోపించినవాడు" },
  "मन्ये": { stem: "मन्", pos: "verb", dhatu: "मन्", lakara: "Lat", person: "1st", number: "singular", teMeaning: "భావిస్తున్నాను" },
  "भव": { stem: "भू", pos: "verb", dhatu: "भू", lakara: "Lot", person: "2nd", number: "singular", teMeaning: "అవుము" },
  "आगतः": { stem: "आ-गम्", pos: "participle", dhatu: "गम्", vibhakti: 1, teMeaning: "వచ్చినవాడు" },
  "मनः": { stem: "मनस्", pos: "noun", vibhakti: 1, teMeaning: "మనస్సు" },
  "भवान्": { stem: "भवत्", pos: "pronoun", vibhakti: 1, teMeaning: "తమరు" },
  "सर्वशः": { stem: "सर्वशस्", pos: "indeclinable", teMeaning: "పూర్తిగా" },
  "गिरि": { stem: "गिरि", pos: "noun", vibhakti: 1, teMeaning: "పర్వతం" },
  "पुष्प": { stem: "पुष्प", pos: "noun", vibhakti: 1, teMeaning: "పుష్పం" },
  "कृत": { stem: "कृ", pos: "participle", dhatu: "कृ", teMeaning: "చేయబడిన" },
  "या": { stem: "यद्", pos: "pronoun", vibhakti: 1, gender: "feminine", teMeaning: "ఏది" },
  "ता": { stem: "तद्", pos: "pronoun", vibhakti: 1, gender: "feminine", teMeaning: "ఆమె" },
  "नो": { stem: "अस्मद्", pos: "pronoun", vibhakti: 6, teMeaning: "మా యొక్క" },
  "सर्गः": { stem: "सर्ग", pos: "noun", vibhakti: 1, teMeaning: "సర్గము" },
  "वाल्मीकीये": { stem: "वाल्मीकीय", pos: "adjective", vibhakti: 7, teMeaning: "వాల్మీకి రచించిన" },
  "आदिकाव्ये": { stem: "आदिकाव्य", pos: "noun", vibhakti: 7, teMeaning: "ఆదికావ్యంలో" },
  "आर्षे": { stem: "आर्ष", pos: "adjective", vibhakti: 7, teMeaning: "మహర్షి ప్రోక్తమైన" },
  "मही": { stem: "मही", pos: "noun", vibhakti: 1, gender: "feminine", teMeaning: "భూమి" },
  "भृशम्": { stem: "भृशम्", pos: "indeclinable", teMeaning: "మిక్కిలి" },
  "भृशं": { stem: "भृशम्", pos: "indeclinable", teMeaning: "మిక్కిలి" },
  "शीघ्रम्": { stem: "शीघ्रम्", pos: "indeclinable", teMeaning: "త్వరగా" },
  "शीघ्रं": { stem: "शीघ्रम्", pos: "indeclinable", teMeaning: "త్వరగా" },
  "स्त्रियः": { stem: "स्त्री", pos: "noun", vibhakti: 1, number: "plural", gender: "feminine", teMeaning: "స్త్రీలు" },
  "तया": { stem: "तद्", pos: "pronoun", vibhakti: 3, gender: "feminine", teMeaning: "ఆమె చేత" },
  "तयोः": { stem: "तद्", pos: "pronoun", vibhakti: 6, number: "dual", teMeaning: "వారిద్దరి" },
  "रथम्": { stem: "रथ", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "రథాన్ని" },
  "रथं": { stem: "रथ", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "రథాన్ని" },
  "जनः": { stem: "जन", pos: "noun", vibhakti: 1, karaka: "karta", teMeaning: "జనుడు" },
  "जन": { stem: "जन", pos: "noun", teMeaning: "జనులు" },
  "महात्मा": { stem: "महात्मन्", pos: "adjective", vibhakti: 1, teMeaning: "మహాత్ముడు" },
  "जीवितम्": { stem: "जीवित", pos: "noun", vibhakti: 2, gender: "neuter", teMeaning: "జీవితాన్ని" },
  "जीवितं": { stem: "जीवित", pos: "noun", vibhakti: 2, gender: "neuter", teMeaning: "జీవితాన్ని" },
  "गतिः": { stem: "गति", pos: "noun", vibhakti: 1, gender: "feminine", teMeaning: "గతి" },
  "हेम": { stem: "हेमन्", pos: "noun", gender: "neuter", teMeaning: "బంగారం" },
  "शक्यम्": { stem: "शक्य", pos: "adjective", teMeaning: "సాధ్యమైనది" },
  "शक्यं": { stem: "शक्य", pos: "adjective", teMeaning: "సాధ్యమైనది" },
  "शक्या": { stem: "शक्या", pos: "adjective", gender: "feminine", teMeaning: "సాధ్యమైనది" },
  "सर्वथा": { stem: "सर्वथा", pos: "indeclinable", teMeaning: "అన్ని విధాలా" },
  "पद्म": { stem: "पद्म", pos: "noun", gender: "neuter", teMeaning: "పద్మం" },
  "वानरा": { stem: "वानर", pos: "noun", vibhakti: 1, number: "plural", teMeaning: "వానరులు" },
  "विविधानि": { stem: "विविध", pos: "adjective", vibhakti: 1, number: "plural", gender: "neuter", teMeaning: "రకరకాల" },
  "विविध": { stem: "विविध", pos: "adjective", teMeaning: "రకరకాల" },
  "घोरम्": { stem: "घोर", pos: "adjective", vibhakti: 2, teMeaning: "భయంకరమైన" },
  "घोरं": { stem: "घोर", pos: "adjective", vibhakti: 2, teMeaning: "భయంకరమైన" },
  "एकः": { stem: "एक", pos: "adjective", vibhakti: 1, teMeaning: "ఒకడు" },
  "एक": { stem: "एक", pos: "adjective", teMeaning: "ఒక" },
  "पुरी": { stem: "पुरी", pos: "noun", vibhakti: 1, gender: "feminine", teMeaning: "నగరం" },
  "कर्मणा": { stem: "कर्मन्", pos: "noun", vibhakti: 3, karaka: "karana", teMeaning: "కర్మచేత" },
  "उत्तमम्": { stem: "उत्तम", pos: "adjective", vibhakti: 2, teMeaning: "ఉత్తమమైన" },
  "उत्तमं": { stem: "उत्तम", pos: "adjective", vibhakti: 2, teMeaning: "ఉత్తమమైన" },
  "रूपम्": { stem: "रूप", pos: "noun", vibhakti: 2, gender: "neuter", teMeaning: "రూపాన్ని" },
  "रूपं": { stem: "रूप", pos: "noun", vibhakti: 2, gender: "neuter", teMeaning: "రూపాన్ని" },
  "कृते": { stem: "कृते", pos: "indeclinable", teMeaning: "కొరకు" },
  "मणि": { stem: "मणि", pos: "noun", teMeaning: "రత్నం" },
  "प्रभुः": { stem: "प्रभु", pos: "noun", vibhakti: 1, teMeaning: "ప్రభువు" },
  "शतम्": { stem: "शत", pos: "noun", gender: "neuter", teMeaning: "నూరు" },
  "शतं": { stem: "शत", pos: "noun", gender: "neuter", teMeaning: "నూరు" },
  "कन्या": { stem: "कन्या", pos: "noun", vibhakti: 1, gender: "feminine", teMeaning: "కన్య" },
  "हा": { stem: "हा", pos: "indeclinable", teMeaning: "అయ్యో" },
  "स्म": { stem: "स्म", pos: "indeclinable", teMeaning: "పూర్వం" },
  "नु": { stem: "नु", pos: "indeclinable", teMeaning: "నిజంగా" },
  "चित्": { stem: "चित्", pos: "indeclinable", teMeaning: "కొంత" },
  "समासाद्य": { stem: "आसाद्", pos: "verb", teMeaning: "చేరుకొని" },
  "तपः": { stem: "तपस्", pos: "noun", teMeaning: "తపస్సు" },
  "तपो": { stem: "तपस्", pos: "noun", teMeaning: "తపస్సు" },
  "भूयः": { stem: "भूयस्", pos: "indeclinable", teMeaning: "మళ్ళీ" },
  "भूयो": { stem: "भूयस्", pos: "indeclinable", teMeaning: "మళ్ళీ" },
  "मत्": { stem: "अस्मद्", pos: "pronoun", teMeaning: "నా" },
  "बुद्ध्या": { stem: "बुद्धि", pos: "noun", vibhakti: 3, karaka: "karana", teMeaning: "బుద్ధిచేత" },
  "सुख": { stem: "सुख", pos: "noun", teMeaning: "సుఖం" },
  "तस्या": { stem: "तद्", pos: "pronoun", vibhakti: 6, gender: "feminine", teMeaning: "ఆమె యొక్క" },
  "प्रगृह्य": { stem: "प्रग्रह्", pos: "verb", teMeaning: "పట్టుకొని" },
  "कैकेय्या": { stem: "कैकेयी", pos: "noun", vibhakti: 3, gender: "feminine", teMeaning: "కైకేయి చేత" },
  "कैकेयि": { stem: "कैकेयी", pos: "noun", vibhakti: 8, gender: "feminine", teMeaning: "ఓ కైకేయీ" },
  "रक्षसा": { stem: "रक्षस्", pos: "noun", vibhakti: 3, karaka: "karana", teMeaning: "రాక్షసుని చేత" },
  "प्लवङ्गमाः": { stem: "प्लवङ्गम", pos: "noun", vibhakti: 1, number: "plural", teMeaning: "వానరులు" },
  "प्रतापवान्": { stem: "प्रतापवत्", pos: "adjective", vibhakti: 1, teMeaning: "ప్రతాపవంతుడు" },
  "महाकपिः": { stem: "महाकपि", pos: "noun", vibhakti: 1, teMeaning: "మహాకపి" },
  "दर्शनम्": { stem: "दर्शन", pos: "noun", teMeaning: "దర్శనం" },
  "भर्ता": { stem: "भर्तृ", pos: "noun", vibhakti: 1, teMeaning: "భర్త" },
  "भर्तारम्": { stem: "भर्तृ", pos: "noun", vibhakti: 2, teMeaning: "భర్తను" },
  "मुहूर्तम्": { stem: "मुहूर्त", pos: "noun", teMeaning: "ఒక క్షణం" },
  "मुहूर्तं": { stem: "मुहूर्त", pos: "noun", teMeaning: "ఒక క్షణం" },
  "अति": { stem: "अति", pos: "indeclinable", teMeaning: "అత్యంత" },
  "वज्र": { stem: "वज्र", pos: "noun", teMeaning: "వజ్రం" },
  "पर": { stem: "पर", pos: "adjective", teMeaning: "పరమ" },
  "सार्धम्": { stem: "सार्धम्", pos: "indeclinable", teMeaning: "తో కలిసి" },
  "सार्धं": { stem: "सार्धम्", pos: "indeclinable", teMeaning: "తో కలిసి" },
  "बभौ": { stem: "भा", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "ప్రకాశించెను" },
  "किम्चित्": { stem: "किम्चित्", pos: "pronoun", teMeaning: "కొంత" },
  "किञ्चित्": { stem: "किञ्चित्", pos: "pronoun", teMeaning: "కొంత" },
  "अनेन": { stem: "इदम्", pos: "pronoun", vibhakti: 3, teMeaning: "దీనిచేత" },
  "स्थितम्": { stem: "स्था", pos: "adjective", teMeaning: "నిలిచియున్నది" },
  "निपपात": { stem: "निपत्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "క్రిందపడెను" },
  "ऽसौ": { stem: "अदस्", pos: "pronoun", teMeaning: "ఆ వ్యక్తి" },
  "सर्वेषां": { stem: "सर्व", pos: "pronoun", vibhakti: 6, number: "plural", teMeaning: "అందరి యొక్క" },
  "सर्वेषाम्": { stem: "सर्व", pos: "pronoun", vibhakti: 6, number: "plural", teMeaning: "అందరి యొక్క" },
  "सम": { stem: "सम", pos: "adjective", teMeaning: "సమానమైన" },
  "एनम्": { stem: "इदम्", pos: "pronoun", vibhakti: 2, teMeaning: "ఇతనిని" },
  "वर्ष": { stem: "वर्ष", pos: "noun", teMeaning: "సంవత్సరం" },
  "अहो": { stem: "अहो", pos: "indeclinable", teMeaning: "ఆహా" },
  "पार्थिव": { stem: "पार्थिव", pos: "noun", teMeaning: "రాజు" },
  "आगतम्": { stem: "आगम्", pos: "adjective", teMeaning: "వచ్చినది" },
  "यानि": { stem: "यद्", pos: "pronoun", number: "plural", teMeaning: "ఏవి" },
  "त्वत्": { stem: "युष्मद्", pos: "pronoun", vibhakti: 5, teMeaning: "నీ నుండి" },
  "जीवितुम्": { stem: "जीव्", pos: "verb", teMeaning: "జీవించుటకు" },
  "सुर": { stem: "सुर", pos: "noun", teMeaning: "దేవత" },
  "मुहुर्मुहुः": { stem: "मुहुर्मुहुः", pos: "indeclinable", teMeaning: "మాటిమాటికి" },
  "हतः": { stem: "हन्", pos: "adjective", vibhakti: 1, teMeaning: "చంపబడిన" },
  "हतो": { stem: "हन्", pos: "adjective", vibhakti: 1, teMeaning: "చంపబడిన" },
  "तरसा": { stem: "तरस्", pos: "noun", vibhakti: 3, teMeaning: "వేగంగా" },
  "दृष्टा": { stem: "दृश्", pos: "adjective", gender: "feminine", teMeaning: "చూడబడినది" },
  "रक्षिता": { stem: "रक्ष्", pos: "adjective", teMeaning: "రక్షించబడిన" },
  "युक्तम्": { stem: "युज्", pos: "adjective", teMeaning: "కూడినది" },
  "तारा": { stem: "तारा", pos: "noun", gender: "feminine", teMeaning: "తార" },
  "विशेषतः": { stem: "विशेषतः", pos: "indeclinable", teMeaning: "ముఖ్యంగా" },
  "देवा": { stem: "देव", pos: "noun", vibhakti: 1, number: "plural", teMeaning: "దేవతలు" },
  "प्रतिगृह्य": { stem: "प्रतिग्रह्", pos: "verb", teMeaning: "స్వీకరించి" },
  "एषा": { stem: "एतद्", pos: "pronoun", vibhakti: 1, gender: "feminine", teMeaning: "ఈమె" },
  "रघुनंदन": { stem: "रघुनन्दन", pos: "noun", vibhakti: 8, teMeaning: "ఓ రఘునందనా" },
  "रघुनन्दन": { stem: "रघुनन्दन", pos: "noun", vibhakti: 8, teMeaning: "ఓ రఘునందనా" },
  "पावकः": { stem: "पावक", pos: "noun", vibhakti: 1, teMeaning: "అగ్ని" },
  "मतिः": { stem: "मति", pos: "noun", vibhakti: 1, gender: "feminine", teMeaning: "బుద్ధి" },
  "ननाद": { stem: "नद्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "గర్జించెను" },
  "इमाम्": { stem: "इदम्", pos: "pronoun", vibhakti: 2, gender: "feminine", teMeaning: "ఈమెను" },
  "कुरुष्व": { stem: "कृ", pos: "verb", lakara: "Lot", person: "2nd", teMeaning: "చేయుము" },
  "कुले": { stem: "कुल", pos: "noun", vibhakti: 7, teMeaning: "వంశంలో" },
  "पुरः": { stem: "पुरस्", pos: "indeclinable", teMeaning: "ఎదుట" },
  "वाचा": { stem: "वाच्", pos: "noun", vibhakti: 3, teMeaning: "మాటచేత" },
  "मत्त": { stem: "मत्त", pos: "adjective", teMeaning: "మత్తెక్కిన" },
  "गतिम्": { stem: "गति", pos: "noun", vibhakti: 2, gender: "feminine", teMeaning: "గతిని" },
  "चास्य": { stem: "इदम्", pos: "pronoun", vibhakti: 6, teMeaning: "మరియు ఇతని యొక్క" },
  "शरान्": { stem: "शर", pos: "noun", vibhakti: 2, number: "plural", teMeaning: "బాణాలను" },
  "कपि": { stem: "कपि", pos: "noun", teMeaning: "వానరుడు" },
  "नमः": { stem: "नमस्", pos: "indeclinable", teMeaning: "నమస్కారం" },
  "सुतम्": { stem: "सुत", pos: "noun", vibhakti: 2, teMeaning: "కుమారుని" },
  "चारु": { stem: "चारु", pos: "adjective", teMeaning: "అందమైన" },
  "बाष्प": { stem: "बाष्प", pos: "noun", teMeaning: "కన్నీళ్ళు" },
  "तीरे": { stem: "तीर", pos: "noun", vibhakti: 7, teMeaning: "తీరంలో" },
  "हृष्टा": { stem: "हृष्ट", pos: "adjective", gender: "feminine", teMeaning: "సంతోషించిన" },
  "अनृतम्": { stem: "अनृत", pos: "noun", teMeaning: "అసత్యం" },
  "गुण": { stem: "गुण", pos: "noun", teMeaning: "గుణం" },
  "शिरसा": { stem: "शिरस्", pos: "noun", vibhakti: 3, teMeaning: "శిరస్సుతో" },
  "नभः": { stem: "नभस्", pos: "noun", teMeaning: "ఆకాశం" },
  "उपमम्": { stem: "उपम", pos: "adjective", teMeaning: "సమానమైన" },
  "उभौ": { stem: "उभ", pos: "pronoun", number: "dual", teMeaning: "ఇరువురు" },
  "फलम्": { stem: "फल", pos: "noun", teMeaning: "ఫలం" },
  "गृह्य": { stem: "ग्रह्", pos: "verb", teMeaning: "గ్రహించి" },
  "गतम्": { stem: "गम्", pos: "adjective", teMeaning: "వెళ్ళినది" },
  "गत": { stem: "गम्", pos: "adjective", teMeaning: "వెళ్ళిన" },
  "उत्सहे": { stem: "उत्सह्", pos: "verb", person: "1st", teMeaning: "నేను సమర్థుడను" },
  "पुरुषर्षभ": { stem: "पुरुषर्षभ", pos: "noun", vibhakti: 8, teMeaning: "ఓ పురుషోత్తమా" },
  "धनुः": { stem: "धनुस्", pos: "noun", teMeaning: "ధనుస్సు" },
  "ध्रुवम्": { stem: "ध्रुवम्", pos: "indeclinable", teMeaning: "నిశ్చయంగా" },
  "कुतः": { stem: "कुतः", pos: "indeclinable", teMeaning: "ఎక్కడ నుండి" },
  "आरुरोह": { stem: "आरुह्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "అధిరోహించెను" },
  "मद": { stem: "मद", pos: "noun", teMeaning: "మదం" },
  "क्व": { stem: "क्व", pos: "indeclinable", teMeaning: "ఎక్కడ" },
  "असौ": { stem: "अदस्", pos: "pronoun", teMeaning: "ఆ వ్యక్తి" },
  "शशाक": { stem: "शक्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "సమర్థుడయ్యెను" },
  "फलानि": { stem: "फल", pos: "noun", number: "plural", gender: "neuter", teMeaning: "ఫలాలు" },
  "श्रिया": { stem: "श्री", pos: "noun", vibhakti: 3, gender: "feminine", teMeaning: "శ్రీతో" },
  "हरयः": { stem: "हरि", pos: "noun", vibhakti: 1, number: "plural", teMeaning: "వానరులు" },
  "रुधिरं": { stem: "रुधिर", pos: "noun", gender: "neuter", teMeaning: "రక్తం" },
  "रुधिरम्": { stem: "रुधिर", pos: "noun", gender: "neuter", teMeaning: "రక్తం" },
  "वेद": { stem: "वेद", pos: "noun", teMeaning: "వేదం" },
  "प्रजा": { stem: "प्रजा", pos: "noun", gender: "feminine", teMeaning: "ప్రజలు" },
  "सुतः": { stem: "सुत", pos: "noun", vibhakti: 1, teMeaning: "కుమారుడు" },
  "तन्": { stem: "तद्", pos: "pronoun", teMeaning: "దానిని" },
  "नाग": { stem: "नाग", pos: "noun", teMeaning: "నాగము" },
  "ददृशुः": { stem: "दृश्", pos: "verb", lakara: "Lit", person: "3rd", number: "plural", teMeaning: "చూచిరి" },
  "चिन्तयामास": { stem: "चिन्त्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "ఆలోచించెను" },
  "भर्तुः": { stem: "भर्तृ", pos: "noun", vibhakti: 6, teMeaning: "భర్త యొక్క" },
  "चिरम्": { stem: "चिरम्", pos: "indeclinable", teMeaning: "చాలాకాలం" },
  "सततम्": { stem: "सततम्", pos: "indeclinable", teMeaning: "నిరంతరం" },
  "दीप्तं": { stem: "दीप्त", pos: "adjective", teMeaning: "ప్రకాశించే" },
  "दीप्तम्": { stem: "दीप्त", pos: "adjective", teMeaning: "ప్రకాశించే" },
  "भूतानि": { stem: "भूत", pos: "noun", number: "plural", gender: "neuter", teMeaning: "ప్రాణులు" },
  "इत्येवं": { stem: "इत्येवम्", pos: "indeclinable", teMeaning: "ఈ విధంగా" },
  "इत्येवम्": { stem: "इत्येवम्", pos: "indeclinable", teMeaning: "ఈ విధంగా" },
  "कच्चिन्न": { stem: "कच्चिन्न", pos: "indeclinable", teMeaning: "ఏమీ కాదు కదా" },
  "शूराः": { stem: "शूर", pos: "noun", vibhakti: 1, number: "plural", teMeaning: "శూరులు" },
  "समर्थः": { stem: "समर्थ", pos: "adjective", vibhakti: 1, teMeaning: "సమర్థుడు" },
  "वालिनम्": { stem: "वालिन्", pos: "noun", vibhakti: 2, teMeaning: "వాలిని" },
  "निशाचरः": { stem: "निशाचर", pos: "noun", vibhakti: 1, teMeaning: "రాక్షసుడు" },
  "निशाचराः": { stem: "निशाचर", pos: "noun", vibhakti: 1, number: "plural", teMeaning: "రాక్షసులు" },
  "वैदेहीम्": { stem: "वैदेही", pos: "noun", vibhakti: 2, gender: "feminine", teMeaning: "సీతను" },
  "वैदेहि": { stem: "वैदेही", pos: "noun", vibhakti: 8, gender: "feminine", teMeaning: "ఓ సీతా" },
  "चित्र": { stem: "चित्र", pos: "adjective", teMeaning: "చిత్రమైన" },
  "रत्न": { stem: "रत्न", pos: "noun", teMeaning: "రత్నం" },
  "वेश्म": { stem: "वेश्मन्", pos: "noun", teMeaning: "ఇల్లు" },
  "कर्मसु": { stem: "कर्मन्", pos: "noun", vibhakti: 7, number: "plural", teMeaning: "కర్మలలో" },
  "समागम्य": { stem: "समागम्", pos: "verb", teMeaning: "కలుసుకొని" },
  "भगवन्": { stem: "भगवत्", pos: "noun", vibhakti: 8, teMeaning: "ఓ భగవంతుడా" },
  "शैल": { stem: "शैल", pos: "noun", teMeaning: "పర్వతం" },
  "शार्दूल": { stem: "शार्दूल", pos: "noun", teMeaning: "శార్దూలము" },
  "नृप": { stem: "नृप", pos: "noun", teMeaning: "రాజు" },
  "पृथक्": { stem: "पृथक्", pos: "indeclinable", teMeaning: "వేరుగా" },
  "शक्ता": { stem: "शक्त", pos: "adjective", gender: "feminine", teMeaning: "సమర్థురాలు" },
  "शक्ताः": { stem: "शक्त", pos: "adjective", number: "plural", teMeaning: "సమర్థులు" },
  "इमे": { stem: "इदम्", pos: "pronoun", number: "plural", teMeaning: "వీరు" },
  "कर्तव्यम्": { stem: "कर्तव्य", pos: "noun", teMeaning: "కర్తవ్యం" },
  "आत्मनः": { stem: "आत्मन्", pos: "noun", vibhakti: 6, teMeaning: "తన యొక్క" },
  "शनैः": { stem: "शनैः", pos: "indeclinable", teMeaning: "నెమ్మదిగా" },
  "मेदिनीम्": { stem: "मेदिनी", pos: "noun", vibhakti: 2, gender: "feminine", teMeaning: "భూమిని" },
  "अत्यर्थम्": { stem: "अत्यर्थम्", pos: "indeclinable", teMeaning: "మిక్కిలి" },
  "पृथिव्याम्": { stem: "पृथिवी", pos: "noun", vibhakti: 7, gender: "feminine", teMeaning: "భూమిపై" },
  "भवता": { stem: "भवत्", pos: "pronoun", vibhakti: 3, teMeaning: "తమరి చేత" },
  "कर्तुमर्हसि": { stem: "कृ", pos: "verb", person: "2nd", teMeaning: "మీరు చేయదగినది" },
  "नगरी": { stem: "नगरी", pos: "noun", gender: "feminine", teMeaning: "నగరం" },
  "बाला": { stem: "बाला", pos: "noun", gender: "feminine", teMeaning: "బాలిక" },
  "दुःखेन": { stem: "दुःख", pos: "noun", vibhakti: 3, teMeaning: "దుఃఖంతో" },
  "इच्छामि": { stem: "इष्", pos: "verb", lakara: "Lat", person: "1st", teMeaning: "నేను కోరుతున్నాను" },
  "इच्चामि": { stem: "इष्", pos: "verb", lakara: "Lat", person: "1st", teMeaning: "నేను కోరుతున్నాను" },
  "पुरम्": { stem: "पुर", pos: "noun", vibhakti: 2, teMeaning: "నగరాన్ని" },
  "कदाचन": { stem: "कदाचन", pos: "indeclinable", teMeaning: "ఎప్పుడైనా" },
  "अग्रतः": { stem: "अग्रतः", pos: "indeclinable", teMeaning: "ముందుగా" },
  "शृणु": { stem: "श्रु", pos: "verb", lakara: "Lot", person: "2nd", teMeaning: "వినుము" },
  "शुभा": { stem: "शुभ", pos: "adjective", gender: "feminine", teMeaning: "శుభప్రదమైన" },
  "ययुः": { stem: "या", pos: "verb", lakara: "Lit", person: "3rd", number: "plural", teMeaning: "వెళ్ళిరి" },
  "सागरः": { stem: "सागर", pos: "noun", vibhakti: 1, teMeaning: "సముద్రం" },
  "प्रियः": { stem: "प्रिय", pos: "adjective", vibhakti: 1, teMeaning: "ప్రియమైన" },
  "समागताः": { stem: "समागम्", pos: "adjective", number: "plural", teMeaning: "సమావేశమైన" },
  "रथैः": { stem: "रथ", pos: "noun", vibhakti: 3, number: "plural", teMeaning: "రథాలతో" },
  "माल्य": { stem: "माल्य", pos: "noun", teMeaning: "మాల" },
  "ऽनघ": { stem: "अनघ", pos: "adjective", vibhakti: 8, teMeaning: "ఓ పాపరహితుడా" },
  "पितरं": { stem: "पितृ", pos: "noun", vibhakti: 2, teMeaning: "తండ్రిని" },
  "पितरम्": { stem: "पितृ", pos: "noun", vibhakti: 2, teMeaning: "తండ్రిని" },
  "शूरः": { stem: "शूर", pos: "noun", vibhakti: 1, teMeaning: "శూరుడు" },
  "कार्यस्य": { stem: "कार्य", pos: "noun", vibhakti: 6, teMeaning: "కార్యం యొక్క" },
  "बली": { stem: "बलिन्", pos: "adjective", vibhakti: 1, teMeaning: "బలవంతుడు" },
  "शिरः": { stem: "शिरस्", pos: "noun", teMeaning: "శిరస్సు" },
  "सुप्ता": { stem: "स्वप्", pos: "adjective", gender: "feminine", teMeaning: "నిద్రించిన" },
  "ववौ": { stem: "वा", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "వీచెను" },
  "पुष्पकं": { stem: "पुष्पक", pos: "noun", gender: "neuter", teMeaning: "పుష్పక విమానం" },
  "पुष्पकम्": { stem: "पुष्पक", pos: "noun", gender: "neuter", teMeaning: "పుష్పక విమానం" },
  "महीतले": { stem: "महीतल", pos: "noun", vibhakti: 7, teMeaning: "భూతలంపై" },
  "निहतम्": { stem: "निहन्", pos: "adjective", teMeaning: "చంపబడినది" },
  "पूर्णा": { stem: "पूर्ण", pos: "adjective", gender: "feminine", teMeaning: "నిండిన" },
  "द्वौ": { stem: "द्वि", pos: "noun", number: "dual", teMeaning: "ఇద్దరు" },
  "स्वम्": { stem: "स्व", pos: "pronoun", teMeaning: "తనది" },
  "अभिवाद्य": { stem: "अभिवद्", pos: "verb", teMeaning: "నమస్కరించి" },
  "बहुभिः": { stem: "बहु", pos: "adjective", vibhakti: 3, number: "plural", teMeaning: "అనేకుల చేత" },
  "वीरा": { stem: "वीर", pos: "noun", vibhakti: 1, number: "plural", teMeaning: "వీరులు" },
  "वीर्य": { stem: "वीर्य", pos: "noun", teMeaning: "వీర్యం" },
  "वसुधा": { stem: "वसुधा", pos: "noun", gender: "feminine", teMeaning: "భూమి" },
  "मुनयः": { stem: "मुनि", pos: "noun", vibhakti: 1, number: "plural", teMeaning: "మునులు" },
  "वपुषा": { stem: "वपुस्", pos: "noun", vibhakti: 3, teMeaning: "శరీరంతో" },
  "लेभे": { stem: "लभ्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "పొందెను" },
  "देशम्": { stem: "देश", pos: "noun", vibhakti: 2, teMeaning: "ప్రదేశాన్ని" },
  "देशे": { stem: "देश", pos: "noun", vibhakti: 7, teMeaning: "ప్రదేశంలో" },
  "पाणिना": { stem: "पाणि", pos: "noun", vibhakti: 3, teMeaning: "చేతితో" },
  "कथंचन": { stem: "कथंचन", pos: "indeclinable", teMeaning: "ఏ విధంగానైనా" },
  "कथञ्चन": { stem: "कथंचन", pos: "indeclinable", teMeaning: "ఏ విధంగానైనా" },
  "अतः": { stem: "अतः", pos: "indeclinable", teMeaning: "అందువలన" },
  "अतो": { stem: "अतः", pos: "indeclinable", teMeaning: "అందువలన" },
  "शरणम्": { stem: "शरण", pos: "noun", teMeaning: "శరణం" },
  "पावकम्": { stem: "पावक", pos: "noun", vibhakti: 2, teMeaning: "అగ్నిని" },
  "जातः": { stem: "जन्", pos: "adjective", vibhakti: 1, teMeaning: "జన్మించిన" },
  "जाता": { stem: "जन्", pos: "adjective", gender: "feminine", teMeaning: "జన్మించినది" },
  "का": { stem: "किम्", pos: "pronoun", vibhakti: 1, gender: "feminine", teMeaning: "ఎవరు" },
  "नाहं": { stem: "अस्मद्", pos: "pronoun", teMeaning: "నేను కాదు" },
  "रथः": { stem: "रथ", pos: "noun", vibhakti: 1, teMeaning: "రథం" },
  "दिवाकरः": { stem: "दिवाकर", pos: "noun", vibhakti: 1, teMeaning: "సూర్యుడు" },
  "भद्रम्": { stem: "भद्र", pos: "noun", teMeaning: "శుభం" },
  "भद्रं": { stem: "भद्र", pos: "noun", teMeaning: "శుభం" },
  "नात्र": { stem: "अत्र", pos: "indeclinable", teMeaning: "ఇక్కడ లేదు" },
  "सती": { stem: "सती", pos: "noun", gender: "feminine", teMeaning: "సతీమణి" },
  "वृथा": { stem: "वृथा", pos: "indeclinable", teMeaning: "వ్యర్థంగా" },
  "शक्ष्यामि": { stem: "शक्", pos: "verb", lakara: "Lrt", person: "1st", teMeaning: "నేను సమర్థుడనవుతాను" },
  "सम्शयः": { stem: "संशय", pos: "noun", vibhakti: 1, teMeaning: "సందేహం" },
  "प्रभो": { stem: "प्रभु", pos: "noun", vibhakti: 8, teMeaning: "ఓ ప్రభూ" },
  "चिच्छेद": { stem: "छिद्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "ఖండించెను" },
  "विललाप": { stem: "विलप्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "విలపించెను" },
  "असुरैः": { stem: "असुर", pos: "noun", vibhakti: 3, number: "plural", teMeaning: "అసురులతో" },
  "रात्रौ": { stem: "रात्रि", pos: "noun", vibhakti: 7, gender: "feminine", teMeaning: "రాత్రిలో" },
  "उत्तरम्": { stem: "उत्तर", pos: "noun", teMeaning: "సమాధానం" },
  "चक्रे": { stem: "कृ", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "చేసెను" },
  "गच्छ": { stem: "गम्", pos: "verb", lakara: "Lot", person: "2nd", teMeaning: "వెళ్ళుము" },
  "जनकात्मजाम्": { stem: "जनकात्मजा", pos: "noun", vibhakti: 2, gender: "feminine", teMeaning: "జనకాత్మజను" },
  "स्थानम्": { stem: "स्थान", pos: "noun", teMeaning: "స్థానం" },
  "शक्यः": { stem: "शक्य", pos: "adjective", vibhakti: 1, teMeaning: "సాధ్యమైన" },
  "शक्यो": { stem: "शक्य", pos: "adjective", vibhakti: 1, teMeaning: "సాధ్యమైన" },
  "जीवन्": { stem: "जीव्", pos: "adjective", teMeaning: "జీవిస్తూ" },
  "परुषम्": { stem: "परुष", pos: "adjective", teMeaning: "కఠినమైన" },
  "हृता": { stem: "हृ", pos: "adjective", gender: "feminine", teMeaning: "అపహరించబడినది" },
  "परिवार्य": { stem: "परिवृ", pos: "verb", teMeaning: "చుట్టుముట్టి" },
  "तावुभौ": { stem: "उभ", pos: "pronoun", number: "dual", teMeaning: "ఆ ఇరువురు" },
  "वीरौ": { stem: "वीर", pos: "noun", number: "dual", teMeaning: "ఇరువురు వీరులు" },
  "परस्परं": { stem: "परस्पर", pos: "indeclinable", teMeaning: "పరస్పరం" },
  "परस्परम्": { stem: "परस्पर", pos: "indeclinable", teMeaning: "పరస్పరం" },
  "कार्या": { stem: "कार्य", pos: "adjective", gender: "feminine", teMeaning: "చేయదగినది" },
  "दीनः": { stem: "दीन", pos: "adjective", vibhakti: 1, teMeaning: "దీనుడు" },
  "दीनो": { stem: "दीन", pos: "adjective", vibhakti: 1, teMeaning: "దీనుడు" },
  "महाद्युतिः": { stem: "महाद्युति", pos: "adjective", vibhakti: 1, teMeaning: "మహా తేజస్సు కలవాడు" },
  "रूपेण": { stem: "रूप", pos: "noun", vibhakti: 3, teMeaning: "రూపంతో" },
  "नेतुम्": { stem: "नी", pos: "verb", teMeaning: "తీసుకొని వెళ్ళుటకు" },
  "त्रिषु": { stem: "त्रि", pos: "adjective", vibhakti: 7, number: "plural", teMeaning: "మూడింటిలో" },
  "राज्य": { stem: "राज्य", pos: "noun", teMeaning: "రాజ్యం" },
  "जहि": { stem: "हन्", pos: "verb", lakara: "Lot", person: "2nd", teMeaning: "సంహరించుము" },
  "पाशम्": { stem: "पाश", pos: "noun", vibhakti: 2, teMeaning: "పాశాన్ని" },
  "आश्रम": { stem: "आश्रम", pos: "noun", teMeaning: "ఆశ్రమం" },
  "आकाशे": { stem: "आकाश", pos: "noun", vibhakti: 7, teMeaning: "ఆకాశంలో" },
  "पत्नी": { stem: "पत्नी", pos: "noun", gender: "feminine", teMeaning: "భార్య" },
  "दृष्ट": { stem: "दृश्", pos: "adjective", teMeaning: "చూడబడిన" },
  "नरश्रेष्ठ": { stem: "नरश्रेष्ठ", pos: "noun", vibhakti: 8, teMeaning: "ఓ నరశ్రేష్ఠా" },
  "सलिल": { stem: "सलिल", pos: "noun", teMeaning: "నీరు" },
  "सहस्रधा": { stem: "सहस्रधा", pos: "indeclinable", teMeaning: "వెయ్యి విధాలుగా" },
  "हत": { stem: "हन्", pos: "adjective", teMeaning: "చంపబడిన" },
  "हता": { stem: "हन्", pos: "adjective", gender: "feminine", teMeaning: "చంపబడినది" },
  "केनचित्": { stem: "किम्", pos: "pronoun", vibhakti: 3, teMeaning: "ఎవరిచేతనో" },
  "ज्येष्ठम्": { stem: "ज्येष्ठ", pos: "adjective", vibhakti: 2, teMeaning: "జ్యేష్ఠుని" },
  "महात्मनाम्": { stem: "महात्मन्", pos: "adjective", vibhakti: 6, number: "plural", teMeaning: "మహాత్ముల యొక్క" },
  "महायशाः": { stem: "महायशस्", pos: "adjective", vibhakti: 1, teMeaning: "మహా కీర్తిమంతుడు" },
  "सुमहान्": { stem: "सुमहत्", pos: "adjective", vibhakti: 1, teMeaning: "అత్యంత గొప్ప" },
  "बद्ध": { stem: "बन्ध्", pos: "adjective", teMeaning: "బంధింపబడిన" },
  "बद्ध्वा": { stem: "बन्ध्", pos: "verb", teMeaning: "బంధించి" },
  "भविता": { stem: "भू", pos: "verb", lakara: "Lut", person: "3rd", teMeaning: "కాగలడు" },
  "ययौ": { stem: "या", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "వెళ్ళెను" },
  "शुश्रुवे": { stem: "श्रु", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "వినబడెను" },
  "उत्तिष्ठ": { stem: "उत्था", pos: "verb", lakara: "Lot", person: "2nd", teMeaning: "లెమ్ము" },
  "बुध्यसे": { stem: "बुध्", pos: "verb", lakara: "Lat", person: "2nd", teMeaning: "నీవు తెలుసుకుంటున్నావు" },
  "पतिः": { stem: "पति", pos: "noun", vibhakti: 1, teMeaning: "భర్త" },
  "हीना": { stem: "हा", pos: "adjective", gender: "feminine", teMeaning: "విడిచిపెట్టబడిన" },
  "ब्रवीमि": { stem: "ब्रू", pos: "verb", lakara: "Lat", person: "1st", teMeaning: "నేను చెబుతున్నాను" },
  "शर्वरी": { stem: "शर्वरी", pos: "noun", gender: "feminine", teMeaning: "రాత్రి" },
  "इन्द्र": { stem: "इन्द्र", pos: "noun", teMeaning: "ఇంద్రుడు" },
  "कारणम्": { stem: "कारण", pos: "noun", teMeaning: "కారణం" },
  "कुर्यात्": { stem: "कृ", pos: "verb", lakara: "Vidhilin", person: "3rd", teMeaning: "చేయవలెను" },
  "लक्ष्यते": { stem: "लक्ष्", pos: "verb", lakara: "Lat_Passive", person: "3rd", teMeaning: "కనిపిస్తోంది" },
  "जानीषे": { stem: "ज्ञा", pos: "verb", lakara: "Lat", person: "2nd", teMeaning: "నీవు ఎరుగుదువు" },
  "दुह्खम्": { stem: "दुःख", pos: "noun", teMeaning: "దుఃఖం" },
  "दुःखम्": { stem: "दुःख", pos: "noun", teMeaning: "దుఃఖం" },
  "क्षमम्": { stem: "क्षम", pos: "adjective", teMeaning: "తగినది" },
  "मुनि": { stem: "मुनि", pos: "noun", teMeaning: "ముని" },
  "कृष्ण": { stem: "कृष्ण", pos: "adjective", teMeaning: "నల్లని" },
  "भामिनि": { stem: "भामिनी", pos: "noun", vibhakti: 8, gender: "feminine", teMeaning: "ఓ భామినీ" },
  "कर्तव्यः": { stem: "कर्तव्य", pos: "adjective", vibhakti: 1, teMeaning: "చేయదగినది" },
  "कर्तव्यो": { stem: "कर्तव्य", pos: "adjective", vibhakti: 1, teMeaning: "చేయదగినది" },
  "ब्रह्मा": { stem: "ब्रह्मन्", pos: "noun", vibhakti: 1, teMeaning: "బ్రహ్మ" },
  "मिथ्या": { stem: "मिथ्या", pos: "indeclinable", teMeaning: "అసత్యంగా" },
  "दीना": { stem: "दीन", pos: "adjective", gender: "feminine", teMeaning: "దీనురాలు" },
  "मेदिनी": { stem: "मेदिनी", pos: "noun", gender: "feminine", teMeaning: "భూమి" },
  "प्रवेक्ष्यामि": { stem: "प्रविश्", pos: "verb", lakara: "Lrt", person: "1st", teMeaning: "నేను ప్రవేశిస్తాను" },
  "विधीयताम्": { stem: "विधा", pos: "verb", lakara: "Lot", person: "3rd", teMeaning: "చేయబడుగాక" },
  "जनपदे": { stem: "जनपद", pos: "noun", vibhakti: 7, teMeaning: "జనపదంలో" },
  "वृत्तम्": { stem: "वृत्त", pos: "noun", teMeaning: "వృత్తాంతం" },
  "शक्रः": { stem: "शक्र", pos: "noun", vibhakti: 1, teMeaning: "ఇంద్రుడు" },
  "शक्रो": { stem: "शक्र", pos: "noun", vibhakti: 1, teMeaning: "ఇంద్రుడు" },
  "दिष्ट्या": { stem: "दिष्ट्या", pos: "indeclinable", teMeaning: "అదృష్టవశాత్తూ" },
  "सेना": { stem: "सेना", pos: "noun", gender: "feminine", teMeaning: "సైన్యం" },
  "अन्ये": { stem: "अन्य", pos: "pronoun", number: "plural", teMeaning: "ఇతరులు" },
  "भद्रे": { stem: "भद्रा", pos: "noun", vibhakti: 8, gender: "feminine", teMeaning: "ఓ భద్రా" },
  "कच्चित्ते": { stem: "कच्चिद्", pos: "indeclinable", teMeaning: "నీకు అంతా క్షేమమేనా" },
  "तुमुलं": { stem: "तुमुल", pos: "adjective", teMeaning: "భీకరమైన" },
  "तुमुलम्": { stem: "तुमुल", pos: "adjective", teMeaning: "భీకరమైన" },
  "विद्धि": { stem: "विद्", pos: "verb", lakara: "Lot", person: "2nd", teMeaning: "తెలుసుకో" },
  "पंच": { stem: "पञ्चन्", pos: "adjective", teMeaning: "ఐదు" },
  "पञ्च": { stem: "पञ्चन्", pos: "adjective", teMeaning: "ఐదు" },
  "घोरा": { stem: "घोर", pos: "adjective", gender: "feminine", teMeaning: "భయంకరమైన" },
  "यद्वा": { stem: "यद्वा", pos: "indeclinable", teMeaning: "లేదా" },
  "चकाशिरे": { stem: "काश्", pos: "verb", lakara: "Lit", person: "3rd", number: "plural", teMeaning: "ప్రకాశించిరి" },
  "जनस्थानम्": { stem: "जनस्थान", pos: "noun", teMeaning: "జనస్థానం" },
  "दशाननः": { stem: "दशानन", pos: "noun", vibhakti: 1, teMeaning: "దశాననుడు" },
  "वर्ण": { stem: "वर्ण", pos: "noun", teMeaning: "వర్ణం" },
  "दोषः": { stem: "दोष", pos: "noun", vibhakti: 1, teMeaning: "దోషం" },
  "गजः": { stem: "गज", pos: "noun", vibhakti: 1, teMeaning: "ఏనుగు" },
  "गजो": { stem: "गज", pos: "noun", vibhakti: 1, teMeaning: "ఏనుగు" },
  "शरभः": { stem: "शरभ", pos: "noun", vibhakti: 1, teMeaning: "శరభుడు" },
  "शरभो": { stem: "शरभ", pos: "noun", vibhakti: 1, teMeaning: "శరభుడు" },
  "गन्धमादनः": { stem: "गन्धमादन", pos: "noun", vibhakti: 1, teMeaning: "గంధమాదనుడు" },
  "विनेदुः": { stem: "विनद्", pos: "verb", lakara: "Lit", person: "3rd", number: "plural", teMeaning: "గర్జించిరి" },
  "निशाचरम्": { stem: "निशाचर", pos: "noun", vibhakti: 2, teMeaning: "రాక్షసుని" },
  "हरियूथपाः": { stem: "हरियूथप", pos: "noun", vibhakti: 1, number: "plural", teMeaning: "వానర సేనాపతులు" },
  "पुरन्दरः": { stem: "पुरन्दर", pos: "noun", vibhakti: 1, teMeaning: "ఇంద్రుడు" },
  "तदिदं": { stem: "इदम्", pos: "pronoun", teMeaning: "అది ఇది" },
  "काननौकसः": { stem: "काननौकस्", pos: "noun", number: "plural", teMeaning: "వానరులు" },
  "सङ्ख्ये": { stem: "सङ्ख्य", pos: "noun", vibhakti: 7, teMeaning: "యుద్ధంలో" },
  "विव्याध": { stem: "व्यध्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "కొట్టెను" },
  "सङ्क्रुद्धः": { stem: "सङ्क्रुद्ध", pos: "adjective", vibhakti: 1, teMeaning: "మిక్కిలి కోపించిన" },
  "आसाद्य": { stem: "आसद्", pos: "verb", teMeaning: "చేరుకొని" },
  "ब्रह्मन्": { stem: "ब्रह्मन्", pos: "noun", vibhakti: 8, teMeaning: "ఓ బ్రహ్మన్" },
  "दिवि": { stem: "दिव्", pos: "noun", vibhakti: 7, teMeaning: "స్వర్గంలో" },
  "समावृताम्": { stem: "समावृत", pos: "adjective", vibhakti: 2, gender: "feminine", teMeaning: "చుట్టుముట్టబడిన" },
  "देवता": { stem: "देवता", pos: "noun", gender: "feminine", teMeaning: "దేవత" },
  "नय": { stem: "नय", pos: "noun", teMeaning: "నీతి" },
  "पार्थिवस्य": { stem: "पार्थिव", pos: "noun", vibhakti: 6, teMeaning: "రాజు యొక్క" },
  "सुसमाहितः": { stem: "सुसमाहित", pos: "adjective", vibhakti: 1, teMeaning: "ఏకాగ్రతతో" },
  "प्रहृष्टाः": { stem: "प्रहृष्ट", pos: "adjective", number: "plural", teMeaning: "సంతోషించిన" },
  "स्थातुम्": { stem: "स्था", pos: "verb", teMeaning: "నిలుచుటకు" },
  "वशम्": { stem: "वश", pos: "noun", teMeaning: "వశం" },
  "गतौ": { stem: "गम्", pos: "adjective", number: "dual", teMeaning: "ఇరువురు వెళ్ళిరి" },
  "सोढुम्": { stem: "सह्", pos: "verb", teMeaning: "సహించుటకు" },
  "शक्तः": { stem: "शक्त", pos: "adjective", vibhakti: 1, teMeaning: "సమర్థుడు" },
  "कृताम्": { stem: "कृ", pos: "adjective", vibhakti: 2, gender: "feminine", teMeaning: "చేయబడిన" },
  "दारुणम्": { stem: "दारुण", pos: "adjective", teMeaning: "దారుణమైన" },
  "करोमि": { stem: "कृ", pos: "verb", lakara: "Lat", person: "1st", teMeaning: "నేను చేస్తున్నాను" },
  "लोका": { stem: "लोक", pos: "noun", number: "plural", teMeaning: "లోకాలు" },
  "युक्तः": { stem: "युज्", pos: "adjective", vibhakti: 1, teMeaning: "కూడిన" },
  "युक्तो": { stem: "युज्", pos: "adjective", vibhakti: 1, teMeaning: "కూడిన" },
  "प्राप्तम्": { stem: "प्राप्", pos: "adjective", teMeaning: "పొందబడినది" },
  "दुःख": { stem: "दुःख", pos: "noun", teMeaning: "దుఃఖం" },
  "शपे": { stem: "शप्", pos: "verb", lakara: "Lat", person: "1st", teMeaning: "నేను ప్రమాణం చేస్తున్నాను" },
  "शेकुः": { stem: "शक्", pos: "verb", lakara: "Lit", person: "3rd", number: "plural", teMeaning: "సమర్థులైరి" },
  "जनकस्य": { stem: "जनक", pos: "noun", vibhakti: 6, teMeaning: "జనకుని యొక్క" },
  "मुहूर्ते": { stem: "मुहूर्त", pos: "noun", vibhakti: 7, teMeaning: "ముహూర్తంలో" },
  "आभरण": { stem: "आभरण", pos: "noun", teMeaning: "ఆభరణం" },
  "गृहम्": { stem: "गृह", pos: "noun", teMeaning: "ఇల్లు" },
  "सुमन्त्रः": { stem: "सुमन्त्र", pos: "noun", vibhakti: 1, teMeaning: "సుమంత్రుడు" },
  "वैदेह्याः": { stem: "वैदेही", pos: "noun", vibhakti: 6, gender: "feminine", teMeaning: "సీత యొక్క" },
  "शेषं": { stem: "शेष", pos: "noun", teMeaning: "మిగిలినది" },
  "शेषम्": { stem: "शेष", pos: "noun", teMeaning: "మిగిలినది" },
  "वाचः": { stem: "वाच्", pos: "noun", number: "plural", teMeaning: "మాటలు" },
  "प्राप्ते": { stem: "प्राप्", pos: "adjective", vibhakti: 7, teMeaning: "ప్రాప్తించగా" },
  "ननु": { stem: "ननु", pos: "indeclinable", teMeaning: "నిజంగానే" },
  "जल": { stem: "जल", pos: "noun", teMeaning: "నీరు" },
  "आत्मजः": { stem: "आत्मज", pos: "noun", vibhakti: 1, teMeaning: "కుమారుడు" },
  "ह्येष": { stem: "एतद्", pos: "pronoun", teMeaning: "నిజంగా ఇతడు" },
  "इतः": { stem: "इतः", pos: "indeclinable", teMeaning: "ఇక్కడి నుండి" },
  "विप्रियम्": { stem: "विप्रिय", pos: "adjective", teMeaning: "అయిష్టమైనది" },
  "वर्तयिष्यति": { stem: "वृत्", pos: "verb", lakara: "Lrt", person: "3rd", teMeaning: "ప్రవర్తిస్తాడు" },
  "शुभाम्": { stem: "शुभ", pos: "adjective", vibhakti: 2, gender: "feminine", teMeaning: "శుభప్రదమైన" },
  "मेघ": { stem: "मेघ", pos: "noun", teMeaning: "మేఘం" },
  "मैथिलि": { stem: "मैथिली", pos: "noun", vibhakti: 8, gender: "feminine", teMeaning: "ఓ మైథిలీ" },
  "अनघ": { stem: "अनघ", pos: "adjective", vibhakti: 8, teMeaning: "ఓ పాపరహితుడా" },
  "वासम्": { stem: "वास", pos: "noun", vibhakti: 2, teMeaning: "నివాసం" },
  "स्थिता": { stem: "स्था", pos: "adjective", gender: "feminine", teMeaning: "నిలిచియున్న" },
  "निशा": { stem: "निशा", pos: "noun", gender: "feminine", teMeaning: "రాత్రి" },
  "नरा": { stem: "नर", pos: "noun", number: "plural", teMeaning: "మానవులు" },
  "सुत": { stem: "सुत", pos: "noun", teMeaning: "కుమారుడు" },
  "निमित्तम्": { stem: "निमित्त", pos: "noun", teMeaning: "నిమిత్తం" },
  "शब्दः": { stem: "शब्द", pos: "noun", vibhakti: 1, teMeaning: "శబ్దం" },
  "शब्दो": { stem: "शब्द", pos: "noun", vibhakti: 1, teMeaning: "శబ్దం" },
  "सागर": { stem: "सागर", pos: "noun", teMeaning: "సముద్రం" },
  "सर्वदा": { stem: "सर्वदा", pos: "indeclinable", teMeaning: "ఎల్లప్పుడూ" },
  "सदा": { stem: "सदा", pos: "indeclinable", teMeaning: "ఎల్లప్పుడూ" },
  "अभिगतः": { stem: "अभि+गम्", pos: "participle", dhatu: "गम्", vibhakti: 1, number: "singular", gender: "masculine", teMeaning: "ఆశ్రయించబడినవాడు" },
  "सद्भिः": { stem: "सत्", pos: "noun", vibhakti: 3, karaka: "karana", number: "plural", teMeaning: "సజ్జనులచే" },
  "सिन्धु": { stem: "सिन्धु", pos: "noun", vibhakti: 1, number: "singular", teMeaning: "నది" },
  "सिन्धुभिः": { stem: "सिन्धु", pos: "noun", vibhakti: 3, karaka: "karana", number: "plural", teMeaning: "నదులచే" },
  "अर्यः": { stem: "अर्य", pos: "adjective", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "పూజ్యుడు" },
  "सर्वसमः": { stem: "सर्वसम", pos: "adjective", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", teMeaning: "అందరి పట్ల సమభావం కలవాడు" },
  "हनुमता": { stem: "हनुमत्", pos: "noun", vibhakti: 3, karaka: "karana", number: "singular", gender: "masculine", teMeaning: "హనుమంతునిచే" },
  "इयेष": { stem: "इष्", pos: "verb", dhatu: "इष्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "కోరుకున్నారు" },
  "नीतः": { stem: "नी", pos: "participle", dhatu: "नी", vibhakti: 1, number: "singular", gender: "masculine", teMeaning: "తీసుకొని వెళ్ళబడ్డారు" },
  "गच्छता": { stem: "गम्", pos: "participle", dhatu: "गम्", vibhakti: 3, number: "singular", teMeaning: "వెళుతున్న" },
  "प्रतिनन्दितुम्": { stem: "प्रति+नन्द्", pos: "participle", dhatu: "नन्द्", teMeaning: "అభినందించడానికి" },
  "आजग्मुः": { stem: "आ+गम्", pos: "verb", dhatu: "गम्", lakara: "Lit", person: "3rd", number: "plural", teMeaning: "వచ్చారు" },
  "प्रत्युवाच": { stem: "प्रति+वच्", pos: "verb", dhatu: "वच्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "ప్రత్యుత్తరమిచ్చారు" },
  "जज्ञे": { stem: "जन्", pos: "verb", dhatu: "जन्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "చెలరేగింది" },
  "आचचक्षे": { stem: "आ+चक्ष्", pos: "verb", dhatu: "चक्ष्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "తెలియజేశారు" },
  "तेपुः": { stem: "तप्", pos: "verb", dhatu: "तप्", lakara: "Lit", person: "3rd", number: "plural", teMeaning: "ఆచరించారు" },
  "इदम्": { stem: "इदम्", pos: "pronoun", vibhakti: 2, number: "singular", teMeaning: "ఇది" },
  "सूटो": { stem: "सूत", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", teMeaning: "సూతుడు" },
  "सूतो": { stem: "सूत", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", teMeaning: "సూతుడు" },
  "सूतः": { stem: "सूत", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", teMeaning: "సూతుడు" },
  "राजानम्": { stem: "राजन्", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", teMeaning: "రాజును" },
  "कार्मुकम्": { stem: "कार्मुक", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", teMeaning: "ధనుస్సును" },
  "चराः": { stem: "चर", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", teMeaning: "చారులు" },
  "लंका": { stem: "लंका", pos: "noun", vibhakti: 1, gender: "feminine", teMeaning: "లంక" },
  "शूर्पणखा": { stem: "शूर्पणखा", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "feminine", teMeaning: "శూర్పణఖ" },
  "आगता": { stem: "आ+गम्", pos: "participle", dhatu: "गम्", vibhakti: 1, gender: "feminine", number: "singular", teMeaning: "వచ్చినది" },
  "भ्रातरौ": { stem: "भ्रातृ", pos: "noun", vibhakti: 2, number: "dual", teMeaning: "ఇద్దరు సోదరులను" },
  "रक्षसान्": { stem: "रक्षस्", pos: "noun", vibhakti: 2, karaka: "karma", number: "plural", teMeaning: "రాక్షసులను" },
  "निविष्टम्": { stem: "नि+विश्", pos: "participle", dhatu: "विश्", vibhakti: 2, number: "singular", teMeaning: "విడిది చేసి ఉన్న" },
  "ध्वजिनीम्": { stem: "ध्वजिनी", pos: "noun", vibhakti: 2, gender: "feminine", teMeaning: "సైన్యాన్ని" },
  "राक्षसाधिपः": { stem: "राक्षसाधिप", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", teMeaning: "రాక్షసాధిపతి" },
  "अभिसमापेदे": { stem: "अभि+सम्+आ+पद्", pos: "verb", dhatu: "पद्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "పొందారు" },
  "प्रतताप": { stem: "प्र+तप्", pos: "verb", dhatu: "तप्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "తపించారు" },
  "आससाद": { stem: "आ+सद्", pos: "verb", dhatu: "सद्", lakara: "Lit", person: "3rd", number: "singular", teMeaning: "సమీపించారు" },
  "प्रत्यवेदयन्": { stem: "प्रति+विद्", pos: "verb", dhatu: "विद्", lakara: "Lan_Causative", person: "3rd", number: "plural", teMeaning: "నివేదించారు" },
  "उपारोहत्": { stem: "उप+आ+रुह्", pos: "verb", dhatu: "रुह्", lakara: "Lan", person: "3rd", number: "singular", teMeaning: "అధిరోహించారు" },
  "सान्त्व्यमाना": { stem: "सान्त्व्", pos: "participle", dhatu: "सान्त्व्", vibhakti: 1, gender: "feminine", number: "singular", teMeaning: "ఓదార్చబడుతున్న" },
  "वित्रासयन्": { stem: "वि+त्रस्", pos: "participle", dhatu: "त्रस्", vibhakti: 1, number: "singular", teMeaning: "భయపెడుతూ" },
  "मन्यते": { stem: "मन्", pos: "verb", lakara: "Lat", person: "3rd", teMeaning: "భావిస్తున్నాడు" },
  "कुशलं": { stem: "कुशल", pos: "noun", teMeaning: "కుశలం" },
  "कुशलम्": { stem: "कुशल", pos: "noun", teMeaning: "కుశలం" },
  "चरणौ": { stem: "चरण", pos: "noun", number: "dual", teMeaning: "రెండు పాదాలు" },
  "मानद": { stem: "मानद", pos: "adjective", vibhakti: 8, teMeaning: "ఓ గౌరవప్రదుడా" },
  "पद्भ्यां": { stem: "पाद्", pos: "noun", vibhakti: 3, number: "dual", teMeaning: "రెండు పాదాలతో" },
  "पद्भ्याम्": { stem: "पाद्", pos: "noun", vibhakti: 3, number: "dual", teMeaning: "రెండు పాదాలతో" },
  "तरस्विनाम्": { stem: "तरस्विन्", pos: "adjective", vibhakti: 6, number: "plural", teMeaning: "వేగవంతుల యొక్క" },
  "पतितं": { stem: "पत्", pos: "adjective", teMeaning: "పడిపోయిన" },
  "पतितम्": { stem: "पत्", pos: "adjective", teMeaning: "పడిపోయిన" },
  "महीं": { stem: "मही", pos: "noun", vibhakti: 2, gender: "feminine", teMeaning: "భూమిని" },
  "महीम्": { stem: "मही", pos: "noun", vibhakti: 2, gender: "feminine", teMeaning: "భూమిని" },
  "चैनं": { stem: "इदम्", pos: "pronoun", vibhakti: 2, teMeaning: "మరియు ఇతనిని" },
  "शक्यते": { stem: "शक्", pos: "verb", lakara: "Lat_Passive", person: "3rd", teMeaning: "సాధ్యమవుతుంది" },
  "बहवः": { stem: "बहु", pos: "adjective", vibhakti: 1, number: "plural", teMeaning: "అనేకులు" },
  "वैरम्": { stem: "वैर", pos: "noun", teMeaning: "వైరం" },
  "तमालैः": { stem: "तमाल", pos: "noun", vibhakti: 3, number: "plural", teMeaning: "తమాల వృక్షాలతో" },
  "खरस्य": { stem: "खर", pos: "noun", vibhakti: 6, teMeaning: "ఖరుని యొక్క" },
  "सचिवैः": { stem: "सचिव", pos: "noun", vibhakti: 3, number: "plural", teMeaning: "మంత్రులతో" },
  "उपशोभितम्": { stem: "उपशोभित", pos: "adjective", teMeaning: "అలంకరించబడిన" },
  "जनकात्मजा": { stem: "जनकात्मजा", pos: "noun", gender: "feminine", teMeaning: "జనకాత్మజ" },
  "पन्नगम्": { stem: "पन्नग", pos: "noun", vibhakti: 2, teMeaning: "సర్పాన్ని" },
  "जनक": { stem: "जनक", pos: "noun", teMeaning: "జనకుడు" },
  "तरुण": { stem: "तरुण", pos: "adjective", teMeaning: "యవ్వనమైన" },
  "क्षणेन": { stem: "क्षण", pos: "noun", vibhakti: 3, teMeaning: "క్షణంలో" },
  "विमले": { stem: "विमल", pos: "adjective", vibhakti: 7, teMeaning: "నిర్మలమైన" },
  "मूर्ध्नि": { stem: "मूर्धन्", pos: "noun", vibhakti: 7, teMeaning: "శిరస్సుపై" },
  "महाधनैः": { stem: "महाधन", pos: "adjective", vibhakti: 3, number: "plural", teMeaning: "మహా సంపదలతో" },
  "जीवितुमुत्सहे": { stem: "जीव्", pos: "verb", person: "1st", teMeaning: "జీవించుటకు సమర్థుడను" },
  "सर्वभूतानां": { stem: "सर्वभूत", pos: "noun", vibhakti: 6, number: "plural", teMeaning: "సమస్త ప్రాణుల యొక్క" },
  "रक्षो": { stem: "रक्षस्", pos: "noun", teMeaning: "రాక్షసుడు" },
  "विपुलान्": { stem: "विपुल", pos: "adjective", vibhakti: 2, number: "plural", teMeaning: "విశాలమైన" },
  "विपुलं": { stem: "विपुल", pos: "adjective", teMeaning: "విశాలమైన" },
  "विपुलम्": { stem: "विपुल", pos: "adjective", teMeaning: "విశాలమైన" },
  "मुहूर्तेन": { stem: "मुहूर्त", pos: "noun", vibhakti: 3, teMeaning: "ముహూర్తంలో" },
  "कवचं": { stem: "कवच", pos: "noun", teMeaning: "కవచం" },
  "कवचम्": { stem: "कवच", pos: "noun", teMeaning: "కవచం" },
  "महानादं": { stem: "महानाद", pos: "noun", teMeaning: "మహా నాదం" },
  "महानादम्": { stem: "महानाद", pos: "noun", teMeaning: "మహా నాదం" },
  "गंगा": { stem: "गङ्गा", pos: "noun", gender: "feminine", teMeaning: "గంగ" },
  "गङ्गा": { stem: "गङ्गा", pos: "noun", gender: "feminine", teMeaning: "గంగ" },
  "चोदितः": { stem: "चुद्", pos: "adjective", vibhakti: 1, teMeaning: "ప్రేరేపించబడిన" },
  "ऋते": { stem: "ऋते", pos: "indeclinable", teMeaning: "లేకుండా" },
  "भगवान्": { stem: "भगवत्", pos: "noun", vibhakti: 1, teMeaning: "భగవానుడు" },
  "सर्वत्र": { stem: "सर्वत्र", pos: "indeclinable", teMeaning: "అంతటా" },
  "देश": { stem: "देश", pos: "noun", teMeaning: "ప్రదేశం" },
  "गुहा": { stem: "गुहा", pos: "noun", gender: "feminine", teMeaning: "గుహ" },
  "यशः": { stem: "यशस्", pos: "noun", teMeaning: "కీర్తి" },
  "चक्षुषा": { stem: "चक्षुस्", pos: "noun", vibhakti: 3, teMeaning: "కంటితో" },
  "नृपम्": { stem: "नृप", pos: "noun", vibhakti: 2, karaka: "karma", teMeaning: "రాజును" },
  "एतावत्": { stem: "एतावत्", pos: "adjective", teMeaning: "ఇంతవరకు" },
  "वसिष्ठम्": { stem: "वसिष्ठ", pos: "noun", vibhakti: 2, teMeaning: "వసిష్ఠుని" },
  "ब्रह्मणा": { stem: "ब्रह्मन्", pos: "noun", vibhakti: 3, teMeaning: "బ్రహ్మచేత" },
  "समाप्ते": { stem: "समाप्", pos: "adjective", vibhakti: 7, teMeaning: "ముగియగా" },
  "वासवः": { stem: "वासव", pos: "noun", vibhakti: 1, teMeaning: "ఇంద్రుడు" },
  "उत्सहते": { stem: "उत्सह्", pos: "verb", lakara: "Lat", person: "3rd", teMeaning: "సమర్థుడవుతున్నాడు" },
  "पुमान्": { stem: "पुंस्", pos: "noun", vibhakti: 1, teMeaning: "పురుషుడు" },
  "सुव्रत": { stem: "सुव्रत", pos: "adjective", vibhakti: 8, teMeaning: "ఓ సువ్రతా" },
  "दानव": { stem: "दानव", pos: "noun", teMeaning: "దానవుడు" },
  "गंधर्वा": { stem: "गन्धर्व", pos: "noun", number: "plural", teMeaning: "గంధర్వులు" },
  "गन्धर्वाः": { stem: "गन्धर्व", pos: "noun", number: "plural", teMeaning: "గంధర్వులు" },
  "पन्नगाः": { stem: "पन्नग", pos: "noun", number: "plural", teMeaning: "సర్పాలు" },
  "महात्मानम्": { stem: "महात्मन्", pos: "adjective", vibhakti: 2, teMeaning: "మహాత్ముని" },
  "दर्शयन्": { stem: "दृश्", pos: "adjective", teMeaning: "చూపిస్తూ" },
  "अनया": { stem: "इदम्", pos: "pronoun", vibhakti: 3, gender: "feminine", teMeaning: "ఈమె చేత" },
  "शक्रस्य": { stem: "शक्र", pos: "noun", vibhakti: 6, teMeaning: "ఇంద్రుని యొక్క" },
  "रात्रिम्": { stem: "रात्रि", pos: "noun", vibhakti: 2, gender: "feminine", teMeaning: "రాత్రిని" },
  "श्रेष्ठम्": { stem: "श्रेष्ठ", pos: "adjective", teMeaning: "శ్రేష్ఠమైన" },
  "हित": { stem: "हित", pos: "adjective", teMeaning: "హితమైన" },
  "पूजितः": { stem: "पूज्", pos: "adjective", vibhakti: 1, teMeaning: "పూజించబడిన" },
  "पुरुषव्याघ्र": { stem: "पुरुषव्याघ्र", pos: "noun", vibhakti: 8, teMeaning: "ఓ పురుషవ్యాఘ్రా" },
  "विधि": { stem: "विधि", pos: "noun", teMeaning: "విధి" },
  "दिव्या": { stem: "दिव्य", pos: "adjective", gender: "feminine", teMeaning: "దివ్యమైన" },
  "भूमिः": { stem: "भूमि", pos: "noun", vibhakti: 1, gender: "feminine", teMeaning: "భూమి" },
  "यम": { stem: "यम", pos: "noun", teMeaning: "యముడు" },
  "मूल": { stem: "मूल", pos: "noun", teMeaning: "మూలం" },
  "घोरो": { stem: "घोर", pos: "adjective", vibhakti: 1, teMeaning: "భయంకరమైన" },
  "प्राण": { stem: "प्राण", pos: "noun", teMeaning: "ప్రాణం" },
  "कुसुम": { stem: "कुसुम", pos: "noun", teMeaning: "పుష్పం" },
  "सुरासुरैः": { stem: "सुरासुर", pos: "noun", vibhakti: 3, number: "plural", teMeaning: "దేవదానవులతో" },
  "भूतानां": { stem: "भूत", pos: "noun", vibhakti: 6, number: "plural", teMeaning: "ప్రాణుల యొక్క" },
  "तस्मै": { stem: "तद्", pos: "pronoun", vibhakti: 4, teMeaning: "అతనికి" },
  "परिगृह्य": { stem: "परिग्रह्", pos: "verb", teMeaning: "గ్రహించి" },
  "परया": { stem: "पर", pos: "adjective", vibhakti: 3, gender: "feminine", teMeaning: "పరమమైన" },
  "शोचामि": { stem: "शुच्", pos: "verb", lakara: "Lat", person: "1st", teMeaning: "నేను దుఃఖిస్తున్నాను" },
  "शयने": { stem: "शयन", pos: "noun", vibhakti: 7, teMeaning: "శయ్యపై" },
  "सलिलम्": { stem: "सलिल", pos: "noun", teMeaning: "నీరు" },
  "इदानीम्": { stem: "इदानीम्", pos: "indeclinable", teMeaning: "ఇప్పుడు" },
  "प्रचोदितः": { stem: "प्रचुद्", pos: "adjective", vibhakti: 1, teMeaning: "ప్రేరేపించబడిన" },
  "भान्ति": { stem: "भा", pos: "verb", lakara: "Lat", person: "3rd", number: "plural", teMeaning: "ప్రకాశిస్తున్నాయి" },
  "अलम्": { stem: "अलम्", pos: "indeclinable", teMeaning: "చాలు" },
  "आत्म": { stem: "आत्मन्", pos: "noun", teMeaning: "ఆత్మ" },
  "उक्त": { stem: "वच्", pos: "adjective", teMeaning: "చెప్పబడిన" },
  "उक्तम्": { stem: "वच्", pos: "adjective", teMeaning: "చెప్పబడినది" },
  "शक्नोमि": { stem: "शक्", pos: "verb", lakara: "Lat", person: "1st", teMeaning: "నేను సమర్థుడను" },
  "कृपणम्": { stem: "कृपण", pos: "adjective", teMeaning: "దీనంగా" },
  "पक्षाः": { stem: "पक्ष", pos: "noun", vibhakti: 1, number: "plural", teMeaning: "రెక్కలు" },
  "वेग": { stem: "वेग", pos: "noun", teMeaning: "వేగం" },
  "गच्चति": { stem: "गम्", pos: "verb", lakara: "Lat", person: "3rd", teMeaning: "వెళుతున్నాడు" },
  "कस्यचित्": { stem: "किम्", pos: "pronoun", vibhakti: 6, teMeaning: "ఎవరిదో" },
  "वाक्यमेतदुवाच": { stem: "वच्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "ఈ మాట పలికెను" },
  "अन्यथा": { stem: "अन्यथा", pos: "indeclinable", teMeaning: "మరో విధంగా" },
  "शासनम्": { stem: "शासन", pos: "noun", teMeaning: "ఆజ్ఞ" },
  "ईश्वरम्": { stem: "ईश्वर", pos: "noun", vibhakti: 2, teMeaning: "ఈశ్వరుని" },
  "तमुवाच": { stem: "वच्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "అతనితో పలికెను" },
  "वत्स": { stem: "वत्स", pos: "noun", vibhakti: 8, teMeaning: "ఓ కుమారా" },
  "यशस्विनी": { stem: "यशस्विन्", pos: "adjective", gender: "feminine", teMeaning: "కీర్తిమంతురాలు" },
  "कुलम्": { stem: "कुल", pos: "noun", teMeaning: "వంశం" },
  "नापि": { stem: "न", pos: "indeclinable", teMeaning: "మరియు కాదు" },
  "स्त्रीणाम्": { stem: "स्त्री", pos: "noun", vibhakti: 6, number: "plural", gender: "feminine", teMeaning: "స్త్రీల యొక్క" },
  "निर्जगाम": { stem: "निर्गम्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "బయలుదేరెను" },
  "मानुषम्": { stem: "मानुष", pos: "adjective", teMeaning: "మానవ" },
  "कौसल्ये": { stem: "कौसल्या", pos: "noun", vibhakti: 8, gender: "feminine", teMeaning: "ఓ కౌసల్యా" },
  "कार्यः": { stem: "कार्य", pos: "adjective", vibhakti: 1, teMeaning: "చేయదగినది" },
  "अस्मान्": { stem: "अस्मद्", pos: "pronoun", vibhakti: 2, number: "plural", teMeaning: "మమ్ములను" },
  "पौराः": { stem: "पौर", pos: "noun", vibhakti: 1, number: "plural", teMeaning: "పురజనులు" },
  "रजनी": { stem: "रजनी", pos: "noun", gender: "feminine", teMeaning: "రాత్రి" },
  "ईदृशम्": { stem: "ईदृश", pos: "adjective", teMeaning: "ఇటువంటి" },
  "अल्प": { stem: "अल्प", pos: "adjective", teMeaning: "అల్పమైన" },
  "अधर्म": { stem: "अधर्म", pos: "noun", teMeaning: "అధర్మం" },
  "नष्ट": { stem: "नश्", pos: "adjective", teMeaning: "నశించిన" },
  "अशुभम्": { stem: "अशुभ", pos: "adjective", teMeaning: "అశుభమైన" },
  "चक्रुः": { stem: "कृ", pos: "verb", lakara: "Lit", person: "3rd", number: "plural", teMeaning: "చేసిరి" },
  "कर्माणि": { stem: "कर्मन्", pos: "noun", number: "plural", gender: "neuter", teMeaning: "కర్మలు" },
  "भास्करम्": { stem: "भास्कर", pos: "noun", vibhakti: 2, teMeaning: "సూర్యుని" },
  "समेत्य": { stem: "समे", pos: "verb", teMeaning: "కలుసుకొని" },
  "रम्याणि": { stem: "रम्य", pos: "adjective", number: "plural", gender: "neuter", teMeaning: "రమ్యమైనవి" },
  "धीमतः": { stem: "धीमत्", pos: "adjective", vibhakti: 6, teMeaning: "బుద్ధిమంతుని యొక్క" },
  "पितृ": { stem: "पितृ", pos: "noun", teMeaning: "తండ్రి" },
  "अन्तः": { stem: "अन्तर्", pos: "indeclinable", teMeaning: "లోపల" },
  "कच्चित्": { stem: "कच्चित्", pos: "indeclinable", teMeaning: "అంతా క్షేమమేనా" },
  "अस्माभिः": { stem: "अस्मद्", pos: "pronoun", vibhakti: 3, number: "plural", teMeaning: "మా చేత" },
  "सैन्यं": { stem: "सैन्य", pos: "noun", gender: "neuter", teMeaning: "సైన్యం" },
  "दक्षिणां": { stem: "दक्षिणा", pos: "noun", vibhakti: 2, gender: "feminine", teMeaning: "దక్షిణ దిక్కును" },
  "राघवौ": { stem: "राघव", pos: "noun", number: "dual", teMeaning: "రామలక్ష్మణులు" },
  "शैलस्य": { stem: "शैल", pos: "noun", vibhakti: 6, teMeaning: "పర్వతం యొక్క" },
  "सुखी": { stem: "सुखिन्", pos: "adjective", vibhakti: 1, teMeaning: "సుఖంగా ఉన్నవాడు" },
  "प्रसादं": { stem: "प्रसाद", pos: "noun", vibhakti: 2, teMeaning: "ప్రసాదాన్ని" },
  "स्त्रिया": { stem: "स्त्री", pos: "noun", vibhakti: 3, gender: "feminine", teMeaning: "స్త్రీ చేత" },
  "श्रुतम्": { stem: "श्रु", pos: "adjective", teMeaning: "వినబడినది" },
  "हृदये": { stem: "हृदय", pos: "noun", vibhakti: 7, teMeaning: "హృదయంలో" },
  "ऋषीणाम्": { stem: "ऋषि", pos: "noun", vibhakti: 6, number: "plural", teMeaning: "ఋషుల యొక్క" },
  "कथाः": { stem: "कथा", pos: "noun", number: "plural", gender: "feminine", teMeaning: "కథలు" },
  "तीर्णे": { stem: "तॄ", pos: "adjective", vibhakti: 7, teMeaning: "దాటిన తర్వాత" },
  "वासस्य": { stem: "वास", pos: "noun", vibhakti: 6, teMeaning: "నివాసం యొక్క" },
  "चासकृत्": { stem: "असकृत्", pos: "indeclinable", teMeaning: "మరియు అనేకసార్లు" },
  "प्रतिभाषसे": { stem: "प्रतिभाष्", pos: "verb", lakara: "Lat", person: "2nd", teMeaning: "నీవు బదులు చెబుతున్నావు" },
  "अवबुध्यसे": { stem: "अवबुध्", pos: "verb", lakara: "Lat", person: "2nd", teMeaning: "నీవు తెలుసుకుంటున్నావు" },
  "शोभितां": { stem: "शोभित", pos: "adjective", vibhakti: 2, gender: "feminine", teMeaning: "అలంకరించబడిన" },
  "यस्तु": { stem: "यद्", pos: "pronoun", teMeaning: "ఎవడైతే" },
  "गताम्": { stem: "गम्", pos: "adjective", vibhakti: 2, gender: "feminine", teMeaning: "వెళ్ళిన" },
  "वस": { stem: "वस्", pos: "verb", lakara: "Lot", person: "2nd", teMeaning: "నివసించుము" },
  "समभिवर्तत": { stem: "समभिवृत्", pos: "verb", lakara: "Lan", person: "3rd", teMeaning: "సంభవించెను" },
  "भुंजते": { stem: "भुज्", pos: "verb", lakara: "Lat", person: "3rd", number: "plural", teMeaning: "అనుభవిస్తున్నారు" },
  "एवमुक्तः": { stem: "एवमुक्त", pos: "adjective", vibhakti: 1, teMeaning: "ఈ విధంగా చెప్పబడినవాడు" },
  "फल": { stem: "फल", pos: "noun", teMeaning: "ఫలం" },
  "भीम": { stem: "भीम", pos: "adjective", teMeaning: "భయంకరమైన" },
  "ब्रह्म": { stem: "ब्रह्मन्", pos: "noun", teMeaning: "బ్రహ్మ" },
  "तद्वचनं": { stem: "तद्वचन", pos: "noun", vibhakti: 2, teMeaning: "ఆ మాటను" },
  "परिष्वज्य": { stem: "परिष्वज्", pos: "verb", teMeaning: "ఆలింగనం చేసుకొని" },
  "खरः": { stem: "खर", pos: "noun", vibhakti: 1, teMeaning: "ఖరుడు" },
  "इमम्": { stem: "इदम्", pos: "pronoun", vibhakti: 2, teMeaning: "ఇతనిని" },
  "पुरुष": { stem: "पुरुष", pos: "noun", teMeaning: "పురుషుడు" },
  "प्रीतः": { stem: "प्रीत", pos: "adjective", vibhakti: 1, teMeaning: "సంతోషించినవాడు" },
  "प्रीतो": { stem: "प्रीत", pos: "adjective", vibhakti: 1, teMeaning: "సంతోషించినవాడు" },
  "वर्षाणि": { stem: "वर्ष", pos: "noun", number: "plural", gender: "neuter", teMeaning: "సంవత్సరాలు" },
  "यज्ञ": { stem: "यज्ञ", pos: "noun", teMeaning: "యజ్ఞం" },
  "सिद्ध": { stem: "सिद्ध", pos: "adjective", teMeaning: "సిద్ధమైన" },
  "ब्रूहि": { stem: "ब्रू", pos: "verb", lakara: "Lot", person: "2nd", teMeaning: "చెప్పుము" },
  "पादौ": { stem: "पाद", pos: "noun", number: "dual", teMeaning: "రెండు పాదాలు" },
  "वः": { stem: "युष्मद्", pos: "pronoun", vibhakti: 6, number: "plural", teMeaning: "మీ యొక్క" },
  "प्रिया": { stem: "प्रिया", pos: "noun", gender: "feminine", teMeaning: "ప్రియురాలు" },
  "पुरस्कृत्य": { stem: "पुरस्कृ", pos: "verb", teMeaning: "ముందుంచుకొని" },
  "स्वर": { stem: "स्वर", pos: "noun", teMeaning: "స్వరం" },
  "स्वरेण": { stem: "स्वर", pos: "noun", vibhakti: 3, karaka: "karana", teMeaning: "స్వరంతో" },
  "गम्भीर": { stem: "गम्भीर", pos: "adjective", teMeaning: "గంభీరమైన" },
  "गम्भीरेण": { stem: "गम्भीर", pos: "adjective", vibhakti: 3, karaka: "karana", teMeaning: "గంభీరమైన" },
  "अनुनादिना": { stem: "अनुनादिन्", pos: "adjective", vibhakti: 3, karaka: "karana", teMeaning: "ప్రతిధ్వనించే" },
  "गम्भीरेणानुनादिना": { stem: "गम्भीरेणानुनादिन्", pos: "adjective", vibhakti: 3, karaka: "karana", teMeaning: "గంభీరమైన, ప్రతిధ్వనించే" },
  "दुन्दुभिस्वनकल्पेन": { stem: "दुन्दुभिस्वनकल्प", pos: "adjective", vibhakti: 3, karaka: "karana", teMeaning: "దుందుభి ధ్వని లాంటి" },
  "दुन्धुभिस्वनकल्पेन": { stem: "दुन्धुभिस्वनकल्प", pos: "adjective", vibhakti: 3, karaka: "karana", teMeaning: "దుందుభి ధ్వని లాంటి" },
  "जीमूत": { stem: "जीमूत", pos: "noun", teMeaning: "మేఘం" },
  "नादयन्": { stem: "नद्", pos: "participle", dhatu: "नद्", teMeaning: "ప్రతిధ్వనింపజేస్తూ" },
  "महोरस्कः": { stem: "महोरस्क", pos: "adjective", vibhakti: 1, teMeaning: "విశాలమైన వక్షస్థలం కలవాడు" },
  "महोरस्को": { stem: "महोरस्क", pos: "adjective", vibhakti: 1, teMeaning: "విశాలమైన వక్షస్థలం కలవాడు" },
  "महेष्वासः": { stem: "महेष्वास", pos: "adjective", vibhakti: 1, teMeaning: "గొప్ప ధనుస్సు ధరించినవాడు" },
  "महेष्वासो": { stem: "महेष्वास", pos: "adjective", vibhakti: 1, teMeaning: "గొప్ప ధనుస్సు ధరించినవాడు" },
  "गूढ": { stem: "गूढ", pos: "adjective", teMeaning: "దృఢమైన" },
  "जत्रुः": { stem: "जत्रु", pos: "adjective", vibhakti: 1, teMeaning: "దృఢమైన కంఠాస్థి కలవాడు" },
  "अरिन्दमः": { stem: "अरिन्दम", pos: "adjective", vibhakti: 1, teMeaning: "శత్రువులను జయించినవాడు" },
  "आजानु": { stem: "आजानु", pos: "adjective", teMeaning: "మోకాళ్ళ వరకు" },
  "बाहुः": { stem: "बाहु", pos: "adjective", vibhakti: 1, teMeaning: "బాహువులు కలవాడు" },
  "सुशिराः": { stem: "सुशिरस्", pos: "adjective", vibhakti: 1, teMeaning: "చక్కని శిరస్సు కలవాడు" },
  "सुललाटः": { stem: "सुललाट", pos: "adjective", vibhakti: 1, teMeaning: "అందమైన లలాటం కలవాడు" },
  "दुरात्मनः": { stem: "दुरात्मन्", pos: "adjective", vibhakti: 6, teMeaning: "దురాత్ముని యొక్క" },
  "वो": { stem: "युष्मद्", pos: "pronoun", vibhakti: 6, number: "plural", teMeaning: "మీ యొక్క" },
  "रक्षसः": { stem: "रक्षस्", pos: "noun", vibhakti: 6, teMeaning: "రాక్షసుని యొక్క" },
  "स्त्री": { stem: "स्त्री", pos: "noun", vibhakti: 1, gender: "feminine", teMeaning: "స్త్రీ" },
  "द्विज": { stem: "द्विज", pos: "noun", teMeaning: "బ్రాహ్మణుడు" },
  "चिक्षेप": { stem: "क्षिप्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "విసిరెను" },
  "भूतानाम्": { stem: "भूत", pos: "noun", vibhakti: 6, number: "plural", teMeaning: "ప్రాణుల యొక్క" },
  "तिष्ठ": { stem: "स्था", pos: "verb", lakara: "Lot", person: "2nd", teMeaning: "నిలువుము" },
  "चतुर्": { stem: "चतुर्", pos: "adjective", teMeaning: "నాలుగు" },
  "सुता": { stem: "सुता", pos: "noun", gender: "feminine", teMeaning: "కుమార్తె" },
  "कांचन": { stem: "काञ्चन", pos: "noun", teMeaning: "బంగారం" },
  "प्रियाम्": { stem: "प्रिया", pos: "noun", vibhakti: 2, gender: "feminine", teMeaning: "ప్రియురాలిని" },
  "गण": { stem: "गण", pos: "noun", teMeaning: "సమూహం" },
  "रथ": { stem: "रथ", pos: "noun", teMeaning: "రథం" },
  "महाबल": { stem: "महाबल", pos: "adjective", teMeaning: "మహా బలవంతుడు" },
  "कर्मणः": { stem: "कर्मन्", pos: "noun", vibhakti: 6, teMeaning: "కర్మ యొక్క" },
  "चतुर्दश": { stem: "चतुर्दश", pos: "adjective", teMeaning: "పదునాలుగు" },
  "आबध्यन्ताम्": { stem: "आबन्ध्", pos: "verb", lakara: "Lot_Passive", person: "3rd", number: "plural", teMeaning: "కట్టబడాలి" },
  "पताकाश्च": { stem: "पताका", pos: "noun", vibhakti: 1, number: "plural", gender: "feminine", teMeaning: "పతాకాలు" },
  "राजमार्गश्च": { stem: "राजमार्ग", pos: "noun", vibhakti: 1, teMeaning: "రాజమార్గం" },
  "सिच्यताम्": { stem: "सिच्", pos: "verb", lakara: "Lot_Passive", person: "3rd", teMeaning: "నీళ్ళు చల్లబడాలి" },
  "तालावचरा": { stem: "तालावचर", pos: "noun", number: "plural", teMeaning: "వాద్యకారులు" },
  "गणिकाश्च": { stem: "गणिका", pos: "noun", number: "plural", gender: "feminine", teMeaning: "గణికలు" },
  "स्वलंकृताः": { stem: "स्वलंकृत", pos: "adjective", number: "plural", teMeaning: "చక్కగా అలంకరించబడిన" },
  "मध्यस्था": { stem: "मध्यस्थ", pos: "adjective", gender: "feminine", teMeaning: "మధ్యలో ఉన్న" },
  "वेदिः": { stem: "वेदि", pos: "noun", vibhakti: 1, gender: "feminine", teMeaning: "యజ్ఞవేదిక" },
  "मण्डिता": { stem: "मण्डित", pos: "adjective", gender: "feminine", teMeaning: "అలంకరించబడిన" },
  "द्विजाति": { stem: "द्विजाति", pos: "noun", teMeaning: "బ్రాహ్మణులు" },
  "मंत्र": { stem: "मन्त्र", pos: "noun", teMeaning: "మంత్రాలు" },
  "संपूता": { stem: "सम्पूत", pos: "adjective", gender: "feminine", teMeaning: "పవిత్రం చేయబడిన" },
  "चण्डालेन": { stem: "चण्डाल", pos: "noun", vibhakti: 3, karaka: "karana", teMeaning: "చండాలుని చేత" },
  "अवमर्दितुम्": { stem: "अवमृद्", pos: "participle", dhatu: "मृद्", teMeaning: "అపవిత్రం చేయడానికి" },
  "काचिच्": { stem: "किम्", pos: "pronoun", gender: "feminine", teMeaning: "ఒక స్త్రీ" },
  "वस्त्रम्": { stem: "वस्त्र", pos: "noun", vibhakti: 2, gender: "neuter", teMeaning: "వస్త్రాన్ని" },
  "अन्यस्या": { stem: "अन्य", pos: "pronoun", vibhakti: 6, gender: "feminine", teMeaning: "మరొకరి" },
  "अपहृत्य": { stem: "अपहृ", pos: "verb", teMeaning: "తీసుకొని" },
  "उपगुह्य": { stem: "उपगुह्", pos: "verb", teMeaning: "కప్పుకొని" },
  "उपगम्य": { stem: "उपगम्", pos: "verb", teMeaning: "సమీపించి" },
  "अबला": { stem: "अबला", pos: "noun", vibhakti: 1, gender: "feminine", teMeaning: "యువతి" },
  "निद्रा": { stem: "निद्रा", pos: "noun", gender: "feminine", teMeaning: "నిద్ర" },
  "पराजिता": { stem: "पराजि", pos: "adjective", gender: "feminine", teMeaning: "లోనై" },
  "द्विधा": { stem: "द्विधा", pos: "indeclinable", teMeaning: "రెండు ముక్కలుగా" },
  "भज्येयम्": { stem: "भञ्ज्", pos: "verb", lakara: "Vidhilin", person: "1st", teMeaning: "నేను విరిగిపోతాను" },
  "नमेयम्": { stem: "नम्", pos: "verb", lakara: "Vidhilin", person: "1st", teMeaning: "నేను తలవంచుతాను" },
  "मे": { stem: "अस्मद्", pos: "pronoun", vibhakti: 6, teMeaning: "నా" },
  "सहजो": { stem: "सहज", pos: "adjective", vibhakti: 1, teMeaning: "సహజమైన" },
  "स्वभावो": { stem: "स्वभाव", pos: "noun", vibhakti: 1, teMeaning: "స్వభావం" },
  "दुरतिक्रमः": { stem: "दुरतिक्रम", pos: "adjective", vibhakti: 1, teMeaning: "దాటడానికి కష్టమైనది" },
  "विवासयामास": { stem: "विवस्", pos: "verb", lakara: "Lit", person: "3rd", teMeaning: "వనవాసానికి పంపెను" },
  "संयतः": { stem: "संयम्", pos: "adjective", vibhakti: 1, teMeaning: "కట్టుబడినవాడు" },
  "पाशेन": { stem: "पाश", pos: "noun", vibhakti: 3, karaka: "karana", teMeaning: "పాశంతో" },
  "श्रूयताम्": { stem: "श्रु", pos: "verb", lakara: "Lot_Passive", person: "3rd", teMeaning: "వినబడుగాక" },
  "कीर्तिता": { stem: "कीर्त्", pos: "adjective", number: "plural", teMeaning: "కీర్తించబడినవి" },
  "दुर्लभाः": { stem: "दुर्लभ", pos: "adjective", number: "plural", teMeaning: "దుర్లభమైనవి" },
  "वक्ष्ष्यामि": { stem: "वच्", pos: "verb", lakara: "Lrt", person: "1st", teMeaning: "నేను చెబుతాను" },
};

let cachedDynamicLexicon: Map<string, string> | null = null;

function cleanTeluguGloss(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/\([^)]*\)/g, "")
    .split(",")[0]
    .split(";")[0]
    .trim();
  if (!cleaned || /[A-Za-z]/.test(cleaned) || !/[\u0C00-\u0C7F]/.test(cleaned)) return null;
  return cleaned;
}

export function getDynamicTeluguLexicon(): Map<string, string> {
  if (cachedDynamicLexicon) return cachedDynamicLexicon;
  const map = new Map<string, string>();

  for (const [k, v] of Object.entries(SANSKRIT_VOCABULARY || {})) {
    const te = cleanTeluguGloss((v as { te?: string })?.te);
    if (te) map.set(k.normalize("NFC"), te);
  }
  for (const [k, v] of Object.entries(EXTRA_SANSKRIT_LEXICON || {})) {
    const te = cleanTeluguGloss((v as { te?: string })?.te);
    if (te && !map.has(k.normalize("NFC"))) map.set(k.normalize("NFC"), te);
  }

  const graphPath = path.join(process.cwd(), "data", "knowledge-base", "semantic_evidence_graph.json");
  if (fs.existsSync(graphPath)) {
    const raw = JSON.parse(fs.readFileSync(graphPath, "utf-8"));
    for (const node of raw.nodes || []) {
      const hit = (node.teluguMeaningCandidates || []).find(
        (c: { status: string; meaning: string }) => c.status === "VERIFIED"
      );
      const te = cleanTeluguGloss(hit?.meaning);
      if (te && !map.has(node.originalForm)) {
        map.set(node.originalForm, te);
      }
    }
  }

  cachedDynamicLexicon = map;
  return map;
}

function inflectTeluguByVibhakti(stemTe: string, vibhakti?: number): string {
  if (!vibhakti || vibhakti === 1) return stemTe;
  if (vibhakti === 2) {
    const cleanStem = stemTe.replace(/\s*యొక్క$/, "").trim();
    if (cleanStem.endsWith("ము")) return `${cleanStem.slice(0, -2)}మును`;
    if (/[ిీైె]$/.test(cleanStem)) return `${cleanStem}ని`;
    return `${cleanStem}ను`;
  }
  if (vibhakti === 3) return `${stemTe}చేత`;
  if (vibhakti === 4) return `${stemTe}కు`;
  if (vibhakti === 5) return `${stemTe} నుండి`;
  if (vibhakti === 6) return `${stemTe} యొక్క`;
  if (vibhakti === 7) return `${stemTe}లో`;
  return stemTe;
}

const NEGATION_SET = new Set(["न", "मा", "नहि", "नो", "नैव", "नास्ति", "नाहम्", "नाहं", "नात्र", "नापि", "नच", "विना"]);
const INTERROGATIVE_SET = new Set(["कः", "को", "कश्च", "कस्य", "का", "किम्", "कथम्", "कुतः", "कदा", "क्व", "कोन्वस्मिन्"]);

export function analyzeTokensWithSandhiExpansion(
  rawTokens: Array<{ surface: string; normalized: string }>
): AnalyzedToken[] {
  const expanded: AnalyzedToken[] = [];
  const dyn = getDynamicTeluguLexicon();
  for (let i = 0; i < rawTokens.length; i++) {
    const t = rawTokens[i];
    const next = rawTokens[i + 1];
    // Merge split compound epithets such as "पवन" + "सम्भवः", "जित" + "क्रोधो", "जात" + "रोषस्य", "नियत" + "आत्मा"
    const mergedCand = t.normalized + next?.normalized;
    const mergedVisarga =
      next && mergedCand.endsWith("ो") ? mergedCand.slice(0, -1) + "ः" : mergedCand;
    if (next && (TELUGU_EPIC_LEXICON[mergedCand] || TELUGU_EPIC_LEXICON[mergedVisarga])) {
      const key = TELUGU_EPIC_LEXICON[mergedCand] ? mergedCand : mergedVisarga;
      expanded.push(analyzeMorphology(`${t.surface} ${next.surface}`, key));
      i++;
      continue;
    }
    if (TELUGU_EPIC_LEXICON[t.normalized] || VERIFIED_SANSKRIT_KNOWLEDGE[t.normalized] || dyn.has(t.normalized)) {
      expanded.push(analyzeMorphology(t.surface, t.normalized));
      continue;
    }
    // Also support visarga-repha (र्) split ONLY when the left side is a known lexicon stem
    const rephaIdx = t.normalized.indexOf("र्");
    if (rephaIdx >= 2 && rephaIdx + 2 < t.normalized.length) {
      const leftCand = t.normalized.slice(0, rephaIdx) + "ः";
      const rightCand = t.normalized.slice(rephaIdx + 2);
      if (TELUGU_EPIC_LEXICON[leftCand] || dyn.has(leftCand)) {
        expanded.push(analyzeMorphology(t.surface, leftCand));
        expanded.push(analyzeMorphology(t.surface, rightCand));
        continue;
      }
    }

    const sandhi = analyzeSandhi(t.normalized);
    if (sandhi.parts.length > 1) {
      for (const part of sandhi.parts) {
        if (TELUGU_EPIC_LEXICON[part] || dyn.has(part)) {
          expanded.push(analyzeMorphology(t.surface, part));
          continue;
        }
        const subSandhi = analyzeSandhi(part);
        if (subSandhi.parts.length > 1) {
          for (const sp of subSandhi.parts) {
            expanded.push(analyzeMorphology(t.surface, sp));
          }
        } else {
          expanded.push(analyzeMorphology(t.surface, part));
        }
      }
    } else {
      expanded.push(analyzeMorphology(t.surface, t.normalized));
    }
  }
  return expanded;
}

const morphAnalysisCache = new Map<string, AnalyzedToken>();

export function analyzeMorphology(surface: string, normalized: string): AnalyzedToken {
  const cacheKey = `${isSanskritLearnerEnabled() ? "L1" : "L0"}:${normalized}`;
  const cached = morphAnalysisCache.get(cacheKey);
  if (cached) {
    return { ...cached, surface };
  }
  const sandhi = analyzeSandhi(normalized);
  const samasa = analyzeSamasa(normalized);
  const morph: MorphFeature[] = [];
  const dynLex = getDynamicTeluguLexicon();

  // 1. Direct lexicon lookup (TELUGU_EPIC_LEXICON + dynamic local verified Telugu lexicon)
  const lookupKeys = [normalized, ...sandhi.parts];
  for (const key of lookupKeys) {
    const hit = TELUGU_EPIC_LEXICON[key];
    if (hit) {
      morph.push({ ...hit, confidence: 0.95, rule: "telugu_epic_lexicon" });
    } else if (VERIFIED_SANSKRIT_KNOWLEDGE[key]) {
      const vk = VERIFIED_SANSKRIT_KNOWLEDGE[key];
      morph.push({
        stem: vk.stem,
        pos: vk.pos,
        vibhakti: vk.vibhakti,
        karaka: vk.karaka,
        number: vk.number,
        gender: vk.gender,
        person: vk.person,
        lakara: vk.lakara,
        dhatu: vk.dhatu,
        enMeaning: vk.enMeaning,
        teMeaning: vk.teMeaning,
        confidence: vk.confidence,
        rule: vk.provenance === "corpus_attested" ? "verified_sanskrit_knowledge" : "grammatical_inference_knowledge",
      });
    } else {
      const dynHit = dynLex.get(key);
      if (dynHit) {
        const vibhakti =
          key.endsWith("म्") || key.endsWith("ं") ? 2 :
          key.endsWith("एन") || key.endsWith("ेण") || key.endsWith("ेन") || key.endsWith("ेना") || key.endsWith("भिः") ? 3 :
          key.endsWith("ाय") || key.endsWith("आय") ? 4 :
          key.endsWith("ात्") || key.endsWith("आत्") ? 5 :
          key.endsWith("स्य") || key.endsWith("आयाः") || key.endsWith("ायाः") || key.endsWith("आनाम्") || key.endsWith("ानाम्") || key.endsWith("आनां") || key.endsWith("ानां") ? 6 :
          key.endsWith("ए") || key.endsWith("े") || key.endsWith("ेषु") || key.endsWith("एषु") ? 7 : 1;
        const karaka =
          vibhakti === 2 ? "karma" :
          vibhakti === 3 ? "karana" :
          vibhakti === 4 ? "sampradana" :
          vibhakti === 5 ? "apadana" :
          vibhakti === 6 ? "sambandha" :
          vibhakti === 7 ? "adhikarana" : "karta";
        morph.push({
          stem: key,
          pos: "noun",
          vibhakti,
          karaka,
          teMeaning: dynHit,
          confidence: 0.9,
          rule: "dynamic_local_telugu_lexicon",
        });
      }
    }
  }

  // 2. Samasa compound fallback & grounded stem-substring recovery for long compounds
  if (samasa.isCompound && samasa.teMeaning) {
    morph.push({
      stem: samasa.components.join("+"),
      pos: "noun",
      vibhakti: normalized.endsWith("म्") ? 2 : 1,
      karaka: normalized.endsWith("म्") ? "karma" : "karta",
      teMeaning: samasa.teMeaning,
      confidence: samasa.confidence,
      rule: `samasa_${samasa.samasaType}`,
    });
  } else if (morph.length === 0 && normalized.length >= 6) {
    const COMPOUND_STEM_GLOSSES: Array<[string, string, string]> = [
      ["राम", "శ్రీరాముడు", "Rama"],
      ["सीता", "సీతాదేవి", "Sita"],
      ["लक्ष्मण", "లక్ష్మణుడు", "Lakshmana"],
      ["हनूम", "హనుమంతుడు", "Hanuman"],
      ["हनुम", "హనుమంతుడు", "Hanuman"],
      ["रावण", "రావణుడు", "Ravana"],
      ["सुग्रीव", "సుగ్రీవుడు", "Sugriva"],
      ["भरत", "భరతుడు", "Bharata"],
      ["दशरथ", "దశరథుడు", "Dasharatha"],
      ["वानर", "వానరులు", "vanaras"],
      ["राक्षस", "రాక్షసులు", "rakshasas"],
      ["देव", "దేవతలు", "gods"],
      ["मुनि", "మునులు", "sages"],
      ["धर्म", "ధర్మం", "dharma"],
      ["सत्य", "సత్యం", "truth"],
      ["युद्ध", "యుద్ధం", "battle"],
      ["वन", "అడవి", "forest"],
      ["लङ्का", "లంక", "Lanka"],
      ["अयोध्या", "అయోధ్య", "Ayodhya"],
      ["शत्रु", "శత్రువు", "enemy"],
      ["यक्ष", "యక్షులు", "yakshas"],
      ["गन्धर्व", "గంధర్వులు", "gandharvas"],
      ["किन्नर", "కిన్నరులు", "kinnaras"],
      ["सागर", "సముద్రం", "ocean"],
      ["पर्वत", "పర్వతం", "mountain"],
      ["पुत्र", "కుమారుడు", "son"],
      ["राज", "రాజు", "king"],
      ["बल", "బలం", "strength"],
      ["तेज", "తేజస్సు", "radiance"],
      ["क्रोध", "కోపం", "anger"],
      ["भय", "భయం", "fear"],
      ["शोक", "దుఃఖం", "sorrow"],
      ["हर्ष", "ఆనందం", "joy"],
      ["अस्त्र", "అస్త్రం", "celestial weapon"],
      ["बाण", "బాణం", "arrow"],
      ["धनु", "ధనుస్సు", "bow"],
      ["रथ", "రథం", "chariot"],
      ["नदी", "నది", "river"],
      ["सूर्य", "సూర్యుడు", "sun"],
      ["चन्द्र", "చంద్రుడు", "moon"],
      ["अग्नि", "అగ్ని", "fire"],
      ["वायु", "వాయువు", "wind"],
      ["प्राण", "ప్రాణం", "life-breath"],
      ["हृद", "హృదయం", "heart"],
      ["मनस", "మనసు", "mind"],
      ["आश्रम", "ఆశ్రమం", "hermitage"],
      ["नगरी", "నగరం", "city"],
      ["स्वर्ग", "స్వర్గం", "heaven"],
      ["विजय", "విజయం", "victory"],
      ["मृत्यु", "మరణం", "death"],
      ["शरण", "శరణు", "refuge"],
      ["तपस", "తపస్సు", "asceticism"],
      ["यज्ञ", "యజ్ఞం", "sacrifice"],
      ["शाप", "శాపం", "curse"],
      ["प्रीति", "ప్రేమ", "affection"],
      ["कीर्ति", "కీర్తి", "fame"],
      ["लक्ष्मी", "సంపద", "prosperity"],
      ["प्रजा", "ప్రజలు", "subjects"],
      ["भ्रात", "సోదరుడు", "brother"],
      ["पित", "తండ్రి", "father"],
      ["मात", "తల్లి", "mother"],
      ["मित्र", "మిత్రుడు", "friend"],
      ["समुद्र", "సముద్రం", "ocean"],
      ["गिरि", "పర్వతం", "mountain"],
    ];
    const matchedTe: string[] = [];
    const matchedEn: string[] = [];
    const isFiniteVerbShape = /(ति|न्ति|ते|न्ते|तु|न्तु|ताम्)$/.test(normalized);
    if (!isFiniteVerbShape) {
      for (const [stem, te, en] of COMPOUND_STEM_GLOSSES) {
        const idx = normalized.indexOf(stem);
        if (idx !== -1 && (idx === 0 || normalized[idx - 1] !== "\u094D")) {
          if (!matchedTe.includes(te) && matchedTe.length < 2) matchedTe.push(te);
          if (!matchedEn.includes(en) && matchedEn.length < 2) matchedEn.push(en);
        }
      }
    }
    if ((matchedTe.length > 0 || matchedEn.length > 0) && normalized.length >= 10) {
      const infVib =
        normalized.endsWith("म्") || normalized.endsWith("ं") ? 2 :
        normalized.endsWith("एन") || normalized.endsWith("ेण") || normalized.endsWith("ेन") || normalized.endsWith("भिः") ? 3 :
        normalized.endsWith("ाय") || normalized.endsWith("आय") ? 4 :
        normalized.endsWith("ात्") || normalized.endsWith("आत्") ? 5 :
        normalized.endsWith("स्य") || normalized.endsWith("ायाः") || normalized.endsWith("आयाः") || normalized.endsWith("ानां") || normalized.endsWith("ानाम्") ? 6 :
        normalized.endsWith("े") || normalized.endsWith("ेषु") ? 7 : 1;
      const infKaraka =
        infVib === 2 ? "karma" :
        infVib === 3 ? "karana" :
        infVib === 4 ? "sampradana" :
        infVib === 5 ? "apadana" :
        infVib === 6 ? "sambandha" :
        infVib === 7 ? "adhikarana" : "karta";
      morph.push({
        stem: normalized,
        pos: "noun",
        vibhakti: infVib,
        karaka: infKaraka,
        teMeaning: matchedTe.join(" మరియు "),
        enMeaning: matchedEn.join(" and "),
        confidence: 0.65,
        rule: "compound_stem_recovery",
      });
    }
  }

  // 3. Finite-state inflectional suffix rules (Subanta, Tinganta & Krdanta infinitives)
  if (morph.length === 0) {
    const DHATU_STEMS: Array<{ stem: string; dhatu: string; enLat: string; enPast: string; teLat: string; tePast: string }> = [
      { stem: "गच्छ", dhatu: "गम्", enLat: "goes", enPast: "went", teLat: "వెళుతున్నారు", tePast: "వెళ్ళారు" },
      { stem: "पश्य", dhatu: "दृश्", enLat: "sees", enPast: "saw", teLat: "చూస్తున్నారు", tePast: "చూశారు" },
      { stem: "करो", dhatu: "कृ", enLat: "performs", enPast: "performed", teLat: "చేస్తున్నారు", tePast: "చేశారు" },
      { stem: "कुर्व", dhatu: "कृ", enLat: "performs", enPast: "performed", teLat: "చేస్తున్నారు", tePast: "చేశారు" },
      { stem: "भव", dhatu: "भू", enLat: "becomes", enPast: "became", teLat: "అవుతున్నారు", tePast: "అయ్యారు" },
      { stem: "तिष्ठ", dhatu: "स्था", enLat: "stands", enPast: "stood", teLat: "నిలుచున్నారు", tePast: "నిలబడ్డారు" },
      { stem: "शृणो", dhatu: "श्रु", enLat: "hears", enPast: "heard", teLat: "వింటున్నారు", tePast: "విన్నారు" },
      { stem: "वद", dhatu: "वद्", enLat: "speaks", enPast: "spoke", teLat: "పలుకుతున్నారు", tePast: "పలికారు" },
      { stem: "ब्रवी", dhatu: "ब्रू", enLat: "says", enPast: "said", teLat: "చెబుతున్నారు", tePast: "చెప్పారు" },
      { stem: "भाष", dhatu: "भाष्", enLat: "speaks", enPast: "spoke", teLat: "మాట్లాడుతున్నారు", tePast: "మాట్లాడారు" },
      { stem: "रक्ष", dhatu: "रक्ष्", enLat: "protects", enPast: "protected", teLat: "రక్షిస్తున్నారు", tePast: "రక్షించారు" },
      { stem: "पूज", dhatu: "पूज्", enLat: "honors", enPast: "honored", teLat: "పూజిస్తున్నారు", tePast: "పూజించారు" },
      { stem: "पृच्छ", dhatu: "प्रछ्", enLat: "asks", enPast: "asked", teLat: "అడుగుతున్నారు", tePast: "అడిగారు" },
      { stem: "वस", dhatu: "वस्", enLat: "dwells", enPast: "dwelt", teLat: "నివసిస్తున్నారు", tePast: "నివసించారు" },
      { stem: "विश", dhatu: "विश्", enLat: "enters", enPast: "entered", teLat: "ప్రవేశిస్తున్నారు", tePast: "ప్రవేశించారు" },
      { stem: "स्मर", dhatu: "स्मृ", enLat: "remembers", enPast: "remembered", teLat: "స్మరిస్తున్నారు", tePast: "స్మరించారు" },
      { stem: "जाना", dhatu: "ज्ञा", enLat: "knows", enPast: "knew", teLat: "తెలుసుకుంటున్నారు", tePast: "తెలుసుకున్నారు" },
      { stem: "लभ", dhatu: "लभ्", enLat: "obtains", enPast: "obtained", teLat: "పొందుతున్నారు", tePast: "పొందారు" },
      { stem: "ददा", dhatu: "दा", enLat: "gives", enPast: "gave", teLat: "ఇస్తున్నారు", tePast: "ఇచ్చారు" },
      { stem: "त्यज", dhatu: "त्यज्", enLat: "abandons", enPast: "abandoned", teLat: "విడిచిపెడుతున్నారు", tePast: "విడిచిపెట్టారు" },
      { stem: "नय", dhatu: "नी", enLat: "leads", enPast: "led", teLat: "నడిపిస్తున్నారు", tePast: "నడిపించారు" },
      { stem: "हर", dhatu: "हृ", enLat: "takes", enPast: "took", teLat: "తీసుకుంటున్నారు", tePast: "తీసుకున్నారు" },
      { stem: "पत", dhatu: "पत्", enLat: "falls", enPast: "fell", teLat: "పడుతున్నారు", tePast: "పడిపోయారు" },
      { stem: "शक्नो", dhatu: "शक्", enLat: "is able", enPast: "was able", teLat: "గలరు", tePast: "గలిగారు" },
      { stem: "इच्छ", dhatu: "इष्", enLat: "desires", enPast: "desired", teLat: "కోరుకుంటున్నారు", tePast: "కోరుకున్నారు" },
      { stem: "दह", dhatu: "दह्", enLat: "burns", enPast: "burned", teLat: "దహిస్తున్నారు", tePast: "దహించారు" },
      { stem: "तप", dhatu: "तप्", enLat: "performs austerity", enPast: "performed austerity", teLat: "తపస్సు చేస్తున్నారు", tePast: "తపస్సు చేశారు" },
      { stem: "प्राप्नो", dhatu: "प्र-आप्", enLat: "obtains", enPast: "obtained", teLat: "పొందుతున్నారు", tePast: "పొందారు" },
      { stem: "जीव", dhatu: "जीव्", enLat: "lives", enPast: "lived", teLat: "జీవిస్తున్నారు", tePast: "జీవించారు" },
      { stem: "सृज", dhatu: "सृज्", enLat: "releases", enPast: "released", teLat: "విడుస్తున్నారు", tePast: "విడిచారు" },
    ];
    const matchVerbStem = (tok: string, isPast: boolean) => {
      for (const d of DHATU_STEMS) {
        if (tok.includes(d.stem)) {
          return { dhatu: d.dhatu, en: isPast ? d.enPast : d.enLat, te: isPast ? d.tePast : d.teLat };
        }
      }
      return null;
    };

    if (normalized === "द्रष्टुम्") {
      morph.push({ stem: "दृश्", pos: "participle", dhatu: "दृश्", teMeaning: "చూడటానికి", enMeaning: "to see", confidence: 0.88, rule: "krdanta_tumun" });
    } else if (normalized === "गन्तुम्") {
      morph.push({ stem: "गम्", pos: "participle", dhatu: "गम्", teMeaning: "వెళ్ళడానికి", enMeaning: "to go", confidence: 0.88, rule: "krdanta_tumun" });
    } else if (normalized === "श्रोतुम्") {
      morph.push({ stem: "श्रु", pos: "participle", dhatu: "श्रु", teMeaning: "వినడానికి", enMeaning: "to hear", confidence: 0.88, rule: "krdanta_tumun" });
    } else if (normalized === "वक्तुम्") {
      morph.push({ stem: "वच्", pos: "participle", dhatu: "वच्", teMeaning: "చెప్పడానికి", enMeaning: "to speak", confidence: 0.88, rule: "krdanta_tumun" });
    } else if (normalized === "कर्तुम्") {
      morph.push({ stem: "कृ", pos: "participle", dhatu: "कृ", teMeaning: "చేయడానికి", enMeaning: "to do", confidence: 0.88, rule: "krdanta_tumun" });
    } else if (normalized === "हन्तुम्") {
      morph.push({ stem: "हन्", pos: "participle", dhatu: "हन्", teMeaning: "వధించడానికి", enMeaning: "to slay", confidence: 0.88, rule: "krdanta_tumun" });
    } else if (
      normalized.length >= 5 &&
      (normalized.endsWith("स्यति") ||
        normalized.endsWith("ष्यति") ||
        normalized.endsWith("स्यन्ति") ||
        normalized.endsWith("ष्यन्ति") ||
        normalized.endsWith("स्यामि") ||
        normalized.endsWith("ष्यामि") ||
        normalized.endsWith("स्यसि") ||
        normalized.endsWith("ष्यसि") ||
        normalized.endsWith("स्यामः") ||
        normalized.endsWith("ष्यामः"))
    ) {
      const FUTURE_STEMS: Array<{ stem: string; dhatu: string; en: string; te: string }> = [
        { stem: "करिष्य", dhatu: "कृ", en: "will perform", te: "చేస్తారు" },
        { stem: "गमिष्य", dhatu: "गम्", en: "will go", te: "వెళతారు" },
        { stem: "द्रक्ष्य", dhatu: "दृश्", en: "will see", te: "చూస్తారు" },
        { stem: "भविष्य", dhatu: "भू", en: "will become", te: "అవుతుంది" },
        { stem: "वक्ष्य", dhatu: "वच्", en: "will speak", te: "చెబుతారు" },
        { stem: "श्रोष्य", dhatu: "श्रु", en: "will hear", te: "వింటారు" },
        { stem: "हनिष्य", dhatu: "हन्", en: "will slay", te: "వధిస్తారు" },
        { stem: "दास्य", dhatu: "दा", en: "will give", te: "ఇస్తారు" },
      ];
      const fm = FUTURE_STEMS.find((f) => normalized.includes(f.stem));
      const person: "1st" | "2nd" | "3rd" =
        normalized.endsWith("मि") || normalized.endsWith("मः")
          ? "1st"
          : normalized.endsWith("सि")
            ? "2nd"
            : "3rd";
      let teFut = fm?.te;
      if (teFut) {
        if (person === "1st") {
          const suffix = normalized.endsWith("मः") ? "తాము" : "తాను";
          teFut = teFut.replace(/(తారు|తుంది)$/, suffix);
        } else if (person === "2nd") {
          teFut = teFut.replace(/(తారు|తుంది)$/, "తావు");
        }
      }
      morph.push({
        stem: normalized,
        pos: "verb",
        dhatu: fm?.dhatu,
        lakara: "Lrt",
        person,
        enMeaning: fm?.en,
        teMeaning: teFut,
        confidence: fm ? 0.85 : 0.72,
        rule: fm ? "tinganta_lrt_dhatu" : "tinganta_lrt",
      });
    } else if (normalized.length >= 4 && (normalized.endsWith("यते") || normalized.endsWith("यन्ते"))) {
      const PASSIVE_STEMS: Array<{ stem: string; dhatu: string; en: string; te: string }> = [
        { stem: "श्रूय", dhatu: "श्रु", en: "is heard", te: "వినబడుతోంది" },
        { stem: "दृश्य", dhatu: "दृश्", en: "is seen", te: "కనిపిస్తోంది" },
        { stem: "क्रिय", dhatu: "कृ", en: "is performed", te: "చేయబడుతోంది" },
        { stem: "उच्य", dhatu: "वच्", en: "is spoken", te: "చెప్పబడుతోంది" },
        { stem: "ज्ञाय", dhatu: "ज्ञा", en: "is known", te: "తెలుపబడుతోంది" },
        { stem: "लभ्य", dhatu: "लभ्", en: "is obtained", te: "పొందబడుతోంది" },
        { stem: "हन्य", dhatu: "हन्", en: "is slain", te: "వధించబడుతోంది" },
        { stem: "गम्य", dhatu: "गम्", en: "is reached", te: "చేరబడుతోంది" },
      ];
      const pm = PASSIVE_STEMS.find((p) => normalized.includes(p.stem));
      morph.push({
        stem: normalized,
        pos: "verb",
        dhatu: pm?.dhatu,
        lakara: "Lat_Passive",
        person: "3rd",
        enMeaning: pm?.en,
        teMeaning: pm?.te,
        confidence: pm ? 0.84 : 0.72,
        rule: pm ? "karmani_passive_dhatu" : "karmani_passive",
      });
    } else if (normalized.length >= 4 && normalized.endsWith("त्वा")) {
      const m = matchVerbStem(normalized, true);
      const gerundEn = m ? (m.en.startsWith("having ") ? m.en : `having ${m.en}`) : undefined;
      morph.push({ stem: normalized, pos: "participle", dhatu: m?.dhatu, enMeaning: gerundEn, teMeaning: m?.te, confidence: m ? 0.8 : 0.72, rule: m ? "ktva_dhatu" : "gerund_suffix" });
    } else if (normalized.length >= 5 && (normalized.endsWith("मानः") || normalized.endsWith("माना") || normalized.endsWith("मानम्"))) {
      const m = matchVerbStem(normalized, false);
      morph.push({ stem: normalized, pos: "participle", dhatu: m?.dhatu, enMeaning: m ? `while ${m.en}` : undefined, teMeaning: m?.te, confidence: m ? 0.78 : 0.7, rule: m ? "shanac_dhatu" : "shanac_suffix" });
    } else if (normalized.length >= 6 && (normalized.endsWith("तव्यम्") || normalized.endsWith("तव्यः"))) {
      const m = matchVerbStem(normalized, false);
      morph.push({ stem: normalized, pos: "participle", dhatu: m?.dhatu, enMeaning: m ? `ought to ${m.en}` : undefined, teMeaning: m ? `${m.te} వలెను` : undefined, confidence: m ? 0.78 : 0.7, rule: m ? "krtya_tavya_dhatu" : "krtya_tavya" });
    } else if (normalized.length >= 4 && normalized.endsWith("य") && !normalized.endsWith("स्य") && !normalized.endsWith("ाय") && !normalized.endsWith("आय")) {
      morph.push({ stem: normalized, pos: "participle", confidence: 0.72, rule: "gerund_suffix" });
    } else if (normalized.length >= 6 && (normalized.endsWith("अयति") || normalized.endsWith("अयन्ति") || normalized.endsWith("शयति"))) {
      const CAUS_STEMS: Array<{ stem: string; dhatu: string; en: string; te: string }> = [
        { stem: "दर्शय", dhatu: "दृश्", en: "shows", te: "చూపిస్తున్నారు" },
        { stem: "कारय", dhatu: "कृ", en: "causes to perform", te: "చేయిస్తున్నారు" },
        { stem: "गमय", dhatu: "गम्", en: "causes to go", te: "పంపిస్తున్నారు" },
        { stem: "श्रावय", dhatu: "श्रु", en: "causes to hear", te: "వినిపిస్తున్నారు" },
        { stem: "बोधय", dhatu: "बुध्", en: "awakens", te: "బోధిస్తున్నారు" },
      ];
      const cm = CAUS_STEMS.find((c) => normalized.includes(c.stem));
      morph.push({
        stem: normalized,
        pos: "verb",
        dhatu: cm?.dhatu,
        lakara: "Lat_Causative",
        person: "3rd",
        enMeaning: cm?.en,
        teMeaning: cm?.te,
        confidence: cm ? 0.84 : 0.72,
        rule: cm ? "nijanta_causative_dhatu" : "nijanta_causative",
      });
    } else if (normalized.length >= 4 && normalized.endsWith("अयन्")) {
      morph.push({ stem: normalized, pos: "participle", vibhakti: 1, number: "singular", confidence: 0.76, rule: "shatr_causative_participle" });
    } else if (
      normalized.length >= 4 &&
      (normalized.endsWith("उषसि") || normalized.endsWith("ुषसि") || normalized.endsWith("मनसि") || normalized.endsWith("तमसि") || normalized.endsWith("तपसि") || normalized.endsWith("सरसि") || normalized.endsWith("उरसि") || normalized.endsWith("शिरसि") || normalized.endsWith("वपुषि") || normalized.endsWith("धनुषि"))
    ) {
      const stem = normalized.slice(0, -1);
      morph.push({ stem, pos: "noun", vibhakti: 7, karaka: "adhikarana", number: "singular", confidence: 0.78, rule: "subanta_saptami_as_stem" });
    } else if (normalized.length >= 5 && (normalized.endsWith("सन्ते") || normalized.endsWith("अन्ते") || normalized.endsWith("कान्ते"))) {
      const stem = normalized.slice(0, -1);
      morph.push({ stem, pos: "noun", vibhakti: 7, karaka: "adhikarana", number: "singular", confidence: 0.76, rule: "subanta_saptami_anta" });
    } else if (normalized.length >= 4 && (normalized.endsWith("ति") || normalized.endsWith("न्ति") || (normalized.endsWith("ते") && !normalized.endsWith("िते")) || (normalized.endsWith("न्ते") && !normalized.endsWith("सन्ते") && !normalized.endsWith("अन्ते") && !normalized.endsWith("कान्ते")) || normalized.endsWith("आमि") || normalized.endsWith("ामि") || normalized.endsWith("सि"))) {
      const m = matchVerbStem(normalized, false);
      const person = normalized.endsWith("आमि") || normalized.endsWith("ामि") ? "1st" : normalized.endsWith("सि") ? "2nd" : "3rd";
      morph.push({ stem: normalized, pos: "verb", dhatu: m?.dhatu, lakara: "Lat", person, enMeaning: m?.en, teMeaning: m?.te, confidence: 0.78, rule: m ? "tinganta_lat_dhatu" : "tinganta_lat" });
    } else if (normalized.length >= 4 && (normalized.endsWith("तु") || normalized.endsWith("न्तु") || normalized.endsWith("ताम्") || normalized.endsWith("न्ताम्"))) {
      const m = matchVerbStem(normalized, false);
      morph.push({ stem: normalized, pos: "verb", dhatu: m?.dhatu, lakara: "Lot", person: "3rd", enMeaning: m?.en, teMeaning: m?.te, confidence: 0.78, rule: m ? "tinganta_lot_dhatu" : "tinganta_lot" });
    } else if (normalized.length >= 4 && (normalized.endsWith("ेत्") || normalized.endsWith("ेयुः") || normalized.endsWith("एत्"))) {
      const m = matchVerbStem(normalized, false);
      if (m) {
        morph.push({ stem: normalized, pos: "verb", dhatu: m.dhatu, lakara: "Vidhilin", person: "3rd", enMeaning: `may ${m.en}`, teMeaning: m.te, confidence: 0.8, rule: "tinganta_vidhilin_dhatu" });
      }
    } else if (normalized.length >= 4 && normalized.startsWith("अ") && (normalized.endsWith("त्") || normalized.endsWith("न्") || normalized.endsWith("त") || normalized.endsWith("न्त"))) {
      const m = matchVerbStem(normalized, true);
      if (m) {
        morph.push({ stem: normalized, pos: "verb", dhatu: m.dhatu, lakara: "Lan", person: "3rd", enMeaning: m.en, teMeaning: m.te, confidence: 0.8, rule: "tinganta_lan_dhatu" });
      }
    } else if (normalized.endsWith("ेन") || normalized.endsWith("ेण")) {
      const stem = normalized.slice(0, -2);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 3, karaka: "karana", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 3) : undefined, confidence: 0.78, rule: "subanta_tritiya_sg" });
    } else if (normalized.length >= 6 && normalized.endsWith("यन्")) {
      const rootStem = normalized.slice(0, -2);
      morph.push({ stem: rootStem, pos: "participle", confidence: 0.76, rule: "shatr_causative_participle" });
    } else if (normalized.length >= 5 && (normalized.endsWith("ेयम्") || normalized.endsWith("एयम्"))) {
      morph.push({ stem: normalized.slice(0, -4), pos: "verb", lakara: "Vidhilin", person: "1st", confidence: 0.78, rule: "tinganta_vidhilin_1st" });
    } else if (normalized.length >= 6 && (normalized.endsWith("यताम्") || normalized.endsWith("न्ताम्"))) {
      morph.push({ stem: normalized.slice(0, -4), pos: "verb", lakara: "Lot_Passive", person: "3rd", confidence: 0.78, rule: "tinganta_lot_passive" });
    } else if (normalized.endsWith("ैः")) {
      const stem = normalized.slice(0, -2);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 3, karaka: "karana", number: "plural", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 3) : undefined, confidence: 0.78, rule: "subanta_tritiya_pl" });
    } else if (normalized.length >= 5 && (normalized.endsWith("आयाः") || normalized.endsWith("ायाः") || normalized.endsWith("आया") || normalized.endsWith("ाया"))) {
      const stripLen = normalized.endsWith("ः") ? 4 : 3;
      const stem = normalized.slice(0, -stripLen) + "ा";
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || dynLex.get(stem);
      morph.push({ stem, pos: "noun", vibhakti: 6, gender: "feminine", karaka: "sambandha", number: "singular", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 6) : undefined, confidence: 0.8, rule: "subanta_shashthi_fem" });
    } else if (normalized.endsWith("स्य")) {
      const stem = normalized.slice(0, -3);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 6, karaka: "sambandha", number: "singular", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 6) : undefined, confidence: 0.8, rule: "subanta_shashthi" });
    } else if (
      normalized.endsWith("ेषु") ||
      normalized.endsWith("ासु") ||
      normalized.endsWith("िषु") ||
      normalized.endsWith("ुषु") ||
      normalized.endsWith("एषु") ||
      normalized.endsWith("आसु") ||
      normalized.endsWith("इषु") ||
      normalized.endsWith("उषु")
    ) {
      const stem = normalized.slice(0, -3);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 7, karaka: "adhikarana", number: "plural", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 7) : undefined, confidence: 0.8, rule: "subanta_saptami" });
    } else if (normalized.length >= 5 && (normalized.endsWith("आभ्याम्") || normalized.endsWith("ाभ्याम्"))) {
      const stem = normalized.slice(0, -6);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 3, karaka: "karana", number: "dual", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 3) : undefined, confidence: 0.78, rule: "subanta_dual_abhyam" });
    } else if (normalized.endsWith("ीम्") || normalized.endsWith("ाम्") || normalized.endsWith("ीं") || normalized.endsWith("ां")) {
      const stripLen = normalized.endsWith("म्") ? 2 : 1;
      const stem = normalized.slice(0, -stripLen);
      const mascStem = stem.endsWith("ा") ? stem.slice(0, -1) : stem;
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[mascStem]?.teMeaning || dynLex.get(stem) || dynLex.get(mascStem);
      morph.push({ stem, pos: "noun", vibhakti: 2, gender: "feminine", number: "singular", karaka: "karma", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 2) : undefined, confidence: 0.76, rule: "subanta_dvitiya_fem" });
    } else if (normalized.length >= 5 && (normalized.endsWith("पतये") || normalized.endsWith("तये"))) {
      const stem = normalized.slice(0, -3) + "ि";
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || dynLex.get(stem);
      morph.push({ stem, pos: "noun", vibhakti: 4, karaka: "sampradana", number: "singular", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 4) : undefined, confidence: 0.78, rule: "subanta_chaturthi_i_stem" });
    } else if (normalized.endsWith("ाय") || normalized.endsWith("आय")) {
      const stem = normalized.slice(0, -2);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 4, karaka: "sampradana", number: "singular", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 4) : undefined, confidence: 0.76, rule: "subanta_chaturthi" });
    } else if (normalized.endsWith("ात्") || normalized.endsWith("आत्")) {
      const stem = normalized.slice(0, -3);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 5, karaka: "apadana", number: "singular", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 5) : undefined, confidence: 0.78, rule: "subanta_panchami" });
    } else if (normalized.endsWith("एभ्यः") || normalized.endsWith("ेभ्यः")) {
      const stem = normalized.slice(0, -5);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 4, karaka: "sampradana", number: "plural", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 4) : undefined, confidence: 0.78, rule: "subanta_chaturthi_plural" });
    } else if (normalized.endsWith("आनाम्") || normalized.endsWith("ानाम्")) {
      const stem = normalized.slice(0, -5);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 6, karaka: "sambandha", number: "plural", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 6) : undefined, confidence: 0.78, rule: "subanta_shashthi_plural" });
    } else if (normalized.length >= 5 && (normalized.endsWith("आनि") || normalized.endsWith("ानि"))) {
      const stem = normalized.slice(0, -3);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 1, gender: "neuter", number: "plural", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 1) : undefined, confidence: 0.75, rule: "subanta_neuter_plural" });
    } else if (normalized.endsWith("आः") || normalized.endsWith("ाः")) {
      const stem = normalized.slice(0, -2);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 1) : undefined, confidence: 0.74, rule: "subanta_prathama_plural" });
    } else if (normalized.endsWith("ए") || normalized.endsWith("े")) {
      const stem = normalized.slice(0, -1);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 7, karaka: "adhikarana", number: "singular", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 7) : undefined, confidence: 0.74, rule: "subanta_saptami_sg" });
    } else if (normalized.length >= 3 && (normalized.endsWith("औ") || normalized.endsWith("ौ"))) {
      const stem = normalized.slice(0, -1);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 1, karaka: "karta", number: "dual", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 1) : undefined, confidence: 0.76, rule: "subanta_dual_au" });
    } else if (normalized.length >= 4 && (normalized.endsWith("आन्") || normalized.endsWith("ान्"))) {
      const stem = normalized.slice(0, -3);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 2, karaka: "karma", number: "plural", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 2) : undefined, confidence: 0.75, rule: "subanta_dvitiya_pl" });
    } else if (normalized.length >= 5 && (normalized.endsWith("तुम्") || normalized.endsWith("तुं"))) {
      const stem = normalized.slice(0, normalized.endsWith("तुम्") ? -4 : -3);
      morph.push({ stem, pos: "participle", dhatu: stem, confidence: 0.78, rule: "tumun_infinitive" });
    } else if (normalized.endsWith("म्") || normalized.endsWith("ं")) {
      const stripLen = normalized.endsWith("म्") ? 2 : 1;
      const stem = normalized.slice(0, -stripLen);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 2) : undefined, confidence: 0.7, rule: "subanta_dvitiya" });
    } else if (normalized.length >= 4 && normalized.endsWith("भिः")) {
      const stem = normalized.endsWith("द्भिः") ? normalized.slice(0, -4) + "त्" : normalized.slice(0, -3);
      const stemTe =
        TELUGU_EPIC_LEXICON[stem]?.teMeaning ||
        TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning ||
        dynLex.get(stem) ||
        dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 3, karaka: "karana", number: "plural", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 3) : undefined, confidence: 0.78, rule: "subanta_tritiya_plural_bhih" });
    } else if (normalized.length >= 5 && (normalized.endsWith("ग्मुः") || normalized.endsWith("भूवुः") || normalized.endsWith("ददुः") || normalized.endsWith("चक्रुः") || normalized.endsWith("ऊचुः") || normalized.endsWith("ददृशुः") || normalized.endsWith("आपुः") || normalized.endsWith("तस्थुः"))) {
      const litVerb =
        normalized.endsWith("ग्मुः") ? { dhatu: "गम्", te: "వెళ్ళారు", en: "went" } :
        normalized.endsWith("भूवुः") ? { dhatu: "भू", te: "అయ్యారు", en: "became" } :
        normalized.endsWith("ददुः") ? { dhatu: "दा", te: "ఇచ్చారు", en: "gave" } :
        normalized.endsWith("चक्रुः") ? { dhatu: "कृ", te: "చేశారు", en: "did" } :
        normalized.endsWith("ऊचुः") ? { dhatu: "वच्", te: "పలికారు", en: "spoke" } :
        normalized.endsWith("ददृशुः") ? { dhatu: "दृश्", te: "చూశారు", en: "saw" } :
        normalized.endsWith("आपुः") ? { dhatu: "आप्", te: "పొందారు", en: "attained" } :
        { dhatu: "स्था", te: "నిలబడ్డారు", en: "stood" };
      morph.push({
        stem: normalized,
        pos: "verb",
        dhatu: litVerb.dhatu,
        lakara: "Lit",
        person: "3rd",
        number: "plural",
        enMeaning: litVerb.en,
        teMeaning: litVerb.te,
        confidence: 0.82,
        rule: "tinganta_lit_3pl_uh",
      });
    } else if (normalized.endsWith("ः")) {
      const upasargas = ["अभि", "प्र", "उप", "नि", "वि", "सम्", "अनु", "अव", "परि", "आ"];
      let matchedUpasargaParticiple = false;
      for (const upa of upasargas) {
        if (normalized.startsWith(upa) && normalized.length > upa.length + 2) {
          const baseForm = normalized.slice(upa.length);
          const baseEntry = TELUGU_EPIC_LEXICON[baseForm];
          if (baseEntry && baseEntry.pos === "participle") {
            morph.push({
              stem: `${upa}+${baseEntry.stem}`,
              pos: "participle",
              dhatu: baseEntry.dhatu,
              vibhakti: baseEntry.vibhakti ?? 1,
              number: baseEntry.number ?? "singular",
              teMeaning: baseEntry.teMeaning,
              confidence: 0.78,
              rule: "upasarga_participle_composition",
            });
            matchedUpasargaParticiple = true;
            break;
          }
        }
      }
      if (!matchedUpasargaParticiple) {
        const stem = normalized.slice(0, -1);
        const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
        morph.push({ stem, pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 1) : undefined, confidence: 0.7, rule: "subanta_prathama" });
      }
    } else if (normalized.length >= 3 && normalized.endsWith("ैर्")) {
      const stem = normalized.slice(0, -3);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 3, karaka: "karana", number: "plural", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 3) : undefined, confidence: 0.78, rule: "subanta_tritiya_pl_r" });
    } else if (normalized.length >= 4 && normalized.endsWith("भिर्")) {
      const stem = normalized.endsWith("द्भिर्") ? normalized.slice(0, -5) + "त्" : normalized.slice(0, -4);
      const stemTe = TELUGU_EPIC_LEXICON[stem]?.teMeaning || TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || dynLex.get(stem) || dynLex.get(stem + "ः");
      morph.push({ stem, pos: "noun", vibhakti: 3, karaka: "karana", number: "plural", teMeaning: stemTe ? inflectTeluguByVibhakti(stemTe, 3) : undefined, confidence: 0.78, rule: "subanta_tritiya_plural_bhih_r" });
    } else if (normalized.length >= 3 && normalized.endsWith("ो")) {
      const stem = normalized.slice(0, -1);
      const stemTe = TELUGU_EPIC_LEXICON[stem + "ः"]?.teMeaning || TELUGU_EPIC_LEXICON[stem]?.teMeaning || dynLex.get(stem + "ः") || dynLex.get(stem);
      if (stemTe) {
        morph.push({ stem, pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", teMeaning: inflectTeluguByVibhakti(stemTe, 1), confidence: 0.74, rule: "sandhi_visarga_o" });
      }
    }
  }

  // 3a. Mission 12 & 13 general Subanta/Tinganta/Kridanta morphology inference (attested/inferred only)
  if (morph.length === 0) {
    const inferred = inferSubantaFromStem(normalized);
    if (inferred) {
      morph.push({
        stem: inferred.stem,
        pos: inferred.pos,
        vibhakti: inferred.vibhakti,
        karaka: inferred.karaka,
        number: inferred.number,
        enMeaning: inferred.enMeaning,
        teMeaning: inferred.teMeaning,
        confidence: inferred.confidence,
        rule: "grammatical_inference_knowledge",
      });
    }
  }
  if ((morph.length === 0 || (morph[0]?.pos === "verb" && !morph[0]?.dhatu)) && !TELUGU_EPIC_LEXICON[normalized] && !VERIFIED_SANSKRIT_KNOWLEDGE[normalized]) {
    const gen = analyzeGeneralSanskritMorphology(normalized);
    const groundedCands = [gen.primary, ...gen.alternatives].filter(
      (c): c is NonNullable<typeof c> => Boolean(c && c.provenance !== "unverified_hypothesis")
    );
    for (const c of groundedCands) {
      morph.push({
        stem: c.lemma,
        pos: c.pos,
        vibhakti: c.vibhakti,
        karaka: c.karaka === "sambodhana" ? undefined : c.karaka,
        number: c.vachana,
        gender: c.linga,
        person: c.purusha,
        lakara: c.lakara,
        dhatu: c.dhatu,
        enMeaning: c.contextualMeaningsEn[0],
        teMeaning: c.contextualMeaningsTe[0],
        confidence: Math.max(c.confidence, 0.9),
        rule: c.provenance === "corpus_attested" ? "general_morph_attested" : "general_morph_inferred",
      });
    }
  }

  // 3b. Phase 26/27: Learned statistical Sanskrit suffix model (when rule-based morphology left morph empty)
  if (morph.length === 0) {
    const learned = predictGrammarFromLearnedModel(normalized);
    if (learned) {
      const hasValidVerbEnding =
        /(?:ति|न्ति|सि|थ|मि|मः|ते|न्ते|ताम्|न्तु|आवः|आवो|त|त्|न्)$/.test(normalized) &&
        !/(?:इताम्|आनाम्|आनां|अन|उद्यान)$/.test(normalized);
      const safePos = learned.pos === "verb" && !hasValidVerbEnding ? "noun" : learned.pos;
      const stem2 = normalized.length >= 5 ? normalized.slice(0, -2) : "";
      const stem3 = normalized.length >= 6 ? normalized.slice(0, -3) : "";
      const validS3 = stem3.length >= 3 && !INTERROGATIVE_SET.has(stem3) ? stem3 : "";
      const validS2 = stem2.length >= 3 && !INTERROGATIVE_SET.has(stem2) ? stem2 : "";
      const stemTe =
        (validS3 ? TELUGU_EPIC_LEXICON[validS3]?.teMeaning || TELUGU_EPIC_LEXICON[validS3 + "ः"]?.teMeaning || dynLex.get(validS3) : undefined) ||
        (validS2 ? TELUGU_EPIC_LEXICON[validS2]?.teMeaning || TELUGU_EPIC_LEXICON[validS2 + "ः"]?.teMeaning || dynLex.get(validS2) : undefined);
      const inflectedTe =
        stemTe && learned.vibhakti ? inflectTeluguByVibhakti(stemTe, learned.vibhakti) : stemTe;
      morph.push({
        stem: stemTe ? (validS3 && (TELUGU_EPIC_LEXICON[validS3] || dynLex.get(validS3)) ? validS3 : validS2 || normalized) : normalized,
        pos: safePos,
        vibhakti: learned.vibhakti,
        lakara: safePos === "verb" ? learned.lakara : undefined,
        teMeaning: inflectedTe,
        confidence: Number((learned.confidence * (inflectedTe ? 0.82 : 0.72)).toFixed(3)),
        rule: inflectedTe ? "learned_sanskrit_model_stem" : "learned_sanskrit_model_grammar",
      });
    }
  }

  // Sort candidate lattice deterministically by grammatical specificity & confidence
  if (morph.length > 1) {
    morph.sort((a, b) => {
      const scoreA = a.confidence + (a.dhatu ? 0.05 : 0) + (a.vibhakti ? 0.03 : 0);
      const scoreB = b.confidence + (b.dhatu ? 0.05 : 0) + (b.vibhakti ? 0.03 : 0);
      return scoreB - scoreA;
    });
  }
  const bestMorph = morph[0] || null;
  let teMeaning = bestMorph?.teMeaning || samasa.teMeaning || null;
  let enMeaning = resolveEnglishTokenMeaning(normalized, bestMorph) || samasa.enMeaning || null;

  // 4. Trained IBM Model 1 statistical lexical alignment fallback (high probability only)
  if (!enMeaning) {
    const ibmEn = lookupIBM1Alignment(normalized, "en");
    if (ibmEn) {
      enMeaning = ibmEn.word;
      morph.push({ stem: normalized, pos: "noun", enMeaning: ibmEn.word, confidence: ibmEn.prob, rule: "ibm1_learned_alignment" });
    }
  }
  if (!teMeaning) {
    const ibmTe = lookupIBM1Alignment(normalized, "te");
    if (ibmTe) {
      teMeaning = ibmTe.word;
      morph.push({ stem: normalized, pos: "noun", teMeaning: ibmTe.word, confidence: ibmTe.prob, rule: "ibm1_learned_alignment" });
    }
  }

  const isKnown = Boolean(teMeaning || enMeaning);
  let evidenceLevel: LexicalEvidenceLevel = "UNRESOLVED";
  if (isKnown) {
    if (
      bestMorph?.rule === "telugu_epic_lexicon" ||
      bestMorph?.rule === "verified_sanskrit_knowledge" ||
      bestMorph?.rule === "dynamic_local_telugu_lexicon" ||
      (bestMorph && bestMorph.confidence >= 0.85 && bestMorph.rule !== "ibm1_learned_alignment")
    ) {
      evidenceLevel = "VERIFIED_LOCAL";
    } else if (bestMorph && bestMorph.confidence >= 0.7 && bestMorph.rule !== "ibm1_learned_alignment") {
      evidenceLevel = "STRONG_CORPUS_INFERENCE";
    } else {
      evidenceLevel = "WEAK_INFERENCE";
    }
  }

  const latticeScore =
    isKnown && bestMorph
      ? Number((bestMorph.confidence + (bestMorph.dhatu ? 0.05 : 0) + (bestMorph.vibhakti ? 0.03 : 0)).toFixed(3))
      : 0;

  const result: AnalyzedToken = {
    surface,
    normalized,
    sandhi,
    samasa,
    morph,
    bestMorph,
    teMeaning,
    enMeaning,
    evidenceLevel,
    latticeScore,
    isKnown,
    isNegation: NEGATION_SET.has(normalized) || sandhi.parts.some((p) => NEGATION_SET.has(p)),
    isInterrogative: INTERROGATIVE_SET.has(normalized) || sandhi.parts.some((p) => INTERROGATIVE_SET.has(p)),
    isPronoun: bestMorph?.pos === "pronoun",
  };
  morphAnalysisCache.set(cacheKey, result);
  return result;
}
