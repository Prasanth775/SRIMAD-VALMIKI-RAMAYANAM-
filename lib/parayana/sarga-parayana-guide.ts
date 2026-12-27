import { getSargaDescription } from "@/lib/corpus/sarga-descriptions";

const KANDA_SLUGS: Record<number, string> = {
  1: "bala-kanda",
  2: "ayodhya-kanda",
  3: "aranya-kanda",
  4: "kishkindha-kanda",
  5: "sundara-kanda",
  6: "yuddha-kanda",
  7: "uttara-kanda",
};

export interface ParayanaKandaRow {
  kandaNumber: number;
  kandaSlug: string;
  themes: string;
  themesTe: string;
  application: string;
  applicationTe: string;
}

export interface ParayanaReferenceItem {
  id: string;
  categoryNumber: number;
  no: number;
  situation: string;
  situationTe: string;
  kandaNumber: number;
  kandaSlug: string;
  kandaLabel: string;
  sargaDisplay: string;
  primarySarga: number | null;
  episode: string;
  episodeTe: string;
  editionDependent: boolean;
  verifiedInLocalCorpus: boolean;
  secondaryHref?: string;
}

export interface ParayanaCategory {
  number: number;
  id: string;
  tocId: string;
  titleKey: string;
  titleEn: string;
  titleTe: string;
  iconName:
    | "briefcase"
    | "heart-handshake"
    | "coins"
    | "users"
    | "graduation-cap"
    | "crown"
    | "heart-pulse"
    | "shield-alert"
    | "handshake"
    | "sparkles";
  items: ParayanaReferenceItem[];
}

export interface TraditionalEpisodeItem {
  no: number;
  kandaNumber: number;
  kandaSlug: string;
  kandaLabel: string;
  sargaDisplay: string;
  primarySarga: number | null;
  episodeName: string;
  episodeNameTe: string;
  editionDependent: boolean;
  verifiedInLocalCorpus: boolean;
}

export interface QuickReferenceTarget {
  label: string;
  labelTe: string;
  kandaNumber: number;
  kandaSlug: string;
  primarySarga: number | null;
  editionDependent: boolean;
  verifiedInLocalCorpus: boolean;
  kandaFallbackHref?: string;
}

export interface QuickReferenceItem {
  id: string;
  intention: string;
  intentionTe: string;
  targets: QuickReferenceTarget[];
}

export interface SevenDayParayanamItem {
  day: number;
  reading: string;
  readingTe: string;
  intention: string;
  intentionTe: string;
  kandaNumber: number;
  primarySarga: number;
}

export interface DailyPracticeStep {
  step: number;
  text: string;
  textTe: string;
}

/**
 * Centralized Sarga route resolver for the Parayana Guide.
 * Generates an individual Sarga route ONLY when verifiedInLocalCorpus is true
 * and the Sarga exists in the local 648-Sarga corpus.
 */
export function resolveParayanaSargaRoute(
  kandaNumber: number,
  primarySarga: number | null,
  verifiedInLocalCorpus: boolean
): string | null {
  if (!verifiedInLocalCorpus || primarySarga === null || !Number.isInteger(primarySarga)) {
    return null;
  }
  const slug = KANDA_SLUGS[kandaNumber];
  if (!slug) return null;
  const desc = getSargaDescription(kandaNumber, primarySarga);
  if (!desc) return null;
  return `/kandas/${slug}/${primarySarga}`;
}

export function getKandaNumberFromSlug(slug: string): number | null {
  const entry = Object.entries(KANDA_SLUGS).find(([, s]) => s === slug);
  return entry ? Number(entry[0]) : null;
}

/**
 * Resolves a verified Sarga range (e.g. "30–36") to its dedicated Sarga
 * Selection page route `/sarga-selection/<kanda-slug>/<start>-<end>`.
 */
export function resolveParayanaSelectionRoute(
  kandaNumber: number,
  displayOrLabel: string,
  verifiedInLocalCorpus: boolean
): string | null {
  const expanded = expandVerifiedSargaRange(kandaNumber, displayOrLabel, verifiedInLocalCorpus);
  if (!expanded || expanded.links.length <= 1) return null;
  const slug = KANDA_SLUGS[kandaNumber];
  if (!slug) return null;
  const first = expanded.links[0].sargaNumber;
  const last = expanded.links[expanded.links.length - 1].sargaNumber;
  return `/sarga-selection/${slug}/${first}-${last}`;
}

export interface ParayanaReturnContext {
  viewMode: "book" | "normal";
  pageNumber: number;
  finderOpen?: boolean;
}

/**
 * Attaches originating view/page/finder query params to a Sarga Selection URL
 * so returning from `/sarga-selection/...` can reliably restore exact position.
 */
export function buildSargaSelectionHref(
  selectionBaseHref: string,
  context?: ParayanaReturnContext
): string {
  if (!context) return selectionBaseHref;
  const params = new URLSearchParams();
  params.set("returnView", context.viewMode);
  if (context.viewMode === "book") {
    params.set("returnPage", String(Math.max(1, Math.floor(context.pageNumber))));
  }
  if (context.finderOpen) {
    params.set("returnFinder", "1");
  }
  return `${selectionBaseHref}?${params.toString()}`;
}

/**
 * Builds the fallback return URL back to `/sarga-parayana-punya-phala` from
 * `/sarga-selection/...` search params (defaults cleanly to `/sarga-parayana-punya-phala`).
 */
export function buildParayanaReturnHref(searchString: string): string {
  const params = new URLSearchParams(searchString.startsWith("?") ? searchString.slice(1) : searchString);
  const returnView = params.get("returnView");
  const returnPage = params.get("returnPage");
  const returnFinder = params.get("returnFinder");

  if (returnView !== "book" && returnView !== "normal") {
    return "/sarga-parayana-punya-phala";
  }

  const out = new URLSearchParams();
  out.set("view", returnView);
  if (returnView === "book" && returnPage && /^\d+$/.test(returnPage)) {
    out.set("page", returnPage);
  }
  if (returnFinder === "1") {
    out.set("finder", "1");
  }
  return `/sarga-parayana-punya-phala?${out.toString()}`;
}

export interface ExpandedSargaLink {
  sargaNumber: number;
  label: string;
  href: string;
}

export interface ExpandedSargaRangeResult {
  prefixText: string | null;
  links: ExpandedSargaLink[];
}

/**
 * Expands an explicitly provided, valid Sarga range (e.g. "30–36" or
 * "Sundara Kanda 27–36" or "Sargas 1–5") into individual, corpus-verified
 * Sarga links. Returns null if not a range or if any Sarga is unverified.
 */
export function expandVerifiedSargaRange(
  kandaNumber: number,
  displayOrLabel: string,
  verifiedInLocalCorpus: boolean
): ExpandedSargaRangeResult | null {
  if (!verifiedInLocalCorpus) return null;
  const trimmed = (displayOrLabel || "").trim();
  const match = trimmed.match(/^(.*?)(\d+)\s*[–-]\s*(\d+)$/);
  if (!match) return null;

  const prefixRaw = match[1].trim();
  const start = Number(match[2]);
  const end = Number(match[3]);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start >= end || end - start > 30) {
    return null;
  }

  const links: ExpandedSargaLink[] = [];
  for (let s = start; s <= end; s++) {
    const href = resolveParayanaSargaRoute(kandaNumber, s, true);
    if (!href) return null;
    links.push({ sargaNumber: s, label: String(s), href });
  }

  return {
    prefixText: prefixRaw.length > 0 ? prefixRaw : null,
    links,
  };
}

export const PARAYANA_KANDAS: ParayanaKandaRow[] = [
  {
    kandaNumber: 1,
    kandaSlug: "bala-kanda",
    themes: "Birth, education, marriage, character, new beginnings",
    themesTe: "జననం, విద్య, వివాహం, శీలం, నూతన ఆరంభాలు",
    application: "Building a strong foundation",
    applicationTe: "బలమైన జీవిత పునాదిని నిర్మించుకోవడం",
  },
  {
    kandaNumber: 2,
    kandaSlug: "ayodhya-kanda",
    themes: "Family, sacrifice, duty, difficult decisions",
    themesTe: "కుటుంబం, త్యాగం, కర్తవ్యం, కఠిన నిర్ణయాలు",
    application: "Handling personal and professional responsibilities",
    applicationTe: "వ్యక్తిగత మరియు వృత్తిపరమైన బాధ్యతలను నిర్వహించడం",
  },
  {
    kandaNumber: 3,
    kandaSlug: "aranya-kanda",
    themes: "Adversity, danger, loss, courage, sacrifice",
    themesTe: "ఆపదలు, భయం, నష్టం, ధైర్యం, త్యాగం",
    application: "Facing unexpected difficulties",
    applicationTe: "అనూహ్య కష్టాలను ధైర్యంగా ఎదుర్కోవడం",
  },
  {
    kandaNumber: 4,
    kandaSlug: "kishkindha-kanda",
    themes: "Friendship, alliances, teamwork, restoration",
    themesTe: "మైత్రి, పొత్తులు, జట్టుకృషి, పునరుద్ధరణ",
    application: "Collaboration and rebuilding life",
    applicationTe: "సహకారం మరియు జీవితాన్ని పునర్నిర్మించుకోవడం",
  },
  {
    kandaNumber: 5,
    kandaSlug: "sundara-kanda",
    themes: "Courage, hope, intelligence, communication, devotion",
    themesTe: "ధైర్యం, ఆశ, బుద్ధికుశలత, సంభాషణా నైపుణ్యం, భక్తి",
    application: "Overcoming obstacles and restoring confidence",
    applicationTe: "అడ్డంకులను అధిగమించి ఆత్మవిశ్వాసాన్ని పొందడం",
  },
  {
    kandaNumber: 6,
    kandaSlug: "yuddha-kanda",
    themes: "Conflict, justice, victory, responsibility, restoration",
    themesTe: "సంఘర్షణ, న్యాయం, విజయం, బాధ్యత, ధర్మ స్థాపన",
    application: "Facing major challenges and achieving goals",
    applicationTe: "పెద్ద సవాళ్లను ఎదుర్కొని లక్ష్యాలను సాధించడం",
  },
  {
    kandaNumber: 7,
    kandaSlug: "uttara-kanda",
    themes: "Governance, moral questions, renunciation, consequences",
    themesTe: "పాలన, నైతిక ప్రశ్నలు, త్యాగం, కర్మఫలాలు",
    application: "Ethical leadership and reflection",
    applicationTe: "నైతిక నాయకత్వం మరియు ఆత్మపరిశీలన",
  },
];

function ref(
  categoryNumber: number,
  no: number,
  situation: string,
  situationTe: string,
  kandaNumber: number,
  kandaSlug: string,
  kandaLabel: string,
  sargaDisplay: string,
  primarySarga: number | null,
  episode: string,
  episodeTe: string,
  editionDependent = false,
  verifiedInLocalCorpus = true,
  secondaryHref?: string
): ParayanaReferenceItem {
  return {
    id: `sec${categoryNumber}-${no}`,
    categoryNumber,
    no,
    situation,
    situationTe,
    kandaNumber,
    kandaSlug,
    kandaLabel,
    sargaDisplay,
    primarySarga,
    episode,
    episodeTe,
    editionDependent,
    verifiedInLocalCorpus,
    secondaryHref,
  };
}

export const PARAYANA_CATEGORIES: ParayanaCategory[] = [
  {
    number: 2,
    id: "sec-2",
    tocId: "sec-2",
    titleKey: "parayana.cat2",
    titleEn: "Employment, Career and Professional Success",
    titleTe: "ఉద్యోగం, వృత్తి మరియు వృత్తిపరమైన విజయం",
    iconName: "briefcase",
    items: [
      ref(2, 1, "Employment opportunities", "ఉద్యోగ అవకాశాలు", 5, "sundara-kanda", "Sundara", "1", 1, "Sagara Langanam – courage to begin", "సాగర లంఘనం – ప్రారంభ ధైర్యం"),
      ref(2, 2, "Job interviews", "ఉద్యోగ ఇంటర్వ్యూలు", 5, "sundara-kanda", "Sundara", "30–36", 30, "Communication and confidence", "సంభాషణా నైపుణ్యం మరియు ఆత్మవిశ్వాసం"),
      ref(2, 3, "Career growth", "వృత్తి అభివృద్ధి", 4, "kishkindha-kanda", "Kishkindha", "26", 26, "Sugriva Pattabhishekam", "సుగ్రీవ పట్టాభిషేకం"),
      ref(2, 4, "Professional success", "వృత్తిపరమైన విజయం", 5, "sundara-kanda", "Sundara", "1", 1, "Hanuman's determination", "హనుమంతుని దృఢ సంకల్పం"),
      ref(2, 5, "Leadership position", "నాయకత్వ స్థానం", 6, "yuddha-kanda", "Yuddha", "131", 131, "Rama Pattabhishekam", "శ్రీరామ పట్టాభిషేకం", true, true),
      ref(2, 6, "New opportunities", "నూతన అవకాశాలు", 1, "bala-kanda", "Bala", "18", 18, "Sri Rama Avatara", "శ్రీరామ అవతారం"),
      ref(2, 7, "Teamwork", "జట్టుకృషి", 4, "kishkindha-kanda", "Kishkindha", "3–6", 3, "Rama–Sugriva friendship", "రామ–సుగ్రీవ మైత్రి"),
      ref(2, 8, "Strategic thinking", "వ్యూహాత్మక ఆలోచన", 5, "sundara-kanda", "Sundara", "30", 30, "Hanuman's decision-making", "హనుమంతుని విచక్షణా శక్తి"),
      ref(2, 9, "Career restoration", "వృత్తి పునరుద్ధరణ", 4, "kishkindha-kanda", "Kishkindha", "26", 26, "Regaining the kingdom", "రాజ్యాన్ని తిరిగి పొందడం"),
      ref(2, 10, "Achievement after struggle", "కృషి తర్వాత విజయం", 6, "yuddha-kanda", "Yuddha", "131", 131, "Rama Rajya", "రామరాజ్యం", true, true),
      ref(2, 11, "Success in goals and undertakings", "లక్ష్యాలు మరియు కార్యాలలో విజయం", 1, "bala-kanda", "Bala", "75, 76", 75, "Sri Rama–Parashurama encounter", "శ్రీరామ–పరశురామ సంవాదం"),
    ],
  },
  {
    number: 3,
    id: "sec-3",
    tocId: "sec-3",
    titleKey: "parayana.cat3",
    titleEn: "Depression, Emotional Strength and Mental Peace",
    titleTe: "నిరాశ, మానసిక బలం మరియు మనశ్శాంతి",
    iconName: "heart-handshake",
    items: [
      ref(3, 1, "Depression and hopelessness", "నిరాశ మరియు నిస్పృహ", 5, "sundara-kanda", "Sundara", "27", 27, "Trijata's dream", "త్రిజట స్వప్నం"),
      ref(3, 2, "Loneliness", "ఒంటరితనం", 5, "sundara-kanda", "Sundara", "28–29", 28, "Sita's suffering", "సీతాదేవి వేదన"),
      ref(3, 3, "Emotional strength", "మానసిక స్థైర్యం", 5, "sundara-kanda", "Sundara", "31–35", 31, "Hanuman reassures Sita", "సీతకు హనుమంతుని ధైర్యవచనం"),
      ref(3, 4, "Restoring hope", "ఆశను పునరుద్ధరించడం", 5, "sundara-kanda", "Sundara", "36", 36, "Rama's ring", "రాముని ముద్రిక"),
      ref(3, 5, "Anxiety and fear", "ఆందోళన మరియు భయం", 5, "sundara-kanda", "Sundara", "1", 1, "Hanuman's courage", "హనుమంతుని ధైర్యం"),
      ref(3, 6, "Patience", "సహనం", 5, "sundara-kanda", "Sundara", "15–16", 15, "Sita's endurance", "సీతాదేవి ఓర్పు"),
      ref(3, 7, "Sadness and separation", "దుఃఖం మరియు వియోగం", 5, "sundara-kanda", "Sundara", "27–36", 27, "Hope and reassurance", "ఆశ మరియు ఓదార్పు"),
      ref(3, 8, "Self-confidence", "ఆత్మవిశ్వాసం", 5, "sundara-kanda", "Sundara", "1–4", 1, "Hanuman's determination", "హనుమంతుని నిశ్చయబుద్ధి"),
      ref(3, 9, "Mental resilience", "మానసిక ధృడత్వం", 2, "ayodhya-kanda", "Ayodhya", "18–20", 18, "Rama's composure", "శ్రీరాముని ప్రశాంత చిత్తం"),
      ref(3, 10, "Inner peace", "అంతఃశాంతి", 6, "yuddha-kanda", "Yuddha", "131", 131, "Restoration of peace", "శాంతి పునరుద్ధరణ", true, true),
      ref(3, 11, "Relief from all sorrows", "సకల దుఃఖాల నుండి విముక్తి", 6, "yuddha-kanda", "Yuddha", "116", 116, "Reunion and relief from sorrow", "పునఃసమాగమం మరియు దుఃఖ నివారణ"),
    ],
  },
  {
    number: 4,
    id: "sec-4",
    tocId: "sec-4",
    titleKey: "parayana.cat4",
    titleEn: "Financial Prosperity and Business Development",
    titleTe: "ఆర్థిక శ్రేయస్సు మరియు వ్యాపార అభివృద్ధి",
    iconName: "coins",
    items: [
      ref(4, 1, "Financial stability", "ఆర్థిక స్థిరత్వం", 6, "yuddha-kanda", "Yuddha", "131", 131, "Rama Rajya", "రామరాజ్యం", true, true),
      ref(4, 2, "Business development", "వ్యాపార అభివృద్ధి", 5, "sundara-kanda", "Sundara", "1", 1, "Taking up difficult missions", "కఠిన కార్యాలను స్వీకరించడం"),
      ref(4, 3, "Business opportunities", "వ్యాపార అవకాశాలు", 5, "sundara-kanda", "Sundara", "2–3", 2, "Exploring Lanka", "లంకా అన్వేషణ"),
      ref(4, 4, "Organizational restructuring", "సంస్థాగత పునర్వ్యవస్థీకరణ", 4, "kishkindha-kanda", "Kishkindha", "26", 26, "Sugriva's restoration", "సుగ్రీవుని పునరుద్ధరణ"),
      ref(4, 5, "Strategic partnerships", "వ్యూహాత్మక భాగస్వామ్యాలు", 4, "kishkindha-kanda", "Kishkindha", "3–6", 3, "Friendship and alliance", "మైత్రి మరియు కూటమి"),
      ref(4, 6, "Resource management", "వనరుల నిర్వహణ", 6, "yuddha-kanda", "Yuddha", "131", 131, "Righteous administration", "ధర్మబద్ధమైన పరిపాలన", true, true),
      ref(4, 7, "Overcoming business obstacles", "వ్యాపార అడ్డంకులను అధిగమించడం", 5, "sundara-kanda", "Sundara", "1", 1, "Crossing the ocean", "సముద్ర తరణం"),
      ref(4, 8, "Responsible leadership", "బాధ్యతాయుత నాయకత్వం", 6, "yuddha-kanda", "Yuddha", "19", 19, "Vibhishana Sharanagati", "విభీషణ శరణాగతి"),
      ref(4, 9, "Getting money when in need", "అవసర సమయంలో ధనప్రాప్తి", 2, "ayodhya-kanda", "Ayodhya", "32", 32, "Charitable gifts before exile", "వనవాస పూర్వ దానధర్మాలు"),
    ],
  },
  {
    number: 5,
    id: "sec-5",
    tocId: "sec-5",
    titleKey: "parayana.cat5",
    titleEn: "Marriage and Family Relationships",
    titleTe: "వివాహం మరియు కుటుంబ సంబంధాలు",
    iconName: "users",
    items: [
      ref(5, 1, "Marriage", "వివాహం", 1, "bala-kanda", "Bala", "73", 73, "Sita Rama Kalyanam", "సీతారామ కల్యాణం"),
      ref(5, 2, "Marital harmony", "దాంపత్య సామరస్యం", 2, "ayodhya-kanda", "Ayodhya", "40", 40, "Sita accompanies Rama", "రామునితో సీతాదేవి వనగమనం"),
      ref(5, 3, "Family happiness", "కుటుంబ సంతోషం", 6, "yuddha-kanda", "Yuddha", "131", 131, "Rama's return", "శ్రీరాముని పునరాగమనం", true, true),
      ref(5, 4, "Brotherhood", "సోదరభావం", 2, "ayodhya-kanda", "Ayodhya", "99", 99, "Bharata meets Rama", "భరతుడు రాముని కలుసుకోవడం"),
      ref(5, 5, "Family responsibilities", "కుటుంబ బాధ్యతలు", 2, "ayodhya-kanda", "Ayodhya", "113–115", 113, "Bharata's devotion", "భరతుని భక్తి"),
      ref(5, 6, "Love and commitment", "ప్రేమ మరియు నిబద్ధత", 5, "sundara-kanda", "Sundara", "36", 36, "Rama's message to Sita", "సీతకు రాముని సందేశం"),
      ref(5, 7, "Family reunion", "కుటుంబ సమాగమం", 6, "yuddha-kanda", "Yuddha", "131", 131, "Rama Pattabhishekam", "శ్రీరామ పట్టాభిషేకం", true, true),
      ref(5, 8, "Children's blessings", "సంతాన ఆశీర్వాదం", 1, "bala-kanda", "Bala", "18", 18, "Sri Rama's birth", "శ్రీరాముని జననం"),
      ref(5, 9, "Correcting children's behaviour", "పిల్లల ప్రవర్తనను సరిదిద్దడం", 2, "ayodhya-kanda", "Ayodhya", "1, 2", 1, "Sri Rama's noble conduct and virtues", "శ్రీరాముని సత్ప్రవర్తన మరియు సద్గుణాలు"),
      ref(5, 10, "Childlessness, to conceive (Putrakameshti)", "సంతాన ప్రాప్తి (పుత్రకామేష్టి)", 1, "bala-kanda", "Bala", "15, 16", 15, "Putrakameshti Yaga", "పుత్రకామేష్టి యాగం"),
    ],
  },
  {
    number: 6,
    id: "sec-6",
    tocId: "sec-6",
    titleKey: "parayana.cat6",
    titleEn: "Education, Knowledge and Intelligence",
    titleTe: "విద్య, జ్ఞానం మరియు బుద్ధికుశలత",
    iconName: "graduation-cap",
    items: [
      ref(6, 1, "Knowledge and wisdom", "జ్ఞానం మరియు వివేకం", 1, "bala-kanda", "Bala", "1", 1, "Valmiki–Narada conversation", "వాల్మీకి–నారద సంవాదం"),
      ref(6, 2, "Learning under a mentor", "గురువు వద్ద విద్యాభ్యాసం", 1, "bala-kanda", "Bala", "22–24", 22, "Vishwamitra guides Rama", "రామునికి విశ్వామిత్రుని మార్గదర్శకత్వం"),
      ref(6, 3, "Concentration", "ఏకాగ్రత", 5, "sundara-kanda", "Sundara", "1", 1, "Hanuman's preparation", "హనుమంతుని సంసిద్ధత"),
      ref(6, 4, "Intelligence", "బుద్ధిశక్తి", 5, "sundara-kanda", "Sundara", "30", 30, "Hanuman's reasoning", "హనుమంతుని తర్కబుద్ధి"),
      ref(6, 5, "Communication skills", "సంభాషణా నైపుణ్యం", 5, "sundara-kanda", "Sundara", "35–36", 35, "Hanuman's message", "హనుమంతుని సందేశం"),
      ref(6, 6, "Analytical thinking", "విశ్లేషణాత్మక ఆలోచన", 5, "sundara-kanda", "Sundara", "30", 30, "Choosing the right approach", "సరైన విధానాన్ని ఎంచుకోవడం"),
      ref(6, 7, "Discipline", "క్రమశిక్షణ", 1, "bala-kanda", "Bala", "22–24", 22, "Training under Vishwamitra", "విశ్వామిత్రుని వద్ద శిక్షణ"),
    ],
  },
  {
    number: 7,
    id: "sec-7",
    tocId: "sec-7",
    titleKey: "parayana.cat7",
    titleEn: "Leadership, Administration and Governance",
    titleTe: "నాయకత్వం, పరిపాలన మరియు పాలనా దక్షత",
    iconName: "crown",
    items: [
      ref(7, 1, "Leadership development", "నాయకత్వ వికాసం", 1, "bala-kanda", "Bala", "1", 1, "Ideal qualities of Rama", "శ్రీరాముని ఆదర్శ గుణాలు"),
      ref(7, 2, "Organizational leadership", "సంస్థాగత నాయకత్వం", 4, "kishkindha-kanda", "Kishkindha", "26", 26, "Sugriva Pattabhishekam", "సుగ్రీవ పట్టాభిషేకం"),
      ref(7, 3, "Ethical decision-making", "నైతిక నిర్ణయాలు తీసుకోవడం", 6, "yuddha-kanda", "Yuddha", "19", 19, "Vibhishana Sharanagati", "విభీషణ శరణాగతి"),
      ref(7, 4, "Governance", "పరిపాలన", 6, "yuddha-kanda", "Yuddha", "131", 131, "Rama Pattabhishekam", "శ్రీరామ పట్టాభిషేకం", true, true),
      ref(7, 5, "Responsibility", "బాధ్యత", 2, "ayodhya-kanda", "Ayodhya", "18–20", 18, "Rama accepts his duty", "రాముడు కర్తవ్యాన్ని స్వీకరించడం"),
      ref(7, 6, "Strategic alliances", "వ్యూహాత్మక పొత్తులు", 4, "kishkindha-kanda", "Kishkindha", "3–6", 3, "Rama–Sugriva alliance", "రామ–సుగ్రీవ మైత్రి"),
      ref(7, 7, "Public welfare", "ప్రజా సంక్షేమం", 7, "uttara-kanda", "Uttara", "41", 41, "Righteous administration", "ధర్మబద్ధమైన పరిపాలన"),
      ref(7, 8, "Managing conflict", "విభేదాలను పరిష్కరించడం", 6, "yuddha-kanda", "Yuddha", "19", 19, "Vibhishana's acceptance", "విభీషణుని స్వీకారం"),
      ref(7, 9, "Work stuck with offices or officials", "కార్యాలయాలు లేదా అధికారుల వద్ద ఆగిన పనులు", 2, "ayodhya-kanda", "Ayodhya", "100", 100, "Kachit Sarga – administrative counsel", "కచ్చిత్ సర్గ – పరిపాలనా మార్గదర్శనం"),
    ],
  },
  {
    number: 8,
    id: "sec-8",
    tocId: "sec-8",
    titleKey: "parayana.cat8",
    titleEn: "Health, Recovery and Courage During Illness",
    titleTe: "ఆరోగ్యం, కోలుకోవడం మరియు అనారోగ్యంలో ధైర్యం",
    iconName: "heart-pulse",
    items: [
      ref(8, 1, "Mental strength during illness", "అనారోగ్యంలో మానసిక బలం", 5, "sundara-kanda", "Sundara", "1", 1, "Hanuman's determination", "హనుమంతుని దృఢ సంకల్పం"),
      ref(8, 2, "Courage during suffering", "బాధలో ధైర్యం", 3, "aranya-kanda", "Aranya", "68", 68, "Jatayu's sacrifice", "జటాయువు త్యాగం"),
      ref(8, 3, "Prayers for recovery", "ఆరోగ్య పునరుద్ధరణ ప్రార్థన", 6, "yuddha-kanda", "Yuddha", "102", 102, "Hanuman brings medicinal herbs", "హనుమంతుడు సంజీవని ఔషధాలు తీసుకురావడం"),
      ref(8, 4, "Hope during difficult periods", "కష్టకాలాల్లో ఆశ", 5, "sundara-kanda", "Sundara", "27–36", 27, "Sita receives reassurance", "సీతాదేవికి ఓదార్పు లభించడం"),
      ref(8, 5, "Strength and wellbeing", "బలం మరియు క్షేమం", 6, "yuddha-kanda", "Yuddha", "131", 131, "Rama Rajya", "రామరాజ్యం", true, true),
      ref(8, 6, 'Stubborn or "incurable" diseases', "మొండి లేదా నయంకాని వ్యాధులు", 6, "yuddha-kanda", "Yuddha", "59", 59, "Rama's prowess in battle", "యుద్ధంలో శ్రీరాముని పరాక్రమం"),
    ],
  },
  {
    number: 9,
    id: "sec-9",
    tocId: "sec-9",
    titleKey: "parayana.cat9",
    titleEn: "Fear, Obstacles and Difficult Situations",
    titleTe: "భయం, ఆటంకాలు మరియు కష్ట పరిస్థితులు",
    iconName: "shield-alert",
    items: [
      ref(9, 1, "Fearlessness", "నిర్భయత్వం", 5, "sundara-kanda", "Sundara", "1", 1, "Sagara Langanam", "సాగర లంఘనం"),
      ref(9, 2, "Overcoming obstacles", "అడ్డంకులను అధిగమించడం", 5, "sundara-kanda", "Sundara", "1", 1, "Mainaka, Surasa and Simhika", "మైనాకుడు, సురస మరియు సింహిక"),
      ref(9, 3, "Facing opposition", "వ్యతిరేకతను ఎదుర్కోవడం", 5, "sundara-kanda", "Sundara", "3", 3, "Hanuman and Lankini", "హనుమంతుడు మరియు లంకిణి"),
      ref(9, 4, "Difficult decisions", "కఠిన నిర్ణయాలు", 5, "sundara-kanda", "Sundara", "30", 30, "Hanuman's reasoning", "హనుమంతుని వివేచన"),
      ref(9, 5, "Courage to change", "మార్పుకు ధైర్యం", 6, "yuddha-kanda", "Yuddha", "19", 19, "Vibhishana's decision", "విభీషణుని నిర్ణయం"),
      ref(9, 6, "Victory over adversity", "విపత్తుపై విజయం", 6, "yuddha-kanda", "Yuddha", "108", 108, "Ravana's defeat", "రావణ పరాజయం"),
      ref(9, 7, "Starting again", "కొత్తగా ప్రారంభించడం", 4, "kishkindha-kanda", "Kishkindha", "26", 26, "Sugriva regains his kingdom", "సుగ్రీవుడు రాజ్యాన్ని తిరిగి పొందడం"),
      ref(9, 8, "Being punished without fault", "తప్పు లేకుండా శిక్ష అనుభవించడం", 6, "yuddha-kanda", "Yuddha", "117", 117, "Sita's Agni Pariksha and vindication", "సీతాదేవి అగ్నిపరీక్ష మరియు నిరపరాధత్వం"),
      ref(9, 9, "Avoiding an upcoming danger or hardship", "రాబోయే ఆపద లేదా కష్టాన్ని నివారించడం", 6, "yuddha-kanda", "Yuddha", "18 (19 is in the second document)", 18, "Vibhishana Sharanagati", "విభీషణ శరణాగతి"),
    ],
  },
  {
    number: 10,
    id: "sec-10",
    tocId: "sec-10",
    titleKey: "parayana.cat10",
    titleEn: "Friendship, Social Relationships and Networking",
    titleTe: "స్నేహం, సామాజిక సంబంధాలు మరియు సహచర్యం",
    iconName: "handshake",
    items: [
      ref(10, 1, "Finding good friends", "మంచి మిత్రులను పొందడం", 4, "kishkindha-kanda", "Kishkindha", "3–4", 3, "Rama meets Sugriva", "రాముడు సుగ్రీవుని కలుసుకోవడం"),
      ref(10, 2, "Building trust", "నమ్మకాన్ని నిర్మించడం", 4, "kishkindha-kanda", "Kishkindha", "5–6", 5, "Friendship and commitment", "మైత్రి మరియు నిబద్ధత"),
      ref(10, 3, "Good supporters", "మంచి సహాయకులు", 4, "kishkindha-kanda", "Kishkindha", "26", 26, "Sugriva's restoration", "సుగ్రీవుని పునరుద్ధరణ"),
      ref(10, 4, "Effective communication", "ప్రభావవంతమైన సంభాషణ", 5, "sundara-kanda", "Sundara", "35–36", 35, "Hanuman's conversation with Sita", "సీతతో హనుమంతుని సంభాషణ"),
      ref(10, 5, "Identifying trustworthy people", "నమ్మకమైన వ్యక్తులను గుర్తించడం", 6, "yuddha-kanda", "Yuddha", "19", 19, "Vibhishana Sharanagati", "విభీషణ శరణాగతి"),
    ],
  },
  {
    number: 11,
    id: "sec-11",
    tocId: "sec-11",
    titleKey: "parayana.cat11",
    titleEn: "Spiritual Development and Devotion",
    titleTe: "ఆధ్యాత్మిక అభివృద్ధి మరియు భక్తి",
    iconName: "sparkles",
    items: [
      ref(11, 1, "Spiritual wisdom", "ఆధ్యాత్మిక జ్ఞానం", 1, "bala-kanda", "Bala", "1", 1, "Narada's guidance", "నారద మహర్షి ఉపదేశం"),
      ref(11, 2, "Devotion to Sri Rama", "శ్రీరామ భక్తి", 5, "sundara-kanda", "Sundara", "36", 36, "Hanuman's service", "హనుమంతుని సేవ"),
      ref(11, 3, "Complete surrender", "సంపూర్ణ శరణాగతి", 6, "yuddha-kanda", "Yuddha", "19", 19, "Vibhishana Sharanagati", "విభీషణ శరణాగతి"),
      ref(11, 4, "Faith and commitment", "విశ్వాసం మరియు నిష్ఠ", 2, "ayodhya-kanda", "Ayodhya", "115", 115, "Rama Paduka Pattabhishekam", "రామ పాదుకా పట్టాభిషేకం"),
      ref(11, 5, "Divine blessings", "దివ్య ఆశీర్వాదం", 1, "bala-kanda", "Bala", "18", 18, "Sri Rama Avatara", "శ్రీరామ అవతారం"),
      ref(11, 6, "Righteous living", "ధర్మబద్ధమైన జీవనం", 6, "yuddha-kanda", "Yuddha", "131", 131, "Rama Rajya", "రామరాజ్యం", true, true),
      ref(11, 7, "Devotional practice", "భక్తి సాధన", 5, "sundara-kanda", "Sundara", "Complete Kanda", null, "Sundara Kanda Parayanam", "సుందరకాండ పారాయణం", false, false, "/kandas/sundara-kanda"),
      ref(11, 8, "Moksha (liberation)", "మోక్ష ప్రాప్తి", 2, "ayodhya-kanda", "Ayodhya", "65, 66, 67, 68", 65, "Dasharatha's final liberation", "దశరథ మహారాజు నిర్యాణం"),
      ref(11, 9, "Success in dharmic works", "ధార్మిక కార్యాలలో విజయం", 2, "ayodhya-kanda", "Ayodhya", "21, 22, 23, 24, 25", 21, "Rama's steadfast adherence to Dharma", "శ్రీరాముని ధర్మనిరతి"),
      ref(11, 10, "Unknowing offence towards God", "భగవంతుని పట్ల తెలిసో తెలియకో చేసిన అపరాధం", 5, "sundara-kanda", "Sundara", "38 (only within the 7-day plan)", 38, "Kakasura episode & Chudamani", "కాకాసుర వృత్తాంతం మరియు చూడామణి"),
    ],
  },
];

export const TRADITIONAL_EPISODES: TraditionalEpisodeItem[] = [
  { no: 1, kandaNumber: 1, kandaSlug: "bala-kanda", kandaLabel: "Bala Kanda", sargaDisplay: "18", primarySarga: 18, episodeName: "Sri Rama Jananam – Rama Avatara", episodeNameTe: "శ్రీరామ జననం – రామావతారం", editionDependent: false, verifiedInLocalCorpus: true },
  { no: 2, kandaNumber: 1, kandaSlug: "bala-kanda", kandaLabel: "Bala Kanda", sargaDisplay: "73", primarySarga: 73, episodeName: "Sita Rama Kalyanam", episodeNameTe: "సీతారామ కల్యాణం", editionDependent: false, verifiedInLocalCorpus: true },
  { no: 3, kandaNumber: 2, kandaSlug: "ayodhya-kanda", kandaLabel: "Ayodhya Kanda", sargaDisplay: "115", primarySarga: 115, episodeName: "Paduka Pattabhishekam", episodeNameTe: "పాదుకా పట్టాభిషేకం", editionDependent: false, verifiedInLocalCorpus: true },
  { no: 4, kandaNumber: 3, kandaSlug: "aranya-kanda", kandaLabel: "Aranya Kanda", sargaDisplay: "68", primarySarga: 68, episodeName: "Jatayu Moksham", episodeNameTe: "జటాయు మోక్షం", editionDependent: false, verifiedInLocalCorpus: true },
  { no: 5, kandaNumber: 4, kandaSlug: "kishkindha-kanda", kandaLabel: "Kishkindha Kanda", sargaDisplay: "26", primarySarga: 26, episodeName: "Sugriva Pattabhishekam", episodeNameTe: "సుగ్రీవ పట్టాభిషేకం", editionDependent: false, verifiedInLocalCorpus: true },
  { no: 6, kandaNumber: 5, kandaSlug: "sundara-kanda", kandaLabel: "Sundara Kanda", sargaDisplay: "1", primarySarga: 1, episodeName: "Sagara Langanam", episodeNameTe: "సాగర లంఘనం", editionDependent: false, verifiedInLocalCorpus: true },
  { no: 7, kandaNumber: 5, kandaSlug: "sundara-kanda", kandaLabel: "Sundara Kanda", sargaDisplay: "65", primarySarga: 65, episodeName: "Anguliya Pradanam", episodeNameTe: "అంగుళీయ ప్రదానం", editionDependent: false, verifiedInLocalCorpus: true },
  { no: 8, kandaNumber: 6, kandaSlug: "yuddha-kanda", kandaLabel: "Yuddha Kanda", sargaDisplay: "19", primarySarga: 19, episodeName: "Vibhishana Sharanagati", episodeNameTe: "విభీషణ శరణాగతి", editionDependent: false, verifiedInLocalCorpus: true },
  { no: 9, kandaNumber: 6, kandaSlug: "yuddha-kanda", kandaLabel: "Yuddha Kanda", sargaDisplay: "115", primarySarga: 115, episodeName: "Vibhishana Pattabhishekam", episodeNameTe: "విభీషణ పట్టాభిషేకం", editionDependent: false, verifiedInLocalCorpus: true },
  { no: 10, kandaNumber: 6, kandaSlug: "yuddha-kanda", kandaLabel: "Yuddha Kanda", sargaDisplay: "131", primarySarga: 131, episodeName: "Sri Rama Pattabhishekam", episodeNameTe: "శ్రీరామ పట్టాభిషేకం", editionDependent: true, verifiedInLocalCorpus: true },
];

export const QUICK_REFERENCES: QuickReferenceItem[] = [
  { id: "qr-1", intention: "I need a job", intentionTe: "నాకు ఉద్యోగం కావాలి", targets: [{ label: "Sundara Kanda 1", labelTe: "సుందరకాండ 1", kandaNumber: 5, kandaSlug: "sundara-kanda", primarySarga: 1, editionDependent: false, verifiedInLocalCorpus: true }] },
  {
    id: "qr-2",
    intention: "I want career growth",
    intentionTe: "నాకు వృత్తి అభివృద్ధి కావాలి",
    targets: [
      { label: "Sundara Kanda 1", labelTe: "సుందరకాండ 1", kandaNumber: 5, kandaSlug: "sundara-kanda", primarySarga: 1, editionDependent: false, verifiedInLocalCorpus: true },
      { label: "Kishkindha 26", labelTe: "కిష్కింధకాండ 26", kandaNumber: 4, kandaSlug: "kishkindha-kanda", primarySarga: 26, editionDependent: false, verifiedInLocalCorpus: true },
    ],
  },
  { id: "qr-3", intention: "I am experiencing depression", intentionTe: "నేను మానసిక నిరాశను అనుభవిస్తున్నాను", targets: [{ label: "Sundara Kanda 27–36", labelTe: "సుందరకాండ 27–36", kandaNumber: 5, kandaSlug: "sundara-kanda", primarySarga: 27, editionDependent: false, verifiedInLocalCorpus: true }] },
  { id: "qr-4", intention: "I need mental courage", intentionTe: "నాకు మానసిక ధైర్యం కావాలి", targets: [{ label: "Sundara Kanda 1", labelTe: "సుందరకాండ 1", kandaNumber: 5, kandaSlug: "sundara-kanda", primarySarga: 1, editionDependent: false, verifiedInLocalCorpus: true }] },
  { id: "qr-5", intention: "I am facing family problems", intentionTe: "నేను కుటుంబ సమస్యలను ఎదుర్కొంటున్నాను", targets: [{ label: "Ayodhya Kanda 99", labelTe: "అయోధ్యకాండ 99", kandaNumber: 2, kandaSlug: "ayodhya-kanda", primarySarga: 99, editionDependent: false, verifiedInLocalCorpus: true }] },
  { id: "qr-6", intention: "I want a happy married life", intentionTe: "నాకు సంతోషకరమైన దాంపత్య జీవితం కావాలి", targets: [{ label: "Bala Kanda 73", labelTe: "బాలకాండ 73", kandaNumber: 1, kandaSlug: "bala-kanda", primarySarga: 73, editionDependent: false, verifiedInLocalCorpus: true }] },
  { id: "qr-7", intention: "I want my children to succeed", intentionTe: "నా పిల్లలు విజయం సాధించాలని కోరుకుంటున్నాను", targets: [{ label: "Bala Kanda 22–24", labelTe: "బాలకాండ 22–24", kandaNumber: 1, kandaSlug: "bala-kanda", primarySarga: 22, editionDependent: false, verifiedInLocalCorpus: true }] },
  { id: "qr-8", intention: "I want financial stability", intentionTe: "నాకు ఆర్థిక స్థిరత్వం కావాలి", targets: [{ label: "Yuddha Kanda 131", labelTe: "యుద్ధకాండ 131", kandaNumber: 6, kandaSlug: "yuddha-kanda", primarySarga: 131, editionDependent: true, verifiedInLocalCorpus: true }] },
  { id: "qr-9", intention: "I want business growth", intentionTe: "నాకు వ్యాపార అభివృద్ధి కావాలి", targets: [{ label: "Sundara Kanda 1", labelTe: "సుందరకాండ 1", kandaNumber: 5, kandaSlug: "sundara-kanda", primarySarga: 1, editionDependent: false, verifiedInLocalCorpus: true }] },
  { id: "qr-10", intention: "I need good friends", intentionTe: "నాకు మంచి మిత్రులు కావాలి", targets: [{ label: "Kishkindha Kanda 3–6", labelTe: "కిష్కింధకాండ 3–6", kandaNumber: 4, kandaSlug: "kishkindha-kanda", primarySarga: 3, editionDependent: false, verifiedInLocalCorpus: true }] },
  { id: "qr-11", intention: "I need protection and guidance", intentionTe: "నాకు రక్షణ మరియు మార్గదర్శకత్వం కావాలి", targets: [{ label: "Yuddha Kanda 19", labelTe: "యుద్ధకాండ 19", kandaNumber: 6, kandaSlug: "yuddha-kanda", primarySarga: 19, editionDependent: false, verifiedInLocalCorpus: true }] },
  { id: "qr-12", intention: "I want leadership qualities", intentionTe: "నాకు నాయకత్వ లక్షణాలు కావాలి", targets: [{ label: "Bala Kanda 1", labelTe: "బాలకాండ 1", kandaNumber: 1, kandaSlug: "bala-kanda", primarySarga: 1, editionDependent: false, verifiedInLocalCorpus: true }] },
  { id: "qr-13", intention: "I am facing difficult obstacles", intentionTe: "నేను కఠిన ఆటంకాలను ఎదుర్కొంటున్నాను", targets: [{ label: "Sundara Kanda 1", labelTe: "సుందరకాండ 1", kandaNumber: 5, kandaSlug: "sundara-kanda", primarySarga: 1, editionDependent: false, verifiedInLocalCorpus: true }] },
  { id: "qr-14", intention: "I want emotional peace", intentionTe: "నాకు మానసిక శాంతి కావాలి", targets: [{ label: "Sundara Kanda 27–36", labelTe: "సుందరకాండ 27–36", kandaNumber: 5, kandaSlug: "sundara-kanda", primarySarga: 27, editionDependent: false, verifiedInLocalCorpus: true }] },
  { id: "qr-15", intention: "I want spiritual progress", intentionTe: "నాకు ఆధ్యాత్మిక పురోగతి కావాలి", targets: [{ label: "Complete Sundara Kanda", labelTe: "సంపూర్ణ సుందరకాండ", kandaNumber: 5, kandaSlug: "sundara-kanda", primarySarga: null, editionDependent: false, verifiedInLocalCorpus: false, kandaFallbackHref: "/kandas/sundara-kanda" }] },
  { id: "qr-16", intention: "I want righteous success", intentionTe: "నాకు ధర్మబద్ధమైన విజయం కావాలి", targets: [{ label: "Yuddha Kanda 131", labelTe: "యుద్ధకాండ 131", kandaNumber: 6, kandaSlug: "yuddha-kanda", primarySarga: 131, editionDependent: true, verifiedInLocalCorpus: true }] },
];

export const SEVEN_DAY_PARAYANAM: SevenDayParayanamItem[] = [
  { day: 1, reading: "Sargas 1–5", readingTe: "సర్గలు 1–5", intention: "Courage and confidence", intentionTe: "ధైర్యం మరియు ఆత్మవిశ్వాసం", kandaNumber: 5, primarySarga: 1 },
  { day: 2, reading: "Sargas 6–15", readingTe: "సర్గలు 6–15", intention: "Determination", intentionTe: "దృఢ నిశ్చయం", kandaNumber: 5, primarySarga: 6 },
  { day: 3, reading: "Sargas 16–27", readingTe: "సర్గలు 16–27", intention: "Patience and hope", intentionTe: "సహనం మరియు ఆశ", kandaNumber: 5, primarySarga: 16 },
  { day: 4, reading: "Sargas 28–36", readingTe: "సర్గలు 28–36", intention: "Emotional strength", intentionTe: "మానసిక బలం", kandaNumber: 5, primarySarga: 28 },
  { day: 5, reading: "Sargas 37–45", readingTe: "సర్గలు 37–45", intention: "Wisdom and strategy", intentionTe: "వివేకం మరియు వ్యూహం", kandaNumber: 5, primarySarga: 37 },
  { day: 6, reading: "Sargas 46–55", readingTe: "సర్గలు 46–55", intention: "Responsibility and courage", intentionTe: "బాధ్యత మరియు ధైర్యం", kandaNumber: 5, primarySarga: 46 },
  { day: 7, reading: "Remaining Sargas", readingTe: "మిగిలిన సర్గలు", intention: "Devotion and completion", intentionTe: "భక్తి మరియు పారాయణ సమాప్తి", kandaNumber: 5, primarySarga: 56 },
];

export const DAILY_PRACTICE_STEPS: DailyPracticeStep[] = [
  { step: 1, text: "Take a bath and sit in a clean, peaceful place.", textTe: "స్నానం చేసి శుభ్రమైన, ప్రశాంతమైన ప్రదేశంలో కూర్చోండి." },
  { step: 2, text: "Begin with Sri Rama Dhyana or a prayer of your tradition.", textTe: "శ్రీరామ ధ్యానంతో లేదా మీ సంప్రదాయ ప్రార్థనతో ప్రారంభించండి." },
  { step: 3, text: "Read the selected Sarga in Sanskrit or Telugu.", textTe: "ఎంచుకున్న సర్గను సంస్కృతంలో లేదా తెలుగులో పఠించండి." },
  { step: 4, text: "Understand the meaning rather than simply completing the recitation.", textTe: "కేవలం పఠనం పూర్తి చేయడమే కాకుండా అర్థాన్ని గ్రహించండి." },
  { step: 5, text: "Spend a few minutes reflecting on its life lesson.", textTe: "ఆ సర్గలోని జీవన పాఠాన్ని కొన్ని నిమిషాలు ఆలోచించండి." },
  { step: 6, text: "Conclude with Sri Rama Nama and resolve to apply the lesson in daily life.", textTe: "శ్రీరామ నామంతో ముగించి, ఆ పాఠాన్ని నిత్యజీవితంలో ఆచరించాలని సంకల్పించండి." },
];

export interface FinderSearchResult {
  id: string;
  categoryTitleEn: string;
  categoryTitleTe: string;
  item: ParayanaReferenceItem;
  resolvedHref: string | null;
}

const STOP_WORDS = new Set([
  "i", "am", "a", "an", "the", "need", "want", "for", "my", "to", "in", "of", "and",
  "with", "on", "is", "are", "facing", "experiencing", "have", "having", "get",
]);

const QUERY_SYNONYMS: Record<string, string[]> = {
  job: ["job", "employment", "career"],
  jobs: ["job", "employment", "career"],
  work: ["employment", "career", "business"],
  money: ["financial", "prosperity", "business"],
  anxiety: ["anxiety", "fear", "emotional", "depression"],
  stress: ["depression", "emotional", "peace", "anxiety"],
  problems: ["obstacles", "difficult", "conflict", "family"],
  study: ["education", "knowledge", "learning", "intelligence"],
  health: ["health", "illness", "recovery"],
  friends: ["friends", "friendship", "social"],
};

export function searchParayanaGuide(query: string): FinderSearchResult[] {
  const clean = query.trim().toLowerCase().replace(/[.,!?;:'"()]/g, " ");
  if (!clean) return [];
  const rawTokens = clean.split(/\s+/).filter(Boolean);
  const meaningful = rawTokens.filter((t) => !STOP_WORDS.has(t));
  const tokens = meaningful.length > 0 ? meaningful : rawTokens;
  const results: FinderSearchResult[] = [];

  for (const cat of PARAYANA_CATEGORIES) {
    for (const item of cat.items) {
      const haystack = [
        cat.titleEn,
        cat.titleTe,
        item.situation,
        item.situationTe,
        item.kandaLabel,
        item.kandaSlug,
        item.sargaDisplay,
        item.episode,
        item.episodeTe,
      ]
        .join(" ")
        .toLowerCase();

      const matched = tokens.every((tok) => {
        const alts = QUERY_SYNONYMS[tok] ?? [tok];
        return alts.some((alt) => haystack.includes(alt));
      });
      if (matched) {
        results.push({
          id: item.id,
          categoryTitleEn: cat.titleEn,
          categoryTitleTe: cat.titleTe,
          item,
          resolvedHref:
            resolveParayanaSargaRoute(item.kandaNumber, item.primarySarga, item.verifiedInLocalCorpus) ??
            item.secondaryHref ??
            null,
        });
      }
    }
  }

  return results;
}

export interface MissingSargaRow {
  serial: number;
  problemPurpose: string;
  kanda: string;
  sargas: string;
}

export const MISSING_SARGAS_DOCUMENT = {
  title: "Ramayana Parayana: Sargas Missing from the Second Document",
  byline: "Dec 26, 2026 · @Prashu",
  intro: "The sargas below are in the first document but not in the second.",
  tableHeading: "Missing sargas",
  columns: ["#", "Problem / purpose", "Kanda", "Sargas"] as const,
  rows: [
    {
      serial: 1,
      problemPurpose: "Correcting children's behaviour",
      kanda: "Ayodhya",
      sargas: "1, 2",
    },
    {
      serial: 3,
      problemPurpose: "Childlessness, to conceive (Putrakameshti)",
      kanda: "Bala",
      sargas: "15, 16",
    },
    {
      serial: 4,
      problemPurpose: 'Stubborn or "incurable" diseases',
      kanda: "Yuddha",
      sargas: "59",
    },
    {
      serial: 6,
      problemPurpose: "Success in goals and undertakings",
      kanda: "Bala",
      sargas: "75, 76",
    },
    {
      serial: 7,
      problemPurpose: "Being punished without fault",
      kanda: "Yuddha",
      sargas: "117",
    },
    {
      serial: 8,
      problemPurpose: "Work stuck with offices or officials",
      kanda: "Ayodhya",
      sargas: "100",
    },
    {
      serial: 9,
      problemPurpose: "Avoiding an upcoming danger or hardship",
      kanda: "Yuddha",
      sargas: "18 (19 is in the second document)",
    },
    {
      serial: 10,
      problemPurpose: "Relief from all sorrows",
      kanda: "Yuddha",
      sargas: "116",
    },
    {
      serial: 12,
      problemPurpose: "Moksha (liberation)",
      kanda: "Ayodhya",
      sargas: "65, 66, 67, 68",
    },
    {
      serial: 13,
      problemPurpose: "Getting money when in need",
      kanda: "Ayodhya",
      sargas: "32",
    },
    {
      serial: 14,
      problemPurpose: "Success in dharmic works",
      kanda: "Ayodhya",
      sargas: "21, 22, 23, 24, 25",
    },
    {
      serial: 16,
      problemPurpose: "Unknowing offence towards God",
      kanda: "Sundara",
      sargas: "38 (only within the 7-day plan)",
    },
  ] satisfies MissingSargaRow[],
  notesHeading: "Notes",
  notes: [
    "The numbers in the first column are the serial numbers from the first document.",
    "Sarga numbering differs between editions. Match the opening sloka with the source video before starting.",
    "These purposes are the channel's devotional claims. For health and pregnancy matters, continue medical care alongside the parayana.",
  ] as const,
} as const;
