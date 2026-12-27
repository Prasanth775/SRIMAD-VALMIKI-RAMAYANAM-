import type { TokenUnderstanding } from "./morphology-candidates";
import type { PadachhedaResult } from "./padachheda";
import type { AnvayaStructure } from "./anvaya-engine";
import type { ShlokaIntermediateRepresentation } from "./context-engine";
import {
  buildShlokaMeaningRepresentation,
  resolveEpithetOrName,
  type ShlokaMeaningRepresentation,
} from "./semantic-representation";

export interface RoleCandidate {
  token: string;
  en: string | null;
  te: string | null;
  confidence: number;
}

export interface ShlokaRelationships {
  mainActionCandidates: Array<RoleCandidate & { root?: string; lakara?: string }>;
  agentCandidates: RoleCandidate[];
  objectCandidates: RoleCandidate[];
  recipientCandidates: RoleCandidate[];
  locationCandidates: RoleCandidate[];
  timeCandidates: RoleCandidate[];
  causeAndResultCandidates: RoleCandidate[];
  speechEvent: {
    isSpeech: boolean;
    speechVerb: string | null;
    speaker: string | null;
    listener: string | null;
  };
  agreementMatch: boolean;
}

export interface LayeredShlokaMeaning {
  coordinate: string;
  relationships: ShlokaRelationships;
  semanticRepresentation: ShlokaMeaningRepresentation;
  layers: {
    literalWordMeanings: Array<{ token: string; en: string | null; te: string | null }>;
    grammaticalInterpretation: {
      clauseCount: number;
      anvayaOrder: string[];
      anvayaStatus: AnvayaStructure["status"];
      agreementMatch: boolean;
      negationPresent: boolean;
    };
    contextualInterpretation: {
      prevCoordinate: string | null;
      nextCoordinate: string | null;
      sharedEntities: string[];
      speaker: string | null;
      listener: string | null;
    };
    completeShlokaMeaning: string | null;
    tatparya: string | null;
    practicalLifeLesson: null;
  };
}

const TEMPORAL_TOKENS = new Set(["ततः", "अथ", "तदा", "यदा", "चिरम्", "पुरा", "अद्य", "सदा"]);
const LOCATIVE_TOKENS = new Set(["तत्र", "अत्र", "यत्र", "सर्वत्र", "इह", "क्व"]);
const CAUSAL_TOKENS = new Set(["हि", "यतः", "तस्मात्", "अतः", "एवम्", "यदि"]);
const SPEECH_VERBS = new Set(["उवाच", "अब्रवीत्", "प्रोवाच", "आह", "ऊचुः", "अभ्यभाषत", "प्राह"]);

function toRoleCandidate(tok: TokenUnderstanding, conf = 0.7): RoleCandidate {
  const ep = resolveEpithetOrName(tok.normalizedToken);
  return {
    token: tok.normalizedToken,
    en: tok.englishMeaning || ep?.en || null,
    te: tok.teluguMeaning || ep?.te || null,
    confidence: tok.morphCandidates[0]?.confidence ?? conf,
  };
}

export function extractShlokaRelationships(
  padachheda: PadachhedaResult,
  anvaya: AnvayaStructure
): ShlokaRelationships {
  const mainActionCandidates: ShlokaRelationships["mainActionCandidates"] = [];
  const agentCandidates: RoleCandidate[] = [];
  const objectCandidates: RoleCandidate[] = [];
  const recipientCandidates: RoleCandidate[] = [];
  const locationCandidates: RoleCandidate[] = [];
  const timeCandidates: RoleCandidate[] = [];
  const causeAndResultCandidates: RoleCandidate[] = [];

  let speechVerb: string | null = null;
  const subjSet = new Set(anvaya.subjects);
  const objSet = new Set(anvaya.objects);
  const verbSet = new Set(anvaya.verbs);

  for (const tok of padachheda.tokenAnalyses) {
    const norm = tok.normalizedToken;
    const top = tok.morphCandidates[0];

    if (SPEECH_VERBS.has(norm)) speechVerb = norm;

    if (verbSet.has(norm)) {
      mainActionCandidates.push({
        ...toRoleCandidate(tok),
        root: top?.root,
        lakara: top?.lakara,
      });
    } else if (subjSet.has(norm)) {
      agentCandidates.push(toRoleCandidate(tok));
    } else if (objSet.has(norm)) {
      objectCandidates.push(toRoleCandidate(tok));
    }

    if (top?.karaka === "sampradana") {
      recipientCandidates.push(toRoleCandidate(tok));
    }
    if (top?.karaka === "adhikarana" || LOCATIVE_TOKENS.has(norm)) {
      locationCandidates.push(toRoleCandidate(tok));
    }
    if (TEMPORAL_TOKENS.has(norm)) {
      timeCandidates.push(toRoleCandidate(tok));
    }
    if (top?.karaka === "apadana" || top?.karaka === "karana" || CAUSAL_TOKENS.has(norm)) {
      causeAndResultCandidates.push(toRoleCandidate(tok));
    }
  }

  // Agreement check: agent number vs verb number when both are specified
  let agreementMatch = false;
  if (agentCandidates.length > 0 && mainActionCandidates.length > 0) {
    const aTok = padachheda.tokenAnalyses.find((t) => t.normalizedToken === agentCandidates[0].token);
    const vTok = padachheda.tokenAnalyses.find((t) => t.normalizedToken === mainActionCandidates[0].token);
    const aNum = aTok?.morphCandidates[0]?.number;
    const vNum = vTok?.morphCandidates[0]?.number;
    agreementMatch =
      !aNum || !vNum || aNum === "unspecified" || vNum === "unspecified" || aNum === vNum;
  }

  return {
    mainActionCandidates,
    agentCandidates,
    objectCandidates,
    recipientCandidates,
    locationCandidates,
    timeCandidates,
    causeAndResultCandidates,
    speechEvent: {
      isSpeech: Boolean(speechVerb),
      speechVerb,
      speaker: speechVerb && agentCandidates[0] ? agentCandidates[0].token : null,
      listener:
        speechVerb && (recipientCandidates[0]?.token || objectCandidates[0]?.token)
          ? recipientCandidates[0]?.token || objectCandidates[0]?.token
          : null,
    },
    agreementMatch,
  };
}

export function reconstructLayeredMeaning(params: {
  imr: ShlokaIntermediateRepresentation;
  padachheda: PadachhedaResult;
  anvaya: AnvayaStructure;
  verifiedMeaning?: string | null;
  verifiedTatparya?: string | null;
}): LayeredShlokaMeaning {
  const { imr, padachheda, anvaya, verifiedMeaning = null, verifiedTatparya = null } = params;
  const semanticRepresentation = buildShlokaMeaningRepresentation(imr, padachheda, anvaya);
  const relationships = extractShlokaRelationships(padachheda, anvaya);

  const literalWordMeanings = padachheda.tokenAnalyses
    .filter((t) => t.knownInLexicon || resolveEpithetOrName(t.normalizedToken))
    .map((t) => {
      const ep = resolveEpithetOrName(t.normalizedToken);
      return {
        token: t.normalizedToken,
        en: t.englishMeaning || ep?.en || null,
        te: t.teluguMeaning || ep?.te || null,
      };
    });

  return {
    coordinate: imr.coordinate,
    relationships,
    semanticRepresentation,
    layers: {
      literalWordMeanings,
      grammaticalInterpretation: {
        clauseCount: anvaya.clauseCount,
        anvayaOrder: anvaya.orderedSurfaceTokens,
        anvayaStatus: anvaya.status,
        agreementMatch: relationships.agreementMatch,
        negationPresent: anvaya.negations.length > 0,
      },
      contextualInterpretation: {
        prevCoordinate: imr.prevCoordinate,
        nextCoordinate: imr.nextCoordinate,
        sharedEntities: imr.sharedContextEntities,
        speaker: relationships.speechEvent.speaker,
        listener: relationships.speechEvent.listener,
      },
      completeShlokaMeaning: verifiedMeaning,
      tatparya: verifiedTatparya,
      practicalLifeLesson: null,
    },
  };
}
