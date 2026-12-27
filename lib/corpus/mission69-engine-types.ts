export interface EngineReport<T> {
  engineId: string;
  result: T;
  evidence: string[];
  confidence: number; // heuristic estimate 0..1
  ambiguities: string[];
  contradictions: string[];
  isIndependent: boolean;
}

export interface MultiDimensionalMetrics {
  propositionPreservation: number;
  characterAccuracy: number;
  storyContextAccuracy: number;
  dialogueAccuracy: number;
  teluguNaturalness: number;
  hallucinationCaught: boolean;
  accepted: boolean;
}
