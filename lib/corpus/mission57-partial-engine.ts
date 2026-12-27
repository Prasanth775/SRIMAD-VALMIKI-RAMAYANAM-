import {
  analyzeEnglishLayer1,
  analyzeSanskritDeep56,
  buildUnifiedKnowledgeRegistry,
  detectNeighbourLeakage,
  extractMission55BreakthroughSignals,
  FEMALE_CHARACTERS,
  runEngine1EnglishSemantic,
  runEngine6TeluguComposition,
  runMission54DeepSanskritAndEntityParse,
  runPipelineASanskrit36,
  runPipelineBNarrative36,
  runSystemASanskritDeep,
  runSystemBCharacterCandidateTable,
  runSystemCVerbActionIndex,
  type UnifiedKnowledgeRegistry,
} from "./mission56-universal-engine";
import { normalizeSanskritSandhiAware } from "../../scripts/mission32-meaning-intelligence";

export const CHAR_TO_TELUGU: Record<string, string> = {
  Rama: "శ్రీరాముడు",
  Sita: "సీతాదేవి",
  Lakshmana: "లక్ష్మణుడు",
  Hanuman: "హనుమంతుడు",
  Ravana: "రావణుడు",
  Dasharatha: "దశరథ మహారాజు",
  Bharata: "భరతుడు",
  Shatrughna: "శత్రుఘ్నుడు",
  Kaikeyi: "కైకేయి",
  Kausalya: "కౌసల్యాదేవి",
  Sumitra: "సుమిత్ర",
  Sugriva: "సుగ్రీవుడు",
  Vali: "వాలి",
  Vibhishana: "విభీషణుడు",
  Jambavan: "జాంబవంతుడు",
  Vishwamitra: "విశ్వామిత్ర మహర్షి",
  Vasishtha: "వసిష్ఠ మహర్షి",
  Narada: "నారద మహర్షి",
  Valmiki: "వాల్మీకి మహర్షి",
  Indrajit: "ఇంద్రజిత్తు",
  Kumbhakarna: "కుంభకర్ణుడు",
  Jatayu: "జటాయువు",
  Maricha: "మారీచుడు",
  Shurpanakha: "శూర్పణఖ",
  Angada: "అంగదుడు",
  Tara: "తార",
  Mandodari: "మండోదరి",
  Janaka: "జనక మహారాజు",
  Guha: "గుహుడు",
  Shabari: "శబరి",
  Ikshvaku: "ఇక్ష్వాకు వంశీయుడు",
  Indra: "ఇంద్రుడు",
  Brahma: "బ్రహ్మదేవుడు",
  Shiva: "శివుడు",
  Vishnu: "విష్ణువు",
  Agastya: "అగస్త్య మహర్షి",
  Sumantra: "సుమంత్రుడు",
  Manthara: "మంధర",
  Khara: "ఖరుడు",
  Dushana: "దూషణుడు",
  Kabandha: "కబంధుడు",
  Sampati: "సంపాతి",
  Nala: "నలుడు",
  Prahasta: "ప్రహస్తుడు",
  Trijata: "త్రిజట",
  Surya: "సూర్యుడు",
  Vayu: "వాయుదేవుడు",
  Agni: "అగ్నిదేవుడు",
  Sagara: "సగర మహారాజు",
  Bhagiratha: "భగీరథుడు",
  Raghu: "రఘు మహారాజు",
  Dilipa: "దిలీప మహారాజు",
  Rishyashringa: "ఋష్యశృంగుడు",
  Ahalya: "అహల్య",
  Gautama: "గౌతమ మహర్షి",
  Parashurama: "పరశురాముడు",
  Tataka: "తాటక",
  Subahu: "సుబాహుడు",
  Matali: "మాతలి",
  Ganga: "గంగాదేవి",
  Ayodhya: "అయోధ్య",
  Lanka: "లంక",
  Chitrakuta: "చిత్రకూట పర్వతము",
  Kishkindha: "కిష్కింధ",
  Dandaka: "దండకారణ్యము",
  Sarayu: "సరయూ నది",
  Ramayana: "రామాయణము",
  Devas: "దేవతలు",
  Rishis: "మహర్షులు",
  Vanaras: "వానరులు",
  Rakshasas: "రాక్షసులు",
  Citizens: "పౌరులు మరియు జనులు",
};

export const ACTION_TO_TELUGU: Record<string, string> = {
  spoke: "మాట్లాడినట్లు",
  told: "తెలిపినట్లు",
  replied: "సమాధానమిచ్చినట్లు",
  asked: "ప్రశ్నించినట్లు",
  ordered: "ఆజ్ఞాపించినట్లు",
  commanded: "ఆదేశించినట్లు",
  went: "వెళ్ళినట్లు లేదా ప్రయాణించినట్లు",
  crossed: "దాటినట్లు",
  reached: "చేరుకున్నట్లు",
  arrived: "వచ్చినట్లు",
  approached: "సమీపించినట్లు",
  entered: "ప్రవేశించినట్లు",
  returned: "తిరిగి వచ్చినట్లు",
  followed: "అనుసరించినట్లు",
  accompanied: "వెంట వెళ్ళినట్లు",
  killed: "వధించినట్లు లేదా సంహరించినట్లు",
  fought: "యుద్ధం చేసినట్లు",
  shot: "బాణములు ప్రయోగించినట్లు",
  pierced: "భేదించినట్లు",
  fell: "పడిపోయినట్లు",
  died: "మరణించినట్లు",
  saw: "చూసినట్లు",
  looked: "చూచినట్లు",
  gazed: "పరిశీలించి చూచినట్లు",
  found: "కనుగొన్నట్లు",
  searched: "అన్వేషించినట్లు",
  heard: "విన్నట్లు",
  gave: "ఇచ్చినట్లు",
  offered: "సమర్పించినట్లు",
  took: "స్వీకరించినట్లు",
  held: "ధరించినట్లు",
  carried: "మోసుకెళ్ళినట్లు",
  brought: "తీసుకువచ్చినట్లు",
  sent: "పంపినట్లు",
  protected: "రక్షించినట్లు",
  praised: "స్తుతించినట్లు",
  worshipped: "పూజించినట్లు",
  honoured: "గౌరవించినట్లు",
  welcomed: "స్వాగతించినట్లు",
  saluted: "నమస్కరించినట్లు",
  bowed: "నమస్కరించినట్లు",
  blessed: "ఆశీర్వదించినట్లు",
  cursed: "శపించినట్లు",
  wept: "విలపించినట్లు",
  cried: "రోదించినట్లు",
  lamented: "దుఃఖించినట్లు",
  rejoiced: "సంతోషించినట్లు",
  feared: "భయపడినట్లు",
  fled: "పారిపోయినట్లు",
  stood: "నిలబడినట్లు",
  sat: "కూర్చున్నట్లు",
  lived: "నివసించినట్లు",
  dwelt: "నివసించినట్లు",
  ruled: "పరిపాలించినట్లు",
  performed: "ఆచరించినట్లు",
  promised: "ప్రతిజ్ఞ చేసినట్లు",
  remembered: "స్మరించినట్లు",
  thought: "ఆలోచించినట్లు",
  knew: "తెలుసుకున్నట్లు",
  created: "సృష్టించినట్లు లేదా నిర్మించినట్లు",
  bathed: "స్నానమాచరించినట్లు",
  roared: "గర్జించినట్లు",
  trembled: "కంపించినట్లు",
  vanished: "అదృశ్యమైనట్లు",
  descended: "కిందికి దిగినట్లు",
  ascended: "పైకి ఎక్కినట్లు",
  seen: "చూడబడినట్లు",
  spoken: "పలకబడినట్లు",
  born: "జన్మించినట్లు",
  endowed: "సుగుణాలతో కూడి ఉన్నట్లు",
  described_state: "ఒక స్థితి లేదా లక్షణం గురించి వర్ణించబడినట్లు",
};

export const LOCATION_TO_TELUGU: Record<string, string> = {
  Ayodhya: "అయోధ్య",
  Lanka: "లంక",
  Chitrakoota: "చిత్రకూటము",
  Chitrakuta: "చిత్రకూటము",
  Dandaka: "దండకారణ్యము",
  Kishkindha: "కిష్కింధ",
  Panchavati: "పంచవటి",
  Sarayu: "సరయూ నది",
  Ganga: "గంగా నది",
  ocean: "సముద్రము",
  forest: "అరణ్యము",
  hermitage: "ఆశ్రమము",
  mountain: "పర్వతము",
  city: "నగరము",
  palace: "రాజభవనము",
  river: "నది",
  sky: "ఆకాశము",
  battlefield: "యుద్ధభూమి",
};

export const WEAPON_TO_TELUGU: Record<string, string> = {
  bow: "ధనుస్సు",
  arrow: "బాణములు",
  sword: "ఖడ్గము",
  mace: "గద",
  weapon: "ఆయుధము",
  chariot: "రథము",
  armour: "కవచము",
  club: "గదాయుధము",
};

const DHATU_TO_TELUGU: Record<string, string> = {
  "दृश्": "చూచుట",
  "गम्": "వెళ్ళుట",
  "वच्": "మాట్లాడుట",
  "ब्रू": "పలుకుట",
  "हन्": "వధించుట",
  "कृ": "చేయుట",
  "दा": "ఇచ్చుట",
  "स्था": "నిలుచుట",
  "श्रु": "వినుట",
  "पत्": "పడుట",
  "भुज्": "అనుభవించుట",
  "अस्": "ఉండుట",
  "भू": "అగుట",
};

export interface PartialRecoveryOutput {
  coordinate: string;
  teluguMeaning: string | null;
  matchCategory: "PARTIAL" | "PENDING";
  evidenceChars: string[];
  evidenceActions: string[];
  evidenceLocations: string[];
  evidenceWeapons: string[];
  evidenceDhatus: string[];
  confidence: number;
  reason: string;
}

export function buildGroundedPartialExplanation(
  item: { coordinate: string; kanda: number; sarga: number; shloka: number; uploadedSanskrit: string; englishExplanation: string },
  registry: UnifiedKnowledgeRegistry,
  lastLocation: string | undefined
): PartialRecoveryOutput {
  const e1 = runEngine1EnglishSemantic(item.englishExplanation);

  // Pure colophon-only check: never force narrative prose onto colophon-only records
  if (e1.contentTokens.length <= 2 && /end of the .*? sarga/i.test(item.englishExplanation)) {
    return {
      coordinate: item.coordinate,
      teluguMeaning: null,
      matchCategory: "PENDING",
      evidenceChars: [],
      evidenceActions: [],
      evidenceLocations: [],
      evidenceWeapons: [],
      evidenceDhatus: [],
      confidence: 0,
      reason: "Colophon-only record with no narrative proposition.",
    };
  }

  const skNorm = normalizeSanskritSandhiAware(item.uploadedSanskrit);
  const skDeep = analyzeSanskritDeep56(item.uploadedSanskrit, registry);
  const signals = extractMission55BreakthroughSignals(item.uploadedSanskrit, skNorm, e1, registry.skTeVocab, lastLocation);
  const m54 = runMission54DeepSanskritAndEntityParse(item.uploadedSanskrit, skNorm, e1);
  const pipeA = runPipelineASanskrit36(item.uploadedSanskrit, skNorm, registry.skTeVocab);
  const pipeB = runPipelineBNarrative36(item.kanda, item.sarga, item.shloka, e1, pipeA, undefined, undefined);
  const sysA = runSystemASanskritDeep(item.uploadedSanskrit, e1);

  const combinedChars = Array.from(
    new Set([...e1.characters, ...pipeA.sanskritNames, ...m54.extendedCharacters, ...signals.secondaryEntities])
  );
  const sysB = runSystemBCharacterCandidateTable(e1, sysA, combinedChars);
  const evidenceChars = Array.from(new Set([...e1.characters, ...pipeA.sanskritNames, ...m54.extendedCharacters, ...sysB.acceptedIdentities]));

  const combinedActions = Array.from(new Set([...pipeB.corroboratedActions, ...m54.extendedActions]));
  const sysC = runSystemCVerbActionIndex(e1, sysA, combinedActions);
  const evidenceActions = sysC.extractedActions.filter((a) => Boolean(ACTION_TO_TELUGU[a]));
  const evidenceLocations = Array.from(new Set([...e1.locations, ...signals.resolvedSceneLocations])).filter((l) => Boolean(LOCATION_TO_TELUGU[l]));
  const evidenceWeapons = e1.weapons.filter((w) => Boolean(WEAPON_TO_TELUGU[w]));
  const evidenceDhatus = skDeep.dhatusFound.filter((d) => Boolean(DHATU_TO_TELUGU[d]));

  const parts: string[] = [];
  const teChars = evidenceChars.map((c) => CHAR_TO_TELUGU[c]).filter(Boolean).slice(0, 3);
  const teLocs = evidenceLocations.map((l) => LOCATION_TO_TELUGU[l]).filter(Boolean).slice(0, 2);
  const teWeapons = evidenceWeapons.map((w) => WEAPON_TO_TELUGU[w]).filter(Boolean).slice(0, 2);
  const concreteActions = evidenceActions.filter((a) => a !== "described_state");
  const teAction = concreteActions.length > 0 ? ACTION_TO_TELUGU[concreteActions[0]] : null;
  const teDhatu = evidenceDhatus.length > 0 ? DHATU_TO_TELUGU[evidenceDhatus[0]] : null;

  if (teChars.length > 0 && teAction) {
    const charPhrase = teChars.length === 1 ? `${teChars[0]} గురించి` : `${teChars.join(", ")}ల గురించి`;
    const negNote = e1.hasNegation ? " (ప్రతికూల లేదా నిషేధ భావంతో)" : "";
    parts.push(`ఈ శ్లోకంలో ${charPhrase} ప్రస్తావిస్తూ, ${teAction}${negNote} సూచన ఉంది.`);
  } else if (teChars.length > 0) {
    const charPhrase = teChars.length === 1 ? `${teChars[0]} గురించి` : `${teChars.join(", ")}ల గురించి`;
    parts.push(`ఈ శ్లోకంలో ${charPhrase} ప్రస్తావించబడింది.`);
  } else if (teAction) {
    const negNote = e1.hasNegation ? " ప్రతికూల భావంతో" : "";
    parts.push(`ఈ శ్లోకంలో${negNote} ${teAction} ఒక సంఘటన సూచించబడింది.`);
  } else if (teDhatu) {
    parts.push(`ఈ శ్లోకంలో సంస్కృత ఆధారాల ప్రకారం ${teDhatu} అనే క్రియకు సంబంధించిన అంశం కనిపిస్తోంది.`);
  }

  if (teLocs.length > 0) {
    parts.push(`ఇందులో ${teLocs.join(", ")} ప్రదేశం గురించి ప్రస్తావన ఉంది.`);
  }
  if (teWeapons.length > 0) {
    parts.push(`ఇందులో ${teWeapons.join(", ")} ప్రస్తావించబడ్డాయి.`);
  }
  if (parts.length === 0 && (sysC.isDescriptiveState || e1.hasComparison)) {
    parts.push(`ఈ శ్లోకంలో ఒక వ్యక్తి, ప్రదేశం లేదా వస్తువు యొక్క గుణగణాలు లేదా స్థితిగతులను వర్ణిస్తున్నారు.`);
  }

  if (parts.length === 0) {
    return {
      coordinate: item.coordinate,
      teluguMeaning: null,
      matchCategory: "PENDING",
      evidenceChars,
      evidenceActions,
      evidenceLocations,
      evidenceWeapons,
      evidenceDhatus,
      confidence: 0,
      reason: "Insufficient grounded character, action, location, weapon, or descriptive evidence.",
    };
  }

  const teluguMeaning = parts.join(" ").trim();
  const evidenceScore =
    (teChars.length > 0 ? 0.25 : 0) +
    (teAction ? 0.25 : 0) +
    (teLocs.length > 0 ? 0.15 : 0) +
    (teWeapons.length > 0 ? 0.15 : 0) +
    (teDhatu ? 0.1 : 0) +
    (sysC.isDescriptiveState ? 0.1 : 0);

  return {
    coordinate: item.coordinate,
    teluguMeaning,
    matchCategory: "PARTIAL",
    evidenceChars,
    evidenceActions,
    evidenceLocations,
    evidenceWeapons,
    evidenceDhatus,
    confidence: Number(Math.min(0.85, 0.35 + evidenceScore).toFixed(3)),
    reason: `Partial evidence grounded (chars=${evidenceChars.length}, actions=${evidenceActions.length}, locs=${evidenceLocations.length}, weapons=${evidenceWeapons.length}, dhatus=${evidenceDhatus.length}).`,
  };
}

export {
  analyzeEnglishLayer1,
  buildUnifiedKnowledgeRegistry,
  detectNeighbourLeakage,
  runEngine6TeluguComposition,
  type UnifiedKnowledgeRegistry,
};
