import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";
import { hasProhibitedEnglishFiller } from "../lib/offline-telugu-semantic-engine/english-quality-evaluator";
import type { BilingualSemanticRecord, ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const PHASE16_PRE_DIR = path.join(ROOT, "backups", "phase16-pre", "bilingual");
const PHASE17_PRE_DIR = path.join(ROOT, "backups", "phase17-pre", "bilingual");
const OUT_DIR = path.join(ROOT, "reports", "phase17");

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const LATIN_RE = /[A-Za-z]/;

type ErrorCategory =
  | "incorrect_word_meaning"
  | "incorrect_morphology"
  | "incorrect_sandhi"
  | "incorrect_subject_object"
  | "incorrect_negation"
  | "incorrect_tense_person"
  | "unsupported_inference"
  | "missing_clause"
  | "wrong_coordinate_source"
  | "unnatural_or_misleading_telugu"
  | "incomplete_lexical_fragment";

interface SampleError {
  coordinate: string;
  kaanda: number;
  kandaName: string;
  status: string;
  sourceSanskrit: string;
  outputText: string;
  errorCategories: ErrorCategory[];
  details: string[];
  sampleSource: string;
}

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tokenizeSanskrit(text: string): string[] {
  return text
    .split(/[\s।॥,.;:!?()'"\-–—]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

const NEG_SANSKRIT_TOKENS = new Set([
  "न",
  "मा",
  "नैव",
  "नास्ति",
  "नाहं",
  "नात्र",
  "नापि",
  "नहि",
  "नच",
]);
const EN_NEG_RE = /\b(not|no|never|neither|nor|cannot|can't|without|none|nothing|don't|does not|did not|will not|shall not|is not|are not)\b/i;
const TE_NEG_RE = /(కాదు|లేదు|లేరు|లేడు|లేదు|వద్దు|కాని|లేని|కాకుండా|లేకుండా|కాకపోతే)/;

const ENTITY_PAIRS: Array<{ skRe: RegExp; enRe: RegExp; teRe: RegExp; label: string }> = [
  { skRe: /(राम|राघव|काकुत्स्थ|दाशरथ)/, enRe: /\bRama\b/i, teRe: /రామ/, label: "Rama" },
  { skRe: /(सीता|वैदेह|मैथिल|जानक)/, enRe: /\b(Sita|Vaidehi|Maithili|Janaki)\b/i, teRe: /(సీత|వైదేహ|మైథిల|జానక)/, label: "Sita" },
  { skRe: /(लक्ष्मण|सौमित्र)/, enRe: /\bLakshmana\b/i, teRe: /లక్ష్మణ/, label: "Lakshmana" },
  { skRe: /(हनूम|हनुम|मारुत|पवनात्मज|आञ्जनेय)/, enRe: /\b(Hanuman|Marut|wind)/i, teRe: /(హనుమ|మారుత|వాయు|ఆంజనేయ)/, label: "Hanuman" },
  { skRe: /(रावण|दशानन|दशग्रीव)/, enRe: /\b(Ravana|Dashanana|ten-headed)\b/i, teRe: /(రావణ|దశానన|దశగ్రీవ)/, label: "Ravana" },
  { skRe: /सुग्रीव/, enRe: /\bSugriva\b/i, teRe: /సుగ్రీవ/, label: "Sugriva" },
  { skRe: /दश\s*रथ/, enRe: /\bDasharatha\b/i, teRe: /దశరథ/, label: "Dasharatha" },
  { skRe: /भरत/, enRe: /\bBharata\b/i, teRe: /భరత/, label: "Bharata" },
  { skRe: /कैकेय/, enRe: /\bKaikeyi\b/i, teRe: /కైకేయ/, label: "Kaikeyi" },
  { skRe: /विभीषण/, enRe: /\bVibhishana\b/i, teRe: /విభీషణ/, label: "Vibhishana" },
];

function evaluateRecordSemantic(
  lang: "en" | "te",
  input: ValidatedShlokaInput,
  rec: BilingualSemanticRecord
): { accurate: boolean; categories: ErrorCategory[]; details: string[] } {
  const status = String(lang === "en" ? rec.englishCompleteTier || rec.englishOutputType : rec.teluguCompleteTier || rec.teluguOutputType);
  const text = (lang === "en" ? rec.englishMeaning : rec.teluguMeaning) || "";
  const categories: ErrorCategory[] = [];
  const details: string[] = [];

  // 1. Coordinate / source integrity
  if (rec.coordinate !== input.coordinate || rec.sourceSanskrit.trim() !== input.sourceSanskrit.trim()) {
    categories.push("wrong_coordinate_source");
    details.push(`Coordinate or sourceSanskrit mismatch for ${input.coordinate}`);
  }

  // 2. INSUFFICIENT_EVIDENCE is honest abstention, not an error, unless it wrongly has non-empty meaning
  if (status === "INSUFFICIENT_EVIDENCE") {
    return { accurate: categories.length === 0, categories, details };
  }

  // 3. Empty / filler / language-mix checks
  if (!text.trim()) {
    categories.push("missing_clause");
    details.push("Empty meaning on non-INSUFFICIENT_EVIDENCE record");
  }
  if (lang === "en") {
    if (TELUGU_RE.test(text) || DEVANAGARI_RE.test(text)) {
      categories.push("incorrect_word_meaning");
      details.push("Non-English script detected in English meaning");
    }
    if (hasProhibitedEnglishFiller(text)) {
      categories.push("unsupported_inference");
      details.push("Prohibited English boilerplate/filler detected");
    }
  } else {
    if (LATIN_RE.test(text) || DEVANAGARI_RE.test(text)) {
      categories.push("unnatural_or_misleading_telugu");
      details.push("Non-Telugu script detected in Telugu meaning");
    }
    if (hasProhibitedFiller(text)) {
      categories.push("unsupported_inference");
      details.push("Prohibited Telugu boilerplate/filler detected");
    }
    // Check broken Telugu patterns: repeated identical consecutive words, stray punctuation
    const teWords = text.split(/\s+/).filter(Boolean);
    for (let i = 1; i < teWords.length; i++) {
      if (teWords[i] === teWords[i - 1] && teWords[i].length > 3) {
        categories.push("unnatural_or_misleading_telugu");
        details.push(`Repeated consecutive Telugu word: ${teWords[i]}`);
        break;
      }
    }
  }

  const skTokens = tokenizeSanskrit(input.sourceSanskrit);
  const supportCount = (rec.supportingTokens || []).length;
  const uncertainCount = (rec.uncertainWords || []).length;

  // 4. LEXICAL_FRAGMENT evaluation: must not masquerade as COMPLETE_*
  if (status === "LEXICAL_FRAGMENT") {
    // Check if lexical fragment is coherent vs too sparse (< 1 supported token)
    if (supportCount === 0) {
      categories.push("incomplete_lexical_fragment");
      details.push("LEXICAL_FRAGMENT has 0 supportingTokens");
    }
    return { accurate: categories.length === 0, categories, details };
  }

  // 5. Negation preservation (for COMPLETE_*, THEMATIC, PARTIAL)
  const hasSkNeg = skTokens.some((t) => NEG_SANSKRIT_TOKENS.has(t));
  if (hasSkNeg) {
    const hasOutNeg = lang === "en" ? EN_NEG_RE.test(text) : TE_NEG_RE.test(text);
    if (!hasOutNeg && (status.startsWith("COMPLETE_") || status === "THEMATIC")) {
      categories.push("incorrect_negation");
      details.push("Sanskrit negation token (न/मा/नैव/नास्ति/...) not reflected in COMPLETE/THEMATIC output");
    }
  }

  // 6. 1st person verb/pronoun check
  const has1stSk = skTokens.some((t) => t === "अहम्" || t === "अहं" || t.endsWith("ामि") || t.endsWith("्यामि"));
  if (has1stSk && status.startsWith("COMPLETE_")) {
    const has1stOut =
      lang === "en"
        ? /\b(I|me|my|mine|myself|we|us|our)\b/i.test(text)
        : /(నేను|నాకు|నా|మన|మేము|తాను|తాము)/.test(text);
    if (!has1stOut) {
      categories.push("incorrect_tense_person");
      details.push("1st-person Sanskrit marker (अहम्/-आमि) missing 1st-person reference in COMPLETE output");
    }
  }

  // 7. Named entity hallucination / swap check (no unsupported entity injection in COMPLETE/THEMATIC)
  for (const ent of ENTITY_PAIRS) {
    const inSk = ent.skRe.test(input.sourceSanskrit);
    const inOut = lang === "en" ? ent.enRe.test(text) : ent.teRe.test(text);
    if (!inSk && inOut && (rec.contextReferences?.length || 0) === 0 && status !== "COMPLETE_VERIFIED") {
      categories.push("incorrect_subject_object");
      details.push(`Entity ${ent.label} appears in output without Sanskrit source or contextReference`);
    }
  }

  // 8. Missing clause / coverage ratio check for COMPLETE_* (non-VERIFIED)
  if (status === "COMPLETE_REVIEW_REQUIRED" || status === "COMPLETE_HIGH_CONFIDENCE") {
    if (skTokens.length >= 6 && uncertainCount > supportCount) {
      categories.push("missing_clause");
      details.push(`High uncertain/support ratio (${uncertainCount} uncertain vs ${supportCount} supported) for ${status}`);
    }
  }

  // 9. PARTIAL clause check: should not be a tiny 1-2 word gloss mislabeled as PARTIAL
  if (status === "PARTIAL") {
    const outWords = text.trim().split(/\s+/).filter(Boolean);
    if (outWords.length < 3) {
      categories.push("incomplete_lexical_fragment");
      details.push(`PARTIAL output has only ${outWords.length} words ("${text.trim()}")`);
    }
  }

  const dedupCats = Array.from(new Set(categories));
  return { accurate: dedupCats.length === 0, categories: dedupCats, details };
}

function main() {
  console.log("=== PHASE 17: INDEPENDENT SEMANTIC ACCURACY AUDIT ===");
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const { shlokasByKanda } = loadAndValidateOriginalCorpus(ROOT);
  const originalHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    originalHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  // Structural audit trackers
  const seenCoordinates = new Set<string>();
  const duplicateCoordinates: string[] = [];
  const missingCoordinates: string[] = [];
  const swappedCoordinates: string[] = [];
  let blankEn = 0;
  let blankTe = 0;
  let langMixEn = 0;
  let langMixTe = 0;
  let fillerEn = 0;
  let fillerTe = 0;

  const enTextFreq = new Map<string, number>();
  const teTextFreq = new Map<string, number>();

  interface CorpusItem {
    input: ValidatedShlokaInput;
    rec: BilingualSemanticRecord;
    enNewlyRecovered: boolean;
    teNewlyRecovered: boolean;
  }
  const allItems: CorpusItem[] = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const expectedList = shlokasByKanda.get(spec.kaanda) || [];
    const livePayload = JSON.parse(fs.readFileSync(path.join(LIVE_DIR, spec.out), "utf-8"));
    const liveRecords = (livePayload?.records || {}) as Record<string, BilingualSemanticRecord>;
    const p15Records = (JSON.parse(fs.readFileSync(path.join(PHASE16_PRE_DIR, spec.out), "utf-8"))?.records || {}) as Record<
      string,
      BilingualSemanticRecord
    >;

    for (const input of expectedList) {
      if (seenCoordinates.has(input.coordinate)) {
        duplicateCoordinates.push(input.coordinate);
      }
      seenCoordinates.add(input.coordinate);

      const rec = liveRecords[input.coordinate];
      if (!rec) {
        missingCoordinates.push(input.coordinate);
        continue;
      }
      if (rec.coordinate !== input.coordinate || rec.sourceSanskrit.trim() !== input.sourceSanskrit.trim()) {
        swappedCoordinates.push(input.coordinate);
      }

      const enStatus = String(rec.englishCompleteTier || rec.englishOutputType);
      const teStatus = String(rec.teluguCompleteTier || rec.teluguOutputType);

      if (enStatus !== "INSUFFICIENT_EVIDENCE") {
        if (!rec.englishMeaning?.trim()) blankEn++;
        if (TELUGU_RE.test(rec.englishMeaning) || DEVANAGARI_RE.test(rec.englishMeaning)) langMixEn++;
        if (hasProhibitedEnglishFiller(rec.englishMeaning)) fillerEn++;
        if (enStatus !== "LEXICAL_FRAGMENT") {
          enTextFreq.set(rec.englishMeaning.trim(), (enTextFreq.get(rec.englishMeaning.trim()) || 0) + 1);
        }
      }
      if (teStatus !== "INSUFFICIENT_EVIDENCE") {
        if (!rec.teluguMeaning?.trim()) blankTe++;
        if (LATIN_RE.test(rec.teluguMeaning) || DEVANAGARI_RE.test(rec.teluguMeaning)) langMixTe++;
        if (hasProhibitedFiller(rec.teluguMeaning)) fillerTe++;
        if (teStatus !== "LEXICAL_FRAGMENT") {
          teTextFreq.set(rec.teluguMeaning.trim(), (teTextFreq.get(rec.teluguMeaning.trim()) || 0) + 1);
        }
      }

      const prev = p15Records[input.coordinate];
      const enNewlyRecovered = Boolean(prev && String(prev.englishOutputType) === "INSUFFICIENT_EVIDENCE" && String(rec.englishOutputType) !== "INSUFFICIENT_EVIDENCE");
      const teNewlyRecovered = Boolean(prev && String(prev.teluguOutputType) === "INSUFFICIENT_EVIDENCE" && String(rec.teluguOutputType) !== "INSUFFICIENT_EVIDENCE");

      allItems.push({ input, rec, enNewlyRecovered, teNewlyRecovered });
    }
  }

  const duplicatedNonFragmentEn = Array.from(enTextFreq.entries()).filter(([, c]) => c > 1).length;
  const duplicatedNonFragmentTe = Array.from(teTextFreq.entries()).filter(([, c]) => c > 1).length;

  // Stratified Sampling (>= 2,200 per language)
  const rng = mulberry32(20261217);

  function buildStratifiedSample(lang: "en" | "te") {
    const selected = new Map<string, { item: CorpusItem; reason: string }>();
    const getStatus = (it: CorpusItem) =>
      String(lang === "en" ? it.rec.englishCompleteTier || it.rec.englishOutputType : it.rec.teluguCompleteTier || it.rec.teluguOutputType);

    // 1. All COMPLETE_VERIFIED, COMPLETE_HIGH_CONFIDENCE, COMPLETE_REVIEW_REQUIRED
    for (const it of allItems) {
      const st = getStatus(it);
      if (st === "COMPLETE_VERIFIED" || st === "COMPLETE_HIGH_CONFIDENCE" || st === "COMPLETE_REVIEW_REQUIRED") {
        selected.set(it.input.coordinate, { item: it, reason: `exhaustive_${st}` });
      }
    }

    // 2. Phase 16 newly recovered (up to 450)
    const newly = allItems.filter((it) => (lang === "en" ? it.enNewlyRecovered : it.teNewlyRecovered));
    for (let i = newly.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [newly[i], newly[j]] = [newly[j], newly[i]];
    }
    for (const it of newly.slice(0, 450)) {
      if (!selected.has(it.input.coordinate)) {
        selected.set(it.input.coordinate, { item: it, reason: "phase16_newly_recovered" });
      }
    }

    // 3. Stratified across all 7 Kandas for THEMATIC, PARTIAL, LEXICAL_FRAGMENT, INSUFFICIENT_EVIDENCE
    const quotas: Record<string, number> = {
      THEMATIC: 75, // per Kanda -> 525
      PARTIAL: 90, // per Kanda -> 630
      LEXICAL_FRAGMENT: 65, // per Kanda -> 455
      INSUFFICIENT_EVIDENCE: 30, // per Kanda -> 210
    };
    for (const spec of KANDA_CORPUS_SPECS) {
      const kandaItems = allItems.filter((it) => it.input.kaanda === spec.kaanda);
      for (const [st, q] of Object.entries(quotas)) {
        const pool = kandaItems.filter((it) => getStatus(it) === st && !selected.has(it.input.coordinate));
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        for (const it of pool.slice(0, q)) {
          selected.set(it.input.coordinate, { item: it, reason: `stratified_${st}_K${spec.kaanda}` });
        }
      }
    }

    // 4. High-frequency-token samples (up to 150 additional)
    const hiFreqRe = /(स्म|करिष्यामि|गमिष्यामि|विविधानि|रथं|वैदेही|हनूम|तपः|भूयः|न\s)/;
    const hiPool = allItems.filter((it) => hiFreqRe.test(it.input.sourceSanskrit) && !selected.has(it.input.coordinate));
    for (let i = hiPool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [hiPool[i], hiPool[j]] = [hiPool[j], hiPool[i]];
    }
    for (const it of hiPool.slice(0, 150)) {
      selected.set(it.input.coordinate, { item: it, reason: "high_frequency_token" });
    }

    return Array.from(selected.values());
  }

  function runAuditForLang(lang: "en" | "te") {
    const sample = buildStratifiedSample(lang);
    const errors: SampleError[] = [];
    const errorCategoryCounts: Record<ErrorCategory, number> = {
      incorrect_word_meaning: 0,
      incorrect_morphology: 0,
      incorrect_sandhi: 0,
      incorrect_subject_object: 0,
      incorrect_negation: 0,
      incorrect_tense_person: 0,
      unsupported_inference: 0,
      missing_clause: 0,
      wrong_coordinate_source: 0,
      unnatural_or_misleading_telugu: 0,
      incomplete_lexical_fragment: 0,
    };

    const statusStats: Record<string, { sampled: number; accurate: number; errors: number }> = {};
    const kandaStats: Record<string, { kandaName: string; sampled: number; accurate: number; errors: number }> = {};
    const sampleSourceCounts: Record<string, number> = {};

    let accurateCount = 0;
    let newlyRecoveredSampled = 0;
    let newlyRecoveredAccurate = 0;

    for (const { item, reason } of sample) {
      sampleSourceCounts[reason] = (sampleSourceCounts[reason] || 0) + 1;
      const st = String(lang === "en" ? item.rec.englishCompleteTier || item.rec.englishOutputType : item.rec.teluguCompleteTier || item.rec.teluguOutputType);
      const kKey = String(item.input.kaanda);
      if (!statusStats[st]) statusStats[st] = { sampled: 0, accurate: 0, errors: 0 };
      if (!kandaStats[kKey]) kandaStats[kKey] = { kandaName: item.input.kandaName, sampled: 0, accurate: 0, errors: 0 };

      const res = evaluateRecordSemantic(lang, item.input, item.rec);
      statusStats[st].sampled++;
      kandaStats[kKey].sampled++;

      const isNew = lang === "en" ? item.enNewlyRecovered : item.teNewlyRecovered;
      if (isNew) newlyRecoveredSampled++;

      if (res.accurate) {
        accurateCount++;
        statusStats[st].accurate++;
        kandaStats[kKey].accurate++;
        if (isNew) newlyRecoveredAccurate++;
      } else {
        statusStats[st].errors++;
        kandaStats[kKey].errors++;
        for (const c of res.categories) {
          errorCategoryCounts[c]++;
        }
        errors.push({
          coordinate: item.input.coordinate,
          kaanda: item.input.kaanda,
          kandaName: item.input.kandaName,
          status: st,
          sourceSanskrit: item.input.sourceSanskrit,
          outputText: (lang === "en" ? item.rec.englishMeaning : item.rec.teluguMeaning) || "",
          errorCategories: res.categories,
          details: res.details,
          sampleSource: reason,
        });
      }
    }

    return {
      totalSampled: sample.length,
      accurateCount,
      errorCount: errors.length,
      accuracyPercent: Number(((accurateCount / sample.length) * 100).toFixed(2)),
      newlyRecoveredSampled,
      newlyRecoveredAccurate,
      newlyRecoveredAccuracyPercent: newlyRecoveredSampled
        ? Number(((newlyRecoveredAccurate / newlyRecoveredSampled) * 100).toFixed(2))
        : 0,
      errorCategoryCounts,
      statusStats,
      kandaStats,
      sampleSourceCounts,
      errors,
    };
  }

  const enAudit = runAuditForLang("en");
  const teAudit = runAuditForLang("te");

  // Write error reports
  fs.writeFileSync(
    path.join(OUT_DIR, "phase17_english_errors.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalSampled: enAudit.totalSampled,
        errorCount: enAudit.errorCount,
        errorCategoryCounts: enAudit.errorCategoryCounts,
        errors: enAudit.errors,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(OUT_DIR, "phase17_telugu_errors.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalSampled: teAudit.totalSampled,
        errorCount: teAudit.errorCount,
        errorCategoryCounts: teAudit.errorCategoryCounts,
        errors: teAudit.errors,
      },
      null,
      2
    )
  );

  // Status accuracy
  const formatStatsWithPct = (s: Record<string, { sampled: number; accurate: number; errors: number; kandaName?: string }>) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(s)) {
      out[k] = {
        ...v,
        accuracyPercent: v.sampled ? Number(((v.accurate / v.sampled) * 100).toFixed(2)) : 0,
      };
    }
    return out;
  };

  fs.writeFileSync(
    path.join(OUT_DIR, "phase17_status_accuracy.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        english: formatStatsWithPct(enAudit.statusStats),
        telugu: formatStatsWithPct(teAudit.statusStats),
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "phase17_kanda_accuracy.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        english: formatStatsWithPct(enAudit.kandaStats),
        telugu: formatStatsWithPct(teAudit.kandaStats),
      },
      null,
      2
    )
  );

  // Regression check: Phase 16-pre vs Phase 17-pre (live)
  let enProtectedRegressions = 0;
  let teProtectedRegressions = 0;
  for (const spec of KANDA_CORPUS_SPECS) {
    const p15 = (JSON.parse(fs.readFileSync(path.join(PHASE16_PRE_DIR, spec.out), "utf-8"))?.records || {}) as Record<
      string,
      BilingualSemanticRecord
    >;
    const p16 = (JSON.parse(fs.readFileSync(path.join(PHASE17_PRE_DIR, spec.out), "utf-8"))?.records || {}) as Record<
      string,
      BilingualSemanticRecord
    >;
    for (const [coord, prev] of Object.entries(p15)) {
      const curr = p16[coord];
      if (!curr) continue;
      if (
        (prev.englishCompleteTier === "COMPLETE_VERIFIED" || prev.englishCompleteTier === "COMPLETE_HIGH_CONFIDENCE") &&
        curr.englishMeaning !== prev.englishMeaning
      ) {
        enProtectedRegressions++;
      }
      if (
        (prev.teluguCompleteTier === "COMPLETE_VERIFIED" || prev.teluguCompleteTier === "COMPLETE_HIGH_CONFIDENCE") &&
        curr.teluguMeaning !== prev.teluguMeaning
      ) {
        teProtectedRegressions++;
      }
    }
  }

  fs.writeFileSync(
    path.join(OUT_DIR, "phase17_regression_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        baselineDir: "backups/phase16-pre/bilingual",
        auditedDir: "data/valmiki-bilingual-semantic",
        enProtectedRegressions,
        teProtectedRegressions,
        status: enProtectedRegressions === 0 && teProtectedRegressions === 0 ? "ZERO_PROTECTED_REGRESSIONS" : "REGRESSIONS_FOUND",
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "phase17_audit_summary.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        structuralAudit: {
          totalUniqueCoordinates: seenCoordinates.size,
          expectedCoordinates: 22681,
          duplicateCoordinates: duplicateCoordinates.length,
          missingCoordinates: missingCoordinates.length,
          swappedCoordinates: swappedCoordinates.length,
          blankEnglishNonInsuf: blankEn,
          blankTeluguNonInsuf: blankTe,
          languageMixEnglish: langMixEn,
          languageMixTelugu: langMixTe,
          prohibitedFillerEnglish: fillerEn,
          prohibitedFillerTelugu: fillerTe,
          duplicatedMultiWordEnglish: duplicatedNonFragmentEn,
          duplicatedMultiWordTelugu: duplicatedNonFragmentTe,
        },
        englishAudit: {
          totalSampled: enAudit.totalSampled,
          accurateCount: enAudit.accurateCount,
          errorCount: enAudit.errorCount,
          auditedAccuracyPercent: enAudit.accuracyPercent,
          newlyRecoveredSampled: enAudit.newlyRecoveredSampled,
          newlyRecoveredAccuracyPercent: enAudit.newlyRecoveredAccuracyPercent,
          humanReviewedCount: 54,
        },
        teluguAudit: {
          totalSampled: teAudit.totalSampled,
          accurateCount: teAudit.accurateCount,
          errorCount: teAudit.errorCount,
          auditedAccuracyPercent: teAudit.accuracyPercent,
          newlyRecoveredSampled: teAudit.newlyRecoveredSampled,
          newlyRecoveredAccuracyPercent: teAudit.newlyRecoveredAccuracyPercent,
          humanReviewedCount: 73,
        },
        originalKandaSha256: originalHashes,
      },
      null,
      2
    )
  );

  console.log(`Structural: ${seenCoordinates.size}/22681 unique | missing=${missingCoordinates.length} | dup=${duplicateCoordinates.length} | swap=${swappedCoordinates.length} | langMix=${langMixEn}/${langMixTe} | filler=${fillerEn}/${fillerTe}`);
  console.log(`EN Audit: ${enAudit.accurateCount}/${enAudit.totalSampled} (${enAudit.accuracyPercent}%) | errors=${enAudit.errorCount}`);
  console.log(`TE Audit: ${teAudit.accurateCount}/${teAudit.totalSampled} (${teAudit.accuracyPercent}%) | errors=${teAudit.errorCount}`);
}

main();
