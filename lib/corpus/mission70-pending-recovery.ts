import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { verifyThreeSourceMatch } from "./mission62-flexible-match-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { runEngine1SanskritLexical } from "./mission68-sanskrit-lexical-engine";
import { runEngine2Morphology } from "./mission68-morphology-engine";
import { runEngine3SyntaxAnvaya } from "./mission68-syntax-anvaya-engine";
import { resolveCharactersWithAmbiguity } from "./mission70-character-resolution";
import { reconstructExplanation70 } from "./mission70-explanation-reconstruction";

export type PendingRootCause70 =
  | "LEXICAL_UNCERTAINTY"
  | "MORPHOLOGICAL_AMBIGUITY"
  | "SYNTAX_UNCERTAINTY"
  | "PROPOSITION_EXTRACTION_FAILURE"
  | "MISSING_ENGLISH_EVIDENCE"
  | "STORY_CONTEXT_AMBIGUITY"
  | "CHARACTER_REFERENCE_UNCERTAINTY"
  | "CONFLICTING_EVIDENCE"
  | "TELUGU_COMPOSITION_FAILURE";

export function classifyAndRecoverPending70(
  record: ShlokaInputRecord,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): {
  rootCause: PendingRootCause70;
  recovered: boolean;
  wasAlreadyValid: boolean;
  teluguExplanation: string;
} {
  const sk = (record.uploadedSanskrit || "").trim();
  const en = (record.englishExplanation || "").trim();
  const curTe = (record.teluguExplanation || "").trim();

  // Check if an existing explanation was wrongly marked PENDING despite being valid
  if (curTe) {
    const existingVer = verifyThreeSourceMatch(sk, en, curTe, registry, "PARTIAL");
    if (existingVer.valid && existingVer.hallucinatedCharacters.length === 0) {
      return {
        rootCause: "CONFLICTING_EVIDENCE",
        recovered: true,
        wasAlreadyValid: true,
        teluguExplanation: curTe,
      };
    }
  }

  const lex = runEngine1SanskritLexical(sk, registry);
  const morph = runEngine2Morphology(lex);
  const syn = runEngine3SyntaxAnvaya(lex, morph);
  const charRes = resolveCharactersWithAmbiguity(record, graph);

  let rootCause: PendingRootCause70 = "TELUGU_COMPOSITION_FAILURE";
  if (!en) rootCause = "MISSING_ENGLISH_EVIDENCE";
  else if (lex.lexicalCoverage < 0.15) rootCause = "LEXICAL_UNCERTAINTY";
  else if (charRes.ambiguous) rootCause = "CHARACTER_REFERENCE_UNCERTAINTY";
  else if (morph.ambiguityCount >= 2) rootCause = "MORPHOLOGICAL_AMBIGUITY";
  else if (syn.hasAmbiguity) rootCause = "SYNTAX_UNCERTAINTY";

  const rec = reconstructExplanation70(record, "", graph, registry);
  const ver = verifyThreeSourceMatch(sk, en, rec.reconstructedTelugu, registry, "PARTIAL");
  if (ver.valid && ver.hallucinatedCharacters.length === 0 && rec.reconstructedTelugu) {
    return {
      rootCause,
      recovered: true,
      wasAlreadyValid: false,
      teluguExplanation: rec.reconstructedTelugu,
    };
  }

  return {
    rootCause,
    recovered: false,
    wasAlreadyValid: false,
    teluguExplanation: curTe,
  };
}
