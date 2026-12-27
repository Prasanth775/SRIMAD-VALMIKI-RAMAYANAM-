export type GlobalVoiceLang = "en" | "te" | "hi";

export type GlobalVoiceCommand =
  | {
      type: "NAVIGATE";
      route: string;
      label: Record<GlobalVoiceLang, string>;
    }
  | {
      type: "SEARCH";
      query: string;
    }
  | {
      type: "READ_ALOUD";
      target: "shloka" | "page" | "meaning" | "story";
    }
  | {
      type: "CONTROL";
      action:
        | "scroll_down"
        | "scroll_up"
        | "go_back"
        | "go_home"
        | "stop_speaking"
        | "repeat"
        | "close";
    }
  | {
      type: "CLARIFY_MATCHES";
      query: string;
      options: Array<{ route: string; label: Record<GlobalVoiceLang, string> }>;
    }
  | {
      type: "QUESTION";
      question: string;
    };

export interface NavCommandDef {
  route: string;
  label: Record<GlobalVoiceLang, string>;
  patterns: RegExp[];
  keywords: string[];
}

export const GLOBAL_VOICE_NAV_ROUTES: NavCommandDef[] = [
  {
    route: "/",
    label: { en: "Home", te: "హోమ్", hi: "होम" },
    patterns: [
      /^(?:open|go\s+to|navigate\s+to|show)\s+(?:the\s+)?home(?:\s+page)?$/i,
      /^go\s+home$/i,
      /^(?:హోమ్|హోం)(?:\s+పేజీ)?(?:\s+తెరవండి|\s+కు\s+వెళ్ళండి)?$/,
      /^(?:होम)(?:\s+पेज)?(?:\s+खोलें|\s+पर\s+जाएं)?$/,
    ],
    keywords: ["home", "main page", "start", "హోమ్", "హోం", "होम"],
  },
  {
    route: "/kandas",
    label: {
      en: "Kandas and Slokas",
      te: "కాండలు మరియు శ్లోకాలు",
      hi: "काण्ड और श्लोक",
    },
    patterns: [
      /^(?:open|go\s+to|show)\s+(?:the\s+)?kandas?(?:\s+(?:and|&)\s+sh?lokas?)?$/i,
      /^(?:కాండలు|కాండాలు)(?:\s+మరియు\s+శ్లోకాలు)?(?:\s+తెరవండి)?$/,
      /^(?:काण्ड|कांड)(?:\s+और\s+श्लोक)?(?:\s+खोलें)?$/,
    ],
    keywords: ["kanda", "kandas", "sloka", "slokas", "shloka", "shlokas", "kandalu", "కాండలు", "కాండాలు", "काण्ड", "कांड"],
  },
  {
    route: "/ask",
    label: {
      en: "Ramayana Dharma Samadhana",
      te: "రామాయణ ధర్మ సమాధానం",
      hi: "रामायण धर्म समाधान",
    },
    patterns: [
      /^(?:open|go\s+to|show)\s+(?:the\s+)?(?:ramayana\s+)?(?:dharma\s+samadhana|ask\s+gpt)$/i,
      /^(?:రామాయణ\s+)?ధర్మ\s+సమాధానం(?:\s+తెరవండి)?$/,
      /^(?:रामायण\s+)?धर्म\s+समाधान(?:\s+खोलें)?$/,
    ],
    keywords: ["dharma", "samadhana", "dharma samadhana", "ramayana dharma samadhana", "ask gpt", "gpt", "dharmasamadhana", "ధర్మ సమాధానం", "धर्म समाधान"],
  },
  {
    route: "/topics",
    label: {
      en: "Life Guidance Principles",
      te: "జీవన మార్గదర్శక సూత్రాలు",
      hi: "जीवन मार्गदर्शन सिद्धांत",
    },
    patterns: [
      /^(?:open|go\s+to|show)\s+(?:the\s+)?(?:life\s+guidance\s+)?(?:principles|topics)$/i,
      /^(?:జీవన\s+మార్గదర్శక\s+)?సూత్రాలు(?:\s+తెరవండి)?$/,
      /^(?:जीवन\s+मार्गदर्शन\s+)?सिद्धांत(?:\s+खोलें)?$/,
    ],
    keywords: ["topics", "topic", "principles", "principle", "life guidance", "life guidance principles", "sutralu", "సూత్రాలు", "सिद्धांत"],
  },
  {
    route: "/daily",
    label: {
      en: "Nitya Prerana",
      te: "రామాయణ నిత్య ప్రేరణ",
      hi: "रामायण नित्य प्रेरणा",
    },
    patterns: [
      /^(?:open|go\s+to|show)\s+(?:the\s+)?(?:ramayana\s+)?(?:nitya|daily)\s+prerana$/i,
      /^(?:open|go\s+to|show)\s+(?:the\s+)?daily\s+inspiration$/i,
      /^(?:రామాయణ\s+)?నిత్య\s+ప్రేరణ(?:\s+తెరవండి)?$/,
      /^(?:रामायण\s+)?नित्य\s+प्रेरणा(?:\s+खोलें)?$/,
    ],
    keywords: ["nitya", "prerana", "nitya prerana", "ramayana nitya prerana", "daily", "daily prerana", "daily inspiration", "inspiration", "nityaprerana", "నిత్య ప్రేరణ", "नित्य प्रेरणा"],
  },
  {
    route: "/sthothras",
    label: {
      en: "Sri Rama and Hanuman Sthothras",
      te: "శ్రీరామ మరియు హనుమాన్ స్తోత్రాలు",
      hi: "श्रीराम और हनुमान स्तोत्र",
    },
    patterns: [
      /^(?:open|go\s+to|show)\s+(?:the\s+)?(?:sri\s+rama\s+(?:and\s+hanuman\s+)?)?sth?oth?ras?$/i,
      /^(?:శ్రీరామ\s+)?స్తోత్రాలు(?:\s+తెరవండి)?$/,
      /^(?:श्रीराम\s+)?स्तोत्र(?:\s+खोलें)?$/,
    ],
    keywords: ["sthothras", "sthothra", "stotras", "stotra", "stotram", "stotralu", "sri rama stotras", "sri rama sthothras", "స్తోత్రాలు", "स्तोत्र"],
  },
  {
    route: "/sri-rama-kshethras",
    label: {
      en: "Sri Rama Kshethras",
      te: "శ్రీరామ క్షేత్రాలు",
      hi: "श्रीराम क्षेत्र",
    },
    patterns: [
      /^(?:open|go\s+to|show)\s+(?:the\s+)?(?:sri\s+rama\s+)?ksheth?ras?$/i,
      /^(?:శ్రీరామ\s+)?క్షేత్రాలు(?:\s+తెరవండి)?$/,
      /^(?:श्रीराम\s+)?क्षेत्र(?:\s+खोलें)?$/,
    ],
    keywords: ["kshethras", "kshethra", "kshetras", "kshetra", "sri rama kshethras", "temples", "pilgrimage", "క్షేత్రాలు", "क्षेत्र"],
  },
  {
    route: "/sarga-parayana-punya-phala",
    label: {
      en: "Sarga Parayana",
      te: "సర్గ పారాయణ పుణ్యఫలం",
      hi: "सर्ग पारायण पुण्यफल",
    },
    patterns: [
      /^(?:open|go\s+to|show)\s+(?:the\s+)?(?:sarga\s+)?parayana(?:\s+punya\s+phala)?$/i,
      /^(?:సర్గ\s+)?పారాయణ(?:\s+తెరవండి)?$/,
      /^(?:सर्ग\s+)?पारायण(?:\s+खोलें)?$/,
    ],
    keywords: ["parayana", "sarga parayana", "punya phala", "punyaphala", "parayanam", "పారాయణ", "पारायण"],
  },
  {
    route: "/phalastuthi",
    label: {
      en: "Phalasruthi",
      te: "ఫలశ్రుతి",
      hi: "फलश्रुति",
    },
    patterns: [
      /^(?:open|go\s+to|show)\s+(?:the\s+)?phalas(?:r|t)uthi$/i,
      /^ఫలశ్రుతి(?:\s+తెరవండి)?$/,
      /^फलश्रुति(?:\s+खोलें)?$/,
    ],
    keywords: ["phalasruthi", "phalastuthi", "phalashruti", "ఫలశ్రుతి", "फलश्रुति"],
  },
  {
    route: "/acknowledgement",
    label: {
      en: "Acknowledgement",
      te: "కృతజ్ఞతలు",
      hi: "आभार",
    },
    patterns: [
      /^(?:open|go\s+to|show)\s+(?:the\s+)?acknowledgements?$/i,
      /^కృతజ్ఞతలు(?:\s+తెరవండి)?$/,
      /^आभार(?:\s+खोलें)?$/,
    ],
    keywords: ["acknowledgement", "acknowledgements", "acknowledgment", "credits", "krutagnatalu", "కృతజ్ఞతలు", "आभार"],
  },
];

export function detectSpokenLanguage(text: string, fallback: GlobalVoiceLang): GlobalVoiceLang {
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  return fallback;
}

export function parseGlobalVoiceCommand(rawInput: string): GlobalVoiceCommand | null {
  const clean = (rawInput || "")
    .trim()
    .replace(/[.?!।]+$/, "")
    .replace(/\s+/g, " ");
  if (!clean) return null;

  // 1. Website controls (checked before generic navigation)
  if (/^(?:stop\s+(?:reading|speaking|voice)|shut\s+up|quiet)$/i.test(clean) || /(?:చదవడం\s+ఆపండి|మాట్లాడటం\s+ఆపండి|ఆపండి|पढ़ना\s+बंद\s+करें|बोलना\s+बंद\s+करें|रुकिए)/.test(clean)) {
    return { type: "CONTROL", action: "stop_speaking" };
  }
  if (/^scroll\s+down$/i.test(clean) || /(?:క్రిందికి\s+స్క్రోల్|కిందికి\s+వెళ్ళండి|नीचे\s+स्क्रॉल)/.test(clean)) {
    return { type: "CONTROL", action: "scroll_down" };
  }
  if (/^scroll\s+up$/i.test(clean) || /(?:పైకి\s+స్క్రోల్|పైకి\s+వెళ్ళండి|ऊपर\s+स्क्रॉल)/.test(clean)) {
    return { type: "CONTROL", action: "scroll_up" };
  }
  if (/^go\s+back$/i.test(clean) || /(?:వెనక్కి\s+వెళ్ళండి|पीछे\s+जाएं)/.test(clean)) {
    return { type: "CONTROL", action: "go_back" };
  }
  if (/^repeat(?:\s+that)?$/i.test(clean) || /(?:మళ్ళీ\s+చెప్పండి|दोहराएं)/.test(clean)) {
    return { type: "CONTROL", action: "repeat" };
  }
  if (/^close(?:\s+the)?\s+(?:voice\s+)?assistant$/i.test(clean) || /(?:వాయిస్\s+అసిస్టెంట్\s+మూసివేయండి|वॉयस\s+असिस्टेंट\s+बंद\s+करें)/.test(clean)) {
    return { type: "CONTROL", action: "close" };
  }

  // 2. Exact Navigation commands
  for (const nav of GLOBAL_VOICE_NAV_ROUTES) {
    if (nav.patterns.some((rx) => rx.test(clean))) {
      return { type: "NAVIGATE", route: nav.route, label: nav.label };
    }
  }

  // 2b. Partial-name page matching (handles "nitya", "prerana", "kanda", "dharma", "topics", "open nitya", etc.)
  const navQuery = clean
    .replace(/^(?:open|go\s+to|navigate\s+to|show|take\s+me\s+to)\s+(?:the\s+)?/i, "")
    .trim()
    .toLowerCase();

  if (navQuery && navQuery.length >= 3 && !/^(?:who|what|why|how|when|where|tell|describe|explain)\b/i.test(clean)) {
    const exactMatches = GLOBAL_VOICE_NAV_ROUTES.filter((nav) =>
      nav.keywords.some((kw) => kw.toLowerCase() === navQuery)
    );
    if (exactMatches.length === 1) {
      return { type: "NAVIGATE", route: exactMatches[0].route, label: exactMatches[0].label };
    }
    if (exactMatches.length > 1) {
      return {
        type: "CLARIFY_MATCHES",
        query: navQuery,
        options: exactMatches.map((m) => ({ route: m.route, label: m.label })),
      };
    }

    const prefixOrPartialMatches = GLOBAL_VOICE_NAV_ROUTES.filter((nav) =>
      nav.keywords.some(
        (kw) =>
          kw.toLowerCase().startsWith(navQuery) ||
          kw.toLowerCase().split(/\s+/).some((tok) => tok === navQuery || (navQuery.length >= 4 && tok.startsWith(navQuery)))
      )
    );
    if (prefixOrPartialMatches.length === 1) {
      return {
        type: "NAVIGATE",
        route: prefixOrPartialMatches[0].route,
        label: prefixOrPartialMatches[0].label,
      };
    }
    if (prefixOrPartialMatches.length > 1) {
      return {
        type: "CLARIFY_MATCHES",
        query: navQuery,
        options: prefixOrPartialMatches.map((m) => ({ route: m.route, label: m.label })),
      };
    }
  }

  // 2c. Standalone content/character topic term (e.g. "hanuman") -> Global Voice Search for Hanuman-related content
  if (/^(?:hanuman|sri\s+hanuman|anjaneya|rama|sita|lakshmana|bharata|ravana)$/i.test(clean)) {
    return { type: "SEARCH", query: clean };
  }

  // 3. Read aloud commands
  if (/^read\s+(?:this\s+|the\s+)?s[hl]loka$/i.test(clean) || /శ్లోకం\s+చదవండి|श्लोक\s+पढ़ें/.test(clean)) {
    return { type: "READ_ALOUD", target: "shloka" };
  }
  if (/^read\s+(?:this\s+|the\s+)?meaning$/i.test(clean) || /అర్థం\s+చదవండి|अर्थ\s+पढ़ें/.test(clean)) {
    return { type: "READ_ALOUD", target: "meaning" };
  }
  if (/^read\s+(?:this\s+|the\s+)?story$/i.test(clean) || /కథ\s+చదవండి|कथा\s+पढ़ें/.test(clean)) {
    return { type: "READ_ALOUD", target: "story" };
  }
  if (/^read\s+(?:this\s+|the\s+)?page$/i.test(clean) || /పేజీ\s+చదవండి|पेज\s+पढ़ें/.test(clean)) {
    return { type: "READ_ALOUD", target: "page" };
  }

  // 4. Global Voice Search
  const enSearch = clean.match(/^(?:search(?:\s+for)?|find|look\s+up)\s+(.+)$/i);
  if (enSearch && enSearch[1]?.trim()) {
    return { type: "SEARCH", query: enSearch[1].trim() };
  }
  const teSearch = clean.match(/^(.+?)\s+(?:వెతకండి|శోధించండి)$/);
  if (teSearch && teSearch[1]?.trim()) {
    return { type: "SEARCH", query: teSearch[1].trim() };
  }
  const hiSearch = clean.match(/^(.+?)\s+(?:खोजें|ढूंढें)$/);
  if (hiSearch && hiSearch[1]?.trim()) {
    return { type: "SEARCH", query: hiSearch[1].trim() };
  }

  // 5. Ramayana question fallback
  return { type: "QUESTION", question: clean };
}

export function extractVisiblePageContent(
  doc: Document,
  target: "shloka" | "page" | "meaning" | "story"
): string {
  const root = doc.querySelector("main") || doc.body;
  if (!root) return "";

  if (target === "shloka") {
    const shlokaEl =
      root.querySelector('[lang="sa"]') ||
      root.querySelector('[data-testid*="shloka"]') ||
      root.querySelector(".font-devanagari");
    const txt = shlokaEl?.textContent?.trim();
    if (txt) return txt;
  }

  if (target === "meaning") {
    const meaningEl =
      root.querySelector('[data-testid*="meaning"]') ||
      root.querySelector('[data-testid="direct-factual-answer-body"]') ||
      root.querySelector('[data-testid="shloka-explanation-answer"]');
    const txt = meaningEl?.textContent?.trim();
    if (txt) return txt;
  }

  if (target === "story") {
    const storyEl =
      root.querySelector('[data-testid="incident-story"]') ||
      root.querySelector('[data-testid="direct-factual-answer-body"]') ||
      root.querySelector("article");
    const txt = storyEl?.textContent?.trim();
    if (txt) return txt;
  }

  const rawText = (root.textContent || "").replace(/\s+/g, " ").trim();
  return rawText.slice(0, 1200);
}
