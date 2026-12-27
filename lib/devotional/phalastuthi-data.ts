export type PhalastuthiLanguageCode =
  | "en"
  | "te"
  | "hi"
  | "ta"
  | "kn"
  | "ml"
  | "sa"
  | "ne"
  | "pt"
  | "ru";

export interface PhalastuthiLanguageOption {
  code: PhalastuthiLanguageCode;
  label: string;
  nativeLabel: string;
}

export interface PhalastuthiTranslation {
  languageCode: PhalastuthiLanguageCode;
  breadcrumbHome: string;
  gopuramInscription: string;
  pageTitle: string;
  sectionTitle: string;
  subtitle: string;
  sourceHeading: string;
  sourceText: string;
  sourceKanda: string;
  sourceReference: string;
  editionNote: string;
  shlokaHeading: string;
  pronunciationHeading: string;
  pronunciationLines: readonly [string, string, string, string];
  meaningHeading: string;
  meaningIntro: string;
  meaningBullets: readonly [string, string, string, string];
  significanceHeading: string;
  significanceText: string;
  translateLabel: string;
  copyShlokaLabel: string;
  copyPronunciationLabel: string;
  copiedLabel: string;
  shareLabel: string;
  sharedLabel: string;
  openSargaReaderLabel: string;
  translationUnavailableNotice: string;
}

export const PHALASTUTHI_IMAGE = {
  src: "/images/phalastuthi/ramayana-pattabhishekam.jpg",
  width: 1500,
  height: 443,
  alt: "Sri Rama Pattabhishekam — Srimad Valmiki Ramayanam Phalasruthi",
} as const;

export const PHALASTUTHI_SANSKRIT_HEADER = {
  heading: "श्री वाल्मीकि रामायणम् – युद्धकाण्डम्",
  title: "कुटुम्बवृद्धि श्लोकः",
  label: "॥ श्लोकः ॥",
} as const;

export const KUTUMBA_VRUDDHI_SHLOKA_LINES = [
  "कुटुम्बवृद्धिं धनधान्यवृद्धिं",
  "स्त्रियश्च मुख्याः सुखमुत्तमं च ।",
  "श्रुत्वा शुभं काव्यमिदं महार्थं",
  "प्राप्नोति सर्वां भुवि चार्थसिद्धिम् ॥",
] as const;

export const KUTUMBA_VRUDDHI_SHLOKA_TEXT = KUTUMBA_VRUDDHI_SHLOKA_LINES.join("\n");

export const PHALASTUTHI_SOURCE = {
  text: "Srimad Valmiki Ramayanam",
  kanda: "Yuddha Kanda",
  reference: "Sarga 128, Sloka 124",
  editionNote: "In some editions, Sarga 131, Sloka 120.",
  readerHref: "/kandas/yuddha-kanda/128",
} as const;

export const PHALASTUTHI_LANGUAGES: readonly PhalastuthiLanguageOption[] = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "te", label: "Telugu", nativeLabel: "తెలుగు" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी" },
  { code: "ta", label: "Tamil", nativeLabel: "தமிழ்" },
  { code: "kn", label: "Kannada", nativeLabel: "ಕನ್ನಡ" },
  { code: "ml", label: "Malayalam", nativeLabel: "മലയാളം" },
  { code: "sa", label: "Sanskrit", nativeLabel: "संस्कृतम्" },
  { code: "ne", label: "Nepali", nativeLabel: "नेपाली" },
  { code: "pt", label: "Portuguese", nativeLabel: "Português" },
  { code: "ru", label: "Russian", nativeLabel: "Русский" },
] as const;

export const PHALASTUTHI_TRANSLATIONS: Record<
  PhalastuthiLanguageCode,
  PhalastuthiTranslation
> = {
  en: {
    languageCode: "en",
    breadcrumbHome: "Home",
    gopuramInscription: "JAI SRI RAM",
    pageTitle: "Srimad Valmiki Ramayanam",
    sectionTitle: "Phalasruthi",
    subtitle: "Sacred Benefits of Listening to Srimad Valmiki Ramayanam",
    sourceHeading: "Scriptural Source",
    sourceText: "Srimad Valmiki Ramayanam",
    sourceKanda: "Yuddha Kanda",
    sourceReference: "Sarga 128, Sloka 124",
    editionNote: "In some editions, Sarga 131, Sloka 120.",
    shlokaHeading: "Kutumba Vruddhi Shloka",
    pronunciationHeading: "Pronunciation",
    pronunciationLines: [
      "kuṭumbavṛddhiṃ dhanadhānyavṛddhiṃ",
      "striyaśca mukhyāḥ sukhamuttamaṃ ca |",
      "śrutvā śubhaṃ kāvyamidaṃ mahārthaṃ",
      "prāpnoti sarvāṃ bhuvi cārthasiddhim ||",
    ],
    meaningHeading: "Phalasruthi",
    meaningIntro:
      "Whoever listens to this auspicious and deeply meaningful epic, Srimad Valmiki Ramayanam, attains:",
    meaningBullets: [
      "Growth and prosperity of family",
      "Abundance of wealth and grain",
      "Virtuous life partner and supreme happiness and peace",
      "All righteous material and spiritual accomplishments in this world.",
    ],
    significanceHeading: "Special Significance",
    significanceText:
      "In living tradition, this Phalasruthi is recited at the sacred conclusion of Sri Valmiki Ramayana Parayanam.",
    translateLabel: "Translation Language",
    copyShlokaLabel: "Copy Shloka",
    copyPronunciationLabel: "Copy Pronunciation",
    copiedLabel: "Copied",
    shareLabel: "Share",
    sharedLabel: "Shared",
    openSargaReaderLabel: "Open Yuddha Kanda Sarga 128",
    translationUnavailableNotice:
      "Translation for this language is currently unavailable. Showing verified English reference.",
  },
  te: {
    languageCode: "te",
    breadcrumbHome: "హోమ్",
    gopuramInscription: "జై శ్రీరామ్",
    pageTitle: "శ్రీ వాల్మీకి రామాయణం",
    sectionTitle: "ఫలశ్రుతి",
    subtitle: "శ్రీ వాల్మీకి రామాయణ శ్రవణ పవిత్ర ఫలములు",
    sourceHeading: "గ్రంథ ఆధారం",
    sourceText: "శ్రీ వాల్మీకి రామాయణం",
    sourceKanda: "యుద్ధ కాండ",
    sourceReference: "సర్గ 128, శ్లోకం 124",
    editionNote: "కొన్ని ముద్రణలలో సర్గ 131, శ్లోకం 120.",
    shlokaHeading: "కుటుంబవృద్ధి శ్లోకః",
    pronunciationHeading: "తెలుగు ఉచ్చారణ:",
    pronunciationLines: [
      "కుటుంబవృద్ధిం ధనధాన్యవృద్ధిం",
      "స్త్రియశ్చ ముఖ్యాః సుఖముత్తమం చ।",
      "శ్రుత్వా శుభం కావ్యమిదం మహార్థం",
      "ప్రాప్నోతి సర్వాం భువి చార్థసిద్ధిమ్॥",
    ],
    meaningHeading: "ఫలశ్రుతి",
    meaningIntro:
      "ఈ పవిత్రమైన, మహత్తరమైన రామాయణ కావ్యాన్ని శ్రద్ధాభక్తులతో వినడం వల్ల:",
    meaningBullets: [
      "కుటుంబ అభివృద్ధి కలుగుతుంది.",
      "ధనధాన్య సంపద వృద్ధి చెందుతుంది.",
      "కుటుంబ సౌఖ్యం, సంతోషం లభిస్తాయి.",
      "జీవితంలో శుభాలు, సర్వ కార్యసిద్ధి కలుగుతాయి.",
    ],
    significanceHeading: "ప్రత్యేకత:",
    significanceText:
      "ఇది కుటుంబ అభివృద్ధి, సంపద, సుఖసంతోషాలు, కార్యసిద్ధిని ప్రస్తావించే రామాయణ ఫలశ్రుతి శ్లోకం.",
    translateLabel: "అనువాద భాష",
    copyShlokaLabel: "శ్లోకం కాపీ చేయండి",
    copyPronunciationLabel: "ఉచ్చారణ కాపీ చేయండి",
    copiedLabel: "కాపీ చేయబడింది",
    shareLabel: "భాగస్వామ్యం చేయండి",
    sharedLabel: "భాగస్వామ్యం చేయబడింది",
    openSargaReaderLabel: "యుద్ధ కాండ సర్గ 128 చదవండి",
    translationUnavailableNotice:
      "ఈ భాషలో అనువాదం అందుబాటులో లేదు. ప్రామాణిక ఆంగ్ల వివరణ చూపబడుతోంది.",
  },
  hi: {
    languageCode: "hi",
    breadcrumbHome: "होम",
    gopuramInscription: "जय श्री राम",
    pageTitle: "श्री वाल्मीकि रामायणम्",
    sectionTitle: "फलश्रुति",
    subtitle: "श्री वाल्मीकि रामायण श्रवण के पावन फल",
    sourceHeading: "शास्त्र संदर्भ",
    sourceText: "श्री वाल्मीकि रामायणम्",
    sourceKanda: "युद्ध काण्ड",
    sourceReference: "सर्ग 128, श्लोक 124",
    editionNote: "कुछ संस्करणों में सर्ग 131, श्लोक 120।",
    shlokaHeading: "कुटुम्बवृद्धि श्लोकः",
    pronunciationHeading: "हिन्दी उच्चारण",
    pronunciationLines: [
      "कुटुम्बवृद्धिं धनधान्यवृद्धिं",
      "स्त्रियश्च मुख्याः सुखमुत्तमं च ।",
      "श्रुत्वा शुभं काव्यमिदं महार्थं",
      "प्राप्नोति सर्वां भुवि चार्थसिद्धिम् ॥",
    ],
    meaningHeading: "फलश्रुति",
    meaningIntro:
      "परम अर्थपूर्ण और मंगलकारी इस श्री वाल्मीकि रामायण महाकाव्य का श्रवण करने वाला मनुष्य:",
    meaningBullets: [
      "परिवार की वृद्धि और समृद्धि",
      "धन और धान्य की प्रचुरता",
      "सद्गुणसंपन्न जीवनसाथी तथा उत्तम सुख-शांति",
      "इस संसार में समस्त धर्मसंगत अर्थसिद्धियों को प्राप्त करता है।",
    ],
    significanceHeading: "विशेष महत्व",
    significanceText:
      "परम्परा में यह फलश्रुति श्री वाल्मीकि रामायण पारायण की समाप्ति पर श्रद्धापूर्वक पढ़ी जाती है।",
    translateLabel: "अनुवाद भाषा",
    copyShlokaLabel: "श्लोक कॉपी करें",
    copyPronunciationLabel: "उच्चारण कॉपी करें",
    copiedLabel: "कॉपी हो गया",
    shareLabel: "साझा करें",
    sharedLabel: "साझा किया गया",
    openSargaReaderLabel: "युद्ध काण्ड सर्ग 128 खोलें",
    translationUnavailableNotice:
      "इस भाषा का अनुवाद उपलब्ध नहीं है। प्रमाणित अंग्रेज़ी संदर्भ दिखाया जा रहा है।",
  },
  ta: {
    languageCode: "ta",
    breadcrumbHome: "முகப்பு",
    gopuramInscription: "ஜெய் ஸ்ரீ ராம்",
    pageTitle: "ஸ்ரீ வால்மீகி ராமாயணம்",
    sectionTitle: "பலஸ்ருதி",
    subtitle: "ஸ்ரீ வால்மீகி ராமாயணம் செவிமடுப்பதன் புனித பலன்கள்",
    sourceHeading: "நூல் ஆதாரம்",
    sourceText: "ஸ்ரீ வால்மீகி ராமாயணம்",
    sourceKanda: "யுத்த காண்டம்",
    sourceReference: "சர்கம் 128, ஸ்லோகம் 124",
    editionNote: "சில பதிப்புகளில் சர்கம் 131, ஸ்லோகம் 120.",
    shlokaHeading: "குடும்ப விருத்தி ஸ்லோகம்",
    pronunciationHeading: "தமிழ் உச்சரிப்பு",
    pronunciationLines: [
      "குடும்பவ்ருத்திம் தனதான்யவ்ருத்திம்",
      "ஸ்த்ரியஸ்ச முக்யாஃ ஸுகமுத்தமம் ச ।",
      "ஸ்ருத்வா ஸுபம் காவ்யமிதம் மஹார்த்தம்",
      "ப்ராப்நோதி ஸர்வாம் புவி சார்த்தஸித்திம் ॥",
    ],
    meaningHeading: "பலஸ்ருதி",
    meaningIntro:
      "ஆழ்ந்த பொருளும் மங்கலமும் நிறைந்த இந்த ஸ்ரீ வால்மீகி ராமாயண மகா காவியத்தைக் கேட்பவர்:",
    meaningBullets: [
      "குடும்ப வளர்ச்சியையும் செழிப்பையும்",
      "செல்வமும் தானியமும் பெருகுவதையும்",
      "நற்குணமுள்ள துணைவியையும் உயர்ந்த இன்பத்தையும் அமைதியையும்",
      "இவ்வுலகில் அனைத்து நற்செயல் வெற்றிகளையும் பெறுகிறார்.",
    ],
    significanceHeading: "சிறப்பு முக்கியத்துவம்",
    significanceText:
      "பாரம்பரியத்தில் ஸ்ரீ வால்மீகி ராமாயண பாராயணம் நிறைவடையும்போது இந்த பலஸ்ருதி பாராயணம் செய்யப்படுகிறது.",
    translateLabel: "மொழிபெயர்ப்பு மொழி",
    copyShlokaLabel: "ஸ்லோகத்தை நகலெடுக்கவும்",
    copyPronunciationLabel: "உச்சரிப்பை நகலெடுக்கவும்",
    copiedLabel: "நகலெடுக்கப்பட்டது",
    shareLabel: "பகிரவும்",
    sharedLabel: "பகிரப்பட்டது",
    openSargaReaderLabel: "யுத்த காண்டம் சர்கம் 128 திறக்கவும்",
    translationUnavailableNotice:
      "இந்த மொழிக்கான மொழிபெயர்ப்பு தற்போது கிடைக்கவில்லை. ஆங்கில விளக்கம் காட்டப்படுகிறது.",
  },
  kn: {
    languageCode: "kn",
    breadcrumbHome: "ಮುಖಪುಟ",
    gopuramInscription: "ಜೈ ಶ್ರೀ ರಾಮ್",
    pageTitle: "ಶ್ರೀ ವಾಲ್ಮೀಕಿ ರಾಮಾಯಣಂ",
    sectionTitle: "ಫಲಶ್ರುತಿ",
    subtitle: "ಶ್ರೀ ವಾಲ್ಮೀಕಿ ರಾಮಾಯಣ ಶ್ರವಣದ ಪವಿತ್ರ ಫಲಗಳು",
    sourceHeading: "ಗ್ರಂಥ ಆಧಾರ",
    sourceText: "ಶ್ರೀ ವಾಲ್ಮೀಕಿ ರಾಮಾಯಣಂ",
    sourceKanda: "ಯುದ್ಧ ಕಾಂಡ",
    sourceReference: "ಸರ್ಗ 128, ಶ್ಲೋಕ 124",
    editionNote: "ಕೆಲವು ಮುದ್ರಣಗಳಲ್ಲಿ ಸರ್ಗ 131, ಶ್ಲೋಕ 120.",
    shlokaHeading: "ಕುಟುಂಬವೃದ್ಧಿ ಶ್ಲೋಕಃ",
    pronunciationHeading: "ಕನ್ನಡ ಉಚ್ಚಾರಣೆ",
    pronunciationLines: [
      "ಕುಟುಂಬವೃದ್ಧಿಂ ಧನಧಾನ್ಯವೃದ್ಧಿಂ",
      "ಸ್ತ್ರಿಯಶ್ಚ ಮುಖ್ಯಾಃ ಸುಖಮುತ್ತಮಂ ಚ ।",
      "ಶ್ರುತ್ವಾ ಶುಭಂ ಕಾವ್ಯಮಿದಂ ಮಹಾರ್ಥಂ",
      "ಪ್ರಾಪ್ನೋತಿ ಸರ್ವಾಂ ಭುವಿ ಚಾರ್ಥಸಿದ್ಧಿಮ್ ॥",
    ],
    meaningHeading: "ಫಲಶ್ರುತಿ",
    meaningIntro:
      "ಮಹಾರ್ಥಪೂರ್ಣವೂ ಮಂಗಳಕರವೂ ಆದ ಈ ಶ್ರೀ ವಾಲ್ಮೀಕಿ ರಾಮಾಯಣ ಮಹಾಕಾವ್ಯವನ್ನು ಶ್ರವಣ ಮಾಡಿದವರು:",
    meaningBullets: [
      "ಕುಟುಂಬ ವೃದ್ಧಿಯನ್ನು",
      "ಧನಧಾನ್ಯ ಸಮೃದ್ಧಿಯನ್ನು",
      "ಸದ್ಗುಣವಂತ ಜೀವನಸಂಗಾತಿ ಮತ್ತು ಉತ್ತಮ ಸುಖಶಾಂತಿಗಳನ್ನು",
      "ಈ ಲೋಕದಲ್ಲಿ ಸಮಸ್ತ ಅರ್ಥಸಿದ್ಧಿಗಳನ್ನು ಪಡೆಯುತ್ತಾರೆ.",
    ],
    significanceHeading: "ವಿಶೇಷ ಮಹತ್ವ",
    significanceText:
      "ಸಂಪ್ರದಾಯದಲ್ಲಿ ಶ್ರೀ ವಾಲ್ಮೀಕಿ ರಾಮಾಯಣ ಪಾರಾಯಣದ ಸಮಾಪ್ತಿಯಲ್ಲಿ ಈ ಫಲಶ್ರುತಿಯನ್ನು ಪಠಿಸಲಾಗುತ್ತದೆ.",
    translateLabel: "ಅನುವಾದ ಭಾಷೆ",
    copyShlokaLabel: "ಶ್ಲೋಕ ನಕಲಿಸಿ",
    copyPronunciationLabel: "ಉಚ್ಚಾರಣೆ ನಕಲಿಸಿ",
    copiedLabel: "ನಕಲಿಸಲಾಗಿದೆ",
    shareLabel: "ಹಂಚಿಕೊಳ್ಳಿ",
    sharedLabel: "ಹಂಚಿಕೊಳ್ಳಲಾಗಿದೆ",
    openSargaReaderLabel: "ಯುದ್ಧ ಕಾಂಡ ಸರ್ಗ 128 ತೆರೆಯಿರಿ",
    translationUnavailableNotice:
      "ಈ ಭಾಷೆಯ ಅನುವಾದ ಪ್ರಸ್ತುತ ಲಭ್ಯವಿಲ್ಲ. ಪ್ರಮಾಣಿತ ಇಂಗ್ಲಿಷ್ ವಿವರಣೆಯನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ.",
  },
  ml: {
    languageCode: "ml",
    breadcrumbHome: "ഹോം",
    gopuramInscription: "ജയ് ശ്രീറാം",
    pageTitle: "ശ്രീ വാല്മീകി രാമായണം",
    sectionTitle: "ഫലശ്രുതി",
    subtitle: "ശ്രീ വാല്മീകി രാമായണം ശ്രവിക്കുന്നതിന്റെ പവിത്ര ഫലങ്ങൾ",
    sourceHeading: "ഗ്രന്ഥ ആധാരം",
    sourceText: "ശ്രീ വാല്മീകി രാമായണം",
    sourceKanda: "യുദ്ധ കാണ്ഡം",
    sourceReference: "സർഗ്ഗം 128, ശ്ലോകം 124",
    editionNote: "ചില പതിപ്പുകളിൽ സർഗ്ഗം 131, ശ്ലോകം 120.",
    shlokaHeading: "കുടുംബവൃദ്ധി ശ്ലോകഃ",
    pronunciationHeading: "മലയാളം ഉച്ചാരണം",
    pronunciationLines: [
      "കുടുംബവൃദ്ധിം ധനധാന്യവൃദ്ധിം",
      "സ്ത്രിയശ്ച മുഖ്യാഃ സുഖമുത്തമം ച ।",
      "ശ്രുത്വാ ശുഭം കാവ്യമിദം മഹാർത്ഥം",
      "പ്രാപ്നോതി സർവ്വാം ഭുവി ചാർത്ഥസിദ്ധിമ് ॥",
    ],
    meaningHeading: "ഫലശ്രുതി",
    meaningIntro:
      "മഹത്തായ അർത്ഥവും മംഗളവും നിറഞ്ഞ ഈ ശ്രീ വാല്മീകി രാമായണ മഹാകാവ്യം ശ്രവിക്കുന്നവൻ:",
    meaningBullets: [
      "കുടുംബത്തിന്റെ വളർച്ചയും അഭിവൃദ്ധിയും",
      "ധനധാന്യ സമൃദ്ധിയും",
      "സദ്ഗുണസമ്പന്നയായ സഹധർമ്മിണിയെയും ഉത്തമമായ സുഖശാന്തിയെയും",
      "ഈ ലോകത്തിൽ സകല അർത്ഥസിദ്ധികളെയും പ്രാപിക്കുന്നു.",
    ],
    significanceHeading: "പ്രത്യേക പ്രാധാന്യം",
    significanceText:
      "പാരമ്പര്യത്തിൽ ശ്രീ വാല്മീകി രാമായണ പാരായണത്തിന്റെ സമാപനത്തിൽ ഈ ഫലശ്രുതി പാരായണം ചെയ്യപ്പെടുന്നു.",
    translateLabel: "വിവർത്തന ഭാഷ",
    copyShlokaLabel: "ശ്ലോകം പകർത്തുക",
    copyPronunciationLabel: "ഉച്ചാരണം പകർത്തുക",
    copiedLabel: "പകർത്തി",
    shareLabel: "പങ്കിടുക",
    sharedLabel: "പങ്കിട്ടു",
    openSargaReaderLabel: "യുദ്ധ കാണ്ഡം സർഗ്ഗം 128 തുറക്കുക",
    translationUnavailableNotice:
      "ഈ ഭാഷയിലുള്ള വിവർത്തനം ഇപ്പോൾ ലഭ്യമല്ല. ആധികാരിക ഇംഗ്ലീഷ് വിവരണം കാണിക്കുന്നു.",
  },
  sa: {
    languageCode: "sa",
    breadcrumbHome: "मुख्यपृष्ठम्",
    gopuramInscription: "जय श्रीराम",
    pageTitle: "श्रीवाल्मीकिरामायणम्",
    sectionTitle: "फलश्रुतिः",
    subtitle: "श्रीवाल्मीकिरामायणश्रवणस्य पवित्रफलानि",
    sourceHeading: "शास्त्रप्रमाणम्",
    sourceText: "श्रीवाल्मीकिरामायणम्",
    sourceKanda: "युद्धकाण्डम्",
    sourceReference: "सर्गः १२८, श्लोकः १२४",
    editionNote: "केषुचित् पाठेषु सर्गः १३१, श्लोकः १२०।",
    shlokaHeading: "कुटुम्बवृद्धि श्लोकः",
    pronunciationHeading: "देवनागरी उच्चारणम्",
    pronunciationLines: [
      "कुटुम्बवृद्धिं धनधान्यवृद्धिं",
      "स्त्रियश्च मुख्याः सुखमुत्तमं च ।",
      "श्रुत्वा शुभं काव्यमिदं महार्थं",
      "प्राप्नोति सर्वां भुवि चार्थसिद्धिम् ॥",
    ],
    meaningHeading: "फलश्रुतिः",
    meaningIntro:
      "महार्थं मङ्गलकरं च इदं श्रीवाल्मीकिरामायणमहाकाव्यं श्रुत्वा मनुष्यः:",
    meaningBullets: [
      "कुटुम्बस्य वृद्धिम्",
      "धनधान्यसमृद्धिम्",
      "सद्गुणसम्पन्नां भार्याम् उत्तमं सुखं शान्तिं च",
      "अस्मिन् लोके सर्वाम् अर्थसिद्धिं प्राप्नोति।",
    ],
    significanceHeading: "विशेषमहत्त्वम्",
    significanceText:
      "परम्परायां श्रीवाल्मीकिरामायणपारायणस्य समाप्तौ इयं फलश्रुतिः पठ्यते।",
    translateLabel: "अनुवादभाषा",
    copyShlokaLabel: "श्लोकं प्रतिलिप्यताम्",
    copyPronunciationLabel: "उच्चारणं प्रतिलिप्यताम्",
    copiedLabel: "प्रतिलिपितम्",
    shareLabel: "संविभजताम्",
    sharedLabel: "संविभक्तम्",
    openSargaReaderLabel: "युद्धकाण्डं सर्गः १२८ पठ्यताम्",
    translationUnavailableNotice:
      "अस्याः भाषायाः अनुवादः अधुना न लभ्यते। आङ्ग्लविवरणं प्रदर्श्यते।",
  },
  ne: {
    languageCode: "ne",
    breadcrumbHome: "गृहपृष्ठ",
    gopuramInscription: "जय श्री राम",
    pageTitle: "श्री वाल्मीकि रामायणम्",
    sectionTitle: "फलश्रुति",
    subtitle: "श्री वाल्मीकि रामायण श्रवणका पवित्र फलहरू",
    sourceHeading: "शास्त्र सन्दर्भ",
    sourceText: "श्री वाल्मीकि रामायणम्",
    sourceKanda: "युद्ध काण्ड",
    sourceReference: "सर्ग १२८, श्लोक १२४",
    editionNote: "कतिपय संस्करणहरूमा सर्ग १३१, श्लोक १२०।",
    shlokaHeading: "कुटुम्बवृद्धि श्लोकः",
    pronunciationHeading: "नेपाली उच्चारण",
    pronunciationLines: [
      "कुटुम्बवृद्धिं धनधान्यवृद्धिं",
      "स्त्रियश्च मुख्याः सुखमुत्तमं च ।",
      "श्रुत्वा शुभं काव्यमिदं महार्थं",
      "प्राप्नोति सर्वां भुवि चार्थसिद्धिम् ॥",
    ],
    meaningHeading: "फलश्रुति",
    meaningIntro:
      "महान अर्थयुक्त र मङ्गलमय यस श्री वाल्मीकि रामायण महाकाव्यको श्रवण गर्ने व्यक्तिले:",
    meaningBullets: [
      "परिवारको वृद्धि र उन्नति",
      "धन र अन्नको समृद्धि",
      "सद्गुणसम्पन्न जीवनसाथी तथा उत्तम सुखशान्ति",
      "यस लोकमा समस्त धर्मसम्मत अर्थसिद्धि प्राप्त गर्दछ।",
    ],
    significanceHeading: "विशेष महत्व",
    significanceText:
      "परम्परामा यो फलश्रुति श्री वाल्मीकि रामायण पारायणको समाप्तिमा पाठ गरिन्छ।",
    translateLabel: "अनुवाद भाषा",
    copyShlokaLabel: "श्लोक कपी गर्नुहोस्",
    copyPronunciationLabel: "उच्चारण कपी गर्नुहोस्",
    copiedLabel: "कपी गरियो",
    shareLabel: "साझा गर्नुहोस्",
    sharedLabel: "साझा गरियो",
    openSargaReaderLabel: "युद्ध काण्ड सर्ग १२८ खोल्नुहोस्",
    translationUnavailableNotice:
      "यस भाषाको अनुवाद उपलब्ध छैन। प्रमाणित अंग्रेजी विवरण देखाइएको छ।",
  },
  pt: {
    languageCode: "pt",
    breadcrumbHome: "Início",
    gopuramInscription: "Jai Sri Ram",
    pageTitle: "Srimad Valmiki Ramayanam",
    sectionTitle: "Phalasruthi",
    subtitle: "Benefícios Sagrados de Ouvir o Srimad Valmiki Ramayanam",
    sourceHeading: "Fonte Escritural",
    sourceText: "Srimad Valmiki Ramayanam",
    sourceKanda: "Yuddha Kanda",
    sourceReference: "Sarga 128, Sloka 124",
    editionNote: "Em algumas edições, Sarga 131, Sloka 120.",
    shlokaHeading: "Kutumba Vruddhi Shloka",
    pronunciationHeading: "Pronúncia (Transliteração)",
    pronunciationLines: [
      "kuṭumbavṛddhiṃ dhanadhānyavṛddhiṃ",
      "striyaśca mukhyāḥ sukhamuttamaṃ ca |",
      "śrutvā śubhaṃ kāvyamidaṃ mahārthaṃ",
      "prāpnoti sarvāṃ bhuvi cārthasiddhim ||",
    ],
    meaningHeading: "Phalasruthi",
    meaningIntro:
      "Quem ouve este poema épico auspicioso e profundamente significativo, o Srimad Valmiki Ramayanam, alcança:",
    meaningBullets: [
      "Crescimento e prosperidade da família",
      "Abundância de riqueza e colheitas",
      "Companheira virtuosa e suprema felicidade e paz",
      "Todas as realizações justas e prosperidade neste mundo.",
    ],
    significanceHeading: "Significado Especial",
    significanceText:
      "Na tradição devocional, este Phalasruthi é recitado ao término sagrado da leitura (Parayanam) do Srimad Valmiki Ramayanam.",
    translateLabel: "Idioma da Tradução",
    copyShlokaLabel: "Copiar Shloka",
    copyPronunciationLabel: "Copiar Pronúncia",
    copiedLabel: "Copiado",
    shareLabel: "Compartilhar",
    sharedLabel: "Compartilhado",
    openSargaReaderLabel: "Abrir Yuddha Kanda Sarga 128",
    translationUnavailableNotice:
      "A tradução para este idioma não está disponível no momento. Exibindo a referência verificada em inglês.",
  },
  ru: {
    languageCode: "ru",
    breadcrumbHome: "Главная",
    gopuramInscription: "Джай Шри Рам",
    pageTitle: "Шри Валмики Рамаяна",
    sectionTitle: "Пхалашрути",
    subtitle: "Священные плоды слушания Шри Валмики Рамаяны",
    sourceHeading: "Источник писания",
    sourceText: "Шри Валмики Рамаяна",
    sourceKanda: "Юддха-канда",
    sourceReference: "Сарга 128, шлока 124",
    editionNote: "В некоторых изданиях — сарга 131, шлока 120.",
    shlokaHeading: "Шлока Кутумба Вриддхи",
    pronunciationHeading: "Произношение (кириллица)",
    pronunciationLines: [
      "кутумба-вриддхим дхана-дханйа-вриддхим",
      "стрийаш ча мукхйах сукхам уттамам ча ।",
      "шрутва шубхам кавйам идам махартхам",
      "прапноти сарвам бхуви чартха-сиддхим ॥",
    ],
    meaningHeading: "Пхалашрути",
    meaningIntro:
      "Тот, кто слушает эту благодатную и глубокомысленную поэму Шри Валмики Рамаяну, обретает:",
    meaningBullets: [
      "Процветание и рост семьи",
      "Изобилие богатства и урожая",
      "Добродетельную супругу, высшее счастье и покой",
      "Достижение всех праведных целей и благополучия в этом мире.",
    ],
    significanceHeading: "Особое значение",
    significanceText:
      "По традиции эта Пхалашрути читается в священном завершении параяны (чтения) Шри Валмики Рамаяны.",
    translateLabel: "Язык перевода",
    copyShlokaLabel: "Копировать шлоку",
    copyPronunciationLabel: "Копировать произношение",
    copiedLabel: "Скопировано",
    shareLabel: "Поделиться",
    sharedLabel: "Отправлено",
    openSargaReaderLabel: "Открыть Юддха-канду, саргу 128",
    translationUnavailableNotice:
      "Перевод на этот язык временно недоступен. Показана проверенная английская версия.",
  },
};

export function resolvePhalastuthiTranslation(code: string): {
  translation: PhalastuthiTranslation;
  isFallback: boolean;
} {
  if (code in PHALASTUTHI_TRANSLATIONS) {
    return {
      translation: PHALASTUTHI_TRANSLATIONS[code as PhalastuthiLanguageCode],
      isFallback: false,
    };
  }
  return {
    translation: PHALASTUTHI_TRANSLATIONS.en,
    isFallback: true,
  };
}
