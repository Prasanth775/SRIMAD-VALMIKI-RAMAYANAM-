import type { PadachhedaResult } from "./padachheda";
import type { AnvayaStructure } from "./anvaya-engine";

export type TatparyaReadiness =
  | "READY_FOR_GENERATION"
  | "NEEDS_REVIEW"
  | "INSUFFICIENT_EVIDENCE";

export interface ShlokaIntermediateRepresentation {
  coordinate: string;
  kanda: number;
  sarga: number;
  shloka: number;
  prevCoordinate: string | null;
  nextCoordinate: string | null;
  entitiesDetected: string[];
  sharedContextEntities: string[];
  lexicalCoverage: number;
  morphologyCoverage: number;
  padachhedaStatus: PadachhedaResult["status"];
  anvayaStatus: AnvayaStructure["status"];
  readiness: TatparyaReadiness;
}

const RAMAYANA_ENTITY_STEMS: Array<{ stem: string; label: string }> = [
  { stem: "राम", label: "Rama" },
  { stem: "सीत", label: "Sita" },
  { stem: "लक्ष्मण", label: "Lakshmana" },
  { stem: "हनूम", label: "Hanuman" },
  { stem: "हनुम", label: "Hanuman" },
  { stem: "रावण", label: "Ravana" },
  { stem: "सुग्रीव", label: "Sugriva" },
  { stem: "भरत", label: "Bharata" },
  { stem: "दशरथ", label: "Dasharatha" },
  { stem: "विभीषण", label: "Vibhishana" },
  { stem: "वसिष्ठ", label: "Vasishtha" },
  { stem: "विश्वामित्र", label: "Vishwamitra" },
  { stem: "वाल्मीकि", label: "Valmiki" },
  { stem: "नारद", label: "Narada" },
  { stem: "अयोध", label: "Ayodhya" },
  { stem: "लङ्क", label: "Lanka" },
  { stem: "लंक", label: "Lanka" },
];

export function extractEntitiesFromText(text: string): string[] {
  const found = new Set<string>();
  const norm = (text || "").normalize("NFC");
  for (const e of RAMAYANA_ENTITY_STEMS) {
    if (norm.includes(e.stem)) found.add(e.label);
  }
  return Array.from(found);
}

export function buildShlokaIMR(params: {
  kanda: number;
  sarga: number;
  shloka: number;
  coordinate: string;
  prevCoordinate: string | null;
  prevText?: string;
  nextCoordinate: string | null;
  nextText?: string;
  padachheda: PadachhedaResult;
  anvaya: AnvayaStructure;
  hasVerifiedTatparya?: boolean;
}): ShlokaIntermediateRepresentation {
  const {
    kanda,
    sarga,
    shloka,
    coordinate,
    prevCoordinate,
    prevText,
    nextCoordinate,
    nextText,
    padachheda,
    anvaya,
    hasVerifiedTatparya = false,
  } = params;

  const currentEntities = extractEntitiesFromText(padachheda.originalSanskrit);
  const neighborEntities = new Set<string>([
    ...extractEntitiesFromText(prevText || ""),
    ...extractEntitiesFromText(nextText || ""),
  ]);
  const sharedContextEntities = currentEntities.filter((e) => neighborEntities.has(e));

  const total = Math.max(1, padachheda.tokenAnalyses.length);
  const knownCount = padachheda.tokenAnalyses.filter((t) => t.knownInLexicon).length;
  const morphCount = padachheda.tokenAnalyses.filter(
    (t) => t.knownInLexicon || t.morphCandidates.length > 0
  ).length;

  const lexicalCoverage = Number((knownCount / total).toFixed(4));
  const morphologyCoverage = Number((morphCount / total).toFixed(4));

  let readiness: TatparyaReadiness = "INSUFFICIENT_EVIDENCE";
  if (
    hasVerifiedTatparya ||
    (lexicalCoverage >= 0.65 && anvaya.verbs.length > 0 && anvaya.subjects.length > 0)
  ) {
    readiness = "READY_FOR_GENERATION";
  } else if (lexicalCoverage >= 0.35 || (morphologyCoverage >= 0.6 && sharedContextEntities.length > 0)) {
    readiness = "NEEDS_REVIEW";
  }

  return {
    coordinate,
    kanda,
    sarga,
    shloka,
    prevCoordinate,
    nextCoordinate,
    entitiesDetected: currentEntities,
    sharedContextEntities,
    lexicalCoverage,
    morphologyCoverage,
    padachhedaStatus: padachheda.status,
    anvayaStatus: anvaya.status,
    readiness,
  };
}
