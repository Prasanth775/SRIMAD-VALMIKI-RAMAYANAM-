import { countTeluguWords } from "./mission60-word-standard";
import { verifyThreeSourceMatch } from "./mission62-flexible-match-engine";
import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type ShlokaInputRecord } from "./mission63-story-graph";
import { type ExtractedPropositions } from "./mission65-proposition-engine";

export interface MeaningCompletenessAudit {
  completenessScore: number; // 0..1
  wordCount: number;
  missingPropositions: string[];
  isOverlyGeneric: boolean;
  hasRedundantSentences: boolean;
  needsImprovement: boolean;
}

export function auditMeaningCompleteness(
  record: ShlokaInputRecord,
  props: ExtractedPropositions,
  registry: UnifiedKnowledgeRegistry
): MeaningCompletenessAudit {
  const te = (record.teluguExplanation || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const sk = (record.uploadedSanskrit || "").trim();
  const wc = countTeluguWords(te);

  const sents = te.split(/(?<=[.।!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const uniqueSents = new Set(sents.map((s) => s.replace(/[\s.।!?]+/g, "")));
  const hasRedundantSentences = sents.length > 1 && uniqueSents.size < sents.length;
  const isOverlyGeneric = sents.length <= 1 && /^(?:ఈ శ్లోకంలో|ఇందులో ఒక|కథాభాగంలో)/.test(te);

  const ver = verifyThreeSourceMatch(sk, en, te, registry, record.matchType);
  const missingPropositions: string[] = [];

  if (!ver.valid || record.matchType === "PENDING") {
    missingPropositions.push("CORE_MEANING");
  }
  if (props.hasNegation && !/(?:లేదు|కాదు|వద్దు|లేని|నిషేధ|అజేయ|జయించలే)/.test(te)) {
    missingPropositions.push("NEGATION");
  }
  if (props.hasConditionOrRequest && !/(?:వినండి|చేయండి|అయితే|కోరారు|ప్రార్థిం|ఆదేశిం)/.test(te) && wc < 45) {
    missingPropositions.push("CONDITION_OR_REQUEST");
  }
  if (props.hasCauseOrConsequence && !/(?:కారణం|ఫలిత|అందువలన|అని ఆలోచిస్తూ|ఉద్దేశంతో)/.test(te) && wc < 45) {
    missingPropositions.push("CAUSE_CONSEQUENCE");
  }
  if (props.relationships.length > 0 && !/(?:తండ్రి|తల్లి|పుత్ర|కుమార|సోదర|భార్య|మిత్ర|శత్రు|గురు|మంత్రి|రాజు)/.test(te)) {
    missingPropositions.push("RELATIONSHIP");
  }

  const totalExpectations =
    1 +
    (props.hasNegation ? 1 : 0) +
    (props.hasConditionOrRequest ? 1 : 0) +
    (props.hasCauseOrConsequence ? 1 : 0) +
    (props.relationships.length > 0 ? 1 : 0);
  const completenessScore = Number(
    Math.max(0, 1 - missingPropositions.length / Math.max(1, totalExpectations)).toFixed(3)
  );

  const needsImprovement =
    record.matchType === "PENDING" ||
    !ver.valid ||
    hasRedundantSentences ||
    isOverlyGeneric ||
    (completenessScore < 0.75 && wc < 55) ||
    wc < 25;

  return {
    completenessScore,
    wordCount: wc,
    missingPropositions,
    isOverlyGeneric,
    hasRedundantSentences,
    needsImprovement,
  };
}
