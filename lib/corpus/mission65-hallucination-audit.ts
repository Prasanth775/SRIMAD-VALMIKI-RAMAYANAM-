import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { verifyThreeSourceMatch } from "./mission62-flexible-match-engine";
import { type ShlokaInputRecord } from "./mission63-story-graph";
import { type ExtractedPropositions } from "./mission65-proposition-engine";

export interface HallucinationFinding {
  coordinate: string;
  flagged: boolean;
  hallucinatedCharacters: string[];
  issues: string[];
  negationError: boolean;
}

export function auditRecordHallucinations(
  record: ShlokaInputRecord,
  props: ExtractedPropositions,
  registry: UnifiedKnowledgeRegistry
): HallucinationFinding {
  const te = (record.teluguExplanation || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const sk = (record.uploadedSanskrit || "").trim();

  const ver = verifyThreeSourceMatch(sk, en, te, registry, record.matchType);
  const negationError =
    props.hasNegation &&
    !/(?:లేదు|కాదు|వద్దు|లేని|నిషేధ|అజేయ|జయించలే|ప్రతికూల)/.test(te) &&
    ver.matchedConcepts.length > 0;

  const issues = [...ver.reasons];
  if (negationError && !issues.includes("NEGATION_OMITTED_OR_CONTRADICTED")) {
    issues.push("NEGATION_OMITTED_OR_CONTRADICTED");
  }

  const flagged =
    ver.hallucinatedCharacters.length > 0 ||
    ver.classification === "INVALID" ||
    negationError;

  return {
    coordinate: record.coordinate,
    flagged,
    hallucinatedCharacters: ver.hallucinatedCharacters,
    issues,
    negationError,
  };
}
