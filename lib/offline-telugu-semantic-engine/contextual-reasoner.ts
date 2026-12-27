import type { AnalyzedToken, SargaContextState, SyntacticRoleAssignment } from "./types";

export interface ContextualResolutionResult {
  inferenceType: "direct_textual_evidence" | "contextual_inference" | "unresolved_ambiguity";
  resolvedSubjectTe: string | null;
  resolvedSubjectEn: string | null;
  contextCoordinate: string | null;
  note: string;
}

const THIRD_PERSON_PRONOUNS = new Set(["सः", "सो", "ते", "एषः", "अयम्", "सा", "ताः"]);

/**
 * Phase 3: Contextual Semantic Intelligence
 * Analyzes the current shloka independently first, and uses adjacent Sarga context
 * ONLY to disambiguate explicit pronouns or omitted subjects when a finite verb is present,
 * preserving uncertainty when ambiguity remains.
 */
export function resolveContextualSubject(params: {
  tokens: AnalyzedToken[];
  roles: SyntacticRoleAssignment;
  sargaContext: SargaContextState | null;
}): ContextualResolutionResult {
  const { tokens, roles, sargaContext } = params;

  const explicitActor = roles.agent || roles.subject;
  if (explicitActor && !explicitActor.isPronoun && explicitActor.isKnown) {
    return {
      inferenceType: "direct_textual_evidence",
      resolvedSubjectTe: explicitActor.teMeaning || null,
      resolvedSubjectEn: explicitActor.enMeaning || null,
      contextCoordinate: null,
      note: "Subject directly attested in current shloka.",
    };
  }

  const hasPronoun = tokens.some((t) => THIRD_PERSON_PRONOUNS.has(t.normalized));
  const hasFiniteVerb = Boolean(roles.mainVerb);
  if (
    hasPronoun &&
    hasFiniteVerb &&
    !roles.hasUnresolvedNominative &&
    sargaContext?.activeActor?.te
  ) {
    return {
      inferenceType: "contextual_inference",
      resolvedSubjectTe: sargaContext.activeActor.te,
      resolvedSubjectEn: null,
      contextCoordinate: sargaContext.lastCoordinate,
      note: `Pronoun disambiguated using adjacent shloka ${sargaContext.lastCoordinate || "context"}.`,
    };
  }

  return {
    inferenceType: "unresolved_ambiguity",
    resolvedSubjectTe: explicitActor?.teMeaning || null,
    resolvedSubjectEn: explicitActor?.enMeaning || null,
    contextCoordinate: null,
    note: "Insufficient direct or unambiguous contextual evidence; ambiguity preserved.",
  };
}
