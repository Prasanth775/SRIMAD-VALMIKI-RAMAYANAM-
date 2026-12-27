import { tokenizeSanskritShloka } from "./tokenizer";
import { analyzeTokensWithSandhiExpansion } from "./morphology-analyzer";
import { assignSyntacticRoles } from "./syntactic-roles";
import { reconstructShlokaMeaning } from "./meaning-reconstructor";
import { analyzeSamasa } from "./samasa-analyzer";
import { identifyVibhaktiAndKaraka } from "./vibhakti-analyzer";
import { predictTopGrammarCandidates } from "./sanskrit-model-runtime";
import type {
  AnalyzedToken,
  InspectableSemanticGraph,
  InspectableTokenNode,
  SargaContextState,
  SyntacticRoleAssignment,
} from "./types";

/**
 * Phase 3: Constructs a full, inspectable semantic graph for a Sanskrit shloka
 * while preserving alternative grammatical interpretations when ambiguity remains.
 */
export function buildInspectableSemanticGraph(params: {
  coordinate: string;
  sourceSanskrit: string;
  sargaContext?: SargaContextState | null;
}): {
  graph: InspectableSemanticGraph;
  tokens: AnalyzedToken[];
  roles: SyntacticRoleAssignment;
} {
  const { coordinate, sourceSanskrit, sargaContext = null } = params;
  const rawTokens = tokenizeSanskritShloka(sourceSanskrit);
  const tokens = analyzeTokensWithSandhiExpansion(rawTokens);
  const roles = assignSyntacticRoles(tokens);
  const rec = reconstructShlokaMeaning({ tokens, roles, context: sargaContext });

  const tokenNodes: InspectableTokenNode[] = [];
  const modifiersAndTargets: InspectableSemanticGraph["modifiersAndTargets"] = [];
  const caseAndKaraka: InspectableSemanticGraph["caseAndKaraka"] = [];
  const compounds: InspectableSemanticGraph["compounds"] = [];
  const similes: InspectableSemanticGraph["similes"] = [];
  const unresolvedAmbiguities: InspectableSemanticGraph["unresolvedAmbiguities"] = [];

  let prevTag = "<START>";
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const best = tok.bestMorph;
    const learnedTop = predictTopGrammarCandidates(tok.normalized, prevTag, 3);
    const alts = [
      ...tok.morph.map((m) => ({
        pos: m.pos,
        vibhakti: m.vibhakti,
        lakara: m.lakara,
        confidence: m.confidence,
        source: "morphology",
      })),
      ...learnedTop.map((l) => ({
        pos: l.pos,
        vibhakti: l.vibhakti,
        lakara: l.lakara,
        confidence: l.confidence,
        source: "learned_model",
      })),
    ].slice(0, 5);

    tokenNodes.push({
      surface: tok.surface,
      normalized: tok.normalized,
      selectedPos: best?.pos || "unknown",
      selectedVibhakti: best?.vibhakti,
      selectedLakara: best?.lakara,
      alternativeAnalyses: alts,
      meaningEn: tok.enMeaning || null,
      meaningTe: tok.teMeaning || null,
      evidenceLevel: tok.evidenceLevel || "UNRESOLVED",
      confidence: Number((best?.confidence ?? 0.25).toFixed(2)),
    });

    const { vibhakti, karaka } = identifyVibhaktiAndKaraka(tok);
    if (vibhakti || karaka) {
      caseAndKaraka.push({
        token: tok.normalized,
        vibhakti: vibhakti ?? undefined,
        karaka: karaka ?? undefined,
        meaningEn: tok.enMeaning || null,
        meaningTe: tok.teMeaning || null,
      });
    }

    if (best?.pos === "adjective" && (vibhakti === 1 || vibhakti === 2 || vibhakti === 3)) {
      modifiersAndTargets.push({
        modifier: tok.normalized,
        targetRole: vibhakti === 1 ? "subject" : vibhakti === 2 ? "object" : "instrumental",
        vibhakti,
        meaningEn: tok.enMeaning || null,
        meaningTe: tok.teMeaning || null,
      });
    }

    const samasa = analyzeSamasa(tok.normalized);
    if (samasa.isCompound && (samasa.enMeaning || samasa.teMeaning)) {
      compounds.push({
        token: tok.normalized,
        samasaType: samasa.samasaType,
        parts: samasa.components,
        meaningEn: samasa.enMeaning || "",
        meaningTe: samasa.teMeaning || "",
      });
    }

    if ((tok.normalized === "इव" || tok.normalized === "यथा") && i > 0) {
      const target = tokens[i - 1];
      similes.push({
        target: target.normalized,
        marker: tok.normalized,
        en: target.enMeaning || null,
        te: target.teMeaning || null,
      });
    }

    if (!tok.isKnown) {
      unresolvedAmbiguities.push({ token: tok.normalized, reason: "missing_lexical_meaning" });
    } else if (alts.length > 1 && alts[0].confidence - alts[1].confidence < 0.12) {
      unresolvedAmbiguities.push({ token: tok.normalized, reason: "competing_grammatical_parses" });
    }

    if (best) {
      prevTag = `${best.pos}|${best.vibhakti || ""}|${best.lakara || ""}`;
    }
  }

  const graph: InspectableSemanticGraph = {
    coordinate,
    tokens: tokenNodes,
    subject: {
      sanskrit: roles.agent?.normalized || roles.subject?.normalized || null,
      en: rec.actorEn || null,
      te: rec.actorTe || null,
    },
    predicate: {
      sanskrit: roles.mainVerb?.normalized || null,
      en: rec.actionEn || null,
      te: rec.actionTe || null,
    },
    object: {
      sanskrit: roles.object?.normalized || null,
      en: rec.objectEn || null,
      te: rec.objectTe || null,
    },
    modifiersAndTargets,
    caseAndKaraka,
    compounds,
    pronounReferences: rec.resolvedPronouns,
    negationAndConditions: {
      negated: rec.negated,
      hasCondition: tokens.some((t) => t.normalized === "यदि" || t.normalized === "चेत्"),
      hasCause: tokens.some((t) => t.normalized === "यतः" || t.normalized === "तस्मात्"),
    },
    similes,
    participialClauses: (rec.clauses || []).filter((c) => c.clauseType !== "main"),
    clauseRelationships: rec.dependencyGraph?.relations || [],
    anvayaOrder: rec.anvayaOrder,
    unresolvedAmbiguities,
    overallConfidence: Number(rec.knownRatio.toFixed(2)),
  };

  return { graph, tokens, roles };
}
