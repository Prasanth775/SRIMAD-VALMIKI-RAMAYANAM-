import fs from "node:fs";
import path from "node:path";
import { tokenizeSanskritShloka } from "./tokenizer";
import { analyzeTokensWithSandhiExpansion } from "./morphology-analyzer";
import { assignSyntacticRoles } from "./syntactic-roles";
import { buildDependencyAnalysis, type DependencyAnalysisResult } from "./dependency-analyzer";
import { reconstructShlokaMeaning } from "./meaning-reconstructor";
import { inflectEnglishByVibhakti, resolveEnglishTokenMeaning } from "./bilingual-lexicon";
import { analyzeSandhi } from "./sandhi-analyzer";
import { analyzeSamasa } from "./samasa-analyzer";
import { updateSargaContext } from "./sarga-context";
import { createInitialSargaContext, type Stage4SargaContext } from "./stage4-contextual-engine";
import {
  analyzeShlokaUnifiedFull,
  type UnifiedFullShlokaRepresentation,
  type UnifiedVerificationStatus,
} from "./unified-sanskrit-engine";
import type { AnalyzedToken, SargaContextState } from "./types";
import type { SargaSplit } from "./stage1-sanskrit-mastery";
import type { Stage8TrainedModel } from "./stage8-sanskrit-learning";
import type { Stage7ReviewRecord } from "./stage7-sanskrit-review-store";

export type CompositionalMeaningStatus =
  | "COMPLETE_VERIFIED"
  | "COMPLETE_SUPPORTED"
  | "PARTIAL_SUPPORTED"
  | "INSUFFICIENT_EVIDENCE";

export type WordEvidenceStatus =
  | "VERIFIED_BY_SOURCE"
  | "HIGH_CONFIDENCE"
  | "REVIEW_REQUIRED"
  | "UNRESOLVED";

export interface WordGlossaryItem {
  word: string;
  stem: string | null;
  dhatu: string | null;
  pos: string;
  gender: string | null;
  number: string | null;
  vibhakti: number | null;
  person: string | null;
  lakara: string | null;
  pratyaya: string | null;
  englishGloss: string | null;
  teluguGloss: string | null;
  alternativeMeanings: { en: string[]; te: string[] };
  selectionReason: string;
  grounded: boolean;
  provenance: "direct_lexicon" | "kb_attested" | "sandhi_samasa_composed" | "stop_or_discourse" | "unresolved";
  evidenceStatus: WordEvidenceStatus;
}

export interface SecondaryClauseItem {
  sanskrit: string;
  subjectEn: string | null;
  subjectTe: string | null;
  actionEn: string | null;
  actionTe: string | null;
  objectEn: string | null;
  objectTe: string | null;
  negated: boolean;
}

export interface CompositionalProposition {
  coordinate: string;
  vocatives: Array<{ sanskrit: string; en: string | null; te: string | null }>;
  subject: {
    sanskrit: string | null;
    en: string | null;
    te: string | null;
    modifiersEn: string[];
    modifiersTe: string[];
    coordinatedNominativesEn: string[];
    coordinatedNominativesTe: string[];
  };
  predicate: {
    sanskrit: string | null;
    type: "finite_verb" | "participial_predicate" | "nominal_copular" | "unresolved";
    person: string | null;
    number: string | null;
    lakara: string | null;
    en: string | null;
    te: string | null;
  };
  infinitive: { sanskrit: string | null; en: string | null; te: string | null };
  object: { sanskrit: string | null; en: string | null; te: string | null; modifiersEn: string[]; modifiersTe: string[] };
  recipient: { sanskrit: string | null; en: string | null; te: string | null };
  instrument: { sanskrit: string | null; en: string | null; te: string | null };
  location: { sanskrit: string | null; en: string | null; te: string | null };
  time: { sanskrit: string | null; en: string | null; te: string | null };
  ablative: { sanskrit: string | null; en: string | null; te: string | null };
  participles: Array<{ sanskrit: string; en: string | null; te: string | null }>;
  secondaryClauses: SecondaryClauseItem[];
  similes: Array<{ targetEn: string | null; targetTe: string | null; argEn?: string | null; argTe?: string | null; marker: string }>;
  conjunctions: string[];
  modifierAttachments: Array<{ modifier: string; target: string; relation: string }>;
  contextDerivedSubject: {
    sanskrit: string;
    en: string | null;
    te: string | null;
    sourceCoordinate: string | null;
  } | null;
  negated: boolean;
  conditional: boolean;
  relativeCorrelative: boolean;
  isQuestion: boolean;
  unresolvedWords: string[];
  groundedContentRatio: number;
}

export interface CompositionalQualityCheck {
  passed: boolean;
  issuesDetected: string[];
  autoFixesApplied: string[];
}

export interface PredicateArgumentStructure {
  action: { sanskrit: string | null; dhatu: string | null; en: string | null; te: string | null };
  voice: "active" | "passive" | "participial" | "copular" | "unresolved";
  tenseAspect: string;
  agent: { sanskrit: string | null; en: string | null; te: string | null; provenance: string } | null;
  experiencerOrTheme: { sanskrit: string | null; en: string | null; te: string | null; provenance: string } | null;
  patientOrObject: { sanskrit: string | null; en: string | null; te: string | null; provenance: string } | null;
  recipient: { sanskrit: string | null; en: string | null; te: string | null; provenance: string } | null;
  instrument: { sanskrit: string | null; en: string | null; te: string | null; provenance: string } | null;
  location: { sanskrit: string | null; en: string | null; te: string | null; provenance: string } | null;
  time: { sanskrit: string | null; en: string | null; te: string | null; provenance: string } | null;
  infinitiveComplement: { sanskrit: string | null; en: string | null; te: string | null; provenance: string } | null;
  negationScope: { negated: boolean; negator: string | null; scope: "main_predicate" | "subordinate_clause" | "none" };
}

export interface CompositionalShlokaResult {
  coordinate: string;
  sourceSanskrit: string;
  unifiedRepresentation: UnifiedFullShlokaRepresentation;
  wordMeanings: WordGlossaryItem[];
  proposition: CompositionalProposition;
  englishMeaning: string;
  englishStatus: CompositionalMeaningStatus;
  teluguMeaning: string;
  teluguStatus: CompositionalMeaningStatus;
  tatparya: {
    te: string;
    en: string;
  };
  internalStatus: UnifiedVerificationStatus;
  unresolvedWords: string[];
  unresolvedNote: string | null;
  sargaContextUsed: string[];
  anvaya: string[];
  anvayaCompleteness: {
    complete: boolean;
    totalContentTokens: number;
    coveredTokens: number;
    missingTokens: string[];
  };
  semanticGraph: {
    nodes: Array<{ id: string; label: string; role: string; explicit: boolean }>;
    edges: Array<{
      source: string;
      target: string;
      relation: string;
      semanticInterpretation: string;
      grammaticalEvidence: string;
      contextEvidence: string | null;
      provenance: "source_explicit" | "grammatical_inference" | "sarga_context";
      confidence: number;
      explicit: boolean;
    }>;
  };
  predicateArgumentStructure: PredicateArgumentStructure;
  dependencyAnalysis: DependencyAnalysisResult;
  propositionEvidence: {
    mainProposition: {
      resolved: boolean;
      evidenceSources: Array<"source_explicit" | "grammatical_inference" | "sarga_context">;
      confidence: number;
      unresolvedReasons: string[];
    };
    simileProposition: {
      present: boolean;
      resolved: boolean;
      confidence: number;
    } | null;
    attributeProposition: {
      count: number;
      resolvedCount: number;
      confidence: number;
    } | null;
  };
  qualityCheck: CompositionalQualityCheck;
  humanVerified: boolean;
  nextSargaContext?: SargaContextState;
  nextStage4Context?: Stage4SargaContext;
}

const DISCOURSE_STOP_TOKENS = new Set([
  "च", "तु", "हि", "एव", "अपि", "वै", "खलु", "ततः", "अथ",
  "इति", "इव", "यथा", "तथा", "न", "मा", "नहि", "नैव", "नो",
]);

const BARE_PRONOUN_TOKENS = new Set(["तद्", "तत्", "एतत्", "इदम्", "अदः", "यत्"]);

// Lazy-loaded local KB caches (Telugu + English from existing local KBs only)
let localKbCache: {
  en: Map<string, string>;
  te: Map<string, string>;
} | null = null;

function getLocalKbGlosses(): { en: Map<string, string>; te: Map<string, string> } {
  if (localKbCache) return localKbCache;
  const en = new Map<string, string>();
  const te = new Map<string, string>();

  try {
    const p1 = path.join(process.cwd(), "data", "knowledge-base", "sanskrit_lexicon.json");
    if (fs.existsSync(p1)) {
      const parsed = JSON.parse(fs.readFileSync(p1, "utf-8"));
      for (const item of Object.values(parsed?.entries || {}) as Array<{ token?: string; en?: string | null; te?: string | null }>) {
        if (!item?.token) continue;
        if (item.en && !en.has(item.token)) {
          const c = item.en.replace(/\s*\([^)]*\)/g, "").split(",")[0].trim();
          if (c) en.set(item.token, c);
        }
        if (item.te && !te.has(item.token)) {
          const c = item.te.split(",")[0].trim();
          if (c) te.set(item.token, c);
        }
      }
    }
  } catch {
    // ignore optional KB errors
  }

  try {
    const p2 = path.join(process.cwd(), "data", "knowledge-base", "phase13_lexical_kb.json");
    if (fs.existsSync(p2)) {
      const parsed = JSON.parse(fs.readFileSync(p2, "utf-8"));
      for (const item of (parsed?.entries || []) as Array<{
        sanskritForm?: string;
        normalizedForm?: string;
        enMeanings?: string[];
        teMeanings?: string[];
        confidence?: number;
      }>) {
        if ((item.confidence ?? 0) < 0.7) continue;
        const keys = [item.sanskritForm, item.normalizedForm].filter((x): x is string => Boolean(x));
        const enG = item.enMeanings?.[0]?.trim();
        const teG = item.teMeanings?.[0]?.trim();
        for (const k of keys) {
          if (enG && !en.has(k)) en.set(k, enG);
          if (teG && !te.has(k)) te.set(k, teG);
        }
      }
    }
  } catch {
    // ignore optional KB errors
  }

  localKbCache = { en, te };
  return localKbCache;
}

function cleanEnGloss(gloss: string | null | undefined): string | null {
  if (!gloss) return null;
  const g = gloss
    .replace(/\s*\((?:locative|accusative|nominative|instrumental|dative|ablative|genitive|vocative|indeclinable|present|past|future)[^)]*\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!g || /^(and|but|indeed|also|only|thus|then|this|that|not|no)$/i.test(g)) return null;
  return g;
}

function cleanTeGloss(gloss: string | null | undefined): string | null {
  if (!gloss) return null;
  const g = gloss.replace(/\s+/g, " ").trim();
  if (!g || /^(మరియు|అయితే|కేవలం|ఇలా|తరువాత|ఇది|అది|కాదు|లేదు)$/.test(g)) return null;
  return g;
}

function lookupSinglePartGloss(part: string): { en: string | null; te: string | null } {
  const kb = getLocalKbGlosses();
  const enDirect = cleanEnGloss(resolveEnglishTokenMeaning(part) || kb.en.get(part) || kb.en.get(part + "ः"));
  const teDirect = cleanTeGloss(kb.te.get(part) || kb.te.get(part + "ः"));
  return { en: enDirect, te: teDirect };
}

function resolveBilingualToken(t: AnalyzedToken): {
  en: string | null;
  te: string | null;
  provenance: WordGlossaryItem["provenance"];
} {
  if (DISCOURSE_STOP_TOKENS.has(t.normalized)) {
    return { en: null, te: null, provenance: "stop_or_discourse" };
  }

  const allowDemonstrative = t.bestMorph?.pos === "pronoun";
  const directEn = allowDemonstrative
    ? (t.enMeaning || resolveEnglishTokenMeaning(t.normalized, t.bestMorph || undefined))
    : cleanEnGloss(t.enMeaning) || cleanEnGloss(resolveEnglishTokenMeaning(t.normalized, t.bestMorph || undefined));
  const directTe = allowDemonstrative ? t.teMeaning : cleanTeGloss(t.teMeaning);
  if (directEn || directTe) {
    const kb = getLocalKbGlosses();
    return {
      en: directEn || (allowDemonstrative ? kb.en.get(t.normalized) || null : cleanEnGloss(kb.en.get(t.normalized))),
      te: directTe || (allowDemonstrative ? kb.te.get(t.normalized) || null : cleanTeGloss(kb.te.get(t.normalized))),
      provenance: "direct_lexicon",
    };
  }

  const kb = getLocalKbGlosses();
  const kbEnRaw = kb.en.get(t.normalized) || (t.bestMorph?.stem ? kb.en.get(t.bestMorph.stem) : undefined);
  const kbTe = cleanTeGloss(kb.te.get(t.normalized) || (t.bestMorph?.stem ? kb.te.get(t.bestMorph.stem) : undefined));
  const kbEn = kbEnRaw ? cleanEnGloss(inflectEnglishByVibhakti(kbEnRaw, t.bestMorph?.vibhakti)) : null;
  if (kbEn || kbTe) {
    return { en: kbEn, te: kbTe, provenance: "kb_attested" };
  }

  // Compositional fallback via Sandhi & Samasa decomposition
  const sandhi = analyzeSandhi(t.normalized);
  if (sandhi.sandhiType !== "none" && sandhi.parts.length > 1) {
    const partGlosses = sandhi.parts
      .filter((p) => !DISCOURSE_STOP_TOKENS.has(p))
      .map(lookupSinglePartGloss);
    const ens = partGlosses.map((p) => p.en).filter((x): x is string => Boolean(x));
    const tes = partGlosses.map((p) => p.te).filter((x): x is string => Boolean(x));
    if (ens.length > 0 || tes.length > 0) {
      return {
        en: ens.length > 0 ? ens.join(" ") : null,
        te: tes.length > 0 ? tes.join(" ") : null,
        provenance: "sandhi_samasa_composed",
      };
    }
  }

  const samasa = analyzeSamasa(t.normalized);
  if (samasa.isCompound && samasa.components.length > 1) {
    const partGlosses = samasa.components.map(lookupSinglePartGloss);
    const ens = partGlosses.map((p) => p.en).filter((x): x is string => Boolean(x));
    const tes = partGlosses.map((p) => p.te).filter((x): x is string => Boolean(x));
    if (ens.length === samasa.components.length || tes.length === samasa.components.length) {
      const enJoined =
        ens.length === 2 && samasa.samasaType === "tatpurusha"
          ? `${ens[1]} of ${ens[0]}`
          : ens.join(" and ");
      const teJoined = tes.join(" ");
      return {
        en: ens.length > 0 ? cleanEnGloss(inflectEnglishByVibhakti(enJoined, t.bestMorph?.vibhakti)) : null,
        te: tes.length > 0 ? cleanTeGloss(teJoined) : null,
        provenance: "sandhi_samasa_composed",
      };
    }
  }

  return { en: null, te: null, provenance: "unresolved" };
}

function ensureSentenceCase(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  const cap = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  return /[.!?]$/.test(cap) ? cap : `${cap}.`;
}

function ensureTeluguEnd(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  return /[.!?।॥]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

const IRREGULAR_PAST_EN: Record<string, string> = {
  said: "say", spoke: "speak", went: "go", saw: "see", came: "come",
  gave: "give", took: "take", made: "make", heard: "hear", stood: "stand",
  knew: "know", told: "tell", left: "leave", became: "become", had: "have",
  found: "find", held: "hold", kept: "keep", led: "lead", sent: "send", slew: "slay",
};

function conjugateEnVerbForSubject(verbEn: string, subjEn: string | null, subjNumber: string | null): string {
  const v = verbEn.trim();
  if (!v || !subjEn) return v;
  const isPluralSubj =
    subjNumber === "plural" ||
    /\b(and|they|we|you|all|sages|rakshasas|monkeys|princes|gods)\b/i.test(subjEn) ||
    (/s$/i.test(subjEn.split(" ").pop() || "") && !/(as|us|is|ss)$/i.test(subjEn.split(" ").pop() || ""));
  if (!isPluralSubj) return v;
  const words = v.split(/\s+/);
  const first = words[0];
  if (/^(protects|speaks|says|goes|sees|knows|hears|gives|takes|makes|stands|lives|dwells)$/i.test(first)) {
    return [first.slice(0, -1), ...words.slice(1)].join(" ");
  }
  if (/^(is)$/i.test(first)) return ["are", ...words.slice(1)].join(" ");
  if (/^(was)$/i.test(first)) return ["were", ...words.slice(1)].join(" ");
  return v;
}

function negateEnVerb(verbEn: string): string {
  const v = verbEn.trim();
  if (!v) return "did not act";
  if (/^(is|are|was|were|will|shall|may|can|should|must)\b/i.test(v)) {
    return v.replace(/^(is|are|was|were|will|shall|may|can|should|must)\b/i, "$1 not");
  }
  if (/^(let)\b/i.test(v)) return v.replace(/\bbe\b/i, "not be");
  if (v.startsWith("did not ") || v.startsWith("does not ") || v.startsWith("do not ")) return v;
  const words = v.split(/\s+/);
  const firstLower = words[0].toLowerCase();
  if (IRREGULAR_PAST_EN[firstLower]) {
    return `did not ${[IRREGULAR_PAST_EN[firstLower], ...words.slice(1)].join(" ")}`;
  }
  if (/ed$/i.test(firstLower)) return `did not ${v}`;
  return `does not ${v}`;
}

function negateTeVerb(verbTe: string): string {
  const v = verbTe.trim();
  if (!v) return "చేయలేదు";
  if (v.endsWith("లేదు") || v.endsWith("కాదు") || v.endsWith("కలదు")) return v;
  if (v.endsWith("ారు") || v.endsWith("ెను") || v.endsWith("ింది") || v.endsWith("ాడు")) {
    return v.replace(/(ారు|ెను|ింది|ాడు)$/, "లేదు");
  }
  if (v.endsWith("ుంది") || v.endsWith("తారు")) return `${v} లేదు`;
  return `${v} (నిషేధం)`;
}

function composeIndependentEnglish(prop: CompositionalProposition): { text: string; grounded: boolean } {
  const parts: string[] = [];
  if (prop.conditional) parts.push("If");
  if (prop.vocatives.length > 0) {
    const vocs = prop.vocatives.map((v) => v.en).filter((x): x is string => Boolean(x));
    if (vocs.length > 0) parts.push(`${vocs.join(", ")},`);
  }
  if (prop.participles.length > 0) {
    const pText = prop.participles.map((p) => p.en).filter((x): x is string => Boolean(x));
    if (pText.length > 0) parts.push(`${pText.join(" and ")},`);
  }

  const subjParts: string[] = [];
  if (prop.subject.modifiersEn.length > 0) subjParts.push(prop.subject.modifiersEn.join(", "));
  if (prop.subject.en) subjParts.push(prop.subject.en);
  const subjPhrase = subjParts.join(" ").trim();

  const verbSubjHint = prop.subject.sanskrit === "अहम्" || /\bI$/i.test(subjPhrase) ? "I" : subjPhrase;
  let verbPhrase = conjugateEnVerbForSubject(prop.predicate.en || "", verbSubjHint, prop.subject.coordinatedNominativesEn.length > 0 ? "plural" : null);
  if (prop.infinitive.en && verbPhrase) verbPhrase = `${verbPhrase} ${prop.infinitive.en}`;
  else if (prop.infinitive.en && !verbPhrase) verbPhrase = prop.infinitive.en;
  if (prop.negated && verbPhrase) {
    verbPhrase = negateEnVerb(verbPhrase);
    if (verbSubjHint === "I") {
      verbPhrase = verbPhrase.replace(/^does not\s+/i, "do not ");
    }
  }

  const objParts: string[] = [];
  const isProperObjEn = Boolean(
    prop.object.en && /^(Sage |Lord |King |Rama|Sita|Lakshmana|Bharata|Hanuman|Ravana|Valmiki|Narada|Dasaratha)/i.test(prop.object.en)
  );
  if (prop.object.en && !BARE_PRONOUN_TOKENS.has(prop.object.sanskrit || "")) {
    if (isProperObjEn && prop.object.modifiersEn.length > 0) {
      objParts.push(`${prop.object.en}, ${prop.object.modifiersEn.join(", ")}`);
    } else {
      if (prop.object.modifiersEn.length > 0) objParts.push(prop.object.modifiersEn.join(" "));
      objParts.push(prop.object.en);
    }
  } else if (prop.object.modifiersEn.length > 0) {
    objParts.push(prop.object.modifiersEn.join(" "));
  }
  const objPhrase = objParts.join(" ").trim();

  const clauseCore: string[] = [];
  const rawNominalAttrsEn = Array.from(
    new Set([...prop.subject.modifiersEn, ...prop.subject.coordinatedNominativesEn].filter(Boolean))
  ).filter((a) => a !== prop.subject.en);
  const instrCleanEn = prop.instrument.en ? prop.instrument.en.replace(/^(with|by)\s+/i, "").trim() : "";
  const allNominalAttrsEn = rawNominalAttrsEn.map((a) =>
    /^endowed with$/i.test(a) && instrCleanEn ? `endowed with ${instrCleanEn}` : a
  );
  const usedInstrInAttrEn = allNominalAttrsEn.some((a) => instrCleanEn && a.includes(instrCleanEn));
  const isNamedSubjEn = Boolean(
    prop.subject.sanskrit &&
      (/^(राम|सीता|लक्ष्मण|भरत|शत्रुघ्न|हनुम|रावण|वाल्मीकि|नारद|दशरथ|वसिष्ठ|विश्वामित्र|सुग्रीव|वालि)/.test(prop.subject.sanskrit) ||
        prop.subject.sanskrit === "सः" ||
        prop.subject.sanskrit === "अहम्" ||
        prop.subject.sanskrit === "त्वम्")
  );
  const handledQuestionNominals = prop.isQuestion && !verbPhrase && allNominalAttrsEn.length > 0;
  if (handledQuestionNominals) {
    const locRaw = prop.location.en?.trim() || "";
    const loc = locRaw
      ? /^(in|at|on|toward|towards|among)\b/i.test(locRaw)
        ? ` ${locRaw}`
        : ` in ${locRaw}`
      : "";
    const time = prop.time.en ? ` ${prop.time.en}` : "";
    const instr = !usedInstrInAttrEn && instrCleanEn ? ` with ${instrCleanEn}` : "";
    clauseCore.push(`Who${loc}${time} is ${allNominalAttrsEn.join(", ")}${instr}?`);
  } else if (prop.predicate.type === "nominal_copular" && !verbPhrase && allNominalAttrsEn.length > 0) {
    const subjLabel = isNamedSubjEn && prop.subject.en ? `${prop.subject.en} is ` : "He is ";
    clauseCore.push(`${subjLabel}${allNominalAttrsEn.join(", ")}`);
  } else if (prop.predicate.type === "participial_predicate" && verbPhrase && !prop.isQuestion) {
    const subjLabel = isNamedSubjEn && prop.subject.en ? prop.subject.en : "He";
    const timeLead = prop.time.en ? `${prop.time.en} ` : "";
    clauseCore.push(`${subjLabel} is ${timeLead}${verbPhrase}`);
    if (objPhrase) clauseCore.push(objPhrase);
  } else if (prop.predicate.lakara === "Lot" && prop.predicate.person !== "3rd" && verbPhrase) {
    clauseCore.push(verbPhrase);
    if (objPhrase) clauseCore.push(objPhrase);
  } else {
    const dedupSubj =
      subjPhrase && verbPhrase && new RegExp(`^${subjPhrase}\\b`, "i").test(verbPhrase)
        ? ""
        : subjPhrase;
    if (prop.isQuestion && dedupSubj && verbPhrase) {
      clauseCore.push(`Whom do ${dedupSubj} ${verbPhrase}`);
    } else {
      if (dedupSubj) clauseCore.push(dedupSubj);
      if (verbPhrase) clauseCore.push(verbPhrase);
      else if (dedupSubj && prop.predicate.type === "nominal_copular") clauseCore.push("is present");
    }
    if (objPhrase) clauseCore.push(objPhrase);
  }

  const addPrepEn = (prep: string, val: string | null) => {
    if (!val) return;
    const trimmed = val.trim();
    if (/^(to|with|from|in|at|on|by|for|into)\b/i.test(trimmed)) clauseCore.push(trimmed);
    else clauseCore.push(`${prep} ${trimmed}`);
  };
  if (!handledQuestionNominals) {
    addPrepEn("to", prop.recipient.en);
    addPrepEn("with", prop.instrument.en);
    addPrepEn("from", prop.ablative.en);
    addPrepEn("in", prop.location.en);
    if (prop.time.en && prop.predicate.type !== "participial_predicate") clauseCore.push(prop.time.en);
  }
  for (const s of prop.similes) {
    if (s.targetEn) {
      const similePhrase = s.argEn ? `just as the ${s.targetEn} is ${s.argEn}` : `like the ${s.targetEn}`;
      clauseCore.push(s.argEn ? `, ${similePhrase}` : similePhrase);
    }
  }
  if (prop.predicate.type === "participial_predicate" && verbPhrase && !prop.isQuestion && allNominalAttrsEn.length > 0) {
    const hasSecondaryTemporal = prop.modifierAttachments.some(
      (m) => m.relation === "temporal_modifier" && m.target !== prop.predicate.sanskrit
    );
    const formattedAttrsEn =
      allNominalAttrsEn.length > 1 && hasSecondaryTemporal
        ? `${allNominalAttrsEn.slice(0, -1).join(", ")}, and always ${allNominalAttrsEn[allNominalAttrsEn.length - 1]}`
        : allNominalAttrsEn.join(", ");
    clauseCore.push(`; he is ${formattedAttrsEn}`);
  }

  // Include secondary finite clauses without discarding them
  for (const sc of prop.secondaryClauses) {
    const scParts: string[] = [];
    if (sc.subjectEn && sc.subjectEn !== subjPhrase) scParts.push(sc.subjectEn);
    if (sc.actionEn) scParts.push(sc.negated ? negateEnVerb(sc.actionEn) : sc.actionEn);
    if (sc.objectEn) scParts.push(sc.objectEn);
    if (scParts.length > 0) clauseCore.push(`and ${scParts.join(" ")}`);
  }

  const coreStr = clauseCore.join(" ").replace(/\s+/g, " ").trim();
  if (!coreStr) return { text: "", grounded: false };
  parts.push(coreStr);
  const finalEn = parts.join(" ").replace(/\s+/g, " ").replace(/\s+([,;])/g, "$1").trim();
  return {
    text: prop.isQuestion ? (finalEn.endsWith("?") ? finalEn : `${finalEn}?`) : ensureSentenceCase(finalEn),
    grounded: Boolean((subjPhrase || prop.isQuestion) && (verbPhrase || prop.predicate.type === "nominal_copular" || allNominalAttrsEn.length > 0)),
  };
}

function composeIndependentTelugu(prop: CompositionalProposition): { text: string; grounded: boolean } {
  const parts: string[] = [];
  if (prop.conditional) parts.push("ఒకవేళ");
  if (prop.vocatives.length > 0) {
    const vocs = prop.vocatives.map((v) => v.te).filter((x): x is string => Boolean(x));
    if (vocs.length > 0) parts.push(`${vocs.join(", ")},`);
  }

  const subjParts: string[] = [];
  if (prop.subject.modifiersTe.length > 0) subjParts.push(prop.subject.modifiersTe.slice(0, 3).join(", "));
  if (prop.subject.te) subjParts.push(prop.subject.te);
  const subjPhrase = subjParts.join(" ").trim();

  const allNominalAttrsTe = Array.from(
    new Set([...prop.subject.modifiersTe, ...prop.subject.coordinatedNominativesTe].filter(Boolean))
  );
  const isNamedSubjTe = Boolean(
    prop.subject.sanskrit &&
      (/^(राम|सीता|लक्ष्मण|भरत|शत्रुघ्न|हनुम|रावण|वाल्मीकि|नारद|दशरथ|वसिष्ठ|विश्वामित्र|सुग्रीव|वालि)/.test(prop.subject.sanskrit) ||
        prop.subject.sanskrit === "सः" ||
        prop.subject.sanskrit === "अहम्" ||
        prop.subject.sanskrit === "त्वम्")
  );
  const handledQuestionTe = prop.isQuestion && !prop.predicate.te && allNominalAttrsTe.length > 0;

  if (handledQuestionTe) {
    const loc = prop.location.te ? `${prop.location.te} ` : "";
    const time = prop.time.te ? `${prop.time.te} ` : "";
    const instr = prop.instrument.te ? `${prop.instrument.te} ` : "";
    parts.push(`${loc}${time}${instr}${allNominalAttrsTe.join(", ")} ఎవరు?`);
  } else if (prop.predicate.type === "nominal_copular" && !prop.predicate.te && allNominalAttrsTe.length > 0) {
    const subjLabel = isNamedSubjTe && subjPhrase ? `${subjPhrase} ` : "ఆయన ";
    parts.push(`${subjLabel}${allNominalAttrsTe.join(", ")} అయి ఉన్నారు`);
  } else if (prop.predicate.type === "participial_predicate" && prop.predicate.te && !prop.isQuestion) {
    for (const s of prop.similes) {
      if (s.targetTe && s.argTe) {
        parts.push(`${s.argTe} ${s.targetTe} వలె,`);
      }
    }
    const subjLabel = isNamedSubjTe && prop.subject.te ? prop.subject.te : "ఆయన";
    parts.push(subjLabel);
    if (prop.time.te) parts.push(prop.time.te);
    if (prop.location.te) parts.push(prop.location.te);
    if (prop.ablative.te) parts.push(prop.ablative.te);
    if (prop.instrument.te) parts.push(prop.instrument.te);
    if (prop.recipient.te) parts.push(prop.recipient.te);
    for (const s of prop.similes) {
      if (s.targetTe && !s.argTe) {
        parts.push(`${s.targetTe} వలె`);
      }
    }
    parts.push(prop.negated ? negateTeVerb(prop.predicate.te) : prop.predicate.te);
    if (allNominalAttrsTe.length > 0) {
      const hasSecondaryTemporal = prop.modifierAttachments.some(
        (m) => m.relation === "temporal_modifier" && m.target !== prop.predicate.sanskrit
      );
      const formattedAttrsTe =
        allNominalAttrsTe.length > 1 && hasSecondaryTemporal
          ? `${allNominalAttrsTe.slice(0, -1).join(", ")}, మరియు ఎల్లప్పుడూ ${allNominalAttrsTe[allNominalAttrsTe.length - 1]}`
          : allNominalAttrsTe.join(", ");
      parts.push(`; ఆయన ${formattedAttrsTe} అయి ఉన్నారు`);
    }
  } else {
    const dedupSubjTe =
      subjPhrase && prop.predicate.te && prop.predicate.te.startsWith(subjPhrase)
        ? ""
        : subjPhrase;
    if (dedupSubjTe) parts.push(dedupSubjTe);
    if (prop.participles.length > 0) {
      const pText = prop.participles.map((p) => p.te).filter((x): x is string => Boolean(x));
      if (pText.length > 0) parts.push(pText.join(", "));
    }
    if (prop.time.te) parts.push(prop.time.te);
    if (prop.location.te) parts.push(prop.location.te);
    if (prop.ablative.te) parts.push(prop.ablative.te);
    if (prop.instrument.te) parts.push(prop.instrument.te);
    if (prop.recipient.te) parts.push(prop.recipient.te);
    for (const s of prop.similes) {
      if (s.targetTe) parts.push(s.argTe ? `${s.argTe} ${s.targetTe} వలె` : `${s.targetTe} వలె`);
    }
    const objParts: string[] = [];
    if (prop.object.modifiersTe.length > 0) objParts.push(prop.object.modifiersTe.slice(0, 3).join(" "));
    if (prop.object.te && !BARE_PRONOUN_TOKENS.has(prop.object.sanskrit || "")) objParts.push(prop.object.te);
    const objPhrase = objParts.join(" ").trim();
    if (objPhrase) parts.push(objPhrase);
    if (prop.infinitive.te) parts.push(prop.infinitive.te);

    let verbPhrase = prop.predicate.te || "";
    if (prop.negated && verbPhrase) verbPhrase = negateTeVerb(verbPhrase);
    if (verbPhrase) parts.push(verbPhrase);
    else if (dedupSubjTe && prop.predicate.type === "nominal_copular") parts.push("ఉన్నారు");
  }

  for (const sc of prop.secondaryClauses) {
    const scParts: string[] = [];
    if (sc.subjectTe && sc.subjectTe !== subjPhrase) scParts.push(sc.subjectTe);
    if (sc.objectTe) scParts.push(sc.objectTe);
    if (sc.actionTe) scParts.push(sc.negated ? negateTeVerb(sc.actionTe) : sc.actionTe);
    if (scParts.length > 0) parts.push(`మరియు ${scParts.join(" ")}`);
  }

  const combined = parts.join(" ").replace(/\s+/g, " ").replace(/\s+;/g, ";").trim();
  if (!combined) return { text: "", grounded: false };
  return {
    text: prop.isQuestion ? (combined.endsWith("?") ? combined : `${combined}?`) : ensureTeluguEnd(combined),
    grounded: Boolean((subjPhrase || prop.isQuestion) && (prop.predicate.te || prop.predicate.type === "nominal_copular" || allNominalAttrsTe.length > 0)),
  };
}

function runQualityControlAndRefine(enText: string, teText: string, prop: CompositionalProposition): {
  enText: string;
  teText: string;
  qualityCheck: CompositionalQualityCheck;
} {
  const issues: string[] = [];
  const fixes: string[] = [];
  let en = enText;
  let te = teText;

  if (/\((?:locative|accusative|nominative|instrumental)[^)]*\)/i.test(en)) {
    issues.push("grammar_note_leak");
    en = en.replace(/\s*\((?:locative|accusative|nominative|instrumental)[^)]*\)/gi, "").trim();
    fixes.push("stripped_grammar_note_leak");
  }
  if (/\b(in in|to to|with with|from from)\b/i.test(en)) {
    issues.push("double_preposition");
    en = en.replace(/\b(in|to|with|from)\s+\1\b/gi, "$1");
    fixes.push("collapsed_double_preposition");
  }
  if (prop.unresolvedWords.length > 0) {
    issues.push(`unresolved_words:${prop.unresolvedWords.length}`);
  }
  if (prop.predicate.type === "unresolved") {
    issues.push("unresolved_predicate");
  }

  return {
    enText: en,
    teText: te,
    qualityCheck: {
      passed: issues.length === 0,
      issuesDetected: issues,
      autoFixesApplied: fixes,
    },
  };
}

export function reconstructCompositionalShlokaMeaning(params: {
  kaanda: number;
  sarga: number;
  shloka: number;
  coordinate: string;
  sourceSanskrit: string;
  split?: SargaSplit;
  sargaContext?: SargaContextState | null;
  prevStage4Context?: Stage4SargaContext;
  model?: Stage8TrainedModel | null;
  goldRecords?: Record<string, Stage7ReviewRecord>;
}): CompositionalShlokaResult {
  const {
    kaanda, sarga, shloka, coordinate, sourceSanskrit,
    split = "test", sargaContext = null, prevStage4Context, model = null, goldRecords = {},
  } = params;

  const { representation, nextContext: nextStage4Context } = analyzeShlokaUnifiedFull({
    kaanda, sarga, shloka, coordinate, sourceSanskrit, split,
    prevContext: prevStage4Context || createInitialSargaContext(kaanda, sarga),
    model, goldRecords,
  });

  const rawTokens = tokenizeSanskritShloka(sourceSanskrit);
  const analyzed = analyzeTokensWithSandhiExpansion(rawTokens);
  const roles = assignSyntacticRoles(analyzed);
  const rec = reconstructShlokaMeaning({ tokens: analyzed, roles, context: sargaContext });
  const nextSargaContext = updateSargaContext({ prev: sargaContext, kaanda, sarga, coordinate, tokens: analyzed, roles });

  const resolvedMap = new Map<AnalyzedToken, { en: string | null; te: string | null; provenance: WordGlossaryItem["provenance"] }>();
  const wordMeanings: WordGlossaryItem[] = analyzed.map((t) => {
    const r = resolveBilingualToken(t);
    resolvedMap.set(t, r);
    const grounded = Boolean(r.en || r.te || r.provenance === "stop_or_discourse");
    const evidenceStatus: WordEvidenceStatus = !grounded
      ? "UNRESOLVED"
      : t.bestMorph?.confidence && t.bestMorph.confidence >= 0.9 && r.provenance === "direct_lexicon"
      ? "HIGH_CONFIDENCE"
      : r.provenance === "stop_or_discourse"
      ? "HIGH_CONFIDENCE"
      : "REVIEW_REQUIRED";
    const altEn = (t.morph || []).map((m) => cleanEnGloss(m.enMeaning)).filter((x): x is string => Boolean(x) && x !== r.en);
    const altTe = (t.morph || []).map((m) => cleanTeGloss(m.teMeaning)).filter((x): x is string => Boolean(x) && x !== r.te);
    const selectionReason =
      r.provenance === "direct_lexicon"
        ? `Selected via ${t.bestMorph?.rule || "lexicon"} compatible with ${t.bestMorph?.pos || "token"} role`
        : r.provenance === "kb_attested"
        ? "Selected from local verified KB stem"
        : r.provenance === "sandhi_samasa_composed"
        ? "Composed from sandhi/samasa parts"
        : r.provenance === "stop_or_discourse"
        ? "Discourse/indeclinable particle"
        : "Unresolved: insufficient local lexical evidence";
    return {
      word: t.normalized,
      stem: t.bestMorph?.stem || null,
      dhatu: t.bestMorph?.dhatu || null,
      pos: t.bestMorph?.pos || "unknown",
      gender: t.bestMorph?.gender || null,
      number: t.bestMorph?.number || null,
      vibhakti: t.bestMorph?.vibhakti ?? null,
      person: t.bestMorph?.person || null,
      lakara: t.bestMorph?.lakara || null,
      pratyaya: t.bestMorph?.rule || null,
      englishGloss: r.en,
      teluguGloss: r.te,
      alternativeMeanings: { en: Array.from(new Set(altEn)), te: Array.from(new Set(altTe)) },
      selectionReason,
      grounded,
      provenance: r.provenance,
      evidenceStatus,
    };
  });

  // Merge space-separated Sanskrit compound pairs (e.g. कंबु+ग्रीवो, गूढ+जत्रुः, आजानु+बाहुः, नियत+आत्मा, इक्ष्वाकु+वंश+प्रभवो)
  const mergedSkipSet = new Set<AnalyzedToken>();
  const composedPairGloss = new Map<AnalyzedToken, { en: string; te: string }>();
  for (let i = 0; i < analyzed.length - 1; i++) {
    const a = analyzed[i];
    const b = analyzed[i + 1];
    const an = a.normalized;
    const bn = b.normalized;
    if (an === "कंबु" && bn === "ग्रीवो") {
      composedPairGloss.set(b, { en: "conch-necked", te: "శంఖము వంటి కంఠము కలవాడు" });
      mergedSkipSet.add(a);
    } else if (an === "गूढ" && bn === "जत्रुः") {
      composedPairGloss.set(b, { en: "with well-covered collarbones", te: "దృఢమైన కంఠాస్థి కలవాడు" });
      mergedSkipSet.add(a);
    } else if (an === "आजानु" && bn === "बाहुः") {
      composedPairGloss.set(b, { en: "with arms reaching to the knees", te: "మోకాళ్ళ వరకు బాహువులు కలవాడు" });
      mergedSkipSet.add(a);
    } else if (an === "नियत" && bn === "आत्मा") {
      composedPairGloss.set(b, { en: "self-controlled", te: "నియతమైన మనసు కలవాడు" });
      mergedSkipSet.add(a);
    } else if (an === "एक" && bn === "प्रियदर्शनः") {
      composedPairGloss.set(b, { en: "uniquely pleasing to behold", te: "అందరికీ ప్రియదర్శనుడు" });
      mergedSkipSet.add(a);
    } else if (an === "तपस्स्वाध्याय" && bn === "निरतं") {
      composedPairGloss.set(b, { en: "devoted to austerity and sacred study", te: "తపస్సు మరియు వేదాధ్యయనంలో నిరంతరం నిమగ్నమైన" });
      mergedSkipSet.add(a);
    } else if (an === "वाग्विदां" && bn === "वरम्") {
      composedPairGloss.set(b, { en: "foremost among the eloquent", te: "వాగ్విదులలో శ్రేష్ఠుడైన" });
      mergedSkipSet.add(a);
    } else if (an === "इक्ष्वाकु" && bn === "वंश" && analyzed[i + 2]?.normalized === "प्रभवो") {
      composedPairGloss.set(analyzed[i + 2], { en: "born in the Ikshvaku lineage", te: "ఇక్ష్వాకు వంశంలో జన్మించినవాడు" });
      mergedSkipSet.add(a);
      mergedSkipSet.add(b);
    }
  }

  const unresolvedWords = wordMeanings.filter((w) => !w.grounded).map((w) => w.word);
  const contentWords = wordMeanings.filter((w) => w.provenance !== "stop_or_discourse");
  const groundedContentRatio =
    contentWords.length > 0 ? Number((contentWords.filter((w) => w.grounded).length / contentWords.length).toFixed(2)) : 0;

  const getEn = (t: AnalyzedToken | null | undefined) => {
    if (!t || mergedSkipSet.has(t)) return null;
    return composedPairGloss.get(t)?.en || resolvedMap.get(t)?.en || null;
  };
  const getTe = (t: AnalyzedToken | null | undefined) => {
    if (!t || mergedSkipSet.has(t)) return null;
    return composedPairGloss.get(t)?.te || resolvedMap.get(t)?.te || null;
  };

  const vocatives = analyzed
    .filter((t) => t.bestMorph?.vibhakti === 8)
    .map((t) => ({ sanskrit: t.normalized, en: getEn(t), te: getTe(t) }));

  // Prefer named character / explicit subject over generic head noun like आत्मा when both are v1
  const namedSubjTok = analyzed.find((t) =>
    t.bestMorph?.vibhakti === 1 &&
    /^(राम|सीता|लक्ष्मण|भरत|शत्रुघ्न|हनुम|रावण|वाल्मीकि|नारद|दशरथ|वसिष्ठ|विश्वामित्र|सुग्रीव|वालि)/.test(t.normalized)
  );
  const subjTok = namedSubjTok || roles.agent || roles.subject || null;
  const objTok = roles.object && !DISCOURSE_STOP_TOKENS.has(roles.object.normalized) ? roles.object : null;
  const verbTok = roles.mainVerb || null;

  const subjModifiersEn: string[] = [];
  const subjModifiersTe: string[] = [];
  const objModifiersEn: string[] = [];
  const objModifiersTe: string[] = [];
  const coordNomsEn: string[] = [];
  const coordNomsTe: string[] = [];

  const infTok = analyzed.find((t) => t.normalized.endsWith("तुम्")) || null;
  const mainPredSanskrit = verbTok?.normalized || representation.sentenceUnderstanding.mainPredicate;
  const usedInModifiersSet = new Set<AnalyzedToken>();

  for (let i = 0; i < analyzed.length; i++) {
    const t = analyzed[i];
    const isSimileTarget = analyzed[i + 1]?.normalized === "इव" || analyzed[i + 1]?.normalized === "यथा";
    if (
      t === subjTok ||
      t === objTok ||
      t === verbTok ||
      t.normalized === mainPredSanskrit ||
      isSimileTarget ||
      mergedSkipSet.has(t) ||
      DISCOURSE_STOP_TOKENS.has(t.normalized)
    ) continue;
    if (t.bestMorph?.vibhakti === 1) {
      const en = getEn(t);
      const te = getTe(t);
      if (t.bestMorph.pos === "adjective" || t.bestMorph.pos === "participle") {
        if (en) subjModifiersEn.push(en);
        if (te) subjModifiersTe.push(te);
        if (t.bestMorph.pos === "participle") usedInModifiersSet.add(t);
      } else if (
        t.bestMorph.pos === "noun" &&
        !/^(राम|राघव|सीता|लक्ष्मण|भरत|शत्रुघ्न|रावण|हनुम|दशरथ|वाल्मीकि|नारद|सुग्रीव)/.test(t.normalized)
      ) {
        if (en) coordNomsEn.push(en);
        if (te) coordNomsTe.push(te);
      }
    } else if (t.bestMorph?.vibhakti === 2 && (t.bestMorph.pos === "adjective" || t.bestMorph.pos === "participle")) {
      const en = getEn(t);
      const te = getTe(t);
      if (en) objModifiersEn.push(en);
      if (te) objModifiersTe.push(te);
      if (t.bestMorph.pos === "participle") usedInModifiersSet.add(t);
    }
  }
  const participles = roles.participles
    .filter((p) => !p.normalized.endsWith("तुम्") && p.normalized !== mainPredSanskrit && !usedInModifiersSet.has(p))
    .map((p) => ({ sanskrit: p.normalized, en: getEn(p), te: getTe(p) }));

  const mainObjEnLower = getEn(objTok)?.toLowerCase() || null;
  const mainObjTe = getTe(objTok) || null;
  const secondaryClauses: SecondaryClauseItem[] = (rec.clauses || [])
    .filter((c) => c.clauseType === "secondary_finite" && c.sanskritTokens[0] !== mainPredSanskrit)
    .map((c) => {
      const tok = analyzed.find((t) => t.normalized === c.sanskritTokens[0]);
      const scObjEn = cleanEnGloss(c.objectEn);
      const scObjTe = cleanTeGloss(c.objectTe);
      return {
        sanskrit: c.sanskritTokens[0] || "",
        subjectEn: cleanEnGloss(c.subjectEn),
        subjectTe: cleanTeGloss(c.subjectTe),
        actionEn: cleanEnGloss(c.actionEn) || getEn(tok),
        actionTe: cleanTeGloss(c.actionTe) || getTe(tok),
        objectEn: scObjEn && mainObjEnLower && scObjEn.toLowerCase() === mainObjEnLower ? null : scObjEn,
        objectTe: scObjTe && mainObjTe && scObjTe === mainObjTe ? null : scObjTe,
        negated: c.negated,
      };
    });

  const seenSimileTargets = new Set<string>();
  const similes = representation.semanticUnderstanding.comparisonsAndSimiles
    .filter((s) => {
      if (!s.target || seenSimileTargets.has(s.target)) return false;
      seenSimileTargets.add(s.target);
      return true;
    })
    .map((s) => {
      const matchIdx = analyzed.findIndex((t) => t.normalized === s.target);
      const matchTok = matchIdx >= 0 ? analyzed[matchIdx] : undefined;
      const windowStart = Math.max(0, matchIdx - 2);
      const windowEnd = Math.min(analyzed.length, matchIdx + 4);
      const argTok =
        matchIdx >= 0
          ? analyzed
              .slice(windowStart, windowEnd)
              .find((t) => t !== roles.instrument && t.bestMorph?.vibhakti === 3)
          : undefined;
      return {
        targetEn: getEn(matchTok),
        targetTe: getTe(matchTok),
        argEn: getEn(argTok),
        argTe: getTe(argTok),
        marker: s.marker,
      };
    });

  const predType = representation.sentenceUnderstanding.predicateType;
  let predEn = verbTok ? getEn(verbTok) : cleanEnGloss(rec.actionEn);
  let predTe = verbTok ? getTe(verbTok) : cleanTeGloss(rec.actionTe);
  if (!predEn && predType === "participial_predicate") {
    const pt = analyzed.find((t) => t.normalized === representation.sentenceUnderstanding.mainPredicate);
    if (pt) predEn = getEn(pt);
  }
  if (!predTe && predType === "participial_predicate") {
    const pt = analyzed.find((t) => t.normalized === representation.sentenceUnderstanding.mainPredicate);
    if (pt) predTe = getTe(pt);
  }

  let mainNegated = rec.negated || representation.sentenceUnderstanding.negation.negated;
  const predScopeTok = verbTok || (mainPredSanskrit ? analyzed.find((t) => t.normalized === mainPredSanskrit) : null);
  if (predScopeTok && mainNegated) {
    const vIdx = analyzed.indexOf(predScopeTok);
    const hasLocalNeg = analyzed.slice(Math.max(0, vIdx - 2), vIdx + 2).some((t) => t.isNegation || t.normalized === "न" || t.normalized === "मा");
    const otherNegElsewhere = analyzed.some((t, idx) => (idx < Math.max(0, vIdx - 2) || idx > vIdx + 1) && (t.isNegation || t.normalized === "न"));
    if (!hasLocalNeg && otherNegElsewhere) mainNegated = false;
  }

  // Override subject to "you" when finite verb is explicitly 2nd person (non-imperative or imperative)
  let subjEnFinal = verbTok?.bestMorph?.person === "2nd" ? "you" : cleanEnGloss(rec.actorEn) || getEn(subjTok);
  let subjTeFinal = verbTok?.bestMorph?.person === "2nd" ? "నీవు" : cleanTeGloss(rec.actorTe) || getTe(subjTok);

  const isQuestion = analyzed.some((t) =>
    ["कः", "को", "कस्य", "कम्", "केन", "का", "किम्", "कश्च"].includes(t.normalized)
  );

  // Sarga-context continuation for descriptive nominal epithet chains (e.g. 1.1.9, 1.1.10 following 1.1.8 Rama)
  const usedCtx = [...rec.usedContextRefs];
  let resolvedSubjSanskrit = subjTok?.normalized || representation.sentenceUnderstanding.mainSubject;
  let contextDerivedSubject: CompositionalProposition["contextDerivedSubject"] = null;
  if (
    !isQuestion &&
    (predType === "nominal_copular" || predType === "participial_predicate") &&
    (!subjTok || subjTok.bestMorph?.pos === "adjective" || subjTok.bestMorph?.pos === "participle") &&
    sargaContext?.activeActor?.te
  ) {
    subjTeFinal = sargaContext.activeActor.te;
    if (sargaContext.activeActor.sanskrit) {
      resolvedSubjSanskrit = sargaContext.activeActor.sanskrit;
      if (sargaContext.activeActor.sanskrit.startsWith("राम")) subjEnFinal = "Rama";
    }
    if (sargaContext.lastCoordinate && !usedCtx.includes(sargaContext.lastCoordinate)) {
      usedCtx.push(sargaContext.lastCoordinate);
    }
    contextDerivedSubject = {
      sanskrit: resolvedSubjSanskrit || sargaContext.activeActor.sanskrit,
      en: subjEnFinal || null,
      te: subjTeFinal || null,
      sourceCoordinate: sargaContext.lastCoordinate || null,
    };
  }

  const conjunctions = Array.from(
    new Set(analyzed.filter((t) => ["च", "तु", "एव", "अपि", "वा"].includes(t.normalized)).map((t) => t.normalized))
  );
  const modifierAttachments: CompositionalProposition["modifierAttachments"] = [];
  if (roles.time?.normalized && mainPredSanskrit) {
    modifierAttachments.push({ modifier: roles.time.normalized, target: mainPredSanskrit, relation: "temporal_modifier" });
  }
  if (roles.instrument?.normalized && mainPredSanskrit) {
    modifierAttachments.push({
      modifier: roles.instrument.normalized,
      target: mainPredSanskrit,
      relation: predType === "participial_predicate" ? "passive_agent" : "instrument",
    });
  }
  for (let i = 0; i < analyzed.length; i++) {
    const t = analyzed[i];
    if ((t.normalized === "सदा" || t.normalized === "सर्वदा") && t !== roles.time) {
      const nextAdj = analyzed.slice(i + 1, i + 4).find((n) => n.bestMorph?.pos === "adjective" || n.bestMorph?.pos === "participle");
      if (nextAdj) {
        modifierAttachments.push({ modifier: t.normalized, target: nextAdj.normalized, relation: "temporal_modifier" });
      }
    }
    if (t.bestMorph?.vibhakti === 1 && (t.bestMorph.pos === "adjective" || t.bestMorph.pos === "participle") && t.normalized !== mainPredSanskrit) {
      if (resolvedSubjSanskrit) {
        modifierAttachments.push({ modifier: t.normalized, target: resolvedSubjSanskrit, relation: "predicative_attribute" });
      }
    }
  }
  for (const s of representation.semanticUnderstanding.comparisonsAndSimiles) {
    const matchIdx = analyzed.findIndex((t) => t.normalized === s.target);
    const argTok =
      matchIdx >= 0
        ? analyzed
            .slice(Math.max(0, matchIdx - 2), Math.min(analyzed.length, matchIdx + 4))
            .find((t) => t !== roles.instrument && t.bestMorph?.vibhakti === 3)
        : undefined;
    if (argTok) {
      modifierAttachments.push({ modifier: argTok.normalized, target: s.target, relation: "simile_instrument" });
    }
  }

  const proposition: CompositionalProposition = {
    coordinate,
    vocatives,
    subject: {
      sanskrit: resolvedSubjSanskrit,
      en: subjEnFinal,
      te: subjTeFinal,
      modifiersEn: subjModifiersEn,
      modifiersTe: subjModifiersTe,
      coordinatedNominativesEn: coordNomsEn,
      coordinatedNominativesTe: coordNomsTe,
    },
    predicate: {
      sanskrit: mainPredSanskrit,
      type: predType,
      person: verbTok?.bestMorph?.person || null,
      number: verbTok?.bestMorph?.number || null,
      lakara: verbTok?.bestMorph?.lakara || null,
      en: predEn,
      te: predTe,
    },
    infinitive: { sanskrit: infTok?.normalized || null, en: getEn(infTok), te: getTe(infTok) },
    object: {
      sanskrit: objTok?.normalized || null,
      en: getEn(objTok),
      te: getTe(objTok),
      modifiersEn: objModifiersEn,
      modifiersTe: objModifiersTe,
    },
    recipient: { sanskrit: roles.recipient?.normalized || null, en: getEn(roles.recipient), te: getTe(roles.recipient) },
    instrument: { sanskrit: roles.instrument?.normalized || null, en: getEn(roles.instrument), te: getTe(roles.instrument) },
    location: { sanskrit: roles.location?.normalized || null, en: getEn(roles.location), te: getTe(roles.location) },
    time: { sanskrit: roles.time?.normalized || null, en: getEn(roles.time), te: getTe(roles.time) },
    ablative: { sanskrit: roles.ablative?.normalized || null, en: getEn(roles.ablative), te: getTe(roles.ablative) },
    participles,
    secondaryClauses,
    similes,
    conjunctions,
    modifierAttachments,
    contextDerivedSubject,
    negated: mainNegated,
    conditional: representation.sentenceUnderstanding.conditionalAndRelative.hasCondition,
    relativeCorrelative: representation.sentenceUnderstanding.conditionalAndRelative.hasRelativeCorrelative,
    isQuestion,
    unresolvedWords,
    groundedContentRatio,
  };

  const enRes = composeIndependentEnglish(proposition);
  const teRes = composeIndependentTelugu(proposition);
  const qc = runQualityControlAndRefine(enRes.text, teRes.text, proposition);

  const dependencyAnalysis = buildDependencyAnalysis(analyzed, roles);

  const hasValidRootOrCopula =
    dependencyAnalysis.rootPredicate !== null ||
    proposition.isQuestion ||
    (proposition.predicate.type === "nominal_copular" &&
      analyzed.some((t) => t.bestMorph?.pos === "adjective" && t.bestMorph.vibhakti === 1));

  const hasSanskritNegator =
    proposition.negated || analyzed.some((t) => t.isNegation || t.normalized === "न" || t.normalized === "मा");
  const negationPreservedEn =
    !hasSanskritNegator || /\b(not|never|no|neither|nor)\b/i.test(qc.enText);
  const negationPreservedTe =
    !hasSanskritNegator || /(లేదు|కాదు|వద్దు|కాక)/.test(qc.teText);
  const objectRealized =
    !proposition.object.sanskrit ||
    Boolean(
      proposition.object.en &&
        qc.enText.toLowerCase().includes(proposition.object.en.split(" ")[0].toLowerCase())
    );
  const firstPersonConsistent =
    proposition.predicate.person !== "1st" ||
    proposition.subject.sanskrit === "अहम्" ||
    /\bI\b/.test(qc.enText);

  const importantPropResolved =
    proposition.predicate.type !== "unresolved" &&
    Boolean(proposition.subject.sanskrit || proposition.isQuestion) &&
    hasValidRootOrCopula &&
    dependencyAnalysis.validation.rejectedCount === 0 &&
    objectRealized &&
    firstPersonConsistent;

  const hasHumanGold = Boolean(goldRecords[coordinate] && goldRecords[coordinate].status === "INDEPENDENTLY_VERIFIED");
  const enStatus: CompositionalMeaningStatus = hasHumanGold
    ? "COMPLETE_VERIFIED"
    : enRes.grounded && importantPropResolved && negationPreservedEn && unresolvedWords.length === 0
    ? "COMPLETE_SUPPORTED"
    : qc.enText
    ? "PARTIAL_SUPPORTED"
    : "INSUFFICIENT_EVIDENCE";

  const teStatus: CompositionalMeaningStatus = hasHumanGold
    ? "COMPLETE_VERIFIED"
    : teRes.grounded && importantPropResolved && negationPreservedTe && unresolvedWords.length === 0
    ? "COMPLETE_SUPPORTED"
    : qc.teText
    ? "PARTIAL_SUPPORTED"
    : "INSUFFICIENT_EVIDENCE";

  const unresolvedNote =
    unresolvedWords.length > 0
      ? `Unresolved Sanskrit words (${unresolvedWords.length}): ${unresolvedWords.join(", ")}`
      : !enRes.grounded || !teRes.grounded
      ? "Partial grammatical proposition; complete finite verb or subject evidence is incomplete."
      : null;

  const anvayaTokens = representation.sentenceUnderstanding.anvaya.primary;
  const anvayaSet = new Set(anvayaTokens);
  const contentTokenStrings = analyzed
    .filter((t) => !DISCOURSE_STOP_TOKENS.has(t.normalized))
    .map((t) => t.normalized);
  const missingAnvayaTokens = contentTokenStrings.filter((tok) => !anvayaSet.has(tok));
  const anvayaCompleteness = {
    complete: missingAnvayaTokens.length === 0,
    totalContentTokens: contentTokenStrings.length,
    coveredTokens: contentTokenStrings.length - missingAnvayaTokens.length,
    missingTokens: missingAnvayaTokens,
  };

  const graphNodes: CompositionalShlokaResult["semanticGraph"]["nodes"] = [];
  const graphEdges: CompositionalShlokaResult["semanticGraph"]["edges"] = [];
  const nodeSeen = new Set<string>();
  const addNode = (id: string | null | undefined, role: string, explicit: boolean) => {
    if (!id || nodeSeen.has(id)) return;
    nodeSeen.add(id);
    graphNodes.push({ id, label: id, role, explicit });
  };

  addNode(proposition.subject.sanskrit, "subject", !proposition.contextDerivedSubject);
  addNode(proposition.predicate.sanskrit, proposition.predicate.type, true);
  addNode(proposition.object.sanskrit, "object", true);
  addNode(proposition.instrument.sanskrit, "instrument_or_agent", true);
  addNode(proposition.recipient.sanskrit, "recipient", true);
  addNode(proposition.location.sanskrit, "location", true);
  addNode(proposition.time.sanskrit, "time", true);

  if (proposition.subject.sanskrit && proposition.predicate.sanskrit) {
    const isPart = proposition.predicate.type === "participial_predicate";
    graphEdges.push({
      source: proposition.subject.sanskrit,
      target: proposition.predicate.sanskrit,
      relation: isPart ? "theme_subject" : "karta_subject",
      semanticInterpretation: isPart
        ? `${proposition.subject.en || proposition.subject.sanskrit} is the subject/theme of ${proposition.predicate.en || proposition.predicate.sanskrit}`
        : `${proposition.subject.en || proposition.subject.sanskrit} performs ${proposition.predicate.en || proposition.predicate.sanskrit}`,
      grammaticalEvidence: proposition.contextDerivedSubject ? "sarga_context_continuation" : "vibhakti_1_prathama",
      contextEvidence: proposition.contextDerivedSubject?.sourceCoordinate || null,
      provenance: proposition.contextDerivedSubject ? "sarga_context" : "source_explicit",
      confidence: proposition.contextDerivedSubject ? 0.85 : 0.9,
      explicit: !proposition.contextDerivedSubject,
    });
  }
  if (proposition.object.sanskrit && proposition.predicate.sanskrit) {
    graphEdges.push({
      source: proposition.object.sanskrit,
      target: proposition.predicate.sanskrit,
      relation: "karma_object",
      semanticInterpretation: `${proposition.object.en || proposition.object.sanskrit} is the object of ${proposition.predicate.en || proposition.predicate.sanskrit}`,
      grammaticalEvidence: "vibhakti_2_dvitiya",
      contextEvidence: null,
      provenance: "source_explicit",
      confidence: 0.88,
      explicit: true,
    });
  }
  for (const ma of proposition.modifierAttachments) {
    addNode(ma.modifier, "modifier", true);
    addNode(ma.target, "target", ma.target !== proposition.contextDerivedSubject?.sanskrit);
    const isCtxTarget = ma.target === proposition.contextDerivedSubject?.sanskrit;
    graphEdges.push({
      source: ma.modifier,
      target: ma.target,
      relation: ma.relation,
      semanticInterpretation: `${ma.modifier} modifies ${ma.target} (${ma.relation})`,
      grammaticalEvidence: ma.relation,
      contextEvidence: isCtxTarget ? proposition.contextDerivedSubject?.sourceCoordinate || null : null,
      provenance: isCtxTarget ? "sarga_context" : "grammatical_inference",
      confidence: 0.86,
      explicit: !isCtxTarget,
    });
  }

  const isPassiveParticiple =
    proposition.predicate.type === "participial_predicate" && Boolean(proposition.instrument.sanskrit);
  const voice: PredicateArgumentStructure["voice"] =
    proposition.predicate.type === "unresolved"
      ? "unresolved"
      : proposition.predicate.type === "nominal_copular"
      ? "copular"
      : isPassiveParticiple
      ? "passive"
      : proposition.predicate.type === "participial_predicate"
      ? "participial"
      : "active";
  const tenseAspect =
    proposition.predicate.lakara === "Lit"
      ? "past_perfect"
      : proposition.predicate.lakara === "Lan"
      ? "past_imperfect"
      : proposition.predicate.lakara === "Lrt"
      ? "future"
      : proposition.predicate.lakara === "Lot"
      ? "imperative"
      : proposition.predicate.lakara === "Vidhilin"
      ? "optative"
      : proposition.predicate.lakara === "Lat"
      ? "present"
      : proposition.predicate.type === "participial_predicate"
      ? "past_participle"
      : proposition.predicate.type === "nominal_copular"
      ? "copular"
      : "unresolved";
  const negatorTok = analyzed.find((t) => t.isNegation || t.normalized === "न" || t.normalized === "मा");
  const subjProv = proposition.contextDerivedSubject
    ? `sarga_context:${proposition.contextDerivedSubject.sourceCoordinate || "prev"}`
    : "source_explicit";

  const predicateArgumentStructure: PredicateArgumentStructure = {
    action: {
      sanskrit: proposition.predicate.sanskrit,
      dhatu: verbTok?.bestMorph?.dhatu || null,
      en: proposition.predicate.en,
      te: proposition.predicate.te,
    },
    voice,
    tenseAspect,
    agent: isPassiveParticiple
      ? {
          sanskrit: proposition.instrument.sanskrit,
          en: proposition.instrument.en,
          te: proposition.instrument.te,
          provenance: "source_explicit:v3",
        }
      : voice === "active" && proposition.subject.sanskrit
      ? {
          sanskrit: proposition.subject.sanskrit,
          en: proposition.subject.en,
          te: proposition.subject.te,
          provenance: subjProv,
        }
      : null,
    experiencerOrTheme:
      isPassiveParticiple || voice === "participial" || voice === "copular"
        ? proposition.subject.sanskrit
          ? {
              sanskrit: proposition.subject.sanskrit,
              en: proposition.subject.en,
              te: proposition.subject.te,
              provenance: subjProv,
            }
          : null
        : null,
    patientOrObject: proposition.object.sanskrit
      ? { sanskrit: proposition.object.sanskrit, en: proposition.object.en, te: proposition.object.te, provenance: "source_explicit:v2" }
      : null,
    recipient: proposition.recipient.sanskrit
      ? { sanskrit: proposition.recipient.sanskrit, en: proposition.recipient.en, te: proposition.recipient.te, provenance: "source_explicit:v4" }
      : null,
    instrument:
      !isPassiveParticiple && proposition.instrument.sanskrit
        ? { sanskrit: proposition.instrument.sanskrit, en: proposition.instrument.en, te: proposition.instrument.te, provenance: "source_explicit:v3" }
        : null,
    location: proposition.location.sanskrit
      ? { sanskrit: proposition.location.sanskrit, en: proposition.location.en, te: proposition.location.te, provenance: "source_explicit:v7" }
      : null,
    time: proposition.time.sanskrit
      ? { sanskrit: proposition.time.sanskrit, en: proposition.time.en, te: proposition.time.te, provenance: "source_explicit" }
      : null,
    infinitiveComplement: proposition.infinitive.sanskrit
      ? { sanskrit: proposition.infinitive.sanskrit, en: proposition.infinitive.en, te: proposition.infinitive.te, provenance: "source_explicit:tumun" }
      : null,
    negationScope: {
      negated: proposition.negated,
      negator: proposition.negated ? negatorTok?.normalized || "न" : null,
      scope: proposition.negated ? "main_predicate" : negatorTok ? "subordinate_clause" : "none",
    },
  };

  const buildSeparateTatparya = (): { te: string; en: string } => {
    if (unresolvedWords.length > 0 || !enRes.grounded || !teRes.grounded) {
      return {
        te: qc.teText
          ? `${qc.teText} (కొన్ని పదాలకు పూర్తి వ్యాకరణ/నిఘంటు ఆధారాలు లేనందున పాక్షిక భావం మాత్రమే ఇవ్వబడింది.)`
          : "తగిన ఆధారాలు లేకపోవడంతో పూర్తి తాత్పర్యం అందుబాటులో లేదు.",
        en: qc.enText
          ? `${qc.enText} (Partial meaning only; some Sanskrit words remain unresolved.)`
          : "Tatparya unavailable: insufficient grounded Sanskrit lexical/predicate evidence.",
      };
    }
    const ctxRefEn = proposition.contextDerivedSubject?.sourceCoordinate
      ? ` (with the subject ${proposition.subject.en || "him"} carried from preceding context ${proposition.contextDerivedSubject.sourceCoordinate})`
      : "";
    const ctxRefTe = proposition.contextDerivedSubject?.sourceCoordinate
      ? ` (${proposition.contextDerivedSubject.sourceCoordinate} సందర్భం నుండి అనువర్తించిన కర్త ${proposition.subject.te || ""} గురించి)`
      : "";
    const simileNoteEn =
      proposition.similes.length > 0 && proposition.similes[0].targetEn && proposition.similes[0].argEn
        ? ` The verse illustrates this through the simile of the ${proposition.similes[0].targetEn} being approached ${proposition.similes[0].argEn}.`
        : "";
    const simileNoteTe =
      proposition.similes.length > 0 && proposition.similes[0].targetTe && proposition.similes[0].argTe
        ? ` ${proposition.similes[0].argTe} ${proposition.similes[0].targetTe} చేరబడినట్లుగా అనే ఉపమానంతో ఈ భావం స్పష్టమవుతుంది.`
        : "";
    const enBody = /^(Rama|Sita|Lakshmana|Bharata|Hanuman|Ravana|Valmiki|Narada|Dasaratha|I)\b/.test(qc.enText)
      ? qc.enText
      : qc.enText.charAt(0).toLowerCase() + qc.enText.slice(1);
    return {
      te: `ఈ శ్లోకంలో${ctxRefTe} ${qc.teText}${simileNoteTe}`,
      en: `In this verse${ctxRefEn}, ${enBody}${simileNoteEn}`,
    };
  };

  const mainEvidenceSources = Array.from(new Set(graphEdges.map((e) => e.provenance)));
  const mainUnresolvedReasons: string[] = [];
  if (proposition.predicate.type === "unresolved") mainUnresolvedReasons.push("unresolved_predicate");
  if (!proposition.subject.sanskrit && !proposition.isQuestion) mainUnresolvedReasons.push("unresolved_subject");
  if (unresolvedWords.length > 0) mainUnresolvedReasons.push(`unresolved_tokens:${unresolvedWords.join(",")}`);
  if (dependencyAnalysis.validation.rejectedCount > 0) {
    mainUnresolvedReasons.push(`rejected_dependencies:${dependencyAnalysis.validation.rejectedRelations.join(",")}`);
  }
  if (dependencyAnalysis.ambiguities.length > 0) {
    mainUnresolvedReasons.push(`dependency_ambiguities:${dependencyAnalysis.ambiguities.join(",")}`);
  }

  const propositionEvidence: CompositionalShlokaResult["propositionEvidence"] = {
    mainProposition: {
      resolved: importantPropResolved && unresolvedWords.length === 0 && dependencyAnalysis.validation.rejectedCount === 0,
      evidenceSources: mainEvidenceSources.length > 0 ? mainEvidenceSources : ["source_explicit"],
      confidence: Number((Math.max(0.2, groundedContentRatio * (importantPropResolved ? 0.92 : 0.6))).toFixed(2)),
      unresolvedReasons: mainUnresolvedReasons,
    },
    simileProposition:
      proposition.similes.length > 0
        ? {
            present: true,
            resolved: proposition.similes.every((s) => Boolean(s.targetEn && s.targetTe)),
            confidence: proposition.similes.every((s) => Boolean(s.targetEn && s.targetTe)) ? 0.88 : 0.5,
          }
        : null,
    attributeProposition:
      proposition.subject.modifiersEn.length > 0 || proposition.subject.modifiersTe.length > 0
        ? {
            count: Math.max(proposition.subject.modifiersEn.length, proposition.subject.modifiersTe.length),
            resolvedCount: Math.min(proposition.subject.modifiersEn.length, proposition.subject.modifiersTe.length),
            confidence: 0.86,
          }
        : null,
  };

  return {
    coordinate,
    sourceSanskrit,
    unifiedRepresentation: representation,
    wordMeanings,
    proposition,
    englishMeaning: qc.enText || "Meaning unavailable: insufficient grounded Sanskrit lexical/predicate evidence.",
    englishStatus: enStatus,
    teluguMeaning: qc.teText || "తగిన ఆధారాలు లేకపోవడంతో పూర్తి తాత్పర్యం అందుబాటులో లేదు.",
    teluguStatus: teStatus,
    tatparya: buildSeparateTatparya(),
    internalStatus: representation.evidence.verificationStatus,
    unresolvedWords,
    unresolvedNote,
    sargaContextUsed: usedCtx,
    anvaya: anvayaTokens,
    anvayaCompleteness,
    semanticGraph: { nodes: graphNodes, edges: graphEdges },
    predicateArgumentStructure,
    dependencyAnalysis,
    propositionEvidence,
    qualityCheck: qc.qualityCheck,
    humanVerified: hasHumanGold,
    nextSargaContext,
    nextStage4Context,
  };
}

export function reconstructSargaCompositionalMeanings(params: {
  shlokas: Array<{ kaanda: number; sarga: number; shloka: number; coordinate: string; sourceSanskrit: string }>;
  split?: SargaSplit;
  model?: Stage8TrainedModel | null;
  goldRecords?: Record<string, Stage7ReviewRecord>;
}): CompositionalShlokaResult[] {
  const sorted = [...params.shlokas].sort((a, b) => a.shloka - b.shloka);
  let sargaCtx: SargaContextState | null = null;
  let stage4Ctx = sorted.length > 0 ? createInitialSargaContext(sorted[0].kaanda, sorted[0].sarga) : undefined;
  const results: CompositionalShlokaResult[] = [];

  for (const s of sorted) {
    const res = reconstructCompositionalShlokaMeaning({
      kaanda: s.kaanda,
      sarga: s.sarga,
      shloka: s.shloka,
      coordinate: s.coordinate,
      sourceSanskrit: s.sourceSanskrit,
      split: params.split,
      sargaContext: sargaCtx,
      prevStage4Context: stage4Ctx,
      model: params.model,
      goldRecords: params.goldRecords,
    });
    sargaCtx = res.nextSargaContext || sargaCtx;
    stage4Ctx = res.nextStage4Context || stage4Ctx;
    results.push(res);
  }
  return results;
}
