export type SclModuleName =
  | "morph_bin"
  | "sandhi"
  | "compounds"
  | "amarakosha"
  | "dhaatupaatha"
  | "ashtadhyayi_simulator"
  | "skt_gen"
  | "MT"
  | "mod_tel";

export type SclAvailabilityStatus =
  | "AVAILABLE_LOCAL"
  | "BLOCKED_NOT_BUILT"
  | "BLOCKED_MISSING_RUNTIME"
  | "UNAVAILABLE";

export interface SclProvenanceRecord {
  module: SclModuleName;
  executablePath: string | null;
  availability: SclAvailabilityStatus;
  blockerReason: string | null;
  license: "GPL-2.0";
  isolatedExecutionOnly: true;
  timestamp: string;
}

export interface SclCandidateAnalysis {
  surfaceForm: string;
  lemma: string | null;
  dhatu: string | null;
  pos: string | null;
  gender: string | null;
  number: string | null;
  vibhakti: number | null;
  person: string | null;
  lakara: string | null;
  sandhiParts: string[];
  compoundComponents: string[];
  glossEn: string | null;
  glossTe: string | null;
  confidence: number;
  ambiguousAlternativesCount: number;
  provenance: SclProvenanceRecord;
}

export interface SclAdapterResponse<T> {
  sourceSanskrit: string;
  available: boolean;
  status: SclAvailabilityStatus;
  blockerReason: string | null;
  candidates: T[];
  provenance: SclProvenanceRecord;
}
