import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { extractFullPropositions } from "./mission65-proposition-engine";
import { evaluateSemanticPrecision } from "./mission65-semantic-precision";
import { auditTeluguSentences } from "./mission66-sentence-audit";

export interface Mission67Sample750Item {
  coordinate: string;
  kanda: number;
  category: string;
  matchType: string;
  valid: boolean;
  hallucinationFree: boolean;
  naturalTelugu: boolean;
  storyConnected: boolean;
  wordCount: number;
}

export interface Mission67Validation750Result {
  totalTested: number;
  kandasCovered: number[];
  validCount: number;
  hallucinationFreeCount: number;
  naturalTeluguCount: number;
  storyConnectedCount: number;
  samples: Mission67Sample750Item[];
}

export function runMission67Validation750(
  records: ShlokaInputRecord[],
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry,
  targetCount = 770
): Mission67Validation750Result {
  const samples: Mission67Sample750Item[] = [];
  const used = new Set<string>();
  const perKanda = Math.ceil(targetCount / 7);

  for (let k = 1; k <= 7; k++) {
    let count = 0;
    for (const r of records) {
      if (r.kanda !== k || used.has(r.coordinate) || r.matchType === "PENDING") continue;
      const te = (r.teluguExplanation || "").trim();
      if (!te) continue;

      const props = extractFullPropositions(r, graph, registry);
      const prec = evaluateSemanticPrecision(r, te, props, registry);
      const sentAudit = auditTeluguSentences(r, te, registry);

      let category = "narrative";
      if (graph.coordToDialogue.has(r.coordinate)) category = "dialogue";
      else if (props.hasNegation) category = "negation";
      else if (props.actions.length >= 2) category = "multi_action";
      else if (props.descriptions.length > 0) category = "descriptive";
      else if (/\b(?:dharma|truth|duty|destiny|virtue)\b/i.test(r.englishExplanation || "")) {
        category = "philosophical";
      }

      samples.push({
        coordinate: r.coordinate,
        kanda: k,
        category,
        matchType: r.matchType || "THEMATIC",
        valid: prec.verification.valid,
        hallucinationFree: prec.verification.hallucinatedCharacters.length === 0,
        naturalTelugu: /[\u0C00-\u0C7F]/.test(te) && !/[a-zA-Z]{5,}/.test(te),
        storyConnected: sentAudit.storyCount > 0 || sentAudit.dialogueCount > 0,
        wordCount: countTeluguWords(te),
      });

      used.add(r.coordinate);
      count++;
      if (count >= perKanda) break;
    }
  }

  return {
    totalTested: samples.length,
    kandasCovered: Array.from(new Set(samples.map((s) => s.kanda))).sort((a, b) => a - b),
    validCount: samples.filter((s) => s.valid).length,
    hallucinationFreeCount: samples.filter((s) => s.hallucinationFree).length,
    naturalTeluguCount: samples.filter((s) => s.naturalTelugu).length,
    storyConnectedCount: samples.filter((s) => s.storyConnected).length,
    samples,
  };
}
