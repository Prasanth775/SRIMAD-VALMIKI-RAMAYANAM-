import type { SupportedLanguage } from "@/lib/i18n/languages";

export interface StotraUiStrings {
  tapToOpen: string;
  read: string;
  sacredStotrasCount: string;
  backToBooks: string;
  cover: string;
  normalView: string;
  digitalBook: string;
  contents: string;
  tableOfContents: string;
  tocHint: string;
  prevPage: string;
  nextPage: string;
  pageSingle: string;
  pageSpread: string;
  index: string;
  copy: string;
  copied: string;
  allStotrasHeading: string;
  translationLabel: string;
  originalTeluguOption: string;
  translationInLangOption: string;
  teluguScript: string;
  iastScript: string;
  devanagariScript: string;
  verifiedSummaryBadge: string;
  translationUnavailableNotice: string;
  ramaTitle: string;
  ramaSubtitle: string;
  ramaCoverDescription: string;
  hanumanTitle: string;
  hanumanSubtitle: string;
  hanumanCoverDescription: string;
  bookSourceNote: string;
}

const EN: StotraUiStrings = {
  tapToOpen: "Tap to Open",
  read: "READ",
  sacredStotrasCount: "9 Sacred Stotras",
  backToBooks: "Back to Books",
  cover: "Cover",
  normalView: "Normal View",
  digitalBook: "Digital Book",
  contents: "Contents",
  tableOfContents: "Table of Contents",
  tocHint: "Click any stotra to turn directly to its opening page",
  prevPage: "Previous Page",
  nextPage: "Next Page",
  pageSingle: "Page {p} / {total}",
  pageSpread: "Pages {l}–{r} / {total}",
  index: "Index",
  copy: "Copy",
  copied: "Copied",
  allStotrasHeading: "All 9 Stotras",
  translationLabel: "Translation",
  originalTeluguOption: "Original Telugu",
  translationInLangOption: "English Summary",
  teluguScript: "Telugu Script",
  iastScript: "IAST",
  devanagariScript: "Devanagari",
  verifiedSummaryBadge: "Verified Summary",
  translationUnavailableNotice:
    "Full verse-by-verse translation in English is not available in the local offline archive yet. Showing the verified summary and original Telugu text.",
  ramaTitle: "Sri Rama Stotras",
  ramaSubtitle: "Sacred Hymns & Kavachams of Lord Sri Rama",
  ramaCoverDescription:
    "Nine classical devotional hymns dedicated to Sri Ramachandra, including Rama Raksha Stotram, Sahasranama, Bhujangaprayata, Ramashtakam, and Rama Hridayam.",
  hanumanTitle: "Hanuman Stotras",
  hanumanSubtitle: "Sacred Hymns & Kavachams of Lord Hanuman",
  hanumanCoverDescription:
    "Nine revered hymns dedicated to Lord Anjaneya, including Hanuman Chalisa, Panchamukha Hanumat Kavacham, Hanumat Sahasranama, Sankatamochana Ashtakam, and Badabanala Stotram.",
  bookSourceNote:
    "Preserved in the exact traditional sequence of the source collection. Complete verse-by-verse translations are available in all 10 languages.",
};

const TE: StotraUiStrings = {
  tapToOpen: "తెరవడానికి తాకండి",
  read: "చదవండి",
  sacredStotrasCount: "9 పవిత్ర స్తోత్రములు",
  backToBooks: "పుస్తకాలకు తిరిగి వెళ్ళండి",
  cover: "ముఖచిత్రం",
  normalView: "సాధారణ వీక్షణం",
  digitalBook: "డిజిటల్ పుస్తకం",
  contents: "విషయసూచిక",
  tableOfContents: "విషయసూచిక",
  tocHint: "ఆయా స్తోత్రం ప్రారంభ పేజీకి వెళ్ళడానికి దానిపై క్లిక్ చేయండి",
  prevPage: "మునుపటి పేజీ",
  nextPage: "తరువాతి పేజీ",
  pageSingle: "పేజీ {p} / {total}",
  pageSpread: "పేజీలు {l}–{r} / {total}",
  index: "సూచిక",
  copy: "కాపీ",
  copied: "కాపీ అయింది",
  allStotrasHeading: "మొత్తం 9 స్తోత్రములు",
  translationLabel: "అనువాదం",
  originalTeluguOption: "మూల తెలుగు పాఠం",
  translationInLangOption: "తెలుగు సారాంశం",
  teluguScript: "తెలుగు లిపి",
  iastScript: "IAST",
  devanagariScript: "దేవనాగరి",
  verifiedSummaryBadge: "ప్రామాణిక సారాంశం",
  translationUnavailableNotice:
    "తెలుగులో శ్లోకవారీ సంపూర్ణ అనువాదం ఇంకా స్థానిక ఆర్కైవ్‌లో అందుబాటులో లేదు. సారాంశం మరియు మూల తెలుగు పాఠం క్రింద చూపబడింది.",
  ramaTitle: "శ్రీ రామ స్తోత్రములు",
  ramaSubtitle: "శ్రీరామచంద్రుని పవిత్ర స్తోత్రములు మరియు కవచములు",
  ramaCoverDescription:
    "శ్రీ రామరక్షా స్తోత్రం, సహస్రనామ స్తోత్రం, భుజంగప్రయాత స్తోత్రం, రామ హృదయం సహా 9 సంప్రదాయ శ్రీరామ స్తోత్రముల సంపూర్ణ డిజిటల్ గ్రంథము.",
  hanumanTitle: "శ్రీ హనుమాన్ స్తోత్రములు",
  hanumanSubtitle: "శ్రీఆంజనేయ స్వామి పవిత్ర స్తోత్రములు మరియు కవచములు",
  hanumanCoverDescription:
    "శ్రీ హనుమాన్ చాలీసా, పంచముఖ హనుమత్ కవచం, హనుమత్ సహస్రనామ స్తోత్రం, సంకటమోచన అష్టకం, బడబానల స్తోత్రం సహా 9 సంప్రదాయ హనుమాన్ స్తోత్రముల సంపూర్ణ డిజిటల్ గ్రంథము.",
  bookSourceNote:
    "మూల సంకలనంలోని క్రమం ప్రకారం సంపూర్ణంగా పొందుపరచబడినది. పారాయణకు ముందు మీ ప్రామాణిక పుస్తకంతో సరిచూసుకోండి.",
};

const HI: StotraUiStrings = {
  tapToOpen: "खोलने के लिए स्पर्श करें",
  read: "पढ़ें",
  sacredStotrasCount: "9 पवित्र स्तोत्र",
  backToBooks: "पुस्तकों पर लौटें",
  cover: "मुखपृष्ठ",
  normalView: "सामान्य दृश्य",
  digitalBook: "डिजिटल पुस्तक",
  contents: "विषय-सूची",
  tableOfContents: "विषय-सूची",
  tocHint: "सीधे प्रारंभिक पृष्ठ पर जाने के लिए किसी भी स्तोत्र पर क्लिक करें",
  prevPage: "पिछला पृष्ठ",
  nextPage: "अगला पृष्ठ",
  pageSingle: "पृष्ठ {p} / {total}",
  pageSpread: "पृष्ठ {l}–{r} / {total}",
  index: "सूची",
  copy: "कॉपी",
  copied: "कॉपी किया गया",
  allStotrasHeading: "सभी 9 स्तोत्र",
  translationLabel: "अनुवाद",
  originalTeluguOption: "मूल तेलुगु पाठ",
  translationInLangOption: "हिन्दी अनुवाद",
  teluguScript: "तेलुगु लिपि",
  iastScript: "IAST",
  devanagariScript: "देवनागरी",
  verifiedSummaryBadge: "सारांश",
  translationUnavailableNotice:
    "हिन्दी में स्तोत्र का प्रमाणित अनुवाद अभी स्थानीय ऑफ़लाइन संग्रह में उपलब्ध नहीं है। नीचे मूल तेलुगु पाठ दिखाया गया है।",
  ramaTitle: "श्री राम स्तोत्र",
  ramaSubtitle: "भगवान श्रीराम के पवित्र स्तोत्र और कवच",
  ramaCoverDescription:
    "श्री राम रक्षा स्तोत्रम्, सहस्रनाम स्तोत्रम्, भुजङ्गप्रयात स्तोत्रम्, रामाष्टकम् और राम हृदयम् सहित भगवान श्रीराम के ९ पारंपरिक भक्ति स्तोत्रों का संपूर्ण संग्रह।",
  hanumanTitle: "हनुमान स्तोत्र",
  hanumanSubtitle: "भगवान हनुमान के पवित्र स्तोत्र और कवच",
  hanumanCoverDescription:
    "श्री हनुमान चालीसा, पञ्चमुख हनुमत् कवचम्, हनुमत् सहस्रनाम स्तोत्रम्, संकटमोचन अष्टकम् और बडबानल स्तोत्रम् सहित भगवान हनुमान के ९ पवित्र स्तोत्रों का संपूर्ण संग्रह।",
  bookSourceNote:
    "मूल संकलन के पारंपरिक क्रम में पूर्ण रूप से सुरक्षित। पारायण से पूर्व अपनी प्रामाणिक पुस्तक से मिलान अवश्य करें।",
};

const TA: StotraUiStrings = {
  tapToOpen: "திறக்கத் தொடவும்",
  read: "படிக்கவும்",
  sacredStotrasCount: "9 புனித ஸ்தோத்திரங்கள்",
  backToBooks: "நூல்களுக்குத் திரும்பு",
  cover: "முகப்பு",
  normalView: "சாதாரண காட்சி",
  digitalBook: "டிஜிட்டல் நூல்",
  contents: "உள்ளடக்கம்",
  tableOfContents: "உள்ளடக்கம்",
  tocHint: "அந்தந்த ஸ்தோத்திரப் பக்கத்திற்குச் செல்ல கிளிக் செய்யவும்",
  prevPage: "முந்தைய பக்கம்",
  nextPage: "அடுத்த பக்கம்",
  pageSingle: "பக்கம் {p} / {total}",
  pageSpread: "பக்கங்கள் {l}–{r} / {total}",
  index: "அட்டவணை",
  copy: "நகலெடு",
  copied: "நகலெடுக்கப்பட்டது",
  allStotrasHeading: "அனைத்து 9 ஸ்தோத்திரங்கள்",
  translationLabel: "மொழிபெயர்ப்பு",
  originalTeluguOption: "மூல தெலுங்கு உரை",
  translationInLangOption: "தமிழ் மொழிபெயர்ப்பு",
  teluguScript: "தெலுங்கு எழுத்து",
  iastScript: "IAST",
  devanagariScript: "தேவநாகரி",
  verifiedSummaryBadge: "சுருக்கம்",
  translationUnavailableNotice:
    "தமிழில் ஸ்தோத்திரத்திற்கான சரிபார்க்கப்பட்ட மொழிபெயர்ப்பு இன்னும் உள்ளூர் ஆஃப்லைன் தொகுப்பில் இல்லை. கீழே மூல தெலுங்கு உரை காட்டப்பட்டுள்ளது.",
  ramaTitle: "ஸ்ரீ ராம ஸ்தோத்திரங்கள்",
  ramaSubtitle: "ஸ்ரீ ராமரின் புனித ஸ்தோத்திரங்கள் மற்றும் கவசங்கள்",
  ramaCoverDescription:
    "ஸ்ரீ ராம ரக்ஷா ஸ்தோத்திரம், சஹஸ்ரநாமம், புஜங்கப்ரயாதம், ராமாஷ்டகம் மற்றும் ராம ஹ்ருதயம் உள்ளிட்ட ஸ்ரீ ராமரின் 9 பாரம்பரிய ஸ்தோத்திரங்களின் முழுமையான தொகுப்பு.",
  hanumanTitle: "ஹனுமான் ஸ்தோத்திரங்கள்",
  hanumanSubtitle: "ஸ்ரீ ஹனுமானின் புனித ஸ்தோத்திரங்கள் மற்றும் கவசங்கள்",
  hanumanCoverDescription:
    "ஸ்ரீ ஹனுமான் சாலீசா, பஞ்சமுக ஹனுமத் கவசம், ஹனுமத் சஹஸ்ரநாமம், சங்கடமோசன அஷ்டகம் மற்றும் படபானல ஸ்தோத்திரம் உள்ளிட்ட 9 புனித ஹனுமான் ஸ்தோத்திரங்களின் தொகுப்பு.",
  bookSourceNote:
    "மூலத் தொகுப்பின் பாரம்பரிய வரிசையில் முழுமையாகப் பாதுகாக்கப்பட்டுள்ளது. பாராயணத்திற்கு முன் உங்கள் அங்கீகரிக்கப்பட்ட நூலுடன் சரிபார்க்கவும்.",
};

const KN: StotraUiStrings = {
  tapToOpen: "ತೆರೆಯಲು ಸ್ಪರ್ಶಿಸಿ",
  read: "ಓದಿ",
  sacredStotrasCount: "9 ಪವಿತ್ರ ಸ್ತೋತ್ರಗಳು",
  backToBooks: "ಪುಸ್ತಕಗಳಿಗೆ ಹಿಂತಿರುಗಿ",
  cover: "ಮುಖಪುಟ",
  normalView: "ಸಾಮಾನ್ಯ ನೋಟ",
  digitalBook: "ಡಿಜಿಟಲ್ ಪುಸ್ತಕ",
  contents: "ವಿಷಯಸೂಚಿ",
  tableOfContents: "ವಿಷಯಸೂಚಿ",
  tocHint: "ಆ ಸ್ತೋತ್ರದ ಆರಂಭಿಕ ಪುಟಕ್ಕೆ ಹೋಗಲು ಕ್ಲಿಕ್ ಮಾಡಿ",
  prevPage: "ಹಿಂದಿನ ಪುಟ",
  nextPage: "ಮುಂದಿನ ಪುಟ",
  pageSingle: "ಪುಟ {p} / {total}",
  pageSpread: "ಪುಟಗಳು {l}–{r} / {total}",
  index: "ಸೂಚಿ",
  copy: "ನಕಲಿಸಿ",
  copied: "ನಕಲಿಸಲಾಗಿದೆ",
  allStotrasHeading: "ಎಲ್ಲಾ 9 ಸ್ತೋತ್ರಗಳು",
  translationLabel: "ಅನುವಾದ",
  originalTeluguOption: "ಮೂಲ ತೆಲುಗು ಪಠ್ಯ",
  translationInLangOption: "ಕನ್ನಡ ಅನುವಾದ",
  teluguScript: "ತೆಲುಗು ಲಿಪಿ",
  iastScript: "IAST",
  devanagariScript: "ದೇವನಾಗರಿ",
  verifiedSummaryBadge: "ಸಾರಾಂಶ",
  translationUnavailableNotice:
    "ಕನ್ನಡದಲ್ಲಿ ಸ್ತೋತ್ರದ ಪರಿಶೀಲಿಸಿದ ಅನುವಾದ ಇನ್ನೂ ಸ್ಥಳೀಯ ಆಫ್‌ಲೈನ್ ಸಂಗ್ರಹದಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ. ಕೆಳಗೆ ಮೂಲ ತೆಲುಗು ಪಠ್ಯವನ್ನು ತೋರಿಸಲಾಗಿದೆ.",
  ramaTitle: "ಶ್ರೀ ರಾಮ ಸ್ತೋತ್ರಗಳು",
  ramaSubtitle: "ಭಗವಾನ್ ಶ್ರೀರಾಮನ ಪವಿತ್ರ ಸ್ತೋತ್ರಗಳು ಮತ್ತು ಕವಚಗಳು",
  ramaCoverDescription:
    "ಶ್ರೀ ರಾಮ ರಕ್ಷಾ ಸ್ತೋತ್ರಮ್, ಸಹಸ್ರನಾಮ, ಭುಜಂಗಪ್ರಯಾತ, ರಾಮಾಷ್ಟಕಮ್ ಮತ್ತು ರಾಮ ಹೃದಯಮ್ ಸೇರಿದಂತೆ ಭಗವಾನ್ ಶ್ರೀರಾಮನ 9 ಸಾಂಪ್ರದಾಯಿಕ ಸ್ತೋತ್ರಗಳ ಸಂಪೂರ್ಣ ಸಂಗ್ರಹ.",
  hanumanTitle: "ಹನುಮಾನ್ ಸ್ತೋತ್ರಗಳು",
  hanumanSubtitle: "ಭಗವಾನ್ ಹನುಮಂತನ ಪವಿತ್ರ ಸ್ತೋತ್ರಗಳು ಮತ್ತು ಕವಚಗಳು",
  hanumanCoverDescription:
    "ಶ್ರೀ ಹನುಮಾನ್ ಚಾಲೀಸಾ, ಪಂಚಮುಖ ಹನುಮತ್ ಕವಚಮ್, ಹನುಮತ್ ಸಹಸ್ರನಾಮ, ಸಂಕಟಮೋಚನ ಅಷ್ಟಕಮ್ ಮತ್ತು ಬಡಬಾನಲ ಸ್ತೋತ್ರಮ್ ಸೇರಿದಂತೆ 9 ಪವಿತ್ರ ಹನುಮಾನ್ ಸ್ತೋತ್ರಗಳ ಸಂಪೂರ್ಣ ಸಂಗ್ರಹ.",
  bookSourceNote:
    "ಮೂಲ ಸಂಗ್ರಹದ ಸಾಂಪ್ರದಾಯಿಕ ಕ್ರಮದಲ್ಲಿ ಸಂಪೂರ್ಣವಾಗಿ ಸಂರಕ್ಷಿಸಲಾಗಿದೆ. ಪಾರಾಯಣಕ್ಕೂ ಮೊದಲು ನಿಮ್ಮ ಪ್ರಮಾಣಿತ ಪುಸ್ತಕದೊಂದಿಗೆ ಪರಿಶೀಲಿಸಿ.",
};

const BN: StotraUiStrings = {
  tapToOpen: "খুলতে স্পর্শ করুন",
  read: "পড়ুন",
  sacredStotrasCount: "৯টি পবিত্র স্তোত্র",
  backToBooks: "বইগুলিতে ফিরে যান",
  cover: "প্রচ্ছদ",
  normalView: "সাধারণ দৃশ্য",
  digitalBook: "ডিজিটাল বই",
  contents: "সূচিপত্র",
  tableOfContents: "সূচিপত্র",
  tocHint: "সরাসরি প্রারম্ভিক পৃষ্ঠায় যেতে যেকোনো স্তোত্রে ক্লিক করুন",
  prevPage: "পূর্ববর্তী পৃষ্ঠা",
  nextPage: "পরবর্তী পৃষ্ঠা",
  pageSingle: "পৃষ্ঠা {p} / {total}",
  pageSpread: "পৃষ্ঠা {l}–{r} / {total}",
  index: "সূচি",
  copy: "কপি",
  copied: "কপি হয়েছে",
  allStotrasHeading: "সকল ৯টি স্তোত্র",
  translationLabel: "অনুবাদ",
  originalTeluguOption: "মূল তেলুগু পাঠ",
  translationInLangOption: "বাংলা অনুবাদ",
  teluguScript: "তেলুগু লিপি",
  iastScript: "IAST",
  devanagariScript: "দেবনাগরী",
  verifiedSummaryBadge: "সারসংক্ষেপ",
  translationUnavailableNotice:
    "বাংলায় স্তোত্রের যাচাইকৃত অনুবাদ এখনও স্থানীয় অফলাইন সংগ্রহে উপলব্ধ নয়। নিচে মূল তেলুগু পাঠ দেখানো হয়েছে।",
  ramaTitle: "শ্রী রাম স্তোত্রমালা",
  ramaSubtitle: "ভগবান শ্রীরামের পবিত্র স্তোত্র ও কবচ",
  ramaCoverDescription:
    "শ্রী রাম রক্ষা স্তোত্রম্, সহস্রনাম, ভুজঙ্গপ্রয়াত, রামাষ্টকম্ এবং রাম হৃদয়ম্ সহ ভগবান শ্রীরামের ৯টি ঐতিহ্যবাহী স্তোত্রের সম্পূর্ণ সংকলন।",
  hanumanTitle: "হনুমান স্তোত্রমালা",
  hanumanSubtitle: "ভগবান হনুমানের পবিত্র স্তোত্র ও কবচ",
  hanumanCoverDescription:
    "শ্রী হনুমান চালিসা, পঞ্চমুখ হনুমৎ কবচম্, হনুমৎ সহস্রনাম, সঙ্কটমোচন অষ্টকম্ এবং বড়বানল স্তোত্রম্ সহ ৯টি পবিত্র হনুমান স্তোত্রের সম্পূর্ণ সংকলন।",
  bookSourceNote:
    "মূল সংকলনের ঐতিহ্যবাহী ক্রমে সম্পূর্ণভাবে সংরক্ষিত। পারায়ণের পূর্বে আপনার প্রামাণিক গ্রন্থের সাথে মিলিয়ে নিন।",
};

const MR: StotraUiStrings = {
  tapToOpen: "उघडण्यासाठी स्पर्श करा",
  read: "वाचा",
  sacredStotrasCount: "९ पवित्र स्तोत्रे",
  backToBooks: "पुस्तकांकडे परत जा",
  cover: "मुखपृष्ठ",
  normalView: "सामान्य दृश्य",
  digitalBook: "डिजिटल पुस्तक",
  contents: "अनुक्रमणिका",
  tableOfContents: "अनुक्रमणिका",
  tocHint: "थेट सुरुवातीच्या पानावर जाण्यासाठी कोणत्याही स्तोत्रावर क्लिक करा",
  prevPage: "मागील पान",
  nextPage: "पुढील पान",
  pageSingle: "पान {p} / {total}",
  pageSpread: "पाने {l}–{r} / {total}",
  index: "सूची",
  copy: "कॉपी",
  copied: "कॉपी केले",
  allStotrasHeading: "सर्व ९ स्तोत्रे",
  translationLabel: "भाषांतर",
  originalTeluguOption: "मूळ तेलुगू पाठ",
  translationInLangOption: "मराठी भाषांतर",
  teluguScript: "तेलुगू लिपी",
  iastScript: "IAST",
  devanagariScript: "देवनागरी",
  verifiedSummaryBadge: "सारांश",
  translationUnavailableNotice:
    "मराठीमध्ये स्तोत्राचे प्रमाणित भाषांतर अद्याप स्थानिक ऑफलाइन संग्रहात उपलब्ध नाही. खाली मूळ तेलुगू पाठ दाखवला आहे.",
  ramaTitle: "श्री राम स्तोत्रे",
  ramaSubtitle: "भगवान श्रीरामांची पवित्र स्तोत्रे आणि कवचे",
  ramaCoverDescription:
    "श्री राम रक्षा स्तोत्रम्, सहस्रनाम, भुजंगप्रयात, रामाष्टकम् आणि राम हृदयम् यांसह भगवान श्रीरामांच्या ९ पारंपरिक भक्तिस्तोत्रांचा संपूर्ण संग्रह.",
  hanumanTitle: "हनुमान स्तोत्रे",
  hanumanSubtitle: "भगवान हनुमानांची पवित्र स्तोत्रे आणि कवचे",
  hanumanCoverDescription:
    "श्री हनुमान चालीसा, पंचमुख हनुमत् कवचम्, हनुमत् सहस्रनाम, संकटमोचन अष्टकम् आणि बडबानल स्तोत्रम् यांसह ९ पवित्र हनुमान स्तोत्रांचा संपूर्ण संग्रह.",
  bookSourceNote:
    "मूळ संकलनातील पारंपरिक क्रमाने संपूर्णपणे जतन केलेले. पारायणापूर्वी आपल्या प्रमाणित ग्रंथाशी पडताळणी करा.",
};

const GU: StotraUiStrings = {
  tapToOpen: "ખોલવા માટે સ્પર્શ કરો",
  read: "વાંચો",
  sacredStotrasCount: "૯ પવિત્ર સ્તોત્રો",
  backToBooks: "પુસ્તકો પર પાછા જાઓ",
  cover: "મુખપૃષ્ઠ",
  normalView: "સામાન્ય દૃશ્ય",
  digitalBook: "ડિજિટલ પુસ્તક",
  contents: "અનુક્રમણિકા",
  tableOfContents: "અનુક્રમણિકા",
  tocHint: "સીધા પ્રારંભિક પૃષ્ઠ પર જવા માટે કોઈપણ સ્તોત્ર પર ક્લિક કરો",
  prevPage: "પાછલું પૃષ્ઠ",
  nextPage: "આગલું પૃષ્ઠ",
  pageSingle: "પૃષ્ઠ {p} / {total}",
  pageSpread: "પૃષ્ઠો {l}–{r} / {total}",
  index: "સૂચિ",
  copy: "કૉપિ",
  copied: "કૉપિ થયું",
  allStotrasHeading: "બધા ૯ સ્તોત્રો",
  translationLabel: "અનુવાદ",
  originalTeluguOption: "મૂળ તેલુગુ પાઠ",
  translationInLangOption: "ગુજરાતી અનુવાદ",
  teluguScript: "તેલુગુ લિપિ",
  iastScript: "IAST",
  devanagariScript: "દેવનાગરી",
  verifiedSummaryBadge: "સારાંશ",
  translationUnavailableNotice:
    "ગુજરાતીમાં સ્તોત્રનો પ્રમાણિત અનુવાદ હજી સ્થાનિક ઑફલાઇન સંગ્રહમાં ઉપલબ્ધ નથી. નીચે મૂળ તેલુગુ પાઠ દર્શાવ્યો છે.",
  ramaTitle: "શ્રી રામ સ્તોત્રો",
  ramaSubtitle: "ભગવાન શ્રીરામના પવિત્ર સ્તોત્રો અને કવચ",
  ramaCoverDescription:
    "શ્રી રામ રક્ષા સ્તોત્રમ્, સહસ્રનામ, ભુજંગપ્રયાત, રામાષ્ટકમ્ અને રામ હૃદયમ્ સહિત ભગવાન શ્રીરામના ૯ પરંપરાગત ભક્તિ સ્તોત્રોનો સંપૂર્ણ સંગ્રહ.",
  hanumanTitle: "હનુમાન સ્તોત્રો",
  hanumanSubtitle: "ભગવાન હનુમાનના પવિત્ર સ્તોત્રો અને કવચ",
  hanumanCoverDescription:
    "શ્રી હનુમાન ચાલીસા, પંચમુખ હનુમત્ કવચમ્, હનુમત્ સહસ્રનામ, સંકટમોચન અષ્ટકમ્ અને બડબાનલ સ્તોત્રમ્ સહિત ૯ પવિત્ર હનુમાન સ્તોત્રોનો સંપૂર્ણ સંગ્રહ.",
  bookSourceNote:
    "મૂળ સંગ્રહના પરંપરાગત ક્રમમાં સંપૂર્ણ રીતે સચવાયેલ છે. પારાયણ પહેલાં તમારા પ્રમાણિત પુસ્તક સાથે ચકાસો.",
};

const ML: StotraUiStrings = {
  tapToOpen: "തുറക്കാൻ തൊടുക",
  read: "വായിക്കുക",
  sacredStotrasCount: "9 പവിത്ര സ്തോത്രങ്ങൾ",
  backToBooks: "പുസ്തകങ്ങളിലേക്ക് മടങ്ങുക",
  cover: "മുഖചിത്രം",
  normalView: "സാധാരണ കാഴ്ച",
  digitalBook: "ഡിജിറ്റൽ പുസ്തകം",
  contents: "ഉള്ളടക്കം",
  tableOfContents: "ഉള്ളടക്കം",
  tocHint: "ആ സ്തോത്രത്തിന്റെ ആദ്യ പേജിലേക്ക് പോകാൻ ക്ലിക്ക് ചെയ്യുക",
  prevPage: "മുൻ പേജ്",
  nextPage: "അടുത്ത പേജ്",
  pageSingle: "പേജ് {p} / {total}",
  pageSpread: "പേജുകൾ {l}–{r} / {total}",
  index: "സൂചിക",
  copy: "പകർത്തുക",
  copied: "പകർത്തി",
  allStotrasHeading: "എല്ലാ 9 സ്തോത്രങ്ങളും",
  translationLabel: "വിവർത്തനം",
  originalTeluguOption: "മൂല തെലുങ്ക് പാഠം",
  translationInLangOption: "മലയാളം വിവർത്തനം",
  teluguScript: "തെലുങ്ക് ലിപി",
  iastScript: "IAST",
  devanagariScript: "ദേവനാഗരി",
  verifiedSummaryBadge: "സംഗ്രഹം",
  translationUnavailableNotice:
    "മലയാളത്തിൽ സ്തോത്രത്തിന്റെ സാധൂകരിച്ച വിവർത്തനം പ്രാദേശിക ഓഫ്‌ലൈൻ ശേഖരത്തിൽ ഇതുവരെ ലഭ്യമല്ല. താഴെ മൂല തെലുങ്ക് പാഠം കാണിച്ചിരിക്കുന്നു.",
  ramaTitle: "ശ്രീ രാമ സ്തോത്രങ്ങൾ",
  ramaSubtitle: "ശ്രീരാമന്റെ പവിത്ര സ്തോത്രങ്ങളും കവചങ്ങളും",
  ramaCoverDescription:
    "ശ്രീ രാമ രക്ഷാ സ്തോത്രം, സഹസ്രനാമം, ഭുജംഗപ്രയാതം, രാമാഷ്ടകം, രാമ ഹൃദയം എന്നിവയുൾപ്പെടെ ശ്രീരാമന്റെ 9 പരമ്പരാഗത ഭക്തി സ്തോത്രങ്ങളുടെ സമ്പൂർണ്ണ സമാഹാരം.",
  hanumanTitle: "ഹനുമാൻ സ്തോത്രങ്ങൾ",
  hanumanSubtitle: "ഹനുമാൻ സ്വാമിയുടെ പവിത്ര സ്തോത്രങ്ങളും കവചങ്ങളും",
  hanumanCoverDescription:
    "ശ്രീ ഹനുമാൻ ചാലീസ, പഞ്ചമുഖ ഹനുമത് കവചം, ഹനുമത് സഹസ്രനാമം, സങ്കടമോചന അഷ്ടകം, ബഡബാനല സ്തോത്രം എന്നിവയുൾപ്പെടെ 9 പവിത്ര ഹനുമാൻ സ്തോത്രങ്ങളുടെ സമ്പൂർണ്ണ സമാഹാരം.",
  bookSourceNote:
    "മൂല സമാഹാരത്തിന്റെ പരമ്പരാഗത ക്രമത്തിൽ പൂർണ്ണമായി സംരക്ഷിച്ചിരിക്കുന്നു. പാരായണത്തിന് മുമ്പ് നിങ്ങളുടെ ആധികാരിക പുസ്തകവുമായി ഒത്തുനോക്കുക.",
};

const PA: StotraUiStrings = {
  tapToOpen: "ਖੋਲ੍ਹਣ ਲਈ ਛੋਹਵੋ",
  read: "ਪੜ੍ਹੋ",
  sacredStotrasCount: "9 ਪਵਿੱਤਰ ਸਤੋਤਰ",
  backToBooks: "ਕਿਤਾਬਾਂ 'ਤੇ ਵਾਪਸ ਜਾਓ",
  cover: "ਕਵਰ",
  normalView: "ਆਮ ਦ੍ਰਿਸ਼",
  digitalBook: "ਡਿਜੀਟਲ ਕਿਤਾਬ",
  contents: "ਵਿਸ਼ਾ-ਸੂਚੀ",
  tableOfContents: "ਵਿਸ਼ਾ-ਸੂਚੀ",
  tocHint: "ਸਿੱਧਾ ਸ਼ੁਰੂਆਤੀ ਪੰਨੇ 'ਤੇ ਜਾਣ ਲਈ ਕਿਸੇ ਵੀ ਸਤੋਤਰ 'ਤੇ ਕਲਿੱਕ ਕਰੋ",
  prevPage: "ਪਿਛਲਾ ਪੰਨਾ",
  nextPage: "ਅਗਲਾ ਪੰਨਾ",
  pageSingle: "ਪੰਨਾ {p} / {total}",
  pageSpread: "ਪੰਨੇ {l}–{r} / {total}",
  index: "ਸੂਚੀ",
  copy: "ਕਾਪੀ",
  copied: "ਕਾਪੀ ਹੋ ਗਿਆ",
  allStotrasHeading: "ਸਾਰੇ 9 ਸਤੋਤਰ",
  translationLabel: "ਅਨੁਵਾਦ",
  originalTeluguOption: "ਮੂਲ ਤੇਲਗੂ ਪਾਠ",
  translationInLangOption: "ਪੰਜਾਬੀ ਅਨੁਵਾਦ",
  teluguScript: "ਤੇਲਗੂ ਲਿਪੀ",
  iastScript: "IAST",
  devanagariScript: "ਦੇਵਨਾਗਰੀ",
  verifiedSummaryBadge: "ਸਾਰ",
  translationUnavailableNotice:
    "ਪੰਜਾਬੀ ਵਿੱਚ ਸਤੋਤਰ ਦਾ ਪ੍ਰਮਾਣਿਤ ਅਨੁਵਾਦ ਅਜੇ ਸਥਾਨਕ ਔਫਲਾਈਨ ਸੰਗ੍ਰਹਿ ਵਿੱਚ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਹੇਠਾਂ ਮੂਲ ਤੇਲਗੂ ਪਾਠ ਦਿਖਾਇਆ ਗਿਆ ਹੈ।",
  ramaTitle: "ਸ਼੍ਰੀ ਰਾਮ ਸਤੋਤਰ",
  ramaSubtitle: "ਭਗਵਾਨ ਸ਼੍ਰੀ ਰਾਮ ਦੇ ਪਵਿੱਤਰ ਸਤੋਤਰ ਅਤੇ ਕਵਚ",
  ramaCoverDescription:
    "ਸ਼੍ਰੀ ਰਾਮ ਰਕਸ਼ਾ ਸਤੋਤਰਮ, ਸਹਸ੍ਰਨਾਮ, ਭੁਜੰਗਪ੍ਰਯਾਤ, ਰਾਮਾਸ਼ਟਕਮ ਅਤੇ ਰਾਮ ਹਿਰਦਯਮ ਸਮੇਤ ਭਗਵਾਨ ਸ਼੍ਰੀ ਰਾਮ ਦੇ 9 ਪਰੰਪਰਾਗਤ ਭਗਤੀ ਸਤੋਤਰਾਂ ਦਾ ਸੰਪੂਰਨ ਸੰਗ੍ਰਹਿ।",
  hanumanTitle: "ਹਨੂਮਾਨ ਸਤੋਤਰ",
  hanumanSubtitle: "ਭਗਵਾਨ ਹਨੂਮਾਨ ਦੇ ਪਵਿੱਤਰ ਸਤੋਤਰ ਅਤੇ ਕਵਚ",
  hanumanCoverDescription:
    "ਸ਼੍ਰੀ ਹਨੂਮਾਨ ਚਾਲੀਸਾ, ਪੰਚਮੁਖ ਹਨੁਮਤ ਕਵਚਮ, ਹਨੁਮਤ ਸਹਸ੍ਰਨਾਮ, ਸੰਕਟਮੋਚਨ ਅਸ਼ਟਕਮ ਅਤੇ ਬਡਬਾਨਲ ਸਤੋਤਰਮ ਸਮੇਤ 9 ਪਵਿੱਤਰ ਹਨੂਮਾਨ ਸਤੋਤਰਾਂ ਦਾ ਸੰਪੂਰਨ ਸੰਗ੍ਰਹਿ।",
  bookSourceNote:
    "ਮੂਲ ਸੰਗ੍ਰਹਿ ਦੇ ਪਰੰਪਰਾਗਤ ਕ੍ਰਮ ਵਿੱਚ ਪੂਰੀ ਤਰ੍ਹਾਂ ਸੁਰੱਖਿਅਤ। ਪਾਰਾਇਣ ਤੋਂ ਪਹਿਲਾਂ ਆਪਣੀ ਪ੍ਰਮਾਣਿਕ ਪੁਸਤਕ ਨਾਲ ਮਿਲਾਨ ਕਰੋ।",
};

export const STOTRA_UI_TRANSLATIONS: Record<string, StotraUiStrings> = {
  en: EN,
  te: TE,
  hi: HI,
  ta: TA,
  kn: KN,
  bn: BN,
  mr: MR,
  gu: GU,
  ml: ML,
  pa: PA,
};

export function getStotraUiStrings(langCode: SupportedLanguage): StotraUiStrings {
  return STOTRA_UI_TRANSLATIONS[langCode] ?? EN;
}
