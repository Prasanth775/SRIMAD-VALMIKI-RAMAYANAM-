import fs from "node:fs";
import path from "node:path";
import {
  extractSanskritLearningRecord,
  type SargaSplit,
  type Stage1TokenRecord,
} from "./stage1-sanskrit-mastery";
import {
  analyzeShlokaWithSargaContext,
  type Stage4ContextualParse,
  type Stage4SargaContext,
} from "./stage4-contextual-engine";

export interface UnifiedTokenEvidence extends Stage1TokenRecord {
  modelPredictedPos?: string | null;
  modelConfidence?: number;
}

export interface UnifiedSanskritShlokaUnderstanding {
  coordinate: string;
  kaanda: number;
  sarga: number;
  shloka: number;
  sourceSanskrit: string;
  tokens: UnifiedTokenEvidence[];
  mainSentence: Stage4ContextualParse["stage3"]["mainClause"] & {
    subjectVerbAgreement: Stage4ContextualParse["stage3"]["subjectVerbAgreement"];
  };
  secondaryClauses: Stage4ContextualParse["stage3"]["secondaryClauses"];
  similes: Stage4ContextualParse["stage3"]["similes"];
  sargaContext: {
    speakerDetected: string | null;
    listenerDetected: string | null;
    dialogueBoundary: Stage4ContextualParse["dialogueBoundary"];
    pronounResolutions: Stage4ContextualParse["pronounResolutions"];
    crossShlokaContinuity: Stage4ContextualParse["crossShlokaContinuity"];
  };
  anvaya: Stage4ContextualParse["stage3"]["anvaya"];
  alternativeParses: Stage4ContextualParse["alternativeParses"];
  unresolvedQuestions: string[];
  evidenceSummary: {
    totalTokens: number;
    ruleAttestedCount: number;
    modelPredictedCount: number;
    unresolvedCount: number;
    verifiedRuleRatio: number;
    overallConfidence: number;
  };
}

interface Stage2SuffixModel {
  suffixTopCandidates?: Record<string, Array<{ tag: string; prob: number; support: number }>>;
}

let cachedStage2Model: Stage2SuffixModel | null | undefined = undefined;

function loadStage2Model(): Stage2SuffixModel | null {
  if (cachedStage2Model !== undefined) return cachedStage2Model;
  try {
    const p = path.join(process.cwd(), "data", "sanskrit-model-stage2", "stage2_sanskrit_understanding_model.json");
    if (!fs.existsSync(p)) {
      cachedStage2Model = null;
      return null;
    }
    cachedStage2Model = JSON.parse(fs.readFileSync(p, "utf-8")) as Stage2SuffixModel;
    return cachedStage2Model;
  } catch {
    cachedStage2Model = null;
    return null;
  }
}

/**
 * Stage 5: Unified, Evidence-Based Sanskrit Understanding Engine (Sanskrit-only)
 * Integrates Stage 1-4 modules while clearly separating rule-attested facts from model predictions.
 */
export function understandSanskritShlokaUnified(params: {
  kaanda: number;
  sarga: number;
  shloka: number;
  coordinate: string;
  sourceSanskrit: string;
  split?: SargaSplit;
  prevContext: Stage4SargaContext;
}): {
  understanding: UnifiedSanskritShlokaUnderstanding;
  nextContext: Stage4SargaContext;
} {
  const { kaanda, sarga, shloka, coordinate, sourceSanskrit, split = "test", prevContext } = params;

  const s1 = extractSanskritLearningRecord({
    kaanda,
    sarga,
    shloka,
    coordinate,
    sourceSanskrit,
    split,
  });

  const { result: s4, nextContext } = analyzeShlokaWithSargaContext({
    kaanda,
    sarga,
    coordinate,
    sourceSanskrit,
    prevContext,
  });

  const s2Model = loadStage2Model();
  let ruleAttestedCount = 0;
  let modelPredictedCount = 0;
  let unresolvedCount = 0;
  const unresolvedQuestions: string[] = [];

  const tokens: UnifiedTokenEvidence[] = s1.tokens.map((t) => {
    let modelPredictedPos: string | null = null;
    let modelConfidence: number | undefined = undefined;

    if (t.provenance === "rule_attested") {
      ruleAttestedCount++;
    } else {
      const cands =
        s2Model?.suffixTopCandidates &&
        ((t.normalized.length >= 6 && s2Model.suffixTopCandidates[t.normalized.slice(-5)]) ||
          (t.normalized.length >= 5 && s2Model.suffixTopCandidates[t.normalized.slice(-4)]) ||
          (t.normalized.length >= 4 && s2Model.suffixTopCandidates[t.normalized.slice(-3)]) ||
          s2Model.suffixTopCandidates[t.normalized.slice(-2)]);
      if (cands && cands.length > 0 && cands[0].prob >= 0.75) {
        modelPredictedPos = cands[0].tag.split("|")[0] || null;
        modelConfidence = cands[0].prob;
        modelPredictedCount++;
      } else {
        unresolvedCount++;
        unresolvedQuestions.push(`Unresolved token: ${t.normalized}`);
      }
    }

    return {
      ...t,
      modelPredictedPos,
      modelConfidence,
    };
  });

  if (!s4.stage3.mainClause.subject.token) unresolvedQuestions.push("Explicit grammatical subject not identified");
  if (!s4.stage3.mainClause.mainVerb.token) unresolvedQuestions.push("Main finite verb absent or unresolved");
  for (const pr of s4.pronounResolutions) {
    if (pr.status !== "resolved_unambiguous") {
      unresolvedQuestions.push(`Pronoun "${pr.pronoun}" ${pr.status}`);
    }
  }

  const totalTokens = tokens.length;
  const verifiedRuleRatio = totalTokens > 0 ? Number((ruleAttestedCount / totalTokens).toFixed(2)) : 0;

  return {
    understanding: {
      coordinate,
      kaanda,
      sarga,
      shloka,
      sourceSanskrit,
      tokens,
      mainSentence: {
        ...s4.stage3.mainClause,
        subjectVerbAgreement: s4.stage3.subjectVerbAgreement,
      },
      secondaryClauses: s4.stage3.secondaryClauses,
      similes: s4.stage3.similes,
      sargaContext: {
        speakerDetected: s4.speakerDetected,
        listenerDetected: s4.listenerDetected,
        dialogueBoundary: s4.dialogueBoundary,
        pronounResolutions: s4.pronounResolutions,
        crossShlokaContinuity: s4.crossShlokaContinuity,
      },
      anvaya: s4.stage3.anvaya,
      alternativeParses: s4.alternativeParses,
      unresolvedQuestions,
      evidenceSummary: {
        totalTokens,
        ruleAttestedCount,
        modelPredictedCount,
        unresolvedCount,
        verifiedRuleRatio,
        overallConfidence: s4.stage3.confidence,
      },
    },
    nextContext,
  };
}
