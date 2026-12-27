import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import {
  extractLayerAMeaning,
  extractLayerBStoryContext,
  extractLayerCConversationContext,
} from "./mission63-story-context-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { extractFullPropositions } from "./mission65-proposition-engine";

export interface SeparatedMeaningEvidence {
  directMeaningParts: string[];
  storyContextPart: string | null;
  dialogueContextPart: string | null;
  significancePart: string | null;
  missingGapLabels: string[];
}

export function discoverMissingMeanings(
  record: ShlokaInputRecord,
  existingTelugu: string,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): SeparatedMeaningEvidence {
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const te = (existingTelugu || "").trim();

  const props = extractFullPropositions(record, graph, registry);
  const layerA = extractLayerAMeaning(sk, en, registry);
  const layerB = extractLayerBStoryContext(record, graph);
  const layerC = extractLayerCConversationContext(record, graph);

  const missingGapLabels: string[] = [];
  const directMeaningParts: string[] = [];

  for (const s of layerA.primarySentencesTe) {
    const snippet = s.slice(0, 18);
    if (!te.includes(snippet)) {
      directMeaningParts.push(s);
    }
  }

  if (props.actions.length >= 2) missingGapLabels.push("MULTIPLE_ACTIONS");
  if (props.descriptions.length > 0 && directMeaningParts.length > 0) missingGapLabels.push("DESCRIPTIVE_EXPRESSION");
  if (props.hasConditionOrRequest && !/(?:వినండి|చేయండి|అయితే|కోరారు)/.test(te)) {
    missingGapLabels.push("REQUEST_OR_CONDITION");
  }
  if (props.relationships.length > 0 && !/(?:తండ్రి|తల్లి|పుత్ర|సోదర|భార్య|మిత్ర|శత్రు|గురు|మంత్రి)/.test(te)) {
    missingGapLabels.push("CHARACTER_RELATIONSHIP");
  }
  if (props.hasNegation && !/(?:లేదు|కాదు|వద్దు|లేని|నిషేధ|అజేయ|జయించలే)/.test(te)) {
    missingGapLabels.push("NEGATION_CONTRAST");
    directMeaningParts.push("ఈ శ్లోకంలో ప్రతికూల లేదా నిషేధపూర్వకమైన భావం స్పష్టంగా ఉంది.");
  }

  let significancePart: string | null = null;
  if (props.hasCauseOrConsequence && !/(?:కారణం|ఫలితం|ఉద్దేశంతో|ఆలోచిస్తూ)/.test(te)) {
    missingGapLabels.push("CAUSE_CONSEQUENCE");
    significancePart = "ఈ పరిస్థితికి గల స్పష్టమైన కారణం మరియు తదుపరి ఫలితం ఇందులో సూచించబడ్డాయి.";
  }

  const storyContextPart =
    layerB.storySentenceTe && !/(?:కాండలోని|సర్గలో|కథాభాగంలో)/.test(te)
      ? layerB.storySentenceTe
      : null;
  if (storyContextPart) missingGapLabels.push("STORY_CONTEXT");

  const dialogueContextPart =
    layerC.isDialogue && layerC.conversationSentenceTe && !/(?:సంభాషణ|వివరిస్తున్నారు|తెలియజేస్తున్నారు)/.test(te)
      ? layerC.conversationSentenceTe
      : null;
  if (dialogueContextPart) missingGapLabels.push("DIALOGUE_CONTEXT");

  return {
    directMeaningParts,
    storyContextPart,
    dialogueContextPart,
    significancePart,
    missingGapLabels,
  };
}
