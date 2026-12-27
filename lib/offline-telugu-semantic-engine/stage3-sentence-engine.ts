import { tokenizeSanskritShloka } from "./tokenizer";
import { analyzeTokensWithSandhiExpansion } from "./morphology-analyzer";
import { assignSyntacticRoles } from "./syntactic-roles";
import { reconstructAnvayaOrder } from "./anvaya-reconstructor";
import { detectNegation } from "./negation-detector";
import { resolveContextualSubject } from "./contextual-reasoner";
import type { SargaContextState } from "./types";

export interface Stage3ClauseNode {
  clauseType: "main" | "quoted_iti" | "participial" | "secondary_finite";
  verbToken: string | null;
  subjectToken: string | null;
  objectToken: string | null;
  tokens: string[];
}

export interface Stage3SentenceRepresentation {
  coordinate: string;
  mainClause: {
    subject: { token: string | null; idx: number; person?: string; number?: string; provenance: string };
    mainVerb: { token: string | null; idx: number; dhatu?: string; lakara?: string; person?: string; number?: string };
    object: { token: string | null; idx: number };
    instrument: { token: string | null; idx: number };
    recipient: { token: string | null; idx: number };
    ablative: { token: string | null; idx: number };
    location: { token: string | null; idx: number };
    time: { token: string | null; idx: number };
    vocatives: string[];
    genitives: string[];
    negated: boolean;
  };
  secondaryClauses: Stage3ClauseNode[];
  similes: Array<{ target: string; marker: string }>;
  conditionalOrRelative: { hasCondition: boolean; hasRelativeCorrelative: boolean };
  anvaya: {
    primary: string[];
    alternatives: string[][];
    uncertain: boolean;
  };
  subjectVerbAgreement: "matched" | "mismatched" | "indeterminate";
  confidence: number;
}

/**
 * Stage 3: Complete Sanskrit Sentence Understanding & Anvaya Representation (Sanskrit-only)
 */
export function buildStage3SentenceRepresentation(params: {
  coordinate: string;
  sourceSanskrit: string;
  sargaContext?: SargaContextState | null;
}): Stage3SentenceRepresentation {
  const { coordinate, sourceSanskrit, sargaContext = null } = params;
  const raw = tokenizeSanskritShloka(sourceSanskrit);
  const tokens = analyzeTokensWithSandhiExpansion(raw);
  const roles = assignSyntacticRoles(tokens);
  const { negated } = detectNegation(tokens);
  const ctxRes = resolveContextualSubject({ tokens, roles, sargaContext });

  const idxOf = (tok: (typeof tokens)[number] | null | undefined) => (tok ? tokens.indexOf(tok) : -1);

  const subjTok = roles.agent || roles.subject;
  const verbTok = roles.mainVerb;

  // Subject-verb agreement check (person & number)
  let subjectVerbAgreement: Stage3SentenceRepresentation["subjectVerbAgreement"] = "indeterminate";
  if (subjTok && verbTok) {
    const sNum = subjTok.bestMorph?.number;
    const vNum = verbTok.bestMorph?.number;
    const vPer = verbTok.bestMorph?.person;
    if (vPer === "1st" && subjTok.normalized !== "अहम्" && subjTok.normalized !== "वयम्") {
      subjectVerbAgreement = "indeterminate";
    } else if (sNum && vNum) {
      subjectVerbAgreement = sNum === vNum ? "matched" : "mismatched";
    } else if (verbTok.bestMorph?.pos === "verb") {
      subjectVerbAgreement = "matched";
    }
  }

  // Secondary clauses: quoted speech (इति), participial, secondary finite
  const secondaryClauses: Stage3ClauseNode[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === verbTok) continue;
    if (tokens[i + 1]?.normalized === "इति" && (t.bestMorph?.pos === "verb" || t.bestMorph?.pos === "participle")) {
      secondaryClauses.push({
        clauseType: "quoted_iti",
        verbToken: t.normalized,
        subjectToken: null,
        objectToken: null,
        tokens: [t.normalized, "इति"],
      });
    } else if (t.bestMorph?.pos === "participle") {
      secondaryClauses.push({
        clauseType: "participial",
        verbToken: t.normalized,
        subjectToken: subjTok?.normalized || null,
        objectToken: roles.participleObject?.normalized || null,
        tokens: [t.normalized],
      });
    } else if ((roles.secondaryVerbs || []).includes(t)) {
      secondaryClauses.push({
        clauseType: "secondary_finite",
        verbToken: t.normalized,
        subjectToken: subjTok?.normalized || null,
        objectToken: null,
        tokens: [t.normalized],
      });
    }
  }

  const similes: Array<{ target: string; marker: string }> = [];
  for (let i = 1; i < tokens.length; i++) {
    if (tokens[i].normalized === "इव" || tokens[i].normalized === "यथा") {
      similes.push({ target: tokens[i - 1].normalized, marker: tokens[i].normalized });
    }
  }

  const primaryAnvaya = reconstructAnvayaOrder(roles, tokens);
  const alternativeAnvayas: string[][] = [];
  if (roles.nominativeCount > 1 || (roles.secondaryVerbs && roles.secondaryVerbs.length > 0)) {
    // Alternate Anvaya: place object before subject (karma-first topicalization)
    const alt = [...primaryAnvaya];
    if (roles.object && subjTok) {
      const oIdx = alt.indexOf(roles.object.normalized);
      const sIdx = alt.indexOf(subjTok.normalized);
      if (oIdx > sIdx && sIdx >= 0) {
        [alt[sIdx], alt[oIdx]] = [alt[oIdx], alt[sIdx]];
        alternativeAnvayas.push(alt);
      }
    }
  }

  const knownCount = tokens.filter((t) => t.isKnown).length;
  const confidence = tokens.length > 0 ? Number((knownCount / tokens.length).toFixed(2)) : 0;

  return {
    coordinate,
    mainClause: {
      subject: {
        token: subjTok?.normalized || null,
        idx: idxOf(subjTok),
        person: subjTok?.isPronoun ? undefined : "3rd",
        number: subjTok?.bestMorph?.number,
        provenance: ctxRes.inferenceType,
      },
      mainVerb: {
        token: verbTok?.normalized || null,
        idx: idxOf(verbTok),
        dhatu: verbTok?.bestMorph?.dhatu,
        lakara: verbTok?.bestMorph?.lakara,
        person: verbTok?.bestMorph?.person,
        number: verbTok?.bestMorph?.number,
      },
      object: { token: roles.object?.normalized || null, idx: idxOf(roles.object) },
      instrument: { token: roles.instrument?.normalized || null, idx: idxOf(roles.instrument) },
      recipient: { token: roles.recipient?.normalized || null, idx: idxOf(roles.recipient) },
      ablative: { token: roles.ablative?.normalized || null, idx: idxOf(roles.ablative) },
      location: { token: roles.location?.normalized || null, idx: idxOf(roles.location) },
      time: { token: roles.time?.normalized || null, idx: idxOf(roles.time) },
      vocatives: (roles.vocatives || []).map((v) => v.normalized),
      genitives: (roles.genitives || []).map((g) => g.normalized),
      negated,
    },
    secondaryClauses,
    similes,
    conditionalOrRelative: {
      hasCondition: tokens.some((t) => t.normalized === "यदि" || t.normalized === "चेत्"),
      hasRelativeCorrelative: tokens.some((t) => t.normalized === "यः" || t.normalized === "यद्"),
    },
    anvaya: {
      primary: primaryAnvaya,
      alternatives: alternativeAnvayas,
      uncertain: alternativeAnvayas.length > 0 || !subjTok || !verbTok,
    },
    subjectVerbAgreement,
    confidence,
  };
}
