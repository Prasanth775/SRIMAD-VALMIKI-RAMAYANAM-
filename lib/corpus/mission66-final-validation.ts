import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { extractFullPropositions } from "./mission65-proposition-engine";
import { evaluateSemanticPrecision } from "./mission65-semantic-precision";
import { evaluateInformationDensity } from "./mission66-information-density";
import { auditTeluguSentences } from "./mission66-sentence-audit";

export interface ShlokaEvaluationRecord {
  coordinate: string;
  kanda: number;
  difficulty: "STANDARD" | "MULTI_PROPOSITION" | "NEGATION_OR_DIALOGUE" | "PREVIOUSLY_PENDING";
  matchType: string;
  valid: boolean;
  hallucinationFree: boolean;
  naturalTelugu: boolean;
  distinctMeaningRatio: number;
  wordCount: number;
  precisionCategory: string;
}

export interface Mission66ValidationSuiteResult {
  totalEvaluated: number;
  kandasCovered: number[];
  validCount: number;
  hallucinationFreeCount: number;
  naturalTeluguCount: number;
  averageDistinctMeaningRatio: number;
  difficultCasesCount: number;
  samples: ShlokaEvaluationRecord[];
}

export function runMission66FinalValidation(
  records: ShlokaInputRecord[],
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry,
  targetCount = 525
): Mission66ValidationSuiteResult {
  const samples: ShlokaEvaluationRecord[] = [];
  const used = new Set<string>();
  const perKandaTarget = Math.ceil(targetCount / 7);

  for (let k = 1; k <= 7; k++) {
    let kCount = 0;
    for (const r of records) {
      if (r.kanda !== k || used.has(r.coordinate) || r.matchType === "PENDING") continue;
      const te = (r.teluguExplanation || "").trim();
      if (!te) continue;

      const props = extractFullPropositions(r, graph, registry);
      const sentAudit = auditTeluguSentences(r, te, registry);
      const density = evaluateInformationDensity(te, sentAudit);
      const prec = evaluateSemanticPrecision(r, te, props, registry);

      let difficulty: ShlokaEvaluationRecord["difficulty"] = "STANDARD";
      if (props.hasNegation || graph.coordToDialogue.has(r.coordinate)) {
        difficulty = "NEGATION_OR_DIALOGUE";
      } else if (props.clauses.length >= 3 || props.actions.length >= 2) {
        difficulty = "MULTI_PROPOSITION";
      }

      const naturalTelugu = /[\u0C00-\u0C7F]/.test(te) && !/[a-zA-Z]{5,}/.test(te);

      samples.push({
        coordinate: r.coordinate,
        kanda: k,
        difficulty,
        matchType: r.matchType || "THEMATIC",
        valid: prec.verification.valid,
        hallucinationFree: prec.verification.hallucinatedCharacters.length === 0,
        naturalTelugu,
        distinctMeaningRatio: density.distinctMeaningRatio,
        wordCount: density.wordCount,
        precisionCategory: prec.precisionCategory,
      });

      used.add(r.coordinate);
      kCount++;
      if (kCount >= perKandaTarget) break;
    }
  }

  const totalEvaluated = samples.length;
  const validCount = samples.filter((s) => s.valid).length;
  const hallucinationFreeCount = samples.filter((s) => s.hallucinationFree).length;
  const naturalTeluguCount = samples.filter((s) => s.naturalTelugu).length;
  const difficultCasesCount = samples.filter((s) => s.difficulty !== "STANDARD").length;
  const avgRatio =
    totalEvaluated > 0
      ? Number(
          (
            samples.reduce((acc, s) => acc + s.distinctMeaningRatio, 0) / totalEvaluated
          ).toFixed(3)
        )
      : 0;

  return {
    totalEvaluated,
    kandasCovered: Array.from(new Set(samples.map((s) => s.kanda))).sort((a, b) => a - b),
    validCount,
    hallucinationFreeCount,
    naturalTeluguCount,
    averageDistinctMeaningRatio: avgRatio,
    difficultCasesCount,
    samples,
  };
}
