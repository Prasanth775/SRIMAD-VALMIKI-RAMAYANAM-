import fs from "node:fs";
import path from "node:path";
import { getSargaGroupedSplit, type SargaSplit } from "./stage1-sanskrit-mastery";
import {
  understandSanskritShlokaUnified,
  type UnifiedSanskritShlokaUnderstanding,
  type UnifiedTokenEvidence,
} from "./stage5-unified-sanskrit-engine";
import { createInitialSargaContext } from "./stage4-contextual-engine";
import { loadStage7Reviews, type Stage7ReviewRecord } from "./stage7-sanskrit-review-store";

export type Stage8EvidenceCategory =
  | "rule_attested"
  | "learned_prediction"
  | "human_verified"
  | "unresolved";

export type Stage8PredicateType =
  | "finite_verb"
  | "participial_predicate"
  | "nominal_copular"
  | "unresolved";

export interface Stage8TokenAnalysis {
  surface: string;
  normalized: string;
  stem: string | null;
  dhatu: string | null;
  pos: string;
  vibhakti: number | null;
  number: string | null;
  person: string | null;
  lakara: string | null;
  karaka: string | null;
  sandhiParts: string[];
  samasaType: string;
  samasaParts: string[];
  evidenceCategory: Stage8EvidenceCategory;
  ruleTag?: string;
  learnedTag?: string | null;
  learnedConfidence?: number;
  alternativeCount: number;
}

export interface Stage8ShlokaAnalysis {
  coordinate: string;
  kaanda: number;
  sarga: number;
  shloka: number;
  split: SargaSplit;
  sourceSanskrit: string;
  tokens: Stage8TokenAnalysis[];
  predicateType: Stage8PredicateType;
  predicateToken: string | null;
  subjectToken: string | null;
  objectToken: string | null;
  karakaCount: number;
  anvayaPrimary: string[];
  anvayaUncertain: boolean;
  alternativeCount: number;
  unresolvedQuestions: string[];
  humanVerifiedReferenceUsed: boolean;
}

export interface Stage8TrainedModel {
  schemaVersion: number;
  trainedAt: string;
  trainShlokasCount: number;
  validationShlokasCount: number;
  testShlokasCount: number;
  humanGoldUsedCount: number;
  suffixPosPriors: Record<string, { tag: string; prob: number; support: number }>;
  bigramPosPriors: Record<string, { tag: string; prob: number; support: number }>;
}

const ROOT = process.cwd();
const MODEL_PATH = path.join(ROOT, "data", "sanskrit-model-stage8", "stage8_learned_model.json");

const INDEFINITE_PRONOUN_RULES: Record<string, { stem: string; vibhakti: number; number: string }> = {
  "काचित्": { stem: "किम्+चित्", vibhakti: 1, number: "singular" },
  "कश्चन": { stem: "किम्+चन", vibhakti: 1, number: "singular" },
  "किञ्चित्": { stem: "किम्+चित्", vibhakti: 2, number: "singular" },
  "किंचित्": { stem: "किम्+चित्", vibhakti: 2, number: "singular" },
  "केनचित्": { stem: "किम्+चित्", vibhakti: 3, number: "singular" },
  "कस्यचित्": { stem: "किम्+चित्", vibhakti: 6, number: "singular" },
  "कस्याश्चित्": { stem: "किम्+चित्", vibhakti: 6, number: "singular" },
  "कस्मिंश्चित्": { stem: "किम्+चित्", vibhakti: 7, number: "singular" },
  "कदाचित्": { stem: "कदा+चित्", vibhakti: 0, number: "indeclinable" },
  "कुत्रचित्": { stem: "कुत्र+चित्", vibhakti: 0, number: "indeclinable" },
  "कथञ्चित्": { stem: "कथम्+चित्", vibhakti: 0, number: "indeclinable" },
};

const KNOWN_IRREGULAR_PARTICIPLES: Record<string, { stem: string; dhatu: string; number: string; vibhakti: number }> = {
  "सन्": { stem: "सत्", dhatu: "अस्", number: "singular", vibhakti: 1 },
  "सन्तम्": { stem: "सत्", dhatu: "अस्", number: "singular", vibhakti: 2 },
  "सतः": { stem: "सत्", dhatu: "अस्", number: "singular", vibhakti: 6 },
  "सती": { stem: "सती", dhatu: "अस्", number: "singular", vibhakti: 1 },
  "प्रसन्न": { stem: "प्रसन्न", dhatu: "प्र+सद्", number: "singular", vibhakti: 1 },
  "प्रसन्नः": { stem: "प्रसन्न", dhatu: "प्र+सद्", number: "singular", vibhakti: 1 },
  "निर्मिता": { stem: "निर्मित", dhatu: "निस्+मा", number: "singular", vibhakti: 1 },
  "निर्मितम्": { stem: "निर्मित", dhatu: "निस्+मा", number: "singular", vibhakti: 1 },
};

const KNOWN_STEM_OVERRIDES: Record<string, { stem: string; pos: string; vibhakti: number | null; number: string | null }> = {
  "तमसा": { stem: "तमसा", pos: "noun", vibhakti: 1, number: "singular" },
  "अम्बु": { stem: "अम्बु", pos: "noun", vibhakti: 1, number: "singular" },
};

function applyStage8RuleRefinements(tok: UnifiedTokenEvidence): {
  refined: Partial<Stage8TokenAnalysis>;
  ruleTag?: string;
} {
  if (tok.provenance === "rule_attested") {
    return { refined: {}, ruleTag: "stage1_5_rule_attested" };
  }
  const norm = tok.normalized;

  if (KNOWN_STEM_OVERRIDES[norm]) {
    const o = KNOWN_STEM_OVERRIDES[norm];
    return {
      refined: { stem: o.stem, pos: o.pos, vibhakti: o.vibhakti, number: o.number, karaka: o.vibhakti === 1 ? "karta" : tok.karaka },
      ruleTag: "stage8_corpus_lexical_rule",
    };
  }

  if (INDEFINITE_PRONOUN_RULES[norm]) {
    const r = INDEFINITE_PRONOUN_RULES[norm];
    return {
      refined: {
        stem: r.stem,
        pos: r.vibhakti === 0 ? "indeclinable" : "pronoun",
        vibhakti: r.vibhakti === 0 ? null : r.vibhakti,
        number: r.number,
        sandhiParts: r.stem.split("+"),
      },
      ruleTag: "stage8_indefinite_enclitic_rule",
    };
  }

  if (KNOWN_IRREGULAR_PARTICIPLES[norm]) {
    const p = KNOWN_IRREGULAR_PARTICIPLES[norm];
    return {
      refined: {
        stem: p.stem,
        dhatu: p.dhatu,
        pos: "participle",
        vibhakti: p.vibhakti,
        number: p.number,
      },
      ruleTag: "stage8_participle_rule",
    };
  }

  // Visarga-sandhi -ओ (-अः before voiced consonant) nominative singular masculine
  if (norm.length >= 4 && norm.endsWith("ो") && !norm.endsWith("यो") && !norm.endsWith("वो")) {
    return {
      refined: {
        stem: norm.slice(0, -1) + "अ",
        pos: "noun",
        vibhakti: 1,
        number: "singular",
        karaka: "karta",
        sandhiParts: [norm.slice(0, -1) + "ः"],
      },
      ruleTag: "stage8_visarga_o_sandhi_rule",
    };
  }

  // Feminine / neuter / masculine past passive participle in -ता / -िता / -तः / -तम्
  if (norm.length >= 5 && (norm.endsWith("िता") || norm.endsWith("ता") || norm.endsWith("ितम्"))) {
    return {
      refined: {
        stem: norm.replace(/(िता|ता|ितम्)$/, "त"),
        pos: "participle",
        vibhakti: 1,
        number: "singular",
      },
      ruleTag: "stage8_kta_participle_rule",
    };
  }

  return { refined: {} };
}

export function extractTrustedHumanGoldDataset(): {
  totalInReviewQueue: number;
  independentlyVerifiedCount: number;
  excludedCounts: Record<string, number>;
  goldRecords: Record<string, Stage7ReviewRecord>;
} {
  const all = loadStage7Reviews();
  const goldRecords: Record<string, Stage7ReviewRecord> = {};
  const excludedCounts: Record<string, number> = {};
  for (const [coord, rec] of Object.entries(all)) {
    if (rec.status === "INDEPENDENTLY_VERIFIED" && rec.primaryReview && rec.secondReview) {
      goldRecords[coord] = rec;
    } else {
      excludedCounts[rec.status] = (excludedCounts[rec.status] || 0) + 1;
    }
  }
  return {
    totalInReviewQueue: Object.keys(all).length,
    independentlyVerifiedCount: Object.keys(goldRecords).length,
    excludedCounts,
    goldRecords,
  };
}

export function trainStage8ModelFromTrainSplit(
  corpusShlokas: Array<{ kaanda: number; sarga: number; shloka: number; coordinate: string; text: string }>
): Stage8TrainedModel {
  const suffixCounts = new Map<string, Map<string, number>>();
  const bigramCounts = new Map<string, Map<string, number>>();
  let trainCount = 0;
  let valCount = 0;
  let testCount = 0;

  let prevKey = "";
  let prevCtx = createInitialSargaContext(1, 1);

  for (const item of corpusShlokas) {
    const split = getSargaGroupedSplit(item.kaanda, item.sarga);
    if (split === "validation") {
      valCount++;
      continue;
    }
    if (split === "test") {
      testCount++;
      continue;
    }
    trainCount++;

    const sKey = `${item.kaanda}.${item.sarga}`;
    if (sKey !== prevKey) {
      prevCtx = createInitialSargaContext(item.kaanda, item.sarga);
      prevKey = sKey;
    }
    const { understanding, nextContext } = understandSanskritShlokaUnified({
      kaanda: item.kaanda,
      sarga: item.sarga,
      shloka: item.shloka,
      coordinate: item.coordinate,
      sourceSanskrit: item.text,
      split: "train",
      prevContext: prevCtx,
    });
    prevCtx = nextContext;

    for (let i = 0; i < understanding.tokens.length; i++) {
      const tok = understanding.tokens[i];
      if (tok.provenance !== "rule_attested" || tok.pos === "unknown") continue;
      const tag = `${tok.pos}|${tok.vibhakti ?? "none"}`;
      for (const len of [2, 3, 4]) {
        if (tok.normalized.length >= len + 1) {
          const suf = tok.normalized.slice(-len);
          const m = suffixCounts.get(suf) || new Map<string, number>();
          m.set(tag, (m.get(tag) || 0) + 1);
          suffixCounts.set(suf, m);
        }
      }
      if (i > 0 && tok.normalized.length >= 4) {
        const prevPos = understanding.tokens[i - 1].pos;
        const bKey = `${prevPos}::${tok.normalized.slice(-2)}`;
        const bm = bigramCounts.get(bKey) || new Map<string, number>();
        bm.set(tag, (bm.get(tag) || 0) + 1);
        bigramCounts.set(bKey, bm);
      }
    }
  }

  const toTopMap = (src: Map<string, Map<string, number>>, minSupport: number) => {
    const out: Record<string, { tag: string; prob: number; support: number }> = {};
    for (const [k, counts] of Array.from(src.entries())) {
      let total = 0;
      let bestTag = "";
      let bestCount = 0;
      for (const [tag, c] of Array.from(counts.entries())) {
        total += c;
        if (c > bestCount) {
          bestCount = c;
          bestTag = tag;
        }
      }
      if (total >= minSupport && bestTag) {
        out[k] = { tag: bestTag, prob: Number((bestCount / total).toFixed(3)), support: total };
      }
    }
    return out;
  };

  const gold = extractTrustedHumanGoldDataset();
  const model: Stage8TrainedModel = {
    schemaVersion: 1,
    trainedAt: new Date().toISOString(),
    trainShlokasCount: trainCount,
    validationShlokasCount: valCount,
    testShlokasCount: testCount,
    humanGoldUsedCount: gold.independentlyVerifiedCount,
    suffixPosPriors: toTopMap(suffixCounts, 5),
    bigramPosPriors: toTopMap(bigramCounts, 5),
  };

  fs.mkdirSync(path.dirname(MODEL_PATH), { recursive: true });
  fs.writeFileSync(MODEL_PATH, JSON.stringify(model, null, 2), "utf-8");
  return model;
}

export function loadStage8Model(): Stage8TrainedModel | null {
  if (!fs.existsSync(MODEL_PATH)) return null;
  try {
    return JSON.parse(fs.readFileSync(MODEL_PATH, "utf-8")) as Stage8TrainedModel;
  } catch {
    return null;
  }
}

export function analyzeShlokaStage8(params: {
  understanding: UnifiedSanskritShlokaUnderstanding;
  split: SargaSplit;
  model: Stage8TrainedModel | null;
  goldRecords: Record<string, Stage7ReviewRecord>;
}): Stage8ShlokaAnalysis {
  const { understanding, split, model, goldRecords } = params;
  const gold = goldRecords[understanding.coordinate];
  const unresolvedQuestions: string[] = [];

  const tokens: Stage8TokenAnalysis[] = understanding.tokens.map((tok, i) => {
    const { refined, ruleTag } = applyStage8RuleRefinements(tok);
    if (ruleTag) {
      return {
        surface: tok.surface,
        normalized: tok.normalized,
        stem: refined.stem ?? tok.stem,
        dhatu: refined.dhatu ?? tok.dhatu,
        pos: refined.pos ?? tok.pos,
        vibhakti: refined.vibhakti !== undefined ? refined.vibhakti : tok.vibhakti,
        number: refined.number !== undefined ? refined.number : tok.number,
        person: tok.person,
        lakara: tok.lakara,
        karaka: refined.karaka !== undefined ? refined.karaka : tok.karaka,
        sandhiParts: refined.sandhiParts ?? tok.sandhiParts,
        samasaType: tok.samasaType,
        samasaParts: tok.samasaParts,
        evidenceCategory: "rule_attested",
        ruleTag,
        learnedTag: null,
        alternativeCount: tok.alternativeCount,
      };
    }

    // Try Stage 8 train-only learned prior, then Stage 5 model prediction
    const prevPos = i > 0 ? understanding.tokens[i - 1].pos : "BOS";
    const bCand = tok.normalized.length >= 4 ? model?.bigramPosPriors[`${prevPos}::${tok.normalized.slice(-2)}`] : undefined;
    const sCand =
      (tok.normalized.length >= 5 && model?.suffixPosPriors[tok.normalized.slice(-4)]) ||
      (tok.normalized.length >= 4 && model?.suffixPosPriors[tok.normalized.slice(-3)]) ||
      (tok.normalized.length >= 3 && model?.suffixPosPriors[tok.normalized.slice(-2)]);
    const bestLearned = bCand && bCand.prob >= 0.72 ? bCand : sCand && sCand.prob >= 0.72 ? sCand : null;

    if (bestLearned) {
      const [lPos, lVib] = bestLearned.tag.split("|");
      return {
        surface: tok.surface,
        normalized: tok.normalized,
        stem: tok.stem,
        dhatu: tok.dhatu,
        pos: lPos || tok.pos,
        vibhakti: lVib && lVib !== "none" ? Number(lVib) : tok.vibhakti,
        number: tok.number,
        person: tok.person,
        lakara: tok.lakara,
        karaka: tok.karaka,
        sandhiParts: tok.sandhiParts,
        samasaType: tok.samasaType,
        samasaParts: tok.samasaParts,
        evidenceCategory: "learned_prediction",
        learnedTag: bestLearned.tag,
        learnedConfidence: bestLearned.prob,
        alternativeCount: tok.alternativeCount,
      };
    }

    if (tok.modelPredictedPos) {
      return {
        surface: tok.surface,
        normalized: tok.normalized,
        stem: tok.stem,
        dhatu: tok.dhatu,
        pos: tok.modelPredictedPos,
        vibhakti: tok.vibhakti,
        number: tok.number,
        person: tok.person,
        lakara: tok.lakara,
        karaka: tok.karaka,
        sandhiParts: tok.sandhiParts,
        samasaType: tok.samasaType,
        samasaParts: tok.samasaParts,
        evidenceCategory: "learned_prediction",
        learnedTag: tok.modelPredictedPos,
        learnedConfidence: tok.modelConfidence,
        alternativeCount: tok.alternativeCount,
      };
    }

    unresolvedQuestions.push(`Unresolved token: ${tok.normalized}`);
    return {
      surface: tok.surface,
      normalized: tok.normalized,
      stem: tok.stem,
      dhatu: tok.dhatu,
      pos: tok.pos,
      vibhakti: tok.vibhakti,
      number: tok.number,
      person: tok.person,
      lakara: tok.lakara,
      karaka: tok.karaka,
      sandhiParts: tok.sandhiParts,
      samasaType: tok.samasaType,
      samasaParts: tok.samasaParts,
      evidenceCategory: "unresolved",
      alternativeCount: tok.alternativeCount,
    };
  });

  // Predicate classification: distinguish finite verb vs participial predicate vs nominal copular
  let predicateType: Stage8PredicateType = "unresolved";
  let predicateToken: string | null = understanding.mainSentence.mainVerb.token;
  if (predicateToken) {
    predicateType = "finite_verb";
  } else {
    const part = tokens.find((t) => t.pos === "participle" && (t.vibhakti === 1 || t.vibhakti === null));
    if (part) {
      predicateType = "participial_predicate";
      predicateToken = part.normalized;
    } else {
      const nomCount = tokens.filter((t) => t.vibhakti === 1).length;
      if (nomCount >= 2) {
        predicateType = "nominal_copular";
        predicateToken = tokens.filter((t) => t.vibhakti === 1).slice(-1)[0]?.normalized || null;
      } else {
        unresolvedQuestions.push("Predicate absent or unresolved");
      }
    }
  }

  let subjectToken = understanding.mainSentence.subject.token;
  if (!subjectToken) {
    const nom = tokens.find((t) => t.vibhakti === 1 && t.normalized !== predicateToken);
    if (nom) {
      subjectToken = nom.normalized;
    } else {
      unresolvedQuestions.push("Explicit grammatical subject not identified");
    }
  }

  const karakaCount = tokens.filter((t) => Boolean(t.karaka)).length;

  return {
    coordinate: understanding.coordinate,
    kaanda: understanding.kaanda,
    sarga: understanding.sarga,
    shloka: understanding.shloka,
    split,
    sourceSanskrit: understanding.sourceSanskrit,
    tokens,
    predicateType,
    predicateToken,
    subjectToken,
    objectToken: understanding.mainSentence.object.token,
    karakaCount,
    anvayaPrimary: understanding.anvaya.primary,
    anvayaUncertain: understanding.anvaya.uncertain,
    alternativeCount: understanding.alternativeParses.length,
    unresolvedQuestions,
    humanVerifiedReferenceUsed: Boolean(gold),
  };
}
