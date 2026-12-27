import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { extractFullPropositions } from "./mission65-proposition-engine";
import { auditTeluguSentences } from "./mission66-sentence-audit";

export type PropositionDimension =
  | "MAIN_ACTION"
  | "ACTOR_RECIPIENT"
  | "OBJECT_TARGET"
  | "DESCRIPTIONS_ATTRIBUTES"
  | "REQUEST_COMMAND_QUESTION"
  | "NEGATION_RESTRICTION"
  | "RELATIONSHIP_COMPARISON"
  | "CONDITION_CONSEQUENCE"
  | "MULTIPLE_ACTIONS"
  | "QUALIFIERS_EMPHASIS";

export interface DeepPropositionAuditResult {
  coordinate: string;
  expectedDimensions: PropositionDimension[];
  coveredDimensions: PropositionDimension[];
  missingDimensions: PropositionDimension[];
  propositionCoverage: number; // 0..1 (ignores repeated/unsupported sentences)
}

export function auditPropositionCompleteness70(
  record: ShlokaInputRecord,
  teluguText: string,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): DeepPropositionAuditResult {
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const props = extractFullPropositions(record, graph, registry);
  const sentAudit = auditTeluguSentences(record, teluguText, registry);

  // Only count supported, non-repeated sentences
  const supportedTe = sentAudit.sentences
    .filter((s) => s.supported && s.role !== "REPEATED")
    .map((s) => s.sentence)
    .join(" ");

  const expectedDimensions: PropositionDimension[] = ["MAIN_ACTION"];
  if (props.characters.length > 0 || props.dialogueSpeaker) expectedDimensions.push("ACTOR_RECIPIENT");
  if (/\b(?:to|toward|towards|into|kingdom|city|forest|bow|arrow|him|her|them|it)\b/i.test(en)) {
    expectedDimensions.push("OBJECT_TARGET");
  }
  if (props.descriptions.length > 0) expectedDimensions.push("DESCRIPTIONS_ATTRIBUTES");
  if (props.hasConditionOrRequest || /\?/.test(en)) expectedDimensions.push("REQUEST_COMMAND_QUESTION");
  if (props.hasNegation) expectedDimensions.push("NEGATION_RESTRICTION");
  if (props.relationships.length > 0 || /\b(?:like|as|resembles)\b/i.test(en)) {
    expectedDimensions.push("RELATIONSHIP_COMPARISON");
  }
  if (props.hasCauseOrConsequence || /\b(?:if|unless|then)\b/i.test(en)) {
    expectedDimensions.push("CONDITION_CONSEQUENCE");
  }
  if (props.actions.length >= 2) expectedDimensions.push("MULTIPLE_ACTIONS");
  if (/\b(?:all|every|always|never|indeed|verily|greatly|exceedingly|single-minded)\b/i.test(en)) {
    expectedDimensions.push("QUALIFIERS_EMPHASIS");
  }

  const coveredDimensions: PropositionDimension[] = [];
  for (const dim of expectedDimensions) {
    let ok = false;
    switch (dim) {
      case "MAIN_ACTION":
        ok = sentAudit.directCount > 0 || supportedTe.length > 10;
        break;
      case "ACTOR_RECIPIENT":
        ok = props.characters.length === 0 || /(?:రామ|సీత|లక్ష్మణ|హనుమ|వాలి|సుగ్రీవ|రావణ|భరత|దశరథ|కైకేయి|వానర|రాజు|మహర్షి|ఆయన|ఆమె)/.test(supportedTe);
        break;
      case "OBJECT_TARGET":
        ok = /(?:కి|కు|ను|ని|లో|కు|పై|ప్రదేశ|నగర|అడవి|పర్వత|రాజ్య|బాణ)/.test(supportedTe);
        break;
      case "DESCRIPTIONS_ATTRIBUTES":
        ok = /(?:పౌరుష|వీర్య|ధైర్య|పరాక్రమ|సద్గుణ|శోభ|మధుర|దుఃఖ|ఆనంద|భయ|కోప|శ్రేష్ఠ|అజేయ|గొప్ప)/.test(supportedTe);
        break;
      case "REQUEST_COMMAND_QUESTION":
        ok = /(?:వినండి|చేయండి|కోరారు|ఆదేశిం|ప్రశ్న|అడిగ|ఎవరు|చెప్పండి|తెలియజేయ)/.test(supportedTe);
        break;
      case "NEGATION_RESTRICTION":
        ok = /(?:లేదు|కాదు|వద్దు|లేని|నిషేధ|అజేయ|జయించలే|ఓడించలే|ప్రతికూల)/.test(supportedTe);
        break;
      case "RELATIONSHIP_COMPARISON":
        ok = /(?:తండ్రి|తల్లి|పుత్ర|సోదర|భార్య|మిత్ర|శత్రు|గురు|మంత్రి|రాజు|వలె|పోలిక)/.test(supportedTe);
        break;
      case "CONDITION_CONSEQUENCE":
        ok = /(?:కారణం|ఫలితం|అందువలన|ఆ తర్వాత|అయితే|అని ఆలోచిస్తూ|ఉద్దేశంతో)/.test(supportedTe);
        break;
      case "MULTIPLE_ACTIONS":
        ok = sentAudit.directCount >= 2 || /మరియు|ఆ తర్వాత|చేసి|విన/.test(supportedTe);
        break;
      case "QUALIFIERS_EMPHASIS":
        ok = /(?:ఎంతో|చాలా|నిత్యం|ఏకాగ్ర|సంపూర్ణ|అత్యంత|ప్రధాన|స్పష్టంగా|ఎవరిచేతనూ)/.test(supportedTe);
        break;
    }
    if (ok) coveredDimensions.push(dim);
  }

  const missingDimensions = expectedDimensions.filter((d) => !coveredDimensions.includes(d));
  const propositionCoverage = Number(
    (coveredDimensions.length / Math.max(1, expectedDimensions.length)).toFixed(3)
  );

  return {
    coordinate: record.coordinate,
    expectedDimensions,
    coveredDimensions,
    missingDimensions,
    propositionCoverage,
  };
}
