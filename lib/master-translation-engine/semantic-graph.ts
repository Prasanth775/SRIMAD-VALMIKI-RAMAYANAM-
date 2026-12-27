import type {
  AnalyzedToken,
  ReconstructedMeaning,
  SyntacticRoleAssignment,
} from "../offline-telugu-semantic-engine/types";

export type GraphNodeType =
  | "person_or_entity"
  | "object"
  | "place"
  | "action"
  | "participle"
  | "time"
  | "negation"
  | "attribute";

export type GraphEdgeType =
  | "AGENT_PERFORMS_ACTION"
  | "ACTION_AFFECTS_OBJECT"
  | "ACTION_OCCURS_AT_LOCATION"
  | "ENTITY_RECEIVES_ACTION"
  | "NEGATION_MODIFIES_ACTION"
  | "ACTION_HAS_TIME"
  | "PARTICIPLE_PRECEDES_ACTION"
  | "ENTITY_POSSESSES_ATTRIBUTE";

export interface SemanticGraphNode {
  id: string;
  type: GraphNodeType;
  sanskrit: string;
  en: string | null;
  te: string | null;
  evidenceRule: string;
}

export interface SemanticGraphEdge {
  from: string;
  to: string;
  type: GraphEdgeType;
  evidenceTokens: string[];
}

export interface VerseSemanticGraph {
  coordinate: string;
  nodes: SemanticGraphNode[];
  edges: SemanticGraphEdge[];
}

export function buildVerseSemanticGraph(params: {
  coordinate: string;
  tokens: AnalyzedToken[];
  roles: SyntacticRoleAssignment;
  reconstructed: ReconstructedMeaning;
}): VerseSemanticGraph {
  const { coordinate, tokens, roles, reconstructed } = params;
  const nodes: SemanticGraphNode[] = [];
  const edges: SemanticGraphEdge[] = [];

  const addNode = (
    id: string,
    type: GraphNodeType,
    sanskrit: string,
    en: string | null,
    te: string | null,
    evidenceRule: string
  ) => {
    nodes.push({ id, type, sanskrit, en, te, evidenceRule });
  };

  if (roles.agent && (reconstructed.actorEn || reconstructed.actorTe)) {
    addNode(
      "agent",
      "person_or_entity",
      roles.agent.normalized,
      reconstructed.actorEn || null,
      reconstructed.actorTe || null,
      roles.agent.bestMorph?.rule || "karta_role"
    );
  }

  if (roles.mainVerb && (reconstructed.actionEn || reconstructed.actionTe)) {
    addNode(
      "action",
      "action",
      roles.mainVerb.normalized,
      reconstructed.actionEn || null,
      reconstructed.actionTe || null,
      roles.mainVerb.bestMorph?.rule || "main_verb"
    );
    if (roles.agent && (reconstructed.actorEn || reconstructed.actorTe)) {
      edges.push({
        from: "agent",
        to: "action",
        type: "AGENT_PERFORMS_ACTION",
        evidenceTokens: [roles.agent.normalized, roles.mainVerb.normalized],
      });
    }
  }

  if (roles.object && (reconstructed.objectEn || reconstructed.objectTe)) {
    addNode(
      "object",
      "object",
      roles.object.normalized,
      reconstructed.objectEn || null,
      reconstructed.objectTe || null,
      roles.object.bestMorph?.rule || "karma_role"
    );
    if (roles.mainVerb && (reconstructed.actionEn || reconstructed.actionTe)) {
      edges.push({
        from: "action",
        to: "object",
        type: "ACTION_AFFECTS_OBJECT",
        evidenceTokens: [roles.mainVerb.normalized, roles.object.normalized],
      });
    }
  }

  if (roles.location && (reconstructed.locationEn || reconstructed.locationTe)) {
    addNode(
      "location",
      "place",
      roles.location.normalized,
      reconstructed.locationEn || null,
      reconstructed.locationTe || null,
      roles.location.bestMorph?.rule || "adhikarana_role"
    );
    if (roles.mainVerb && (reconstructed.actionEn || reconstructed.actionTe)) {
      edges.push({
        from: "action",
        to: "location",
        type: "ACTION_OCCURS_AT_LOCATION",
        evidenceTokens: [roles.mainVerb.normalized, roles.location.normalized],
      });
    }
  }

  if (roles.recipient && (reconstructed.listenerEn || reconstructed.listenerTe)) {
    addNode(
      "recipient",
      "person_or_entity",
      roles.recipient.normalized,
      reconstructed.listenerEn || null,
      reconstructed.listenerTe || null,
      roles.recipient.bestMorph?.rule || "sampradana_role"
    );
    if (roles.mainVerb && (reconstructed.actionEn || reconstructed.actionTe)) {
      edges.push({
        from: "action",
        to: "recipient",
        type: "ENTITY_RECEIVES_ACTION",
        evidenceTokens: [roles.mainVerb.normalized, roles.recipient.normalized],
      });
    }
  }

  if (roles.time && (reconstructed.timeEn || reconstructed.timeTe)) {
    addNode(
      "time",
      "time",
      roles.time.normalized,
      reconstructed.timeEn || null,
      reconstructed.timeTe || null,
      "temporal_marker"
    );
    if (roles.mainVerb) {
      edges.push({
        from: "action",
        to: "time",
        type: "ACTION_HAS_TIME",
        evidenceTokens: [roles.time.normalized, roles.mainVerb.normalized],
      });
    }
  }

  if (roles.participles[0] && (reconstructed.participleEn || reconstructed.participleTe)) {
    addNode(
      "participle",
      "participle",
      roles.participles[0].normalized,
      reconstructed.participleEn || null,
      reconstructed.participleTe || null,
      roles.participles[0].bestMorph?.rule || "participle_clause"
    );
    if (roles.mainVerb) {
      edges.push({
        from: "participle",
        to: "action",
        type: "PARTICIPLE_PRECEDES_ACTION",
        evidenceTokens: [roles.participles[0].normalized, roles.mainVerb.normalized],
      });
    }
  }

  if (reconstructed.negated) {
    const negTok = tokens.find((t) => t.isNegation)?.normalized || "न";
    addNode("negation", "negation", negTok, "not", "లేదు", "negation_detector");
    if (roles.mainVerb) {
      edges.push({
        from: "negation",
        to: "action",
        type: "NEGATION_MODIFIES_ACTION",
        evidenceTokens: [negTok, roles.mainVerb.normalized],
      });
    }
  }

  return { coordinate, nodes, edges };
}
