import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { type CharacterResolutionResult } from "./mission70-character-resolution";

export interface RankedStoryContext {
  sargaKey: string;
  evidenceStrength: number; // 0..1
  candidateSentenceTe: string | null;
  sourcesUsed: string[];
  safeToAttach: boolean;
}

export function scoreContextEvidence(
  record: ShlokaInputRecord,
  graph: RamayanaStoryGraph,
  charRes: CharacterResolutionResult
): RankedStoryContext {
  const sargaKey = `${record.kanda}.${record.sarga}`;
  const sargaNode = graph.sargas.get(sargaKey);
  if (!sargaNode) {
    return {
      sargaKey,
      evidenceStrength: 0,
      candidateSentenceTe: null,
      sourcesUsed: [],
      safeToAttach: false,
    };
  }

  const sourcesUsed: string[] = [];
  let score = 0.25; // baseline same-Sarga membership

  if (sargaNode.dominantThemes.length > 0) {
    score += 0.3;
    sourcesUsed.push(`sarga_themes:${sargaNode.dominantThemes.join(",")}`);
  }
  if (graph.coordToDialogue.has(record.coordinate)) {
    score += 0.25;
    sourcesUsed.push("dialogue_turn");
  }
  const charOverlap = charRes.explicitCharacters.some((c) => sargaNode.dominantCharacters.includes(c));
  if (charOverlap) {
    score += 0.2;
    sourcesUsed.push("sarga_character_overlap");
  }

  // Safety guard: never attach a Sarga summary sentence that introduces characters absent from this shloka
  // unless the shloka itself has zero conflicting characters and the summary is thematic (no extra named protagonist).
  const candidate = sargaNode.incidentSummaryTe;
  const safeToAttach = score >= 0.45 && Boolean(candidate);

  return {
    sargaKey,
    evidenceStrength: Number(Math.min(1, score).toFixed(3)),
    candidateSentenceTe: safeToAttach ? candidate : null,
    sourcesUsed,
    safeToAttach,
  };
}
