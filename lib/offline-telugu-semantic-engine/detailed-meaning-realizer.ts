import type { AnalyzedToken, ReconstructedMeaning } from "./types";
import { analyzeSamasa } from "./samasa-analyzer";

const STOP_EN = new Set([
  "and",
  "or",
  "indeed",
  "also",
  "thus",
  "then",
  "here",
  "there",
  "this",
  "that",
  "not",
  "no",
  "now",
]);

const STOP_TE = new Set([
  "మరియు",
  "కూడా",
  "అప్పుడు",
  "తరువాత",
  "ఆ సమయంలో",
  "అది",
  "ఇది",
  "కాదు",
  "వద్దు",
  "నిశ్చయముగా",
  "నిజముగా",
  "ఆ విధముగా",
  "ఈ విధముగా",
]);

function capFirst(text: string): string {
  const t = text.trim();
  if (!t) return t;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function joinListEn(items: string[]): string {
  const clean = Array.from(new Set(items.map((x) => x.trim()).filter(Boolean)));
  if (clean.length === 0) return "";
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} and ${clean[1]}`;
  return `${clean.slice(0, -1).join(", ")}, and ${clean[clean.length - 1]}`;
}

function joinListTe(items: string[]): string {
  const clean = Array.from(new Set(items.map((x) => x.trim()).filter(Boolean)));
  if (clean.length === 0) return "";
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} మరియు ${clean[1]}`;
  return `${clean.slice(0, -1).join(", ")} మరియు ${clean[clean.length - 1]}`;
}

function isReliableModifier(tok: AnalyzedToken): boolean {
  return (
    tok.isKnown &&
    !tok.isNegation &&
    !tok.isInterrogative &&
    (tok.evidenceLevel === "VERIFIED_LOCAL" || tok.evidenceLevel === "STRONG_CORPUS_INFERENCE")
  );
}

/**
 * Collects grounded adjectives/modifiers agreeing in vibhakti (e.g. nominative=1, accusative=2, instrumental=3)
 * that are not already the main actor, object, verb, or participle.
 */
function collectCaseModifiers(
  tokens: AnalyzedToken[],
  vibhakti: number,
  excludeTexts: Set<string>,
  lang: "en" | "te"
): string[] {
  const out: string[] = [];
  for (const tok of tokens) {
    if (!isReliableModifier(tok)) continue;
    const pos = tok.bestMorph?.pos;
    if (pos !== "adjective" && pos !== "noun" && pos !== "pronoun") continue;
    if (tok.bestMorph?.vibhakti !== vibhakti) continue;
    const text = (lang === "en" ? tok.enMeaning : tok.teMeaning)?.trim();
    if (!text) continue;
    if (lang === "en" && STOP_EN.has(text.toLowerCase())) continue;
    if (lang === "te" && STOP_TE.has(text)) continue;
    if (excludeTexts.has(text.toLowerCase())) continue;
    if (!out.includes(text)) out.push(text);
  }
  return out;
}

/**
 * Collects grounded genitive/ablative/instrumental/locative/dative/vocative phrases
 * not already expressed in the main clause.
 */
function collectSupportingCasePhrases(
  tokens: AnalyzedToken[],
  excludeTexts: Set<string>,
  lang: "en" | "te"
): string[] {
  const out: string[] = [];
  for (const tok of tokens) {
    if (!isReliableModifier(tok)) continue;
    const v = tok.bestMorph?.vibhakti;
    if (!v || (v !== 3 && v !== 4 && v !== 5 && v !== 6 && v !== 7 && v !== 8)) continue;
    const text = (lang === "en" ? tok.enMeaning : tok.teMeaning)?.trim();
    if (!text) continue;
    if (lang === "en" && STOP_EN.has(text.toLowerCase())) continue;
    if (lang === "te" && STOP_TE.has(text)) continue;
    if (excludeTexts.has(text.toLowerCase())) continue;
    if (!out.includes(text)) out.push(text);
  }
  return out;
}

function collectVocatives(
  tokens: AnalyzedToken[],
  existingJoined: string,
  lang: "en" | "te"
): string[] {
  const out: string[] = [];
  for (const tok of tokens) {
    if (!isReliableModifier(tok)) continue;
    if (tok.bestMorph?.vibhakti !== 8) continue;
    const text = (lang === "en" ? tok.enMeaning : tok.teMeaning)?.trim();
    if (!text || isAlreadyCovered(text, existingJoined)) continue;
    if (!out.includes(text)) out.push(text);
  }
  return out;
}

function collectMeaningfulAdverbs(
  tokens: AnalyzedToken[],
  existingJoined: string,
  lang: "en" | "te"
): string[] {
  const SKIP_PARTICLES = new Set(["च", "एव", "तु", "हि", "अपि", "इति", "ह", "वै", "न", "मा", "इव", "यथा"]);
  const out: string[] = [];
  for (const tok of tokens) {
    if (!isReliableModifier(tok) || SKIP_PARTICLES.has(tok.normalized)) continue;
    if (tok.bestMorph?.pos !== "indeclinable") continue;
    const text = (lang === "en" ? tok.enMeaning : tok.teMeaning)?.trim();
    if (!text) continue;
    if (lang === "en" && STOP_EN.has(text.toLowerCase())) continue;
    if (lang === "te" && STOP_TE.has(text)) continue;
    if (isAlreadyCovered(text, existingJoined)) continue;
    if (!out.includes(text)) out.push(text);
  }
  return out;
}

function collectCompoundMeanings(
  tokens: AnalyzedToken[],
  existingJoined: string,
  lang: "en" | "te"
): string[] {
  const out: string[] = [];
  for (const tok of tokens) {
    const sam = analyzeSamasa(tok.normalized);
    if (!sam.isCompound) continue;
    const text = (lang === "en" ? sam.enMeaning : sam.teMeaning)?.trim();
    if (!text || isAlreadyCovered(text, existingJoined)) continue;
    if (!out.includes(text)) out.push(text);
  }
  return out;
}

/**
 * Extracts simile target when `इव` or `यथा` appears with a known preceding noun/adjective.
 */
function isAlreadyCovered(phrase: string, existingJoinedLower: string): boolean {
  const norm = phrase.toLowerCase().trim();
  if (existingJoinedLower.includes(norm)) return true;
  const bare = norm.replace(/^(?:by|with|of|from|in|on|to|for)\s+/i, "").trim();
  if (bare && existingJoinedLower.includes(bare)) return true;
  const words = bare.split(/[\s,]+/).filter((w) => w.length > 2 && w !== "and");
  return words.length > 0 && words.every((w) => existingJoinedLower.includes(w));
}
function extractSimilePhrase(tokens: AnalyzedToken[], lang: "en" | "te"): string | null {
  for (let i = 1; i < tokens.length; i++) {
    const norm = tokens[i].normalized;
    if (norm === "इव" || norm === "यथा") {
      const prev = tokens[i - 1];
      if (!prev?.isKnown) continue;
      const val = (lang === "en" ? prev.enMeaning : prev.teMeaning)?.trim();
      if (!val) continue;
      if (lang === "en") return `like ${val.replace(/^like\s+/i, "")}`;
      return `${val} వలె`;
    }
  }
  return null;
}

/**
 * Realizes a rich, connected English sentence list when standard generation would be
 * overly terse or miss grounded modifiers, secondary participles, or descriptive epithets.
 */
export function realizeDetailedEnglishSupplements(params: {
  tokens: AnalyzedToken[];
  rec: ReconstructedMeaning;
  existingSentences: string[];
  actor: string | null;
  listener: string | null;
}): {
  extraSentences: string[];
  descriptiveSentence: string | null;
} {
  const { tokens, rec, existingSentences, actor, listener } = params;
  const usedLower = new Set<string>(
    [actor, listener, rec.objectEn, rec.participleObjectEn, rec.locationEn, rec.timeEn, rec.actionEn, rec.participleEn]
      .filter((x): x is string => Boolean(x))
      .map((x) => x.toLowerCase())
  );
  const existingJoined = existingSentences.join(" ").toLowerCase();

  // 1. Descriptive / epithet-rich verse when no finite verb is present (e.g. 1.1.9, 1.1.11, 1.1.12, 1.5.23)
  let descriptiveSentence: string | null = null;
  const hasFiniteVerb = Boolean(rec.actionEn || tokens.some((t) => t.bestMorph?.pos === "verb"));
  if (existingSentences.length === 0 && !hasFiniteVerb) {
    const nomMods = collectCaseModifiers(tokens, 1, usedLower, "en");
    const instMods = collectCaseModifiers(tokens, 3, usedLower, "en");
    const accMods = collectCaseModifiers(tokens, 2, usedLower, "en");
    const allQualities = Array.from(
      new Set([
        ...nomMods,
        ...instMods,
        ...accMods,
        ...tokens
          .filter(
            (t) =>
              isReliableModifier(t) &&
              t.bestMorph?.pos === "adjective" &&
              t.enMeaning &&
              !usedLower.has(t.enMeaning.toLowerCase())
          )
          .map((t) => t.enMeaning!.trim()),
      ])
    ).slice(0, 10);

    if (allQualities.length >= 3) {
      const target = actor || rec.objectEn;
      descriptiveSentence = target
        ? `${capFirst(target)} is described as ${joinListEn(allQualities)}.`
        : `The verse describes qualities of being ${joinListEn(allQualities)}.`;
    }
  }

  const extraSentences: string[] = [];

  // 2. Additional participial / infinitive / obligation clauses beyond index 0
  const subClauses = (rec.clauses || []).filter(
    (c, idx) =>
      idx > 0 &&
      (c.clauseType === "subordinate_participle" || c.clauseType === "infinitive" || c.clauseType === "obligation") &&
      c.actionEn &&
      c.actionProvenance === "current_verse"
  );
  if (subClauses.length >= 1) {
    const extraPartParts = subClauses
      .slice(0, 4)
      .map((c) => (c.objectEn && c.objectEn !== actor ? `${c.actionEn} ${c.objectEn}` : c.actionEn!))
      .filter((p) => !isAlreadyCovered(p, existingJoined));
    if (extraPartParts.length > 0 && actor) {
      extraSentences.push(`${capFirst(actor)} also acted after ${joinListEn(extraPartParts)}.`);
    }
  }

  // 3. Grounded subject/object modifiers, vocatives, adverbs, compounds & supporting case phrases omitted from Sentence 1
  if (existingSentences.length > 0) {
    const vocatives = collectVocatives(tokens, existingJoined, "en");
    const nomMods = collectCaseModifiers(tokens, 1, usedLower, "en").filter(
      (m) => !isAlreadyCovered(m, existingJoined)
    );
    const accMods = collectCaseModifiers(tokens, 2, usedLower, "en").filter(
      (m) => !isAlreadyCovered(m, existingJoined)
    );
    const supportPhrases = collectSupportingCasePhrases(tokens, usedLower, "en").filter(
      (m) => !isAlreadyCovered(m, existingJoined)
    );
    const adverbs = collectMeaningfulAdverbs(tokens, existingJoined, "en");
    const compounds = collectCompoundMeanings(tokens, existingJoined, "en");
    const simile = extractSimilePhrase(tokens, "en");

    if (vocatives.length >= 1) {
      extraSentences.push(`Addressed to ${joinListEn(vocatives.slice(0, 2))}.`);
    }
    if (nomMods.length >= 1 && actor) {
      extraSentences.push(`${capFirst(actor)} is characterized here as ${joinListEn(nomMods.slice(0, 5))}.`);
    }
    if (accMods.length >= 1 && rec.objectEn && rec.objectEn !== actor) {
      extraSentences.push(`The ${rec.objectEn} is described as ${joinListEn(accMods.slice(0, 4))}.`);
    }
    if (compounds.length >= 1) {
      extraSentences.push(`Compounds convey ${joinListEn(compounds.slice(0, 4))}.`);
    }
    const combinedSupport = Array.from(new Set([...supportPhrases, ...adverbs])).slice(0, 5);
    if (combinedSupport.length >= 1) {
      extraSentences.push(`Additional details: ${joinListEn(combinedSupport)}.`);
    }
    if (simile && !existingJoined.includes(simile.toLowerCase())) {
      extraSentences.push(`This is compared to being ${simile}.`);
    }
  }

  return { extraSentences, descriptiveSentence };
}

/**
 * Realizes grounded Telugu detail sentences (agreeing adjectives, supporting vibhakti phrases,
 * similes, and additional participial clauses) without inventing unsupported facts.
 */
export function realizeDetailedTeluguSupplements(params: {
  tokens: AnalyzedToken[];
  rec: ReconstructedMeaning;
  existingSentences: string[];
  actor: string | null;
}): string[] {
  const { tokens, rec, existingSentences, actor } = params;
  const usedLower = new Set<string>(
    [actor, rec.listenerTe, rec.objectTe, rec.participleObjectTe, rec.locationTe, rec.timeTe, rec.actionTe, rec.participleTe]
      .filter((x): x is string => Boolean(x))
      .map((x) => x.toLowerCase())
  );
  const existingJoined = existingSentences.join(" ").toLowerCase();
  const extra: string[] = [];

  if (existingSentences.length === 0) return extra;

  const vocatives = collectVocatives(tokens, existingJoined, "te");
  const nomMods = collectCaseModifiers(tokens, 1, usedLower, "te").filter(
    (m) => !isAlreadyCovered(m, existingJoined)
  );
  const accMods = collectCaseModifiers(tokens, 2, usedLower, "te").filter(
    (m) => !isAlreadyCovered(m, existingJoined)
  );
  const supportPhrases = collectSupportingCasePhrases(tokens, usedLower, "te").filter(
    (m) => !isAlreadyCovered(m, existingJoined)
  );
  const adverbs = collectMeaningfulAdverbs(tokens, existingJoined, "te");
  const compounds = collectCompoundMeanings(tokens, existingJoined, "te");
  const simile = extractSimilePhrase(tokens, "te");

  if (vocatives.length >= 1) {
    extra.push(`${joinListTe(vocatives.slice(0, 2))} అని సంబోధిస్తున్నారు.`);
  }
  if (nomMods.length >= 1 && actor && !STOP_TE.has(actor)) {
    extra.push(`${actor} ${joinListTe(nomMods.slice(0, 5))} అనే గుణాలతో వర్ణించబడ్డారు.`);
  }
  if (accMods.length >= 1 && rec.objectTe && rec.objectTe !== actor && !STOP_TE.has(rec.objectTe)) {
    extra.push(`${rec.objectTe} ${joinListTe(accMods.slice(0, 4))} విధంగా ఉంది.`);
  }
  if (compounds.length >= 1) {
    extra.push(`${joinListTe(compounds.slice(0, 4))} అనే భావాలు ఇందులో ఉన్నాయి.`);
  }
  const combinedSupport = Array.from(new Set([...supportPhrases, ...adverbs])).slice(0, 5);
  if (combinedSupport.length >= 1) {
    extra.push(`${joinListTe(combinedSupport)} అనే వివరాలు స్పష్టమవుతున్నాయి.`);
  }
  if (simile && !existingJoined.includes(simile.toLowerCase())) {
    extra.push(`ఇది ${simile} ఉపమానంతో వర్ణించబడింది.`);
  }

  return extra;
}
