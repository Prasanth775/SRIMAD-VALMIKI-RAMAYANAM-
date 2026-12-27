import type {
  AnalyzedToken,
  ClauseDependencyGraph,
  ClauseRelation,
  ReconstructedClause,
  ReconstructedMeaning,
  RoleProvenance,
  SargaContextState,
  SyntacticRoleAssignment,
} from "./types";
import { detectNegation } from "./negation-detector";
import { resolvePronounsWithContext } from "./pronoun-resolver";
import { reconstructAnvayaOrder } from "./anvaya-reconstructor";
import { identifySemanticMoodAndRoles } from "./semantic-roles";
import { analyzeVerbToken } from "./verb-analyzer";

/**
 * Module 15: Complete Shloka Meaning Reconstruction (Strict Anti-Leakage)
 */
export function reconstructShlokaMeaning(params: {
  tokens: AnalyzedToken[];
  roles: SyntacticRoleAssignment;
  context: SargaContextState | null;
}): ReconstructedMeaning {
  const { tokens, roles, context } = params;
  const { negated } = detectNegation(tokens);
  const resolvedPronouns = resolvePronounsWithContext(tokens, context);
  const anvayaOrder = reconstructAnvayaOrder(roles, tokens);
  const { mood } = identifySemanticMoodAndRoles({ tokens, roles, negated });

  const usedContextRefs: string[] = [];
  let actorTe = roles.agent?.teMeaning || roles.subject?.teMeaning || null;
  let actorEn = roles.agent?.enMeaning || roles.subject?.enMeaning || null;
  let actorProvenance: RoleProvenance = actorTe || actorEn ? "current_verse" : "none";

  // Explicit Sanskrit Purusha (person) agreement: 1st/2nd person finite verb overrides 3rd-person nominative misattribution
  const mainVerbPerson = roles.mainVerb?.bestMorph?.person;
  const mainVerbLakara = roles.mainVerb?.bestMorph?.lakara;
  if (mainVerbPerson === "1st") {
    const isPlural1st = Boolean(roles.mainVerb?.normalized.endsWith("मः"));
    actorTe = isPlural1st ? "మేము" : "నేను";
    actorEn = isPlural1st ? "we" : "I";
    actorProvenance = "current_verse";
  } else if (mainVerbPerson === "2nd" && mainVerbLakara !== "Lot") {
    actorTe = "నీవు";
    actorEn = "you";
    actorProvenance = "current_verse";
  }

  // Strict Anti-Leakage (Ultimate Phase 5):
  // Context may disambiguate ONLY an explicit pronoun in the current verse when there are no unresolved nominatives.
  // Never invent a missing speaker/actor/listener from neighboring verses when no pronoun exists in the current verse.
  const canDisambiguatePronoun = !roles.hasUnresolvedNominative && roles.nominativeCount === 0;
  const isExplicitSpeechVerb = Boolean(
    roles.mainVerb &&
      ["उवाच", "अब्रवीत्", "प्रोवाच", "आह", "ऊचुः", "अभ्यभाषत", "परिपप्रच्छ", "पप्रच्छ"].includes(
        roles.mainVerb.normalized
      )
  );

  if (canDisambiguatePronoun && roles.agent?.isPronoun && resolvedPronouns[0]?.resolvedToTe) {
    actorTe = resolvedPronouns[0].resolvedToTe;
    actorEn = roles.agent.enMeaning || actorEn;
    actorProvenance = "context_disambiguated";
    if (context?.lastCoordinate) usedContextRefs.push(context.lastCoordinate);
  }

  // Only treat recipient (or non-place object in an explicit speech/question verse) as listener — strictly from current verse
  const isPlaceObject = Boolean(
    roles.object?.teMeaning && /(కి$|కు$|లో$|స్వర్గ|అడవి|అయోధ్య|లంక|వన)/.test(roles.object.teMeaning)
  );
  const listenerTe =
    roles.recipient?.teMeaning ||
    (!isPlaceObject && (isExplicitSpeechVerb || mood === "QUESTION") ? roles.object?.teMeaning : null) ||
    null;
  const listenerEn =
    roles.recipient?.enMeaning ||
    (!isPlaceObject && (isExplicitSpeechVerb || mood === "QUESTION") ? roles.object?.enMeaning : null) ||
    null;

  const objectProvenance: RoleProvenance = roles.object?.teMeaning || roles.object?.enMeaning ? "current_verse" : "none";
  const actionProvenance: RoleProvenance = roles.mainVerb?.teMeaning || roles.mainVerb?.enMeaning ? "current_verse" : "none";

  // Weak Lexicon Safety: count verified/strong vs weak tokens
  const verifiedTokenCount = tokens.filter(
    (t) => t.evidenceLevel === "VERIFIED_LOCAL" || t.evidenceLevel === "STRONG_CORPUS_INFERENCE"
  ).length;
  const weakInferenceTokenCount = tokens.filter((t) => t.evidenceLevel === "WEAK_INFERENCE").length;
  const reliableKnownCount = verifiedTokenCount;
  const knownRatio = tokens.length > 0 ? reliableKnownCount / tokens.length : 0;

  // Multi-clause reconstruction (main verb, subordinate participles, infinitives, obligations, secondary finite verbs)
  const clauses: ReconstructedClause[] = [];
  if (roles.mainVerb || actorTe || actorEn) {
    clauses.push({
      clauseIndex: 0,
      clauseType: "main",
      sanskritTokens: [
        ...(roles.agent ? [roles.agent.normalized] : roles.subject ? [roles.subject.normalized] : []),
        ...(roles.object ? [roles.object.normalized] : []),
        ...(roles.mainVerb ? [roles.mainVerb.normalized] : []),
      ],
      subjectEn: actorEn,
      subjectTe: actorTe,
      subjectProvenance: actorProvenance,
      actionEn: roles.mainVerb?.enMeaning || null,
      actionTe: roles.mainVerb?.teMeaning || null,
      actionProvenance,
      objectEn: roles.object?.enMeaning || null,
      objectTe: roles.object?.teMeaning || null,
      objectProvenance,
      negated,
      confidence: Number(knownRatio.toFixed(2)),
    });
  }

  for (const part of roles.participles) {
    const norm = part.normalized;
    const clauseType: ReconstructedClause["clauseType"] =
      norm.endsWith("तुम्")
        ? "infinitive"
        : norm.endsWith("तव्यः") || norm.endsWith("तव्यम्") || norm.endsWith("अनीयः") || norm.endsWith("अनीयम्")
        ? "obligation"
        : "subordinate_participle";
    clauses.push({
      clauseIndex: clauses.length,
      clauseType,
      sanskritTokens: [
        ...(roles.participleObject ? [roles.participleObject.normalized] : []),
        norm,
      ],
      subjectEn: actorEn,
      subjectTe: actorTe,
      subjectProvenance: actorProvenance,
      actionEn: part.enMeaning || null,
      actionTe: part.teMeaning || null,
      actionProvenance: part.enMeaning || part.teMeaning ? "current_verse" : "none",
      objectEn: roles.participleObject?.enMeaning || null,
      objectTe: roles.participleObject?.teMeaning || null,
      objectProvenance: roles.participleObject ? "current_verse" : "none",
      negated: false,
      confidence: Number((part.bestMorph?.confidence ?? 0.7).toFixed(2)),
    });
  }

  for (let ti = 0; ti < tokens.length; ti++) {
    const tok = tokens[ti];
    if (tok !== roles.mainVerb && analyzeVerbToken(tok)) {
      let localSubjEn: string | null = null;
      let localSubjTe: string | null = null;
      for (let j = ti - 1; j >= Math.max(0, ti - 4); j--) {
        const cand = tokens[j];
        if (cand.bestMorph?.vibhakti === 1 && cand.bestMorph.pos !== "adjective" && (cand.enMeaning || cand.teMeaning)) {
          localSubjEn = cand.enMeaning || null;
          localSubjTe = cand.teMeaning || null;
          break;
        }
      }
      const localNeg = tokens.slice(Math.max(0, ti - 3), ti + 1).some((t) => t.isNegation);
      clauses.push({
        clauseIndex: clauses.length,
        clauseType: "secondary_finite",
        sanskritTokens: [tok.normalized],
        subjectEn: localSubjEn || actorEn,
        subjectTe: localSubjTe || actorTe,
        subjectProvenance: localSubjEn || localSubjTe ? "current_verse" : actorProvenance,
        actionEn: tok.enMeaning || null,
        actionTe: tok.teMeaning || null,
        actionProvenance: tok.enMeaning || tok.teMeaning ? "current_verse" : "none",
        objectEn: null,
        objectTe: null,
        objectProvenance: "none",
        negated: localNeg,
        confidence: Number((tok.bestMorph?.confidence ?? 0.7).toFixed(2)),
      });
    }
  }

  // Build Clause-Level Dependency Graph (Part 8)
  const relations: ClauseRelation[] = [];
  for (let i = 1; i < clauses.length; i++) {
    const cl = clauses[i];
    if (cl.clauseType === "subordinate_participle" || cl.clauseType === "infinitive") {
      relations.push({
        fromClauseIndex: i,
        toClauseIndex: 0,
        relationType: "participial_sequence",
        evidenceToken: cl.sanskritTokens[cl.sanskritTokens.length - 1] || "",
      });
    } else if (cl.clauseType === "secondary_finite") {
      const hasRel = tokens.some((t) => t.normalized === "यद्" || t.normalized === "यः");
      const hasCond = tokens.some((t) => t.normalized === "यदि");
      const hasCausal = tokens.some((t) => t.normalized === "यतः" || t.normalized === "तस्मात्");
      relations.push({
        fromClauseIndex: 0,
        toClauseIndex: i,
        relationType: hasCond ? "conditional" : hasCausal ? "causal" : hasRel ? "relative_correlative" : "coordination",
        evidenceToken: hasCond ? "यदि" : hasCausal ? "तस्मात्" : hasRel ? "यः" : "च",
      });
    }
  }
  const dependencyGraph: ClauseDependencyGraph = { clauses, relations };

  // Flag multi-nominative ambiguity if >1 distinct named character nominatives exist
  // unless we have a clear main-clause verb proximity resolution
  const ambiguousMultiNominative = roles.nominativeCount > 2;

  return {
    mood,
    actorTe,
    listenerTe,
    objectTe: roles.object?.teMeaning || null,
    participleObjectTe: roles.participleObject?.teMeaning || null,
    locationTe: roles.location?.teMeaning || null,
    timeTe: roles.time?.teMeaning || null,
    actionTe: roles.mainVerb?.teMeaning || null,
    participleTe: roles.participles[0]?.teMeaning || null,
    actorEn,
    listenerEn,
    objectEn: roles.object?.enMeaning || null,
    participleObjectEn: roles.participleObject?.enMeaning || null,
    locationEn: roles.location?.enMeaning || null,
    timeEn: roles.time?.enMeaning || null,
    actionEn: roles.mainVerb?.enMeaning || null,
    participleEn: roles.participles[0]?.enMeaning || null,
    actorProvenance,
    objectProvenance,
    actionProvenance,
    clauses,
    dependencyGraph,
    verifiedTokenCount,
    weakInferenceTokenCount,
    negated,
    resolvedPronouns,
    usedContextRefs,
    anvayaOrder,
    knownRatio,
    hasUnresolvedNominative: roles.hasUnresolvedNominative,
    ambiguousMultiNominative,
  };
}
