import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import {
  verifyThreeSourceMatch,
  type Mission62Classification,
  type ThreeSourceVerificationResult,
} from "./mission62-flexible-match-engine";
import { type ShlokaInputRecord } from "./mission63-story-graph";
import { type ExtractedPropositions } from "./mission65-proposition-engine";

export type SemanticPrecisionCategory =
  | "DIRECT_MEANING"
  | "FAITHFUL_PARAPHRASE"
  | "CONTEXTUALLY_SUPPORTED_SEMANTIC"
  | "THEMATIC_CONNECTION"
  | "WEAK_INCOMPLETE"
  | "INCORRECT_OR_CONTRADICTORY";

export interface SemanticPrecisionResult {
  precisionCategory: SemanticPrecisionCategory;
  matchType: Mission62Classification;
  verification: ThreeSourceVerificationResult;
  reason: string;
}

const STORY_CONTEXT_SENTENCE_RX = /(?:కాండలోని|సర్గలో|కథాభాగంలో|సంభాషణ సందర్భంలో|కథా సన్నివేశం)/;

/**
 * Resolves the Mission 64 SEMANTIC -> THEMATIC downgrade issue:
 * Separates primary meaning sentences from grounded story-context sentences so that
 * a faithful semantic explanation enriched with a valid Sarga story sentence
 * remains SEMANTIC (CONTEXTUALLY_SUPPORTED_SEMANTIC) rather than being demoted to THEMATIC.
 */
export function evaluateSemanticPrecision(
  record: ShlokaInputRecord,
  teluguText: string,
  props: ExtractedPropositions,
  registry: UnifiedKnowledgeRegistry
): SemanticPrecisionResult {
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const te = (teluguText || "").trim();

  // Full verification (including story sentences)
  const fullVer = verifyThreeSourceMatch(sk, en, te, registry, record.matchType);
  if (!fullVer.valid) {
    return {
      precisionCategory:
        fullVer.classification === "INVALID" ? "INCORRECT_OR_CONTRADICTORY" : "WEAK_INCOMPLETE",
      matchType: fullVer.classification,
      verification: fullVer,
      reason: fullVer.reasons.join(", ") || "INSUFFICIENT_SOURCE_SUPPORT",
    };
  }

  // Separate primary shloka sentences from story-context sentences
  const sents = te.split(/(?<=[.।!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const primarySents = sents.filter((s) => !STORY_CONTEXT_SENTENCE_RX.test(s));
  const hasStorySentence = primarySents.length < sents.length;
  const primaryTe = primarySents.join(" ").trim();

  const primaryVer =
    primaryTe && hasStorySentence
      ? verifyThreeSourceMatch(sk, en, primaryTe, registry, record.matchType)
      : fullVer;

  if (record.matchType === "EXACT" && primaryVer.supportScore >= 0.5) {
    return {
      precisionCategory: "DIRECT_MEANING",
      matchType: "EXACT",
      verification: fullVer,
      reason: "EXACT_PRESERVED",
    };
  }

  // If the primary shloka sentences achieve SEMANTIC support (or high concept alignment)
  // AND the added story sentence has zero hallucinations, classify as CONTEXTUALLY_SUPPORTED_SEMANTIC -> SEMANTIC
  if (
    primaryVer.valid &&
    primaryVer.hallucinatedCharacters.length === 0 &&
    (primaryVer.classification === "SEMANTIC" ||
      (primaryVer.supportScore >= 0.55 && primaryVer.sentenceSupportRatio >= 0.66))
  ) {
    return {
      precisionCategory: hasStorySentence ? "CONTEXTUALLY_SUPPORTED_SEMANTIC" : "FAITHFUL_PARAPHRASE",
      matchType: "SEMANTIC",
      verification: {
        ...fullVer,
        classification: "SEMANTIC",
      },
      reason: hasStorySentence
        ? "Primary propositions faithfully matched with grounded story context."
        : "Faithful Telugu paraphrase of primary propositions.",
    };
  }

  if (fullVer.classification === "THEMATIC") {
    return {
      precisionCategory: "THEMATIC_CONNECTION",
      matchType: "THEMATIC",
      verification: fullVer,
      reason: "Central theme and story connection supported.",
    };
  }

  return {
    precisionCategory: "WEAK_INCOMPLETE",
    matchType: fullVer.classification,
    verification: fullVer,
    reason: `Partial proposition support (${props.clauses.length} source clauses).`,
  };
}
