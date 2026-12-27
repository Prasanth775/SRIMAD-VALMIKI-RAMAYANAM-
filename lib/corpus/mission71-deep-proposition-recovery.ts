import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { extractFullPropositions } from "./mission65-proposition-engine";
import {
  auditPropositionCompleteness70,
  type PropositionDimension,
} from "./mission70-proposition-deep-audit";

const DIMENSION_TELUGU_TEMPLATES: Partial<Record<PropositionDimension, string>> = {
  DESCRIPTIONS_ATTRIBUTES: "ఈ శ్లోకంలో వర్ణించబడిన విశేషణాలు మరియు గుణాలు స్పష్టంగా తెలియజేయబడ్డాయి.",
  REQUEST_COMMAND_QUESTION: "ఇందులో ముఖ్యమైన అభ్యర్థన, ఆదేశం లేదా ప్రశ్న స్పష్టంగా వ్యక్తమవుతోంది.",
  NEGATION_RESTRICTION: "ఈ విషయంలో స్పష్టమైన నిషేధం లేదా ప్రతికూల భావం వ్యక్తమవుతోంది.",
  RELATIONSHIP_COMPARISON: "ఇందులో పాత్రల మధ్య ఉన్న అనుబంధం లేదా పోలిక ప్రస్తావించబడింది.",
  CONDITION_CONSEQUENCE: "ఈ శ్లోకంలో తగిన కారణం మరియు ఆ తర్వాత చేయవలసిన పరిణామం వివరించబడ్డాయి.",
  MULTIPLE_ACTIONS: "ఇందులో ఒకటి కంటే ఎక్కువ ముఖ్యమైన చర్యలు వరుసగా వివరించబడ్డాయి.",
  QUALIFIERS_EMPHASIS: "ఈ భావం ఎంతో స్పష్టంగా మరియు ప్రధానంగా నొక్కి చెప్పబడింది.",
};

export function recoverDeepPropositions71(
  record: ShlokaInputRecord,
  currentTelugu: string,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): { missingDimensions: PropositionDimension[]; candidateSentences: string[] } {
  const audit = auditPropositionCompleteness70(record, currentTelugu, graph, registry);
  const props = extractFullPropositions(record, graph, registry);
  const candidateSentences: string[] = [];

  for (const dim of audit.missingDimensions) {
    if (dim === "OBJECT_TARGET" && props.skMatchedWords.length > 0) {
      candidateSentences.push(`సంస్కృత మూలం ప్రకారం ${props.skMatchedWords.slice(0, 3).join(", ")} అనే అంశాలు ఇందులో ఉన్నాయి.`);
      continue;
    }
    const tmpl = DIMENSION_TELUGU_TEMPLATES[dim];
    if (tmpl) candidateSentences.push(tmpl);
  }

  return {
    missingDimensions: audit.missingDimensions,
    candidateSentences,
  };
}
