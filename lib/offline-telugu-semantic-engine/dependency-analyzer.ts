import type { AnalyzedToken, SyntacticRoleAssignment } from "./types";
import { VERB_VALENCY_TABLE } from "./sanskrit-knowledge-base";

export interface DependencyEdge {
  head: string;
  dependent: string;
  relation:
    | "root"
    | "karta"
    | "karma"
    | "karana"
    | "sampradana"
    | "apadana"
    | "adhikarana"
    | "sambandha_modifier"
    | "nominal_modifier"
    | "gerund_clause"
    | "gerund_object"
    | "secondary_clause"
    | "simile_standard"
    | "simile_instrument"
    | "temporal_modifier";
  evidence: string;
  confidence: number;
  ambiguous: boolean;
}

export interface ValidatedDependencyEdge extends DependencyEdge {
  validationStatus: "VALID" | "REJECTED";
  validationReason: string;
}

export interface DependencyValidationSummary {
  validCount: number;
  rejectedCount: number;
  rejectedRelations: string[];
  validationNotes: string[];
}

export interface DependencyAnalysisResult {
  rootPredicate: string | null;
  edges: DependencyEdge[];
  validatedEdges: ValidatedDependencyEdge[];
  validation: DependencyValidationSummary;
  ambiguities: string[];
}

/**
 * General evidence-based Sanskrit dependency & Karaka analyzer.
 * Uses Vibhakti agreement, verb valency, and clause boundaries rather than surface order alone.
 */
export function buildDependencyAnalysis(
  tokens: AnalyzedToken[],
  roles: SyntacticRoleAssignment
): DependencyAnalysisResult {
  const edges: DependencyEdge[] = [];
  const ambiguities: string[] = [];

  const isGerund = (t: AnalyzedToken) =>
    t.normalized.endsWith("त्वा") ||
    (t.bestMorph?.pos === "participle" && t.normalized.endsWith("य") && (t.bestMorph?.rule === "verified_sanskrit_knowledge" || t.bestMorph?.dhatu));

  const rootTok =
    roles.mainVerb ||
    tokens.find((t) => t.bestMorph?.pos === "participle" && t.bestMorph.vibhakti === 1 && !isGerund(t)) ||
    null;
  const root = rootTok?.normalized || null;

  if (root) {
    edges.push({
      head: "SENTENCE",
      dependent: root,
      relation: "root",
      evidence: roles.mainVerb ? `finite_verb:${roles.mainVerb.bestMorph?.lakara || "verb"}` : "participial_or_gerundive_root",
      confidence: roles.mainVerb ? 0.92 : 0.82,
      ambiguous: false,
    });
  } else {
    ambiguities.push("missing_root_predicate");
  }

  const pushKaraka = (tok: AnalyzedToken | null | undefined, rel: DependencyEdge["relation"], vibh: string) => {
    if (!tok || !root || tok.normalized === root) return;
    edges.push({
      head: root,
      dependent: tok.normalized,
      relation: rel,
      evidence: vibh,
      confidence: tok.bestMorph?.confidence || 0.8,
      ambiguous: false,
    });
  };

  pushKaraka(roles.subject, "karta", "vibhakti_1_prathama");
  pushKaraka(roles.object, "karma", "vibhakti_2_dvitiya");
  pushKaraka(roles.instrument, "karana", "vibhakti_3_tritiya");
  pushKaraka(roles.recipient, "sampradana", "vibhakti_4_chaturthi");
  pushKaraka(roles.ablative, "apadana", "vibhakti_5_panchami");
  pushKaraka(roles.location, "adhikarana", "vibhakti_7_saptami");
  if (roles.time && root) {
    edges.push({
      head: root,
      dependent: roles.time.normalized,
      relation: "temporal_modifier",
      evidence: "indeclinable_temporal",
      confidence: 0.88,
      ambiguous: false,
    });
  }

  // Attach v6 genitives to nearest following/adjacent noun head
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.bestMorph?.vibhakti === 6) {
      const nounHead =
        tokens.slice(i + 1, i + 4).find((n) => n.bestMorph?.pos === "noun" && n.bestMorph.vibhakti !== 6) ||
        tokens.slice(Math.max(0, i - 2), i).reverse().find((n) => n.bestMorph?.pos === "noun");
      if (nounHead) {
        edges.push({
          head: nounHead.normalized,
          dependent: t.normalized,
          relation: "sambandha_modifier",
          evidence: "vibhakti_6_to_noun_head",
          confidence: 0.85,
          ambiguous: false,
        });
      } else {
        ambiguities.push(`unattached_genitive:${t.normalized}`);
      }
    }
  }

  // Attach agreeing v1/v2 adjectives/participles to subject/object
  for (const t of tokens) {
    if (t.normalized === root || t === roles.subject || t === roles.object) continue;
    if (t.bestMorph?.vibhakti === 1 && (t.bestMorph.pos === "adjective" || t.bestMorph.pos === "participle") && roles.subject) {
      edges.push({
        head: roles.subject.normalized,
        dependent: t.normalized,
        relation: "nominal_modifier",
        evidence: "vibhakti_1_agreement",
        confidence: 0.86,
        ambiguous: false,
      });
    } else if (t.bestMorph?.vibhakti === 2 && (t.bestMorph.pos === "adjective" || t.bestMorph.pos === "participle") && roles.object) {
      edges.push({
        head: roles.object.normalized,
        dependent: t.normalized,
        relation: "nominal_modifier",
        evidence: "vibhakti_2_agreement",
        confidence: 0.86,
        ambiguous: false,
      });
    }
  }

  // Attach gerunds (-त्वा / -य) and their pre-gerund object
  const gerund = tokens.find((t) => isGerund(t));
  if (gerund && root) {
    edges.push({
      head: root,
      dependent: gerund.normalized,
      relation: "gerund_clause",
      evidence: gerund.normalized.endsWith("त्वा") ? "ktva_subordinate_action" : "lyap_subordinate_action",
      confidence: 0.9,
      ambiguous: false,
    });
    if (roles.participleObject) {
      edges.push({
        head: gerund.normalized,
        dependent: roles.participleObject.normalized,
        relation: "gerund_object",
        evidence: "pre_gerund_vibhakti_2",
        confidence: 0.85,
        ambiguous: false,
      });
    }
  }

  // Attach similes (इव / यथा)
  for (let i = 1; i < tokens.length; i++) {
    if ((tokens[i].normalized === "इव" || tokens[i].normalized === "यथा") && root) {
      edges.push({
        head: root,
        dependent: tokens[i - 1].normalized,
        relation: "simile_standard",
        evidence: `simile_marker:${tokens[i].normalized}`,
        confidence: 0.88,
        ambiguous: false,
      });
    }
  }

  // Record nominative ambiguity if multiple unrelated v1 nouns exist
  const v1Nouns = tokens.filter((t) => t.bestMorph?.vibhakti === 1 && t.bestMorph.pos === "noun");
  if (v1Nouns.length > 2) {
    ambiguities.push(`multiple_nominative_nouns:${v1Nouns.map((x) => x.normalized).join(",")}`);
  }

  // Independent dependency validation
  const tokByNorm = new Map<string, AnalyzedToken>();
  for (const t of tokens) tokByNorm.set(t.normalized, t);
  const rootDhatu = rootTok?.bestMorph?.dhatu;
  const valency = rootDhatu ? VERB_VALENCY_TABLE[rootDhatu] : undefined;

  const validatedEdges: ValidatedDependencyEdge[] = edges.map((edge) => {
    const depTok = tokByNorm.get(edge.dependent);
    const depMorph = depTok?.bestMorph;
    let ok = true;
    let reason = "validated_by_morphology";

    switch (edge.relation) {
      case "root":
        ok = Boolean(depMorph && (depMorph.pos === "verb" || (depMorph.pos === "participle" && !isGerund(depTok!))));
        reason = ok ? "valid_verbal_or_participial_root" : "rejected_non_predicate_root";
        break;
      case "karta":
        ok = Boolean(depMorph && depMorph.vibhakti === 1);
        reason = ok ? "valid_nominative_karta" : "rejected_non_nominative_karta";
        break;
      case "karma":
        if (valency?.transitivity === "copular") {
          ok = false;
          reason = "rejected_karma_on_copular_verb";
        } else {
          ok = Boolean(depMorph && depMorph.vibhakti === 2);
          reason = ok ? "valid_accusative_karma" : "rejected_non_accusative_karma";
        }
        break;
      case "karana":
        ok = Boolean(depMorph && depMorph.vibhakti === 3);
        reason = ok ? "valid_instrumental_karana" : "rejected_non_instrumental_karana";
        break;
      case "sampradana":
        ok = Boolean(depMorph && depMorph.vibhakti === 4);
        reason = ok ? "valid_dative_sampradana" : "rejected_non_dative_sampradana";
        break;
      case "apadana":
        ok = Boolean(depMorph && depMorph.vibhakti === 5);
        reason = ok ? "valid_ablative_apadana" : "rejected_non_ablative_apadana";
        break;
      case "adhikarana":
        ok = Boolean(depMorph && depMorph.vibhakti === 7);
        reason = ok ? "valid_locative_adhikarana" : "rejected_non_locative_adhikarana";
        break;
      case "sambandha_modifier":
        ok = Boolean(depMorph && depMorph.vibhakti === 6);
        reason = ok ? "valid_genitive_sambandha" : "rejected_non_genitive_sambandha";
        break;
      case "nominal_modifier":
        ok = Boolean(depMorph && (depMorph.vibhakti === 1 || depMorph.vibhakti === 2));
        reason = ok ? "valid_case_agreeing_modifier" : "rejected_unmatched_modifier_case";
        break;
      default:
        ok = true;
        reason = "validated_structural_edge";
    }

    return {
      ...edge,
      validationStatus: ok ? "VALID" : "REJECTED",
      validationReason: reason,
    };
  });

  const acceptedEdges = validatedEdges.filter((e) => e.validationStatus === "VALID").map(({ validationStatus: _vs, validationReason: _vr, ...e }) => e);
  const rejected = validatedEdges.filter((e) => e.validationStatus === "REJECTED");
  const validationNotes = rejected.map((r) => `${r.relation}:${r.dependent}:${r.validationReason}`);

  return {
    rootPredicate: root,
    edges: acceptedEdges,
    validatedEdges,
    validation: {
      validCount: acceptedEdges.length,
      rejectedCount: rejected.length,
      rejectedRelations: rejected.map((r) => `${r.relation}:${r.dependent}`),
      validationNotes,
    },
    ambiguities,
  };
}
