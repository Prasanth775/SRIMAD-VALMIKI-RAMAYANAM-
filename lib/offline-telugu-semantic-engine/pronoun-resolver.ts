import type { AnalyzedToken, SargaContextState } from "./types";

/**
 * Module 11: Pronoun & Reference Resolution
 */
export function resolvePronounsWithContext(
  tokens: AnalyzedToken[],
  context: SargaContextState | null
): Array<{ token: string; resolvedToTe: string }> {
  const resolved: Array<{ token: string; resolvedToTe: string }> = [];
  if (!context) return resolved;

  for (const tok of tokens) {
    if (!tok.isPronoun) continue;
    const norm = tok.normalized;
    if ((norm === "सः" || norm === "तम्" || norm === "तस्य" || norm === "तेन") && context.activeActor) {
      resolved.push({ token: norm, resolvedToTe: context.activeActor.te });
    } else if (norm === "अहम्" && context.activeSpeaker) {
      resolved.push({ token: norm, resolvedToTe: context.activeSpeaker.te });
    } else if (norm === "त्वम्" && context.activeListener) {
      resolved.push({ token: norm, resolvedToTe: context.activeListener.te });
    }
  }
  return resolved;
}
