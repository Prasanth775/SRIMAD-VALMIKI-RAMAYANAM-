import fs from "node:fs";
import path from "node:path";
import { getCorpusCoverageStats } from "@/lib/corpus/kanda-explorer";
import { getUploadedKandaIndexes } from "@/lib/corpus/uploaded-ramayana-dataset";
import { LIFE_TOPICS } from "@/lib/topics/life-topics";
import youth365Data from "@/data/daily/youth_365_lessons.json";
import daily365TeData from "@/data/translations/daily_365_life_lessons_te.json";
import teAuthoringData from "@/data/translations/te_authoring.json";

export type GlobalSearchCategory =
  | "navigation"
  | "kanda"
  | "sarga"
  | "shloka"
  | "topic"
  | "nitya_prerana"
  | "dharma_samadhana";

export interface GlobalSearchResultItem {
  id: string;
  category: GlobalSearchCategory;
  categoryLabel: string;
  title: string;
  subtitle?: string;
  snippet: string;
  href: string;
  kandaNumber?: number;
  sargaNumber?: number;
  shlokaNumber?: number;
  score: number;
}

interface AuthoringRecord {
  coordinate?: string;
  kanda?: number;
  kandaName?: string;
  sarga?: number;
  shloka?: number;
  uploadedSanskrit?: string;
  englishTranslation?: string;
  englishExplanation?: string;
  teluguExplanation?: string;
}

const KANDA_SLUG_BY_NUM: Record<number, { name: string; slug: string }> = {
  1: { name: "Bala Kanda", slug: "bala-kanda" },
  2: { name: "Ayodhya Kanda", slug: "ayodhya-kanda" },
  3: { name: "Aranya Kanda", slug: "aranya-kanda" },
  4: { name: "Kishkindha Kanda", slug: "kishkindha-kanda" },
  5: { name: "Sundara Kanda", slug: "sundara-kanda" },
  6: { name: "Yuddha Kanda", slug: "yuddha-kanda" },
  7: { name: "Uttara Kanda", slug: "uttara-kanda" },
};

interface NavigationEntry {
  id: string;
  title: string;
  subtitle: string;
  snippet: string;
  href: string;
  keywords: string[];
}

const NAVIGATION_ENTRIES: NavigationEntry[] = [
  {
    id: "nav-home",
    title: "Home",
    subtitle: "Sidebar Navigation · Main Page",
    snippet: "Srimad Valmiki Ramayanam — Home, overview, and all scrolling sections.",
    href: "/",
    keywords: ["home", "main", "welcome", "ramayana", "శ్రీమద్ వాల్మీకి రామాయణం", "హోమ్"],
  },
  {
    id: "nav-kandas",
    title: "Kandas and Slokas",
    subtitle: "Sidebar Navigation · Seven Kandas Explorer",
    snippet: "Browse all 7 Kandas, 648 Sargas, and 23,291 Sanskrit Shlokas with English & Telugu meanings.",
    href: "/kandas",
    keywords: ["kandas", "slokas", "shlokas", "kandas and slokas", "kandas and shlokas", "explorer", "కాండలు", "శ్లోకాలు"],
  },
  {
    id: "nav-dharma",
    title: "Ramayana Dharma Samadhana (Ask-GPT)",
    subtitle: "Sidebar & Header Navigation · Source-Grounded Guidance",
    snippet: "Ask any life dilemma or scriptural question grounded in Srimad Valmiki Ramayanam.",
    href: "/ask",
    keywords: ["ramayana dharma samadhana", "dharma samadhana", "ask gpt", "ask-gpt", "ask ramayana gpt", "dharma", "రామాయణ ధర్మ సమాధానం"],
  },
  {
    id: "nav-topics",
    title: "Life Guidance Principles",
    subtitle: "Sidebar Navigation · 30 Life Principles",
    snippet: "Explore 30 life guidance principles and challenges through Srimad Valmiki Ramayanam wisdom.",
    href: "/topics",
    keywords: ["life guidance principles", "principles", "life principles", "topics", "life topics", "30 principles", "subjects", "అంశాలు", "సూత్రాలు"],
  },
  {
    id: "nav-daily",
    title: "Ramayana Nitya Prerana (Daily Inspiration)",
    subtitle: "Sidebar & Header Navigation · 365-Day Shloka & Life Lesson",
    snippet: "Daily source-verified Sanskrit Shloka, meaning, and Today's Life Lesson.",
    href: "/daily",
    keywords: ["ramayana nitya prerana", "nitya prerana", "daily inspiration", "daily", "today life lesson", "రామాయణ నిత్య ప్రేరణ", "నేటి జీవిత పాఠం"],
  },
  {
    id: "nav-settings",
    title: "Settings",
    subtitle: "Sidebar Navigation · Language & Theme Preferences",
    snippet: "Manage website language, light/dark theme, and reading preferences.",
    href: "/library",
    keywords: ["settings", "preferences", "language", "theme", "library", "dark mode", "light mode", "సెట్టింగ్‌లు"],
  },
  {
    id: "nav-sthothras-kshethras",
    title: "Sthothras & Sri Rama Kshethras",
    subtitle: "Sidebar Navigation · Overview",
    snippet: "Overview of Sri Rama and Hanuman Sthothras and Sri Rama Kshethras.",
    href: "/sthothras-kshethras",
    keywords: ["sthothras & sri rama kshethras", "sthothras and sri rama kshethras", "sthothras", "kshethras", "stotras", "kshetras"],
  },
  {
    id: "nav-sthothras",
    title: "Sri Rama and Hanuman Sthothras",
    subtitle: "Sidebar Navigation · Sacred Hymns",
    snippet: "Sacred Sri Rama and Hanuman Sthothras and Aditya Hridaya Stotra reference.",
    href: "/sthothras",
    keywords: ["sri rama and hanuman sthothras", "sthothras", "hanuman sthothras", "stotra", "aditya hridaya"],
  },
  {
    id: "nav-kshethras",
    title: "Sri Rama Kshethras",
    subtitle: "Sidebar Navigation · Sacred Places",
    snippet: "Sacred pilgrimage places and kshethras associated with Sri Rama.",
    href: "/sri-rama-kshethras",
    keywords: ["sri rama kshethras", "kshethras", "kshetras", "pilgrimage", "temples"],
  },
  {
    id: "nav-sarga-parayana",
    title: "Sarga Parayana Punya Phala",
    subtitle: "Sidebar Navigation · Parayana Guide",
    snippet: "Sarga-wise Parayana Punya Phala guidance across Srimad Valmiki Ramayanam.",
    href: "/sarga-parayana-punya-phala",
    keywords: ["sarga parayana punya phala", "parayana", "punya phala", "sarga parayana"],
  },
  {
    id: "nav-phalastuthi",
    title: "Phalasruthi",
    subtitle: "Sidebar Navigation · Uttara Kanda Conclusion",
    snippet: "Verified Phalasruthi from Srimad Valmiki Ramayanam Uttara Kanda (7.111.11).",
    href: "/phalastuthi",
    keywords: ["phalasruthi", "phalastuthi", "phalasthruthi", "phalashruti", "phala sruti", "uttara kanda conclusion"],
  },
  {
    id: "nav-acknowledgement",
    title: "Acknowledgement",
    subtitle: "Sidebar Navigation · Gratitude & Attribution",
    snippet: "Acknowledgements and local Srimad Valmiki Ramayanam corpus attribution.",
    href: "/acknowledgement",
    keywords: ["acknowledgement", "acknowledgements", "credits", "attribution"],
  },
];

let cachedAuthoringRecords: AuthoringRecord[] | null = null;

function getAuthoringRecords(): AuthoringRecord[] {
  if (cachedAuthoringRecords) return cachedAuthoringRecords;
  try {
    const p = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
    if (fs.existsSync(p)) {
      const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
      if (Array.isArray(parsed)) {
        cachedAuthoringRecords = parsed as AuthoringRecord[];
        return cachedAuthoringRecords;
      }
      if (parsed?.records && typeof parsed.records === "object") {
        cachedAuthoringRecords = Object.values(parsed.records) as AuthoringRecord[];
        return cachedAuthoringRecords;
      }
    }
  } catch {
    // Fallback to empty array if file unavailable
  }
  cachedAuthoringRecords = [];
  return cachedAuthoringRecords;
}

export function normalizeSearchText(str: string): string {
  return str
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function tokenizeWords(normalized: string): string[] {
  return normalized
    .split(/[\s.,;:!?'"()[\]{}<>/\\|—–-]+/)
    .filter(Boolean);
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 99;
  const m = a.length;
  const n = b.length;
  const dp = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function isTypoMatch(token: string, words: string[]): boolean {
  if (token.length < 4) return false;
  for (const w of words) {
    if (w.length < 4) continue;
    const maxDist = Math.max(token.length, w.length) >= 7 ? 2 : 1;
    if (Math.abs(w.length - token.length) > maxDist) continue;
    if (editDistance(token, w) <= maxDist) return true;
  }
  return false;
}

/**
 * 7-tier relevance scoring:
 *   1. Exact full-title match (1000)
 *   2. Exact navigation / section-name match (900)
 *   3. Exact word match (750)
 *   4. Starts-with match (650)
 *   5. Partial word / substring match (520)
 *   6. Multi-word / reordered-word match (420)
 *   7. Minor typo-tolerant match (280)
 */
function scoreCandidate(
  qNorm: string,
  qTokens: string[],
  titleNorm: string,
  hayNorm: string,
  options?: { isNavigation?: boolean; extraKeywords?: string[] }
): number {
  if (!qNorm || qTokens.length === 0) return 0;

  // Tier 1: Exact full-title match
  if (titleNorm === qNorm) return 1000;

  // Tier 2: Exact navigation or keyword alias match
  if (options?.isNavigation) {
    if (options.extraKeywords?.some((kw) => normalizeSearchText(kw) === qNorm)) {
      return 920;
    }
    if (titleNorm.startsWith(qNorm) || titleNorm.includes(qNorm)) {
      return 880;
    }
  }

  const titleWords = tokenizeWords(titleNorm);
  const hayWords = tokenizeWords(hayNorm);

  // Tier 3: Exact word match in title (or full query phrase in title)
  if (titleWords.includes(qNorm) || (qTokens.length > 1 && titleNorm.includes(qNorm))) {
    return 760;
  }

  // Tier 4: Starts-with match in title or title words
  if (titleNorm.startsWith(qNorm) || titleWords.some((w) => w.startsWith(qNorm))) {
    return 660;
  }

  // Tier 5: Partial substring match in title or exact word in body
  if (titleNorm.includes(qNorm) || hayWords.includes(qNorm)) {
    return 540;
  }

  // Tier 5b: Starts-with any word in body or substring in body
  if (hayNorm.includes(qNorm) || hayWords.some((w) => w.startsWith(qNorm))) {
    return 490;
  }

  // Tier 6: Multi-word / reordered-word match (all tokens present)
  if (qTokens.length > 1 && qTokens.every((tk) => hayNorm.includes(tk))) {
    const titleHits = qTokens.filter((tk) => titleNorm.includes(tk)).length;
    return 420 + titleHits * 25;
  }

  // Tier 7: Minor typo-tolerant match (all tokens match directly or within edit distance)
  if (qTokens.every((tk) => hayNorm.includes(tk) || isTypoMatch(tk, hayWords))) {
    return 280;
  }

  return 0;
}

function buildSnippet(text: string, qNorm: string, qTokens: string[], maxLen = 150): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const cleanLower = clean.toLowerCase();
  let idx = cleanLower.indexOf(qNorm);
  if (idx === -1) {
    for (const tk of qTokens) {
      const i = cleanLower.indexOf(tk);
      if (i !== -1) {
        idx = i;
        break;
      }
    }
  }
  if (idx === -1) return clean.slice(0, maxLen) + (clean.length > maxLen ? "…" : "");
  const start = Math.max(0, idx - 45);
  const end = Math.min(clean.length, start + maxLen);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < clean.length ? "…" : "";
  return `${prefix}${clean.slice(start, end)}${suffix}`;
}

export function searchGlobalContent(
  rawQuery: string,
  limit = 18
): { query: string; results: GlobalSearchResultItem[] } {
  const qNorm = normalizeSearchText(rawQuery);
  if (!qNorm) return { query: "", results: [] };

  const qTokens = tokenizeWords(qNorm);
  if (qTokens.length === 0) return { query: "", results: [] };

  const results: GlobalSearchResultItem[] = [];
  const coordMatch = qNorm.match(/^(\d+)\.(\d+)(?:\.(\d+))?$/);
  const sargaNumMatch = qNorm.match(/(?:sarga|సర్గ)\s*(\d+)/i);

  // 1. Sidebar & Header Navigation Items
  for (const nav of NAVIGATION_ENTRIES) {
    const titleNorm = normalizeSearchText(nav.title);
    const hayNorm = normalizeSearchText(`${nav.title} ${nav.subtitle} ${nav.snippet} ${nav.keywords.join(" ")}`);
    const score = scoreCandidate(qNorm, qTokens, titleNorm, hayNorm, {
      isNavigation: true,
      extraKeywords: nav.keywords,
    });
    if (score > 0) {
      results.push({
        id: nav.id,
        category: "navigation",
        categoryLabel: "Navigation",
        title: nav.title,
        subtitle: nav.subtitle,
        snippet: nav.snippet,
        href: nav.href,
        score,
      });
    }
  }

  // 2. All 7 Kandas & 648 Sargas
  const stats = getCorpusCoverageStats();
  const kandaIndexes = getUploadedKandaIndexes();
  for (const k of stats.kandas) {
    const titleStr = `${k.name} (${k.sanskritName} · ${k.teluguName})`;
    const titleNorm = normalizeSearchText(`${k.name} ${k.sanskritName} ${k.teluguName}`);
    const hayNorm = normalizeSearchText(`${k.name} ${k.sanskritName} ${k.teluguName} ${k.description}`);
    const kScore = scoreCandidate(qNorm, qTokens, titleNorm, hayNorm);
    if (kScore > 0) {
      results.push({
        id: `kanda-${k.kandaNumber}`,
        category: "kanda",
        categoryLabel: "Kanda",
        title: titleStr,
        subtitle: `${k.sargaCount} Sargas · ${k.shlokaCount.toLocaleString()} Shlokas`,
        snippet: buildSnippet(k.description, qNorm, qTokens),
        href: `/kandas/${k.slug}`,
        kandaNumber: k.kandaNumber,
        score: kScore,
      });
    }

    const kIdx = kandaIndexes.find((idx) => idx.kandaNumber === k.kandaNumber);
    if (kIdx) {
      if (coordMatch && Number(coordMatch[1]) === k.kandaNumber) {
        const targetSarga = Number(coordMatch[2]);
        const foundSarga = kIdx.sargas.find((s) => s.sargaNumber === targetSarga);
        if (foundSarga) {
          results.push({
            id: `sarga-${k.kandaNumber}-${foundSarga.sargaNumber}`,
            category: "sarga",
            categoryLabel: "Sarga",
            title: `${k.name} — Sarga ${foundSarga.sargaNumber}`,
            subtitle: `${foundSarga.shlokaCount} Shlokas`,
            snippet: `Browse all ${foundSarga.shlokaCount} shlokas in ${k.name}, Sarga ${foundSarga.sargaNumber}.`,
            href: `/kandas/${k.slug}/${foundSarga.sargaNumber}`,
            kandaNumber: k.kandaNumber,
            sargaNumber: foundSarga.sargaNumber,
            score: 940,
          });
        }
      } else if (sargaNumMatch) {
        const targetSarga = Number(sargaNumMatch[1]);
        const kandaMentioned =
          qNorm.includes(k.name.toLowerCase()) ||
          qNorm.includes(k.slug.replace("-", " ")) ||
          qNorm.includes(k.slug.split("-")[0]);
        const noKandaSpecified = !stats.kandas.some(
          (other) =>
            qNorm.includes(other.slug.split("-")[0]) || qNorm.includes(other.name.toLowerCase())
        );
        if (kandaMentioned || noKandaSpecified) {
          const foundSarga = kIdx.sargas.find((s) => s.sargaNumber === targetSarga);
          if (foundSarga) {
            results.push({
              id: `sarga-${k.kandaNumber}-${foundSarga.sargaNumber}`,
              category: "sarga",
              categoryLabel: "Sarga",
              title: `${k.name} — Sarga ${foundSarga.sargaNumber}`,
              subtitle: `${foundSarga.shlokaCount} Shlokas`,
              snippet: `Browse all ${foundSarga.shlokaCount} shlokas in ${k.name}, Sarga ${foundSarga.sargaNumber}.`,
              href: `/kandas/${k.slug}/${foundSarga.sargaNumber}`,
              kandaNumber: k.kandaNumber,
              sargaNumber: foundSarga.sargaNumber,
              score: kandaMentioned ? 840 : 580,
            });
          }
        }
      }
    }
  }

  // 3. All 30 Life Topics
  for (const topic of LIFE_TOPICS) {
    const titleNorm = normalizeSearchText(topic.title);
    const hayNorm = normalizeSearchText(`${topic.code} ${topic.title} ${topic.question}`);
    const score = scoreCandidate(qNorm, qTokens, titleNorm, hayNorm);
    if (score > 0) {
      results.push({
        id: `topic-${topic.number}`,
        category: "topic",
        categoryLabel: "Topic",
        title: `${topic.code}. ${topic.title}`,
        subtitle: "Life Principle · Srimad Valmiki Ramayanam",
        snippet: buildSnippet(topic.question, qNorm, qTokens),
        href: `/topics?topic=${topic.number}`,
        score,
      });
    }
  }

  // 4. Ramayana Nitya Prerana (365-Day Dataset + Telugu Life Lessons)
  const teByDay = new Map<
    number,
    { coordinate: string; kandaName: string; incidentTitleTe: string; teLifeLesson: string; enLifeLesson: string }
  >();
  for (const item of Object.values(daily365TeData.entries)) {
    teByDay.set(item.dayIndex, item);
  }

  const nityaMatches: GlobalSearchResultItem[] = [];
  for (const entry of youth365Data.entries) {
    const teEntry = teByDay.get(entry.dayNumber);
    const titleStr = `Day ${entry.dayNumber} — ${entry.topicCategory}`;
    const titleNorm = normalizeSearchText(`${entry.topicCategory} day ${entry.dayNumber}`);
    const hayNorm = normalizeSearchText(
      [
        `day ${entry.dayNumber}`,
        entry.topicCategory,
        entry.dailyWisdom,
        entry.reflection,
        entry.action,
        teEntry?.kandaName || "",
        teEntry?.incidentTitleTe || "",
        teEntry?.enLifeLesson || "",
        teEntry?.teLifeLesson || "",
        teEntry?.coordinate || "",
      ].join(" ")
    );

    const score = scoreCandidate(qNorm, qTokens, titleNorm, hayNorm);
    if (score > 0) {
      const useTe = /[\u0C00-\u0C7F]/.test(qNorm) && Boolean(teEntry?.teLifeLesson);
      const snippetSource = useTe
        ? teEntry!.teLifeLesson
        : entry.dailyWisdom || entry.action || entry.reflection;
      nityaMatches.push({
        id: `nitya-${entry.dayNumber}`,
        category: "nitya_prerana",
        categoryLabel: "Daily Inspiration",
        title: titleStr,
        subtitle: teEntry ? `${teEntry.kandaName} ${teEntry.coordinate}` : "Ramayana Nitya Prerana",
        snippet: buildSnippet(snippetSource, qNorm, qTokens),
        href: "/daily",
        score: score - 10,
      });
    }
  }
  nityaMatches.sort((a, b) => b.score - a.score);
  results.push(...nityaMatches.slice(0, 4));

  // 5. Dharma Samadhana Pre-Authored Incidents (102 Verified Incidents, EN + TE)
  const incMatches: GlobalSearchResultItem[] = [];
  for (const rawInc of Object.values(teAuthoringData.incidents)) {
    const inc = rawInc as {
      incidentId: string;
      kanda: string;
      exactShlokaReferences?: string[];
      incidentTitle?: { en?: string; te?: string };
      completeStory?: { en?: string; te?: string };
      shlokaMeaning?: { en?: string; te?: string };
    };
    const titleEn = inc.incidentTitle?.en || "";
    const titleTe = inc.incidentTitle?.te || "";
    const storyEn = inc.completeStory?.en || "";
    const storyTe = inc.completeStory?.te || "";
    const meaningEn = inc.shlokaMeaning?.en || "";
    const meaningTe = inc.shlokaMeaning?.te || "";
    const refStr = Array.isArray(inc.exactShlokaReferences) ? inc.exactShlokaReferences[0] || "" : "";

    const titleNorm = normalizeSearchText(`${titleEn} ${titleTe}`);
    const hayNorm = normalizeSearchText(
      [titleEn, titleTe, inc.kanda, storyEn, storyTe, meaningEn, meaningTe, refStr].join(" ")
    );

    const score = scoreCandidate(qNorm, qTokens, titleNorm, hayNorm);
    if (score > 0) {
      const useTe = /[\u0C00-\u0C7F]/.test(qNorm) && Boolean(storyTe);
      incMatches.push({
        id: `dharma-${inc.incidentId}`,
        category: "dharma_samadhana",
        categoryLabel: "Dharma Samadhana",
        title: useTe && titleTe ? titleTe : titleEn,
        subtitle: `${inc.kanda}${refStr ? ` · ${refStr}` : ""}`,
        snippet: buildSnippet(useTe ? storyTe : storyEn || meaningEn, qNorm, qTokens),
        href: "/ask",
        score: score - 5,
      });
    }
  }
  incMatches.sort((a, b) => b.score - a.score);
  results.push(...incMatches.slice(0, 4));

  // 6. Shlokas (23,289+ records: Sanskrit, English translation/explanation, Telugu explanation)
  // Scan all records and retain top-scored matches (so later Kandas aren't starved)
  const records = getAuthoringRecords();
  const shlokaCandidates: GlobalSearchResultItem[] = [];
  for (const rec of records) {
    const kNum = typeof rec.kanda === "number" ? rec.kanda : 0;
    const sarga = rec.sarga || 0;
    const shloka = rec.shloka || 0;
    if (!kNum || !sarga || !shloka) continue;

    const kMeta = KANDA_SLUG_BY_NUM[kNum];
    if (!kMeta) continue;

    const coordStr = rec.coordinate || `${kNum}.${sarga}.${shloka}`;
    const isExactCoord = Boolean(
      coordMatch &&
        coordMatch[3] &&
        coordStr === `${coordMatch[1]}.${coordMatch[2]}.${coordMatch[3]}`
    );

    const sanskrit = rec.uploadedSanskrit || "";
    const enTrans = rec.englishTranslation || "";
    const enExp = rec.englishExplanation || "";
    const teExp = rec.teluguExplanation || "";

    let score = 0;
    if (isExactCoord) {
      score = 1000;
    } else {
      const hayNorm = normalizeSearchText(`${coordStr} ${sanskrit} ${enExp} ${teExp} ${enTrans}`);
      const fastHit =
        hayNorm.includes(qNorm) ||
        (qTokens.length > 1 && qTokens.every((tk) => hayNorm.includes(tk)));
      if (fastHit) {
        const titleNorm = normalizeSearchText(`${kMeta.name} ${coordStr}`);
        score = scoreCandidate(qNorm, qTokens, titleNorm, hayNorm);
        if (sanskrit.toLowerCase().includes(qNorm)) score += 30;
      }
    }

    if (score > 0) {
      const snippetText = teExp.toLowerCase().includes(qNorm)
        ? teExp
        : enExp.toLowerCase().includes(qNorm)
          ? enExp
          : enTrans.toLowerCase().includes(qNorm)
            ? enTrans
            : enExp || sanskrit || enTrans;

      shlokaCandidates.push({
        id: `shloka-${coordStr}`,
        category: "shloka",
        categoryLabel: "Shloka",
        title: `${kMeta.name} ${coordStr}`,
        subtitle: `Sarga ${sarga} · Shloka ${shloka}`,
        snippet: buildSnippet(snippetText, qNorm, qTokens),
        href: `/kandas/${kMeta.slug}/${sarga}?shloka=${shloka}`,
        kandaNumber: kNum,
        sargaNumber: sarga,
        shlokaNumber: shloka,
        score,
      });
    }
  }
  shlokaCandidates.sort((a, b) => b.score - a.score);
  results.push(...shlokaCandidates.slice(0, 8));

  // Deduplicate by (category + href + title) keeping highest-scoring entry
  const deduped = new Map<string, GlobalSearchResultItem>();
  results.sort((a, b) => b.score - a.score);
  for (const item of results) {
    const key = `${item.category}::${item.href}::${normalizeSearchText(item.title)}`;
    if (!deduped.has(key)) {
      deduped.set(key, item);
    }
  }

  return {
    query: qNorm,
    results: Array.from(deduped.values()).slice(0, limit),
  };
}
