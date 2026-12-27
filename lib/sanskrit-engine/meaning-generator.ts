import type { LayeredShlokaMeaning } from "./meaning-reconstruction";
import type { PadachhedaResult } from "./padachheda";
import type { ShlokaTatparyaRecord } from "../tatparya/tatparya-store";

export type MeaningGenerationStatus =
  | "VERIFIED"
  | "NEEDS_REVIEW"
  | "GENERATED_DRAFT"
  | "UNAVAILABLE";

export interface GeneratedShlokaMeaningRecord {
  coordinate: string;
  kanda: number;
  sarga: number;
  shloka: number;
  originalSanskrit: string;
  literalMeaningEn: string;
  literalMeaningTe: string;
  contextualMeaningEn: string;
  contextualMeaningTe: string;
  completeMeaningEn: string;
  completeMeaningTe: string;
  tatparyaEn: string;
  tatparyaTe: string;
  statusEn: MeaningGenerationStatus;
  statusTe: MeaningGenerationStatus;
  confidence: number;
  evidenceSources: string[];
  unresolvedTokens: string[];
  ambiguousTokens: string[];
}

function cleanGloss(text: string | null | undefined): string {
  if (!text) return "";
  return text.split(",")[0].split(";")[0].trim();
}

function composeEnglishDraft(layered: LayeredShlokaMeaning): string {
  const rel = layered.relationships;
  const act = rel.mainActionCandidates[0];
  const agent = rel.agentCandidates[0];
  const obj = rel.objectCandidates[0];
  const loc = rel.locationCandidates[0];
  const time = rel.timeCandidates[0];
  const neg = layered.semanticRepresentation.negation.present;

  if (!act?.en || (!agent?.en && !obj?.en)) return "";

  const parts: string[] = [];
  if (time?.en) parts.push(`${cleanGloss(time.en)},`);
  if (agent?.en) parts.push(cleanGloss(agent.en));
  if (neg) parts.push("does not");
  parts.push(cleanGloss(act.en));
  if (obj?.en) parts.push(cleanGloss(obj.en));
  if (loc?.en) parts.push(`in ${cleanGloss(loc.en)}`);

  const sentence = parts.join(" ").replace(/\s+,/g, ",").trim();
  if (sentence.split(/\s+/).length < 3) return "";
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".";
}

function composeTeluguDraft(layered: LayeredShlokaMeaning): string {
  const rel = layered.relationships;
  const act = rel.mainActionCandidates[0];
  const agent = rel.agentCandidates[0];
  const obj = rel.objectCandidates[0];
  const loc = rel.locationCandidates[0];
  const time = rel.timeCandidates[0];
  const neg = layered.semanticRepresentation.negation.present;

  if (!act?.te || (!agent?.te && !obj?.te)) return "";

  // Natural Telugu SOV order: [Time] [Agent] [Location] [Object] [Negation/Action]
  const parts: string[] = [];
  if (time?.te) parts.push(cleanGloss(time.te));
  if (agent?.te) parts.push(cleanGloss(agent.te));
  if (loc?.te) parts.push(`${cleanGloss(loc.te)} నందు`);
  if (obj?.te) parts.push(cleanGloss(obj.te));
  if (neg) {
    parts.push(`${cleanGloss(act.te)} లేదు`);
  } else {
    parts.push(cleanGloss(act.te));
  }

  const sentence = parts.join(" ").trim();
  if (sentence.split(/\s+/).length < 3) return "";
  return sentence + ".";
}

export function generateShlokaMeaningOutputs(params: {
  kanda: number;
  sarga: number;
  shloka: number;
  originalSanskrit: string;
  padachheda: PadachhedaResult;
  layered: LayeredShlokaMeaning;
  existingEn: ShlokaTatparyaRecord;
  existingTe: ShlokaTatparyaRecord;
}): GeneratedShlokaMeaningRecord {
  const { kanda, sarga, shloka, originalSanskrit, padachheda, layered, existingEn, existingTe } = params;
  const coord = `${kanda}.${sarga}.${shloka}`;

  const enLiterals = layered.layers.literalWordMeanings
    .filter((w) => w.en)
    .map((w) => `${w.token} (${cleanGloss(w.en)})`);
  const teLiterals = layered.layers.literalWordMeanings
    .filter((w) => w.te)
    .map((w) => `${w.token} (${cleanGloss(w.te)})`);

  const literalMeaningEn = enLiterals.length > 0 ? enLiterals.join("; ") : "";
  const literalMeaningTe = teLiterals.length > 0 ? teLiterals.join("; ") : "";

  const ctx = layered.layers.contextualInterpretation;
  const contextualMeaningEn =
    ctx.sharedEntities.length > 0 || ctx.speaker
      ? `Sarga ${kanda}.${sarga} context: ${[
          ctx.speaker ? `speaker ${ctx.speaker}` : "",
          ctx.listener ? `listener ${ctx.listener}` : "",
          ctx.sharedEntities.length > 0 ? `entities ${ctx.sharedEntities.join(", ")}` : "",
        ]
          .filter(Boolean)
          .join("; ")}.`
      : "";

  const contextualMeaningTe =
    ctx.sharedEntities.length > 0 || ctx.speaker
      ? `సర్గ ${kanda}.${sarga} సందర్భం: ${[
          ctx.speaker ? `వక్త ${ctx.speaker}` : "",
          ctx.listener ? `శ్రోత ${ctx.listener}` : "",
          ctx.sharedEntities.length > 0 ? `పాత్రలు ${ctx.sharedEntities.join(", ")}` : "",
        ]
          .filter(Boolean)
          .join("; ")}.`
      : "";

  const totalTokens = Math.max(1, padachheda.tokenAnalyses.length);
  const knownTokens = padachheda.tokenAnalyses.filter((t) => t.knownInLexicon).length;
  const lexicalCoverage = knownTokens / totalTokens;

  const unresolvedTokens = padachheda.tokenAnalyses
    .filter((t) => !t.knownInLexicon)
    .map((t) => t.normalizedToken);
  const ambiguousTokens = padachheda.tokenAnalyses
    .filter((t) => t.morphCandidates.length > 1)
    .map((t) => t.normalizedToken);

  const evidenceSources = Array.from(
    new Set(
      padachheda.tokenAnalyses
        .map((t) => t.meaningSource)
        .filter((s): s is string => Boolean(s))
    )
  );

  // English output
  let completeMeaningEn = "";
  let tatparyaEn = "";
  let statusEn: MeaningGenerationStatus = "UNAVAILABLE";

  if (existingEn.status === "VERIFIED" && existingEn.tatparya) {
    completeMeaningEn = existingEn.tatparya;
    tatparyaEn = existingEn.tatparya;
    statusEn = "VERIFIED";
    evidenceSources.unshift(existingEn.source);
  } else if (existingEn.status === "NEEDS_REVIEW" && existingEn.tatparya) {
    completeMeaningEn = existingEn.tatparya;
    tatparyaEn = existingEn.tatparya;
    statusEn = "NEEDS_REVIEW";
    evidenceSources.unshift(existingEn.source);
  } else if (lexicalCoverage >= 0.5) {
    const draftEn = composeEnglishDraft(layered);
    if (draftEn) {
      completeMeaningEn = draftEn;
      tatparyaEn = contextualMeaningEn ? `${draftEn} (${contextualMeaningEn})` : draftEn;
      statusEn = "GENERATED_DRAFT";
    }
  }

  // Telugu output
  let completeMeaningTe = "";
  let tatparyaTe = "";
  let statusTe: MeaningGenerationStatus = "UNAVAILABLE";

  if (existingTe.status === "VERIFIED" && existingTe.tatparya) {
    completeMeaningTe = existingTe.tatparya;
    tatparyaTe = existingTe.tatparya;
    statusTe = "VERIFIED";
  } else if (existingTe.status === "NEEDS_REVIEW" && existingTe.tatparya) {
    completeMeaningTe = existingTe.tatparya;
    tatparyaTe = existingTe.tatparya;
    statusTe = "NEEDS_REVIEW";
  } else if (lexicalCoverage >= 0.5) {
    const draftTe = composeTeluguDraft(layered);
    if (draftTe) {
      completeMeaningTe = draftTe;
      tatparyaTe = contextualMeaningTe ? `${draftTe} (${contextualMeaningTe})` : draftTe;
      statusTe = "GENERATED_DRAFT";
    }
  }

  const confidence =
    statusEn === "VERIFIED" && statusTe === "VERIFIED"
      ? 0.98
      : statusEn === "NEEDS_REVIEW" || statusTe === "NEEDS_REVIEW"
        ? 0.8
        : statusEn === "GENERATED_DRAFT" || statusTe === "GENERATED_DRAFT"
          ? Number(Math.min(0.75, 0.45 + lexicalCoverage * 0.3).toFixed(2))
          : Number((lexicalCoverage * 0.4).toFixed(2));

  return {
    coordinate: coord,
    kanda,
    sarga,
    shloka,
    originalSanskrit,
    literalMeaningEn,
    literalMeaningTe,
    contextualMeaningEn,
    contextualMeaningTe,
    completeMeaningEn,
    completeMeaningTe,
    tatparyaEn,
    tatparyaTe,
    statusEn,
    statusTe,
    confidence,
    evidenceSources: Array.from(new Set(evidenceSources)),
    unresolvedTokens,
    ambiguousTokens,
  };
}
