import { createBlockedSclResponse } from "./scl-runtime-probe";
import type { SclAdapterResponse, SclCandidateAnalysis } from "./scl-provenance";

export function analyzeMorphologyWithScl(token: string, sclRoot?: string): SclAdapterResponse<SclCandidateAnalysis> {
  return createBlockedSclResponse(token, "morph_bin", sclRoot);
}

export function splitSandhiWithScl(token: string, sclRoot?: string): SclAdapterResponse<SclCandidateAnalysis> {
  return createBlockedSclResponse(token, "sandhi", sclRoot);
}

export function analyzeCompoundWithScl(token: string, sclRoot?: string): SclAdapterResponse<SclCandidateAnalysis> {
  return createBlockedSclResponse(token, "compounds", sclRoot);
}

export function lookupDhatuWithScl(token: string, sclRoot?: string): SclAdapterResponse<SclCandidateAnalysis> {
  return createBlockedSclResponse(token, "dhaatupaatha", sclRoot);
}

export function lookupLexiconWithScl(token: string, sclRoot?: string): SclAdapterResponse<SclCandidateAnalysis> {
  return createBlockedSclResponse(token, "amarakosha", sclRoot);
}

export * from "./scl-provenance";
export * from "./scl-output-normalizer";
export * from "./scl-runtime-probe";
