import { splitShlokaIntoHalves, tokenizeSanskritShloka } from "./tokenizer";
import { analyzeTokensWithSandhiExpansion } from "./morphology-analyzer";
import { assignSyntacticRoles } from "./syntactic-roles";
import { updateSargaContext } from "./sarga-context";
import { reconstructShlokaMeaning } from "./meaning-reconstructor";
import { generateNaturalTeluguSentence } from "./telugu-generator";
import { evaluateTeluguTranslationQuality } from "./quality-evaluator";
import { generateNaturalEnglishSentence } from "./english-generator";
import { evaluateEnglishTranslationQuality } from "./english-quality-evaluator";
import { rerankCandidatesWithLM } from "../master-translation-engine/runtime-intelligence";
import type {
  BilingualSemanticRecord,
  CompleteMeaningTier,
  SargaContextState,
  SemanticOutputType,
  TeluguOutputType,
  TeluguSemanticRecord,
  ValidatedShlokaInput,
} from "./types";

/**
 * End-to-End Independent Offline Sanskrit-to-Telugu Semantic Translation Pipeline
 */
export function translateShlokaOfflineToTelugu(params: {
  input: ValidatedShlokaInput;
  sargaContext: SargaContextState | null;
}): {
  record: TeluguSemanticRecord;
  nextContext: SargaContextState;
} {
  const { input, sargaContext } = params;

  const rawTokens = tokenizeSanskritShloka(input.sourceSanskrit);
  const halves = splitShlokaIntoHalves(input.sourceSanskrit);
  const firstHalfTokens = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(halves.firstHalf));
  const secondHalfTokens = halves.secondHalf
    ? analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(halves.secondHalf))
    : [];
  const analyzedTokens = analyzeTokensWithSandhiExpansion(rawTokens);
  const roles = assignSyntacticRoles(analyzedTokens);
  const reconstructed = reconstructShlokaMeaning({
    tokens: analyzedTokens,
    roles,
    context: sargaContext,
  });

  const nextContext = updateSargaContext({
    prev: sargaContext,
    kaanda: input.kaanda,
    sarga: input.sarga,
    coordinate: input.coordinate,
    tokens: analyzedTokens,
    roles,
  });

  const generated = generateNaturalTeluguSentence({
    input,
    tokens: analyzedTokens,
    firstHalfTokens,
    secondHalfTokens,
    rec: reconstructed,
    sargaContext,
  });

  const evaluation = evaluateTeluguTranslationQuality({
    teluguText: generated.text,
    reconstructed,
    outputType: generated.outputType,
  });

  const semanticEvidence = analyzedTokens
    .filter((t) => t.isKnown && t.teMeaning)
    .map((t) => `${t.normalized}->${t.teMeaning}`);

  const uncertainWords = analyzedTokens
    .filter((t) => !t.isKnown)
    .map((t) => t.normalized);

  const grammarEvidence = [
    `mood:${reconstructed.mood}`,
    `outputType:${generated.outputType}`,
    ...(roles.mainVerb?.bestMorph?.dhatu ? [`dhatu:${roles.mainVerb.bestMorph.dhatu}`] : []),
    ...(roles.mainVerb?.bestMorph?.lakara ? [`lakara:${roles.mainVerb.bestMorph.lakara}`] : []),
    ...(reconstructed.negated ? ["negation:true"] : []),
    `knownRatio:${reconstructed.knownRatio.toFixed(2)}`,
  ];

  const interpretationNotes =
    uncertainWords.length > 0
      ? `Type ${generated.outputType}; ${uncertainWords.length} unresolved Sanskrit tokens (${uncertainWords.slice(0, 5).join(", ")}); confidence=${evaluation.confidence}.`
      : `Type ${generated.outputType}; all key tokens resolved; confidence=${evaluation.confidence}.`;

  const finalOutputType = (evaluation.passed ? generated.outputType : "INSUFFICIENT_EVIDENCE") as TeluguOutputType;
  const finalText = evaluation.passed ? generated.text : "";

  return {
    record: {
      kaanda: input.kaanda,
      sarga: input.sarga,
      shloka: input.shloka,
      sourceSanskrit: input.sourceSanskrit,
      teluguSemanticMeaning: finalText,
      outputType: finalOutputType,
      status: evaluation.status,
      confidence: evaluation.confidence,
      uncertainWords,
      interpretationNotes,
      semanticEvidence,
      grammarEvidence,
      contextReferences: reconstructed.usedContextRefs,
      generationMethod: `offline_telugu_semantic_${finalOutputType.toLowerCase()}`,
      reviewRequired: evaluation.reviewRequired,
    },
    nextContext,
  };
}

/**
 * Phase 5: Shared Sanskrit Understanding -> Independent English + Telugu Semantic Generation
 */
export function translateShlokaOfflineBilingual(params: {
  input: ValidatedShlokaInput;
  sargaContext: SargaContextState | null;
}): {
  bilingualRecord: BilingualSemanticRecord;
  teluguRecord: TeluguSemanticRecord;
  nextContext: SargaContextState;
} {
  const { input, sargaContext } = params;

  const rawTokens = tokenizeSanskritShloka(input.sourceSanskrit);
  const halves = splitShlokaIntoHalves(input.sourceSanskrit);
  const firstHalfTokens = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(halves.firstHalf));
  const secondHalfTokens = halves.secondHalf
    ? analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(halves.secondHalf))
    : [];
  const analyzedTokens = analyzeTokensWithSandhiExpansion(rawTokens);
  const roles = assignSyntacticRoles(analyzedTokens);
  const reconstructed = reconstructShlokaMeaning({
    tokens: analyzedTokens,
    roles,
    context: sargaContext,
  });

  const nextContext = updateSargaContext({
    prev: sargaContext,
    kaanda: input.kaanda,
    sarga: input.sarga,
    coordinate: input.coordinate,
    tokens: analyzedTokens,
    roles,
  });

  const generatedTe = generateNaturalTeluguSentence({
    input,
    tokens: analyzedTokens,
    firstHalfTokens,
    secondHalfTokens,
    rec: reconstructed,
    sargaContext,
  });
  const evalTe = evaluateTeluguTranslationQuality({
    teluguText: generatedTe.text,
    reconstructed,
    outputType: generatedTe.outputType,
  });

  const generatedEn = generateNaturalEnglishSentence({
    input,
    tokens: analyzedTokens,
    firstHalfTokens,
    secondHalfTokens,
    rec: reconstructed,
  });
  const evalEn = evaluateEnglishTranslationQuality({
    englishText: generatedEn.text,
    reconstructed,
    outputType: generatedEn.outputType,
  });

  const finalTeType = (evalTe.passed ? generatedTe.outputType : "INSUFFICIENT_EVIDENCE") as SemanticOutputType;
  const rankedTe = evalTe.passed
    ? rerankCandidatesWithLM([{ text: generatedTe.text, structuralScore: evalTe.confidence }], "te")
    : null;
  const finalTeText = evalTe.passed
    ? rankedTe?.text || generatedTe.text
    : "తగిన ఆధారాలతో కూడిన అర్థం అందుబాటులో లేదు.";

  const finalEnType = (evalEn.passed ? generatedEn.outputType : "INSUFFICIENT_EVIDENCE") as SemanticOutputType;
  const rankedEn = evalEn.passed
    ? rerankCandidatesWithLM([{ text: generatedEn.text, structuralScore: evalEn.confidence }], "en")
    : null;
  const finalEnText = evalEn.passed
    ? rankedEn?.text || generatedEn.text
    : "Meaning not available with sufficient evidence.";

  const semanticEvidence = analyzedTokens
    .filter((t) => t.isKnown && (t.teMeaning || t.enMeaning))
    .map((t) => `${t.normalized}->en:${t.enMeaning || ""}|te:${t.teMeaning || ""}`);

  const uncertainWords = analyzedTokens
    .filter((t) => !t.isKnown)
    .map((t) => t.normalized);

  const grammarEvidence = [
    `mood:${reconstructed.mood}`,
    `enType:${finalEnType}`,
    `teType:${finalTeType}`,
    ...(roles.mainVerb?.bestMorph?.dhatu ? [`dhatu:${roles.mainVerb.bestMorph.dhatu}`] : []),
    ...(roles.mainVerb?.bestMorph?.lakara ? [`lakara:${roles.mainVerb.bestMorph.lakara}`] : []),
    ...(reconstructed.negated ? ["negation:true"] : []),
    `knownRatio:${reconstructed.knownRatio.toFixed(2)}`,
  ];

  const supportingTokens = analyzedTokens
    .filter((t) => t.isKnown)
    .map((t) => t.normalized);

  const clauseCoverageChecklist = {
    essentialActionsRepresented: !roles.mainVerb || Boolean(reconstructed.actionEn && reconstructed.actionTe),
    essentialSubjectsRepresented: !roles.subject || Boolean(reconstructed.actorEn && reconstructed.actorTe),
    importantObjectsRepresented: !roles.object || Boolean(reconstructed.objectEn && reconstructed.objectTe),
    allMeaningfulClausesRepresented: (reconstructed.clauses?.length ?? 0) >= 1 && uncertainWords.length === 0,
    negationPreserved:
      !reconstructed.negated ||
      (/\b(not|no|never|neither|nor|without|cannot)\b/i.test(finalEnText) &&
        /(లేదు|లేవని|లేదని|లేడు|కాదు|లేరు|లేని|వద్దు|లేక)/.test(finalTeText)),
    participlesPreserved: roles.participles.length === 0 || Boolean(reconstructed.participleEn && reconstructed.participleTe),
    noInventedDetails: !evalEn.reasons.includes("prohibited_english_filler") && !evalTe.reasons.includes("prohibited_telugu_filler"),
    noUnrelatedContext:
      reconstructed.usedContextRefs.length === 0 || analyzedTokens.some((t) => t.isPronoun),
  };

  const classifyCompleteTier = (
    outputType: string,
    status: string
  ): CompleteMeaningTier | "INSUFFICIENT_EVIDENCE" => {
    if (status === "HIGH_CONFIDENCE") return "COMPLETE_VERIFIED";
    if (outputType === "INSUFFICIENT_EVIDENCE") return "INSUFFICIENT_EVIDENCE" as unknown as CompleteMeaningTier;
    if (outputType === "LEXICAL_FRAGMENT") return "LEXICAL_FRAGMENT" as unknown as CompleteMeaningTier;
    const essentialChecklistOk =
      clauseCoverageChecklist.essentialActionsRepresented &&
      clauseCoverageChecklist.essentialSubjectsRepresented &&
      clauseCoverageChecklist.importantObjectsRepresented &&
      clauseCoverageChecklist.negationPreserved &&
      clauseCoverageChecklist.participlesPreserved &&
      clauseCoverageChecklist.noInventedDetails &&
      clauseCoverageChecklist.noUnrelatedContext;
    const allVerifiedOrOneMinor =
      uncertainWords.length === 0
        ? (reconstructed.verifiedTokenCount ?? 0) >= Math.max(2, analyzedTokens.length)
        : uncertainWords.length === 1 &&
          reconstructed.knownRatio >= 0.85 &&
          (reconstructed.verifiedTokenCount ?? 0) >= 3 &&
          reconstructed.actorProvenance !== "none" &&
          reconstructed.actionProvenance !== "none";
    if (outputType === "EXACT_SEMANTIC" && essentialChecklistOk && allVerifiedOrOneMinor) {
      return "COMPLETE_HIGH_CONFIDENCE";
    }
    if (
      outputType === "EXACT_SEMANTIC" ||
      (outputType === "THEMATIC" &&
        reconstructed.knownRatio >= 0.8 &&
        uncertainWords.length <= 1 &&
        reconstructed.actorProvenance !== "none" &&
        reconstructed.actionProvenance !== "none")
    ) {
      return "COMPLETE_REVIEW_REQUIRED";
    }
    return outputType === "THEMATIC" ? "THEMATIC" : "PARTIAL";
  };

  const bilingualRecord: BilingualSemanticRecord = {
    kaanda: input.kaanda,
    sarga: input.sarga,
    shloka: input.shloka,
    coordinate: input.coordinate,
    sourceSanskrit: input.sourceSanskrit,
    englishMeaning: finalEnText,
    englishOutputType: finalEnType,
    englishStatus: evalEn.status,
    englishConfidence: evalEn.confidence,
    englishCompleteTier: classifyCompleteTier(finalEnType, evalEn.status) as CompleteMeaningTier,
    teluguMeaning: finalTeText,
    teluguOutputType: finalTeType,
    teluguStatus: evalTe.status,
    teluguConfidence: evalTe.confidence,
    teluguCompleteTier: classifyCompleteTier(finalTeType, evalTe.status) as CompleteMeaningTier,
    uncertainWords,
    semanticEvidence,
    grammarEvidence,
    contextReferences: reconstructed.usedContextRefs,
    translationEngineVersion: "ultimate-v1",
    generationMethod: `ultimate_offline_bilingual_en:${finalEnType.toLowerCase()}_te:${finalTeType.toLowerCase()}`,
    supportingTokens,
    morphologyRef: `morph:${input.coordinate}`,
    semanticRef: `sem:${input.coordinate}`,
    clauseCoverageChecklist,
  };

  const teluguRecord: TeluguSemanticRecord = {
    kaanda: input.kaanda,
    sarga: input.sarga,
    shloka: input.shloka,
    sourceSanskrit: input.sourceSanskrit,
    teluguSemanticMeaning: finalTeText,
    outputType: finalTeType,
    status: evalTe.status,
    confidence: evalTe.confidence,
    uncertainWords,
    interpretationNotes: `EN:${finalEnType}; TE:${finalTeType}; knownRatio=${reconstructed.knownRatio.toFixed(2)}`,
    semanticEvidence,
    grammarEvidence,
    contextReferences: reconstructed.usedContextRefs,
    generationMethod: `offline_bilingual_${finalTeType.toLowerCase()}`,
    reviewRequired: evalTe.reviewRequired,
  };

  return { bilingualRecord, teluguRecord, nextContext };
}
