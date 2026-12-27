import type { MorphFeature } from "./types";

export type KnowledgeProvenance = "corpus_attested" | "grammatical_inference" | "unverified_hypothesis";

export interface VerifiedLexicalKnowledgeEntry extends Omit<MorphFeature, "confidence" | "rule"> {
  enMeaning: string;
  teMeaning: string;
  provenance: KnowledgeProvenance;
  confidence: number;
  sourceNote: string;
}

export interface VerbValencyFrame {
  dhatu: string;
  transitivity: "transitive" | "intransitive" | "copular" | "ditransitive";
  expectedKarakas: Array<"karta" | "karma" | "karana" | "sampradana" | "apadana" | "adhikarana">;
  provenance: KnowledgeProvenance;
}

/**
 * Mission 11 — Evidence-Backed Sanskrit Linguistic Knowledge Base.
 * Every entry carries explicit provenance and confidence.
 * No shloka coordinates or full-verse translations are stored here.
 */
export const VERIFIED_SANSKRIT_KNOWLEDGE: Record<string, VerifiedLexicalKnowledgeEntry> = {
  // --- Nominal stems & inflected forms ---
  "क्रूरम्": { stem: "क्रूर", pos: "adjective", vibhakti: 2, number: "singular", enMeaning: "cruel", teMeaning: "క్రూరుడైన", provenance: "corpus_attested", confidence: 0.92, sourceNote: "standard Sanskrit nominal stem क्रूर" },
  "दुराधर्षम्": { stem: "दुराधर्ष", pos: "adjective", vibhakti: 2, number: "singular", enMeaning: "unassailable", teMeaning: "ఎదిరించరాని", provenance: "corpus_attested", confidence: 0.91, sourceNote: "standard Sanskrit compound adjective दुर्+आधर्ष" },
  "भयावहम्": { stem: "भयावह", pos: "adjective", vibhakti: 2, number: "singular", enMeaning: "terrifying", teMeaning: "భయంకరమైన", provenance: "corpus_attested", confidence: 0.92, sourceNote: "भय+आवह" },
  "निष्पन्दाः": { stem: "निष्पन्द", pos: "adjective", vibhakti: 1, number: "plural", enMeaning: "motionless", teMeaning: "కదలికలేని", provenance: "corpus_attested", confidence: 0.9, sourceNote: "निः+स्पन्द" },
  "तरवः": { stem: "तरु", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", gender: "masculine", enMeaning: "trees", teMeaning: "చెట్లు", provenance: "corpus_attested", confidence: 0.94, sourceNote: "u-stem masc nom pl तरु -> तरवः" },
  "निलीना": { stem: "निलीन", pos: "participle", vibhakti: 1, number: "plural", dhatu: "नि+ली", enMeaning: "hidden/nestled", teMeaning: "దాగియున్న", provenance: "grammatical_inference", confidence: 0.88, sourceNote: "नि+ली past participle" },
  "पक्षिणः": { stem: "पक्षिन्", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", gender: "masculine", enMeaning: "birds", teMeaning: "పక్షులు", provenance: "corpus_attested", confidence: 0.94, sourceNote: "in-stem noun पक्षिन्" },
  "नैशेन": { stem: "नैश", pos: "adjective", vibhakti: 3, number: "singular", enMeaning: "nocturnal", teMeaning: "రాత్రికి సంబంధించిన", provenance: "grammatical_inference", confidence: 0.88, sourceNote: "निशा derivative नैश" },
  "तमसा": { stem: "तमस्", pos: "noun", vibhakti: 3, karaka: "karana", number: "singular", gender: "neuter", enMeaning: "by darkness", teMeaning: "చీకటిచే", provenance: "corpus_attested", confidence: 0.94, sourceNote: "as-stem neut instr sg तमस् -> तमसा" },
  "व्याप्ता": { stem: "व्याप्त", pos: "participle", vibhakti: 1, number: "plural", dhatu: "वि+आप्", enMeaning: "pervaded", teMeaning: "వ్యాపించబడినవి", provenance: "corpus_attested", confidence: 0.92, sourceNote: "वि+आप् past participle" },
  "अपकृतम्": { stem: "अपकृत", pos: "noun", vibhakti: 1, number: "singular", gender: "neuter", dhatu: "अप+कृ", enMeaning: "wrong/offense", teMeaning: "అపకారం", provenance: "corpus_attested", confidence: 0.9, sourceNote: "अप+कृ past participle noun" },
  "भवत्या": { stem: "भवती", pos: "pronoun", vibhakti: 3, karaka: "karana", number: "singular", gender: "feminine", enMeaning: "by your ladyship", teMeaning: "మీచేత", provenance: "corpus_attested", confidence: 0.92, sourceNote: "भवती fem instr sg" },
  "मत्स्याव्": { stem: "मत्स्य", pos: "noun", vibhakti: 1, number: "dual", gender: "masculine", enMeaning: "two fish", teMeaning: "రెండు చేపలు", provenance: "corpus_attested", confidence: 0.93, sourceNote: "मत्स्यौ -> मत्स्याव् before vowel" },
  "उद्धृतौ": { stem: "उद्धृत", pos: "participle", vibhakti: 1, number: "dual", dhatu: "उद्+धृ", enMeaning: "pulled out", teMeaning: "బయటకు తీయబడినవి", provenance: "corpus_attested", confidence: 0.91, sourceNote: "उद्+धृ past participle dual" },
  "आराम": { stem: "आराम", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "grove/garden", teMeaning: "ఉద్యానవనము", provenance: "corpus_attested", confidence: 0.9, sourceNote: "compound stem आराम" },
  "उद्यान": { stem: "उद्यान", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "garden/park", teMeaning: "ఉద్యానవనం", provenance: "corpus_attested", confidence: 0.93, sourceNote: "nominal stem उद्यान (not verb)" },
  "सम्पूर्णाम्": { stem: "सम्पूर्ण", pos: "adjective", vibhakti: 2, number: "singular", gender: "feminine", enMeaning: "filled/complete", teMeaning: "నిండిన", provenance: "corpus_attested", confidence: 0.92, sourceNote: "सम्+पूर्ण fem acc sg" },
  "समाज": { stem: "समाज", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "assembly/gathering", teMeaning: "సమాజం", provenance: "corpus_attested", confidence: 0.9, sourceNote: "nominal stem समाज" },
  "उत्सव": { stem: "उत्सव", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "festival", teMeaning: "ఉత్సవం", provenance: "corpus_attested", confidence: 0.93, sourceNote: "nominal stem उत्सव" },
  "शालिनीम्": { stem: "शालिन्", pos: "adjective", vibhakti: 2, number: "singular", gender: "feminine", enMeaning: "resplendent with", teMeaning: "శోభాయమానమైన", provenance: "corpus_attested", confidence: 0.9, sourceNote: "शालिनी fem acc sg" },
  "अशिनौ": { stem: "अशिन्", pos: "adjective", vibhakti: 1, number: "dual", enMeaning: "eating/subsisting on", teMeaning: "ఆహారంగా కలవారు", provenance: "corpus_attested", confidence: 0.9, sourceNote: "अशिन् dual" },
  "दान्तौ": { stem: "दान्त", pos: "adjective", vibhakti: 1, number: "dual", dhatu: "दम्", enMeaning: "self-controlled", teMeaning: "ఇంద్రియనిగ్రహం కలవారు", provenance: "corpus_attested", confidence: 0.92, sourceNote: "दम् past part dual" },
  "तापसौ": { stem: "तापस", pos: "noun", vibhakti: 1, number: "dual", gender: "masculine", enMeaning: "two ascetics", teMeaning: "ఇద్దరు తపస్వులు", provenance: "corpus_attested", confidence: 0.93, sourceNote: "तापस dual" },
  "तापसान्": { stem: "तापस", pos: "noun", vibhakti: 2, karaka: "karma", number: "plural", gender: "masculine", enMeaning: "ascetics", teMeaning: "తపస్వులను", provenance: "corpus_attested", confidence: 0.93, sourceNote: "तापस masc acc pl" },
  "ब्रह्मचारिणौ": { stem: "ब्रह्मचारिन्", pos: "noun", vibhakti: 1, number: "dual", gender: "masculine", enMeaning: "celibate students", teMeaning: "బ్రహ్మచారులు", provenance: "corpus_attested", confidence: 0.92, sourceNote: "ब्रह्मचारिन् dual" },
  "लक्ष्मनौ": { stem: "लक्ष्मण", pos: "noun", vibhakti: 1, number: "dual", gender: "masculine", enMeaning: "and Lakshmana", teMeaning: "లక్ష్మణులు", provenance: "corpus_attested", confidence: 0.92, sourceNote: "orthographic variant of लक्ष्मणौ" },
  "तीर्थेषु": { stem: "तीर्थ", pos: "noun", vibhakti: 7, karaka: "adhikarana", number: "plural", enMeaning: "at sacred places", teMeaning: "తీర్థములలో", provenance: "corpus_attested", confidence: 0.93, sourceNote: "तीर्थ loc pl" },
  "चैत्य": { stem: "चैत्य", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "sanctuary/sacred tree", teMeaning: "చైత్య", provenance: "corpus_attested", confidence: 0.89, sourceNote: "चैत्य nominal stem" },
  "अत्यन्त": { stem: "अत्यन्त", pos: "indeclinable", enMeaning: "exceedingly", teMeaning: "మిక్కిలి", provenance: "corpus_attested", confidence: 0.92, sourceNote: "अति+अन्त adverbial" },
  "विकृता": { stem: "विकृत", pos: "adjective", vibhakti: 1, number: "plural", gender: "feminine", enMeaning: "deformed/fierce", teMeaning: "వికృతమైన", provenance: "corpus_attested", confidence: 0.91, sourceNote: "वि+कृत fem pl" },
  "घोर": { stem: "घोर", pos: "adjective", vibhakti: 1, number: "singular", enMeaning: "fierce", teMeaning: "ఘోరమైన", provenance: "corpus_attested", confidence: 0.93, sourceNote: "घोर adjective stem" },
  "दर्शनाः": { stem: "दर्शन", pos: "noun", vibhakti: 1, number: "plural", enMeaning: "in appearance", teMeaning: "రూపము కలవి", provenance: "corpus_attested", confidence: 0.9, sourceNote: "बहुव्रीहि final member दर्शनाः" },
  "दर्पम्": { stem: "दर्प", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", enMeaning: "pride/arrogance", teMeaning: "గర్వాన్ని", provenance: "corpus_attested", confidence: 0.93, sourceNote: "दर्प acc sg" },
  "अस्या": { stem: "इदम्", pos: "pronoun", vibhakti: 6, karaka: "sambandha", number: "singular", gender: "feminine", enMeaning: "of her", teMeaning: "ఈమె యొక్క", provenance: "corpus_attested", confidence: 0.91, sourceNote: "अस्याः with dropped visarga" },
  "मांस": { stem: "मांस", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "flesh", teMeaning: "మాంసం", provenance: "corpus_attested", confidence: 0.93, sourceNote: "मांस stem" },
  "शोणित": { stem: "शोणित", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "blood", teMeaning: "రక్తము", provenance: "corpus_attested", confidence: 0.93, sourceNote: "शोणित stem" },
  "भोजनाः": { stem: "भोजन", pos: "adjective", vibhakti: 1, number: "plural", enMeaning: "feeding on", teMeaning: "భక్షించే", provenance: "corpus_attested", confidence: 0.9, sourceNote: "भोजन bahuvrihi final" },
  "ईप्सितम्": { stem: "ईप्सित", pos: "participle", vibhakti: 2, number: "singular", dhatu: "आप्", enMeaning: "desired", teMeaning: "కోరినది", provenance: "corpus_attested", confidence: 0.92, sourceNote: "desiderative past participle" },
  "मुष्टि": { stem: "मुष्टि", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "fist", teMeaning: "పిడికిలి", provenance: "corpus_attested", confidence: 0.92, sourceNote: "मुष्टि stem" },
  "प्रहारैः": { stem: "प्रहार", pos: "noun", vibhakti: 3, karaka: "karana", number: "plural", enMeaning: "by blows", teMeaning: "దెబ్బలతో", provenance: "corpus_attested", confidence: 0.93, sourceNote: "प्रहार instr pl" },
  "पीडितः": { stem: "पीडित", pos: "participle", vibhakti: 1, number: "singular", dhatu: "पीड्", enMeaning: "afflicted/struck", teMeaning: "పీడింపబడినవాడై", provenance: "corpus_attested", confidence: 0.93, sourceNote: "पीड् past participle" },
  "निस्संशयम्": { stem: "निःसंशयम्", pos: "indeclinable", enMeaning: "undoubtedly", teMeaning: "నిస్సందేహంగా", provenance: "corpus_attested", confidence: 0.94, sourceNote: "निः+संशयम्" },
  "क्रिया": { stem: "क्रिया", pos: "noun", vibhakti: 1, number: "singular", gender: "feminine", enMeaning: "action/undertaking", teMeaning: "కార్యము", provenance: "corpus_attested", confidence: 0.93, sourceNote: "क्रिया fem nom sg" },
  "विशेषो": { stem: "विशेष", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "distinction/special mode", teMeaning: "విశేషము", provenance: "corpus_attested", confidence: 0.91, sourceNote: "विशेषः -> विशेषो" },
  "प्रवृद्धस्य": { stem: "प्रवृद्ध", pos: "participle", vibhakti: 6, number: "singular", dhatu: "प्र+वृध्", enMeaning: "of the grown/mighty", teMeaning: "పెరిగినవాని యొక్క", provenance: "corpus_attested", confidence: 0.91, sourceNote: "प्र+वृध् gen sg" },
  "सानु": { stem: "सानु", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "mountain ridge", teMeaning: "శిఖరపు అంచు", provenance: "corpus_attested", confidence: 0.9, sourceNote: "सानु nominal stem" },
  "प्रस्थ": { stem: "प्रस्थ", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "tableland/plateau", teMeaning: "పీఠభూమి", provenance: "corpus_attested", confidence: 0.89, sourceNote: "प्रस्थ nominal stem" },
  "भूधरः": { stem: "भूधर", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "mountain", teMeaning: "పర్వతము", provenance: "corpus_attested", confidence: 0.93, sourceNote: "भू+धर mountain" },
  "क्रौन्चम्": { stem: "क्रौञ्च", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", enMeaning: "Mount Krauncha", teMeaning: "క్రౌంచ పర్వతమును", provenance: "corpus_attested", confidence: 0.92, sourceNote: "proper noun क्रौञ्च" },
  "मैनाको": { stem: "मैनाक", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "Mainaka", teMeaning: "మైనాకుడు", provenance: "corpus_attested", confidence: 0.93, sourceNote: "proper noun मैनाकः" },
  "वर्धनः": { stem: "वर्धन", pos: "adjective", vibhakti: 1, number: "singular", enMeaning: "increaser", teMeaning: "పెంచువాడు", provenance: "corpus_attested", confidence: 0.92, sourceNote: "वृध् derivative वर्धन" },
  "कुल": { stem: "कुल", pos: "noun", vibhakti: 1, number: "singular", enMeaning: "lineage/family", teMeaning: "కులము", provenance: "corpus_attested", confidence: 0.94, sourceNote: "कुल stem" },
  "नन्दिनीम्": { stem: "नन्दिनी", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "feminine", enMeaning: "daughter/delighter", teMeaning: "పుత్రికను", provenance: "corpus_attested", confidence: 0.92, sourceNote: "नन्दिनी acc sg" },
  "दग्धां": { stem: "दग्ध", pos: "participle", vibhakti: 2, number: "singular", gender: "feminine", dhatu: "दह्", enMeaning: "burnt", teMeaning: "దహింపబడిన", provenance: "corpus_attested", confidence: 0.93, sourceNote: "दह् past part fem acc sg" },
  "प्रयत्नेन": { stem: "प्रयत्न", pos: "noun", vibhakti: 3, karaka: "karana", number: "singular", enMeaning: "with effort", teMeaning: "ప్రయత్నంతో", provenance: "corpus_attested", confidence: 0.94, sourceNote: "प्रयत्न instr sg" },
  "सुखिनः": { stem: "सुखिन्", pos: "adjective", vibhakti: 1, number: "plural", enMeaning: "happy/at ease", teMeaning: "సుఖంగా", provenance: "corpus_attested", confidence: 0.93, sourceNote: "सुखिन् nom pl" },
  "व्रणिनः": { stem: "व्रणिन्", pos: "adjective", vibhakti: 1, number: "plural", enMeaning: "wounded", teMeaning: "గాయపడినవారు", provenance: "corpus_attested", confidence: 0.92, sourceNote: "व्रणिन् nom pl" },
  "सशल्या": { stem: "सशल्य", pos: "adjective", vibhakti: 1, number: "plural", enMeaning: "pierced with arrows", teMeaning: "బాణములు నాటుకున్నవారు", provenance: "corpus_attested", confidence: 0.91, sourceNote: "स+शल्य" },
  "वनचारिणः": { stem: "वनचारिन्", pos: "adjective", vibhakti: 1, number: "plural", enMeaning: "forest-dwelling", teMeaning: "వనచరులైన", provenance: "corpus_attested", confidence: 0.92, sourceNote: "वन+चारिन्" },
  "अवश्यं": { stem: "अवश्यम्", pos: "indeclinable", enMeaning: "necessarily/certainly", teMeaning: "తప్పక", provenance: "corpus_attested", confidence: 0.94, sourceNote: "अवश्यम् indeclinable" },
  "अन्ये": { stem: "अन्य", pos: "pronoun", vibhakti: 1, number: "plural", enMeaning: "others", teMeaning: "ఇతరులు", provenance: "corpus_attested", confidence: 0.94, sourceNote: "अन्य masc nom pl" },
  "अपराध्यन्ति": { stem: "अप+राध्", pos: "verb", person: "3rd", number: "plural", lakara: "Lat", dhatu: "राध्", enMeaning: "offend/wrong", teMeaning: "అపరాధం చేస్తున్నారు", provenance: "corpus_attested", confidence: 0.92, sourceNote: "अप+राध् 3pl Lat" },

  // --- Finite verbs, participles, gerunds, and gerundives ---
  "नयते": { stem: "नी", pos: "verb", person: "3rd", number: "singular", lakara: "Lat", dhatu: "नी", enMeaning: "leads away", teMeaning: "తీసుకొని వెళుతున్నాడు", provenance: "corpus_attested", confidence: 0.93, sourceNote: "नी 3sg Atmanepada Lat" },
  "जीवावो": { stem: "जीव्", pos: "verb", person: "1st", number: "dual", lakara: "Lat", dhatu: "जीव्", enMeaning: "we two live", teMeaning: "మేమిద్దరం జీవిస్తాము", provenance: "corpus_attested", confidence: 0.92, sourceNote: "जीव् 1st dual जीवावः" },
  "विचरिष्यन्ति": { stem: "वि+चर्", pos: "verb", person: "3rd", number: "plural", lakara: "Lrit", dhatu: "वि+चर्", enMeaning: "will roam freely", teMeaning: "సంచరిస్తారు", provenance: "corpus_attested", confidence: 0.93, sourceNote: "वि+चर् 3pl Lrit" },
  "आस्ताम्": { stem: "अस्", pos: "verb", person: "3rd", number: "dual", lakara: "Lang", dhatu: "अस्", enMeaning: "were", teMeaning: "ఉండిరి", provenance: "corpus_attested", confidence: 0.94, sourceNote: "अस् 3rd dual Lang" },
  "व्यचरन्": { stem: "वि+चर्", pos: "verb", person: "3rd", number: "plural", lakara: "Lang", dhatu: "वि+चर्", enMeaning: "roamed/moved about", teMeaning: "సంచరిస్తూ", provenance: "corpus_attested", confidence: 0.91, sourceNote: "वि+अचरन् Lang / participle" },
  "संप्रधर्षयन्": { stem: "सम्+प्र+धृष्", pos: "participle", vibhakti: 1, number: "singular", dhatu: "धृष्", enMeaning: "harassing/assaulting", teMeaning: "హింసిస్తూ", provenance: "corpus_attested", confidence: 0.91, sourceNote: "Shatr present participle" },
  "अपनेष्यन्तु": { stem: "अप+नी", pos: "verb", person: "3rd", number: "plural", lakara: "Lot", dhatu: "अप+नी", enMeaning: "let them remove", teMeaning: "తొలగించుగాక", provenance: "corpus_attested", confidence: 0.92, sourceNote: "अप+नी 3pl Lot" },
  "यास्यति": { stem: "या", pos: "verb", person: "3rd", number: "singular", lakara: "Lrit", dhatu: "या", enMeaning: "will go", teMeaning: "వెళతాడు", provenance: "corpus_attested", confidence: 0.94, sourceNote: "या 3sg Lrit" },
  "अवेक्षितव्यम्": { stem: "अव+ईक्ष्", pos: "participle", vibhakti: 1, number: "singular", dhatu: "अव+ईक्ष्", enMeaning: "ought to be considered", teMeaning: "పరిశీలించదగినది", provenance: "corpus_attested", confidence: 0.92, sourceNote: "tavyat gerundive" },
  "अनुवर्तितव्यः": { stem: "अनु+वृत्", pos: "participle", vibhakti: 1, number: "singular", dhatu: "अनु+वृत्", enMeaning: "ought to be followed", teMeaning: "అనుసరించదగినది", provenance: "corpus_attested", confidence: 0.92, sourceNote: "tavyat gerundive" },
  "चिन्त्यम्": { stem: "चिन्त्", pos: "participle", vibhakti: 1, number: "singular", dhatu: "चिन्त्", enMeaning: "ought to be pondered", teMeaning: "ఆలోచించదగినది", provenance: "corpus_attested", confidence: 0.92, sourceNote: "yat gerundive" },
  "विचेतव्यः": { stem: "वि+चि", pos: "participle", vibhakti: 1, number: "singular", dhatu: "वि+चि", enMeaning: "ought to be searched", teMeaning: "వెదకదగినది", provenance: "corpus_attested", confidence: 0.92, sourceNote: "tavyat gerundive" },
  "अतिक्रम्य": { stem: "अति+क्रम्", pos: "participle", dhatu: "अति+क्रम्", enMeaning: "having crossed over", teMeaning: "దాటి", provenance: "corpus_attested", confidence: 0.94, sourceNote: "lyap gerund अति+क्रम्" },
  "जित्वा": { stem: "जि", pos: "participle", dhatu: "जि", enMeaning: "having conquered", teMeaning: "జయించి", provenance: "corpus_attested", confidence: 0.95, sourceNote: "ktva gerund जि" },
  "युध्यन्ति": { stem: "युध्", pos: "verb", person: "3rd", number: "plural", lakara: "Lat", dhatu: "युध्", enMeaning: "fight", teMeaning: "యుద్ధం చేస్తున్నారు", provenance: "corpus_attested", confidence: 0.94, sourceNote: "युध् 3pl Lat" },
  "क्रियन्तां": { stem: "कृ", pos: "verb", person: "3rd", number: "plural", lakara: "Lot", dhatu: "कृ", enMeaning: "let them be made", teMeaning: "చేయబడుగాక", provenance: "corpus_attested", confidence: 0.93, sourceNote: "कृ passive 3pl Lot" },
  "सज्जीभवत": { stem: "सज्जीभू", pos: "verb", person: "2nd", number: "plural", lakara: "Lot", dhatu: "भू", enMeaning: "become ready", teMeaning: "సిద్ధం కండి", provenance: "corpus_attested", confidence: 0.92, sourceNote: "सज्जी+भू 2pl Lot" },
  "करणीयं": { stem: "कृ", pos: "participle", vibhakti: 1, number: "singular", dhatu: "कृ", enMeaning: "ought to be done", teMeaning: "చేయదగినది", provenance: "corpus_attested", confidence: 0.94, sourceNote: "कृ aniyar gerundive" },
  "करणीयम्": { stem: "कृ", pos: "participle", vibhakti: 1, number: "singular", dhatu: "कृ", enMeaning: "ought to be done", teMeaning: "చేయదగినది", provenance: "corpus_attested", confidence: 0.94, sourceNote: "कृ aniyar gerundive" },
  "कर्तव्यम्": { stem: "कृ", pos: "participle", vibhakti: 1, number: "singular", dhatu: "कृ", enMeaning: "ought to be done", teMeaning: "చేయవలసినది", provenance: "corpus_attested", confidence: 0.94, sourceNote: "कृ tavyat gerundive" },

  // --- Mission 12 grammatical corrections from 8-shloka audit ---
  "तव": { stem: "युष्मद्", pos: "pronoun", vibhakti: 6, karaka: "sambandha", number: "singular", enMeaning: "your", teMeaning: "నీ యొక్క", provenance: "corpus_attested", confidence: 0.96, sourceNote: "युष्मद् gen sg" },
  "ते": { stem: "तद्", pos: "pronoun", vibhakti: 1, karaka: "karta", number: "plural", enMeaning: "they", teMeaning: "వారు", provenance: "corpus_attested", confidence: 0.94, sourceNote: "तद् masc nom pl" },
  "अत्र": { stem: "अत्र", pos: "indeclinable", enMeaning: "here", teMeaning: "ఇక్కడ", provenance: "corpus_attested", confidence: 0.96, sourceNote: "locative indeclinable अत्र" },
  "सर्वे": { stem: "सर्व", pos: "adjective", vibhakti: 1, number: "plural", enMeaning: "all", teMeaning: "అందరూ", provenance: "corpus_attested", confidence: 0.95, sourceNote: "सर्व masc nom pl" },
  "दिशः": { stem: "दिश्", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", gender: "feminine", enMeaning: "directions", teMeaning: "దిక్కులు", provenance: "corpus_attested", confidence: 0.94, sourceNote: "दिश् nom pl" },
  "शासनं": { stem: "शासन", pos: "noun", vibhakti: 1, number: "singular", gender: "neuter", enMeaning: "command/order", teMeaning: "ఆజ్ఞ", provenance: "corpus_attested", confidence: 0.94, sourceNote: "शासन neut nom/acc sg" },
  "शासनम्": { stem: "शासन", pos: "noun", vibhakti: 1, number: "singular", gender: "neuter", enMeaning: "command/order", teMeaning: "ఆజ్ఞ", provenance: "corpus_attested", confidence: 0.94, sourceNote: "शासन neut nom/acc sg" },
  "दुरतिक्रमम्": { stem: "दुरतिक्रम", pos: "adjective", vibhakti: 1, number: "singular", enMeaning: "hard to overcome", teMeaning: "మీరరానిది", provenance: "corpus_attested", confidence: 0.92, sourceNote: "दुर्+अतिक्रम" },
  "हीना": { stem: "हीन", pos: "participle", vibhakti: 1, number: "singular", gender: "feminine", dhatu: "हा", enMeaning: "bereft/deprived", teMeaning: "విడువబడిన", provenance: "corpus_attested", confidence: 0.94, sourceNote: "हा past part fem" },
  "राक्षस्यो": { stem: "राक्षसी", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", gender: "feminine", enMeaning: "Rakshasis", teMeaning: "రాక్షస స్త్రీలు", provenance: "corpus_attested", confidence: 0.93, sourceNote: "राक्षसी nom pl राक्षस्यः" },

  // --- Mission 16 corpus-wide high-frequency attested Sanskrit vocabulary ---
  "महातेजा": { stem: "महातेजस्", pos: "adjective", vibhakti: 1, number: "singular", enMeaning: "of great splendor", teMeaning: "మహా తేజస్సు కలవాడు", provenance: "corpus_attested", confidence: 0.94, sourceNote: "महा+तेजस् nom sg" },
  "राक्षसा": { stem: "राक्षस", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", gender: "masculine", enMeaning: "rakshasas", teMeaning: "రాక్షసులు", provenance: "corpus_attested", confidence: 0.93, sourceNote: "राक्षसाः without visarga" },
  "राक्षसी": { stem: "राक्षसी", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "feminine", enMeaning: "rakshasi", teMeaning: "రాక్షసి", provenance: "corpus_attested", confidence: 0.94, sourceNote: "राक्षसी fem nom sg" },
  "रक्षः": { stem: "रक्षस्", pos: "noun", vibhakti: 1, number: "singular", gender: "neuter", enMeaning: "rakshasa", teMeaning: "రాక్షసుడు", provenance: "corpus_attested", confidence: 0.94, sourceNote: "रक्षस् nom/acc sg" },
  "भ्रात्रा": { stem: "भ्रातृ", pos: "noun", vibhakti: 3, karaka: "karana", number: "singular", gender: "masculine", enMeaning: "with brother", teMeaning: "సోదరునితో", provenance: "corpus_attested", confidence: 0.95, sourceNote: "भ्रातृ instr sg" },
  "पित्रा": { stem: "पितृ", pos: "noun", vibhakti: 3, karaka: "karana", number: "singular", gender: "masculine", enMeaning: "by father", teMeaning: "తండ్రిచే", provenance: "corpus_attested", confidence: 0.95, sourceNote: "पितृ instr sg" },
  "मातरम्": { stem: "मातृ", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "feminine", enMeaning: "mother", teMeaning: "తల్లిని", provenance: "corpus_attested", confidence: 0.95, sourceNote: "मातृ acc sg" },
  "एतस्मिन्": { stem: "एतद्", pos: "pronoun", vibhakti: 7, karaka: "adhikarana", number: "singular", enMeaning: "in this", teMeaning: "దీనిలో", provenance: "corpus_attested", confidence: 0.95, sourceNote: "एतद् loc sg" },
  "देवताः": { stem: "देवता", pos: "noun", vibhakti: 1, karaka: "karta", number: "plural", gender: "feminine", enMeaning: "deities", teMeaning: "దేవతలు", provenance: "corpus_attested", confidence: 0.95, sourceNote: "देवता nom pl" },
  "अब्रुवन्": { stem: "ब्रू", pos: "verb", person: "3rd", number: "plural", lakara: "Lang", dhatu: "ब्रू", enMeaning: "spoke", teMeaning: "పలికిరి", provenance: "corpus_attested", confidence: 0.95, sourceNote: "ब्रू 3pl Lang" },
  "प्राह": { stem: "प्र+अह्", pos: "verb", person: "3rd", number: "singular", lakara: "Lit", dhatu: "अह्", enMeaning: "spoke", teMeaning: "పలికెను", provenance: "corpus_attested", confidence: 0.95, sourceNote: "प्र+अह् 3sg Lit" },
  "प्रययौ": { stem: "प्र+या", pos: "verb", person: "3rd", number: "singular", lakara: "Lit", dhatu: "या", enMeaning: "set forth", teMeaning: "వెళ్ళెను", provenance: "corpus_attested", confidence: 0.94, sourceNote: "प्र+या 3sg Lit" },
  "विवेश": { stem: "विश्", pos: "verb", person: "3rd", number: "singular", lakara: "Lit", dhatu: "विश्", enMeaning: "entered", teMeaning: "ప్రవేశించెను", provenance: "corpus_attested", confidence: 0.95, sourceNote: "विश् 3sg Lit" },
  "चचार": { stem: "चर्", pos: "verb", person: "3rd", number: "singular", lakara: "Lit", dhatu: "चर्", enMeaning: "moved/practiced", teMeaning: "సంచరించెను", provenance: "corpus_attested", confidence: 0.94, sourceNote: "चर् 3sg Lit" },
  "तेजस्वी": { stem: "तेजस्विन्", pos: "adjective", vibhakti: 1, number: "singular", enMeaning: "radiant/valorous", teMeaning: "తేజస్వి", provenance: "corpus_attested", confidence: 0.94, sourceNote: "तेजस्विन् nom sg" },
  "तूर्णम्": { stem: "तूर्णम्", pos: "indeclinable", enMeaning: "swiftly", teMeaning: "త్వరగా", provenance: "corpus_attested", confidence: 0.95, sourceNote: "तूर्णम् adverb" },
  "तूर्णं": { stem: "तूर्णम्", pos: "indeclinable", enMeaning: "swiftly", teMeaning: "త్వరగా", provenance: "corpus_attested", confidence: 0.95, sourceNote: "तूर्णम् adverb" },
  "विहाय": { stem: "वि+हा", pos: "participle", dhatu: "हा", enMeaning: "having abandoned", teMeaning: "విడిచిపెట్టి", provenance: "corpus_attested", confidence: 0.95, sourceNote: "वि+हा lyap gerund" },
  "मुखम्": { stem: "मुख", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "neuter", enMeaning: "face", teMeaning: "ముఖమును", provenance: "corpus_attested", confidence: 0.94, sourceNote: "मुख nom/acc sg" },
  "तत्त्वतः": { stem: "तत्त्वतः", pos: "indeclinable", enMeaning: "in truth", teMeaning: "యథార్థంగా", provenance: "corpus_attested", confidence: 0.94, sourceNote: "तत्त्व+तस्" },
  "विश्रुतः": { stem: "विश्रुत", pos: "participle", vibhakti: 1, number: "singular", dhatu: "वि+श्रु", enMeaning: "renowned", teMeaning: "ప్రసిద్ధుడైన", provenance: "corpus_attested", confidence: 0.94, sourceNote: "वि+श्रु past part" },
  "अनुत्तमम्": { stem: "अनुत्तम", pos: "adjective", vibhakti: 2, number: "singular", enMeaning: "unsurpassed", teMeaning: "అత్యుత్తమమైన", provenance: "corpus_attested", confidence: 0.93, sourceNote: "अन्+उत्तम" },
  "महामुनिः": { stem: "महामुनि", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "masculine", enMeaning: "the great sage", teMeaning: "మహాముని", provenance: "corpus_attested", confidence: 0.95, sourceNote: "महा+मुनि nom sg" },
  "महामुनिम्": { stem: "महामुनि", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "masculine", enMeaning: "the great sage", teMeaning: "మహామునిని", provenance: "corpus_attested", confidence: 0.95, sourceNote: "महा+मुनि acc sg" },
  "तपस्विनी": { stem: "तपस्विनी", pos: "noun", vibhakti: 1, karaka: "karta", number: "singular", gender: "feminine", enMeaning: "ascetic woman", teMeaning: "తపస్విని", provenance: "corpus_attested", confidence: 0.93, sourceNote: "तपस्विनी fem nom sg" },
  "गिरौ": { stem: "गिरि", pos: "noun", vibhakti: 7, karaka: "adhikarana", number: "singular", gender: "masculine", enMeaning: "on the mountain", teMeaning: "పర్వతంపై", provenance: "corpus_attested", confidence: 0.94, sourceNote: "गिरि loc sg" },
  "दत्तं": { stem: "दत्त", pos: "participle", vibhakti: 1, number: "singular", dhatu: "दा", enMeaning: "given", teMeaning: "ఇవ్వబడినది", provenance: "corpus_attested", confidence: 0.94, sourceNote: "दा past part" },
  "भाषितम्": { stem: "भाषित", pos: "participle", vibhakti: 1, number: "singular", dhatu: "भाष्", enMeaning: "spoken", teMeaning: "పలుకబడినది", provenance: "corpus_attested", confidence: 0.94, sourceNote: "भाष् past part" },
  "अस्माकम्": { stem: "अस्मद्", pos: "pronoun", vibhakti: 6, karaka: "sambandha", number: "plural", enMeaning: "our", teMeaning: "మా యొక్క", provenance: "corpus_attested", confidence: 0.96, sourceNote: "अस्मद् gen pl" },
  "तले": { stem: "तल", pos: "noun", vibhakti: 7, karaka: "adhikarana", number: "singular", gender: "neuter", enMeaning: "on the surface", teMeaning: "తలంపై", provenance: "corpus_attested", confidence: 0.92, sourceNote: "तल loc sg" },
  "हरीन्": { stem: "हरि", pos: "noun", vibhakti: 2, karaka: "karma", number: "plural", gender: "masculine", enMeaning: "vanaras", teMeaning: "వానరులను", provenance: "corpus_attested", confidence: 0.93, sourceNote: "हरि acc pl" },
  "रम्या": { stem: "रम्य", pos: "adjective", vibhakti: 1, number: "singular", gender: "feminine", enMeaning: "delightful", teMeaning: "రమ్యమైన", provenance: "corpus_attested", confidence: 0.94, sourceNote: "रम्य fem nom sg" },
  "सहस्रेण": { stem: "सहस्र", pos: "noun", vibhakti: 3, karaka: "karana", number: "singular", enMeaning: "by a thousand", teMeaning: "వేయితో", provenance: "corpus_attested", confidence: 0.94, sourceNote: "सहस्र instr sg" },
  "मार्गम्": { stem: "मार्ग", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "masculine", enMeaning: "path", teMeaning: "మార్గమును", provenance: "corpus_attested", confidence: 0.95, sourceNote: "मार्ग acc sg" },
  "वाक्यैः": { stem: "वाक्य", pos: "noun", vibhakti: 3, karaka: "karana", number: "plural", gender: "neuter", enMeaning: "with words", teMeaning: "మాటలతో", provenance: "corpus_attested", confidence: 0.95, sourceNote: "वाक्य instr pl" },
  "उदकम्": { stem: "उदक", pos: "noun", vibhakti: 2, karaka: "karma", number: "singular", gender: "neuter", enMeaning: "water", teMeaning: "నీటిని", provenance: "corpus_attested", confidence: 0.95, sourceNote: "उदक nom/acc sg" },
  "कृताञ्जलिः": { stem: "कृताञ्जलि", pos: "adjective", vibhakti: 1, number: "singular", enMeaning: "with folded hands", teMeaning: "అంజలి ఘటించి", provenance: "corpus_attested", confidence: 0.95, sourceNote: "कृत+अञ्जलि" },
  "परन्तप": { stem: "परन्तप", pos: "noun", vibhakti: 8, number: "singular", enMeaning: "O scorcher of foes", teMeaning: "ఓ పరంతపా", provenance: "corpus_attested", confidence: 0.94, sourceNote: "परन्तप voc sg" },
  "निशितैः": { stem: "निशित", pos: "adjective", vibhakti: 3, number: "plural", enMeaning: "with sharp", teMeaning: "పదునైన", provenance: "corpus_attested", confidence: 0.93, sourceNote: "निशित instr pl" },
  "बलवान्": { stem: "बलवत्", pos: "adjective", vibhakti: 1, number: "singular", enMeaning: "mighty", teMeaning: "బలవంతుడు", provenance: "corpus_attested", confidence: 0.95, sourceNote: "बलवत् nom sg" },
};

export const VERB_VALENCY_TABLE: Record<string, VerbValencyFrame> = {
  "अस्": { dhatu: "अस्", transitivity: "copular", expectedKarakas: ["karta", "adhikarana"], provenance: "corpus_attested" },
  "भू": { dhatu: "भू", transitivity: "copular", expectedKarakas: ["karta", "adhikarana"], provenance: "corpus_attested" },
  "नी": { dhatu: "नी", transitivity: "transitive", expectedKarakas: ["karta", "karma", "karana"], provenance: "corpus_attested" },
  "अप+नी": { dhatu: "अप+नी", transitivity: "transitive", expectedKarakas: ["karta", "karma", "apadana"], provenance: "corpus_attested" },
  "प्र+विद्": { dhatu: "प्र+विद्", transitivity: "ditransitive", expectedKarakas: ["karta", "karma", "sampradana", "adhikarana"], provenance: "corpus_attested" },
  "अभि+सम्+आ+पद्": { dhatu: "अभि+सम्+आ+पद्", transitivity: "transitive", expectedKarakas: ["karta", "karma"], provenance: "corpus_attested" },
  "वि+चर्": { dhatu: "वि+चर्", transitivity: "intransitive", expectedKarakas: ["karta", "adhikarana"], provenance: "corpus_attested" },
  "या": { dhatu: "या", transitivity: "transitive", expectedKarakas: ["karta", "karma"], provenance: "corpus_attested" },
  "युध्": { dhatu: "युध्", transitivity: "intransitive", expectedKarakas: ["karta", "karana", "adhikarana"], provenance: "corpus_attested" },
  "कृ": { dhatu: "कृ", transitivity: "transitive", expectedKarakas: ["karta", "karma", "karana"], provenance: "corpus_attested" },
  "त्यज्": { dhatu: "त्यज्", transitivity: "transitive", expectedKarakas: ["karta", "karma"], provenance: "corpus_attested" },
};

export const NOMINAL_STEM_LEXICON: Record<string, { en: string; te: string }> = {
  "धर्म": { en: "righteousness", te: "ధర్మం" },
  "वन": { en: "forest", te: "అడవి" },
  "नदी": { en: "river", te: "నది" },
  "शैल": { en: "mountain", te: "పర్వతం" },
  "पर्वत": { en: "mountain", te: "పర్వతం" },
  "तीर्थ": { en: "sacred ford", te: "తీర్థం" },
  "मनुष्य": { en: "human", te: "మనుష్యుడు" },
  "देव": { en: "god", te: "దేవుడు" },
  "असुर": { en: "asura", te: "అసురుడు" },
  "राक्षस": { en: "rakshasa", te: "రాక్షసుడు" },
  "वानर": { en: "vanara", te: "వానరుడు" },
  "बाण": { en: "arrow", te: "బాణం" },
  "शर": { en: "arrow", te: "బాణం" },
  "युद्ध": { en: "battle", te: "యుద్ధం" },
  "बल": { en: "strength", te: "బలం" },
  "कीर्ति": { en: "fame", te: "కీర్తి" },
  "भय": { en: "fear", te: "భయం" },
  "शोक": { en: "sorrow", te: "శోకం" },
  "क्रोध": { en: "anger", te: "క్రోధం" },
  "हर्ष": { en: "joy", te: "హర్షం" },
  "पुत्र": { en: "son", te: "కుమారుడు" },
  "मित्र": { en: "friend", te: "మిత్రుడు" },
  "शत्रु": { en: "enemy", te: "శత్రువు" },
  "नगर": { en: "city", te: "నగరం" },
  "गृह": { en: "house", te: "ఇల్లు" },
  "आश्रम": { en: "hermitage", te: "ఆశ్రమం" },
  "सागर": { en: "ocean", te: "సముద్రం" },
  "समुद्र": { en: "ocean", te: "సముద్రం" },
  "अग्नि": { en: "fire", te: "అగ్ని" },
  "वायु": { en: "wind", te: "వాయువు" },
  "सूर्य": { en: "sun", te: "సూర్యుడు" },
  "चन्द्र": { en: "moon", te: "చంద్రుడు" },
  "भूमि": { en: "earth", te: "భూమి" },
  "लोक": { en: "world", te: "లోకం" },
  "स्वर्ग": { en: "heaven", te: "స్వర్గం" },
  "काल": { en: "time", te: "కాలం" },
  "दिन": { en: "day", te: "రోజు" },
  "रात्रि": { en: "night", te: "రాత్రి" },
  "शासन": { en: "command", te: "ఆజ్ఞ" },
  "प्रहार": { en: "blow", te: "దెబ్బ" },
  "प्रयत्न": { en: "effort", te: "ప్రయత్నం" },
  "तापस": { en: "ascetic", te: "తపస్వి" },
};

export function inferSubantaFromStem(token: string): VerifiedLexicalKnowledgeEntry | null {
  const rules: Array<{ suffix: string; vibhakti: number; karaka: MorphFeature["karaka"]; number: "singular" | "plural"; enPrep: string; teSuffix: string }> = [
    { suffix: "स्य", vibhakti: 6, karaka: "sambandha", number: "singular", enPrep: "of ", teSuffix: " యొక్క" },
    { suffix: "एषु", vibhakti: 7, karaka: "adhikarana", number: "plural", enPrep: "in ", teSuffix: "లో" },
    { suffix: "ेषु", vibhakti: 7, karaka: "adhikarana", number: "plural", enPrep: "in ", teSuffix: "లో" },
    { suffix: "आत्", vibhakti: 5, karaka: "apadana", number: "singular", enPrep: "from ", teSuffix: " నుండి" },
    { suffix: "ात्", vibhakti: 5, karaka: "apadana", number: "singular", enPrep: "from ", teSuffix: " నుండి" },
    { suffix: "आय", vibhakti: 4, karaka: "sampradana", number: "singular", enPrep: "to ", teSuffix: "కు" },
    { suffix: "ाय", vibhakti: 4, karaka: "sampradana", number: "singular", enPrep: "to ", teSuffix: "కు" },
    { suffix: "ऐः", vibhakti: 3, karaka: "karana", number: "plural", enPrep: "by ", teSuffix: "చేత" },
    { suffix: "ैः", vibhakti: 3, karaka: "karana", number: "plural", enPrep: "by ", teSuffix: "చేత" },
    { suffix: "एन", vibhakti: 3, karaka: "karana", number: "singular", enPrep: "by ", teSuffix: "చేత" },
    { suffix: "ेन", vibhakti: 3, karaka: "karana", number: "singular", enPrep: "by ", teSuffix: "చేత" },
    { suffix: "ेण", vibhakti: 3, karaka: "karana", number: "singular", enPrep: "by ", teSuffix: "చేత" },
    { suffix: "आन्", vibhakti: 2, karaka: "karma", number: "plural", enPrep: "", teSuffix: "లను" },
    { suffix: "ान्", vibhakti: 2, karaka: "karma", number: "plural", enPrep: "", teSuffix: "లను" },
    { suffix: "आः", vibhakti: 1, karaka: "karta", number: "plural", enPrep: "", teSuffix: "లు" },
    { suffix: "ाः", vibhakti: 1, karaka: "karta", number: "plural", enPrep: "", teSuffix: "లు" },
    { suffix: "म्", vibhakti: 2, karaka: "karma", number: "singular", enPrep: "", teSuffix: "ను" },
    { suffix: "ः", vibhakti: 1, karaka: "karta", number: "singular", enPrep: "", teSuffix: "" },
  ];

  for (const r of rules) {
    if (token.endsWith(r.suffix) && token.length > r.suffix.length + 1) {
      const stem = token.slice(0, -r.suffix.length);
      const hit = NOMINAL_STEM_LEXICON[stem];
      if (hit) {
        return {
          stem,
          pos: "noun",
          vibhakti: r.vibhakti,
          karaka: r.karaka,
          number: r.number,
          enMeaning: `${r.enPrep}${hit.en}`,
          teMeaning: `${hit.te}${r.teSuffix}`,
          provenance: "grammatical_inference",
          confidence: 0.84,
          sourceNote: `Subanta suffix ${r.suffix} on verified stem ${stem}`,
        };
      }
    }
  }
  return null;
}
