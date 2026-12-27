import fs from "node:fs";
import path from "node:path";
import {
  reconstructCompositionalShlokaMeaning,
  type CompositionalShlokaResult,
} from "../offline-telugu-semantic-engine/compositional-meaning-engine";
import { analyzeSanskritDeeply } from "./mission36-sanskrit-intelligence";

export type Mission37CompositionClass =
  | "COMPLETE_COMPOSITIONAL"
  | "PARTIAL_COMPOSITIONAL"
  | "LEXICAL_ONLY"
  | "AMBIGUOUS"
  | "UNAVAILABLE";

export interface Mission37CompositionalOutput {
  coordinate: string;
  classification: Mission37CompositionClass;
  teluguMeaning: string | null;
  wordCoverageRatio: number;
  hasSubjectAndPredicate: boolean;
  hasNegation: boolean;
  unresolvedWords: string[];
  missingWords: string[];
  ambiguousTokens: number;
  completenessScore: number;
  naturalnessScore: number;
  traceability: {
    engine: string;
    grammarRulesApplied: string[];
    lexiconSources: string[];
  };
  humanVerified: false;
  rawResult: CompositionalShlokaResult;
}

let cachedGroundedLexicon: Record<string, { te: string; pos: string; provenance: string }> | null = null;

function getMission38GroundedLexicon(): Record<string, { te: string; pos: string; provenance: string }> {
  if (cachedGroundedLexicon) return cachedGroundedLexicon;
  const p = path.join(process.cwd(), "data", "knowledge-base", "mission38-telugu-grammar-and-lexicon.json");
  if (fs.existsSync(p)) {
    const parsed = JSON.parse(fs.readFileSync(p, "utf8")) as {
      groundedLexicon?: Record<string, { te: string; pos: string; provenance: string }>;
    };
    cachedGroundedLexicon = parsed.groundedLexicon || {};
  } else {
    cachedGroundedLexicon = {};
  }
  return cachedGroundedLexicon;
}

export function composeShlokaTeluguMeaning(params: {
  kaanda: number;
  sarga: number;
  shloka: number;
  coordinate: string;
  sourceSanskrit: string;
}): Mission37CompositionalOutput {
  const deep = analyzeSanskritDeeply(params.sourceSanskrit);
  const comp = reconstructCompositionalShlokaMeaning({
    kaanda: params.kaanda,
    sarga: params.sarga,
    shloka: params.shloka,
    coordinate: params.coordinate,
    sourceSanskrit: params.sourceSanskrit,
  });

  const ambiguousTokens = deep.tokens.filter((t) => t.alternatives.length > 1).length;
  const hasSubjectAndPredicate = Boolean(
    comp.proposition?.subject?.te && comp.proposition?.predicate?.te
  );
  const te = (comp.teluguMeaning || "").trim();
  const hasTeScript = /[\u0C00-\u0C7F]/.test(te);

  let classification: Mission37CompositionClass = "UNAVAILABLE";

  if (
    (comp.teluguStatus === "COMPLETE_VERIFIED" || comp.teluguStatus === "COMPLETE_SUPPORTED") &&
    comp.unresolvedWords.length === 0 &&
    hasSubjectAndPredicate &&
    hasTeScript &&
    te.length >= 25
  ) {
    classification = "COMPLETE_COMPOSITIONAL";
  } else if (
    comp.teluguStatus === "PARTIAL_SUPPORTED" &&
    hasTeScript &&
    te.length >= 25 &&
    deep.groundedTeluguTokens >= 2
  ) {
    classification = "PARTIAL_COMPOSITIONAL";
  } else if (ambiguousTokens > Math.max(2, Math.floor(deep.totalTokens / 2)) && deep.groundedTeluguTokens > 0) {
    classification = "AMBIGUOUS";
  } else if (deep.groundedTeluguTokens > 0) {
    classification = "LEXICAL_ONLY";
  } else {
    classification = "UNAVAILABLE";
  }

  const groundedLex = getMission38GroundedLexicon();
  const stillMissingWords = (comp.unresolvedWords || []).filter((w) => !groundedLex[w]);
  const grammarRulesApplied = ["SOV_WORD_ORDER"];
  if (deep.hasNegation) grammarRulesApplied.push("CLAUSE_FINAL_NEGATION");
  if (deep.samasaCount > 0) grammarRulesApplied.push("SAMASA_DECOMPOSITION");
  if (deep.sandhiSplitCount > 0) grammarRulesApplied.push("SANDHI_SPLITTING");

  const completenessScore = Number(
    (
      0.5 * deep.lexicalCoverageRatio +
      (comp.proposition?.subject?.te ? 0.25 : 0) +
      (comp.proposition?.predicate?.te ? 0.25 : 0)
    ).toFixed(3)
  );
  const naturalnessScore =
    classification === "COMPLETE_COMPOSITIONAL"
      ? 0.9
      : classification === "PARTIAL_COMPOSITIONAL"
        ? 0.65
        : 0.25;

  return {
    coordinate: params.coordinate,
    classification,
    teluguMeaning:
      classification === "COMPLETE_COMPOSITIONAL" || classification === "PARTIAL_COMPOSITIONAL"
        ? te
        : null,
    wordCoverageRatio: deep.lexicalCoverageRatio,
    hasSubjectAndPredicate,
    hasNegation: deep.hasNegation,
    unresolvedWords: comp.unresolvedWords,
    missingWords: stillMissingWords,
    ambiguousTokens,
    completenessScore,
    naturalnessScore,
    traceability: {
      engine: "mission38_upgraded_compositional_engine",
      grammarRulesApplied,
      lexiconSources: [
        "bilingual-lexicon.ts",
        "sanskrit_lexicon.json",
        "mission38-telugu-grammar-and-lexicon.json",
      ],
    },
    humanVerified: false,
    rawResult: comp,
  };
}
