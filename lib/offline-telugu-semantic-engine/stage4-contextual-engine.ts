import { tokenizeSanskritShloka } from "./tokenizer";
import { analyzeTokensWithSandhiExpansion } from "./morphology-analyzer";
import { assignSyntacticRoles } from "./syntactic-roles";
import { buildStage3SentenceRepresentation, type Stage3SentenceRepresentation } from "./stage3-sentence-engine";

export interface Stage4EntityMention {
  token: string;
  category: "proper_name" | "title_honorific" | "vocative" | "pronoun" | "common_noun";
  number?: string;
  gender?: string;
  coordinate: string;
}

export interface Stage4SargaContext {
  kaanda: number;
  sarga: number;
  activeSpeaker: Stage4EntityMention | null;
  activeListener: Stage4EntityMention | null;
  recentProperNames: Stage4EntityMention[];
  pendingIncompleteSubject: { token: string; coordinate: string; number?: string } | null;
  lastCoordinate: string | null;
  inDialogue: boolean;
}

export interface Stage4ContextualParse {
  coordinate: string;
  stage3: Stage3SentenceRepresentation;
  speakerDetected: string | null;
  listenerDetected: string | null;
  dialogueBoundary: "dialogue_start" | "dialogue_turn" | "narrative";
  entityMentions: Stage4EntityMention[];
  pronounResolutions: Array<{
    pronoun: string;
    resolvedTo: string | null;
    status: "resolved_unambiguous" | "ambiguous_multiple_candidates" | "unresolved";
    candidates: string[];
    evidence: string;
  }>;
  crossShlokaContinuity: {
    type: "none" | "verb_continuation_from_prev" | "subject_carried_from_prev" | "dialogue_continuity";
    sourceCoordinate: string | null;
    evidence: string | null;
  };
  alternativeParses: Array<{
    parseType: "direct_grammatical" | "contextual_pronoun" | "cross_shloka_continuity";
    subject: string | null;
    mainVerb: string | null;
    score: number;
    evidence: string;
  }>;
}

const SPEECH_VERBS = new Set([
  "उवाच", "अब्रवीत्", "प्रोवाच", "आह", "ऊचुः", "अभ्यभाषत", "परिपप्रच्छ", "पप्रच्छ", "जगाद", "बभाषे",
]);

const PROPER_NAME_RE =
  /^(?:राम|राघव|दाशरथ|लक्ष्मण|सौमित्र|सीता|मैथिल|जानक|वैदेह|भरत|शत्रुघ्न|दशरथ|रावण|हनुम|हनूम|मारुत|सुग्रीव|वालि|विभीषण|वसिष्ठ|विश्वामित्र|भरद्वाज|वाल्मीकि|नारद|कौसल्या|कैकेयी|सुमित्रा|जटायु|अङ्गद|जाम्बव|कुम्भकर्ण|इन्द्रजित्|शबरी)/;

const TITLE_RE = /^(?:राजा|नृप|मुनि|ऋषि|महर्षि|भगवान्|देव|प्रभु|गुरु|महीपति)/;

const PRONOUN_NUM_MAP: Record<string, { number: "singular" | "plural"; gender?: "masculine" | "feminine" }> = {
  "सः": { number: "singular", gender: "masculine" },
  "सो": { number: "singular", gender: "masculine" },
  "एषः": { number: "singular", gender: "masculine" },
  "अयम्": { number: "singular", gender: "masculine" },
  "सा": { number: "singular", gender: "feminine" },
  "ते": { number: "plural" },
  "ताः": { number: "plural", gender: "feminine" },
  "तम्": { number: "singular", gender: "masculine" },
  "ताम्": { number: "singular", gender: "feminine" },
};

export function createInitialSargaContext(kaanda: number, sarga: number): Stage4SargaContext {
  return {
    kaanda,
    sarga,
    activeSpeaker: null,
    activeListener: null,
    recentProperNames: [],
    pendingIncompleteSubject: null,
    lastCoordinate: null,
    inDialogue: false,
  };
}

/**
 * Stage 4: Context-Aware Sanskrit Understanding (Sanskrit-only)
 * Explicit grammatical evidence always takes priority over contextual inference.
 */
export function analyzeShlokaWithSargaContext(params: {
  kaanda: number;
  sarga: number;
  coordinate: string;
  sourceSanskrit: string;
  prevContext: Stage4SargaContext;
}): {
  result: Stage4ContextualParse;
  nextContext: Stage4SargaContext;
} {
  const { kaanda, sarga, coordinate, sourceSanskrit, prevContext } = params;
  const raw = tokenizeSanskritShloka(sourceSanskrit);
  const tokens = analyzeTokensWithSandhiExpansion(raw);
  const roles = assignSyntacticRoles(tokens);
  const stage3 = buildStage3SentenceRepresentation({ coordinate, sourceSanskrit });

  const entityMentions: Stage4EntityMention[] = [];
  const vocSet = new Set(stage3.mainClause.vocatives);

  for (const t of tokens) {
    let category: Stage4EntityMention["category"] = "common_noun";
    if (vocSet.has(t.normalized)) category = "vocative";
    else if (t.isPronoun || PRONOUN_NUM_MAP[t.normalized]) category = "pronoun";
    else if (PROPER_NAME_RE.test(t.normalized)) category = "proper_name";
    else if (TITLE_RE.test(t.normalized)) category = "title_honorific";

    if (category !== "common_noun" || t.bestMorph?.vibhakti === 1) {
      entityMentions.push({
        token: t.normalized,
        category,
        number: t.bestMorph?.number,
        gender: t.bestMorph?.gender,
        coordinate,
      });
    }
  }

  // Speaker & dialogue boundary detection (never blindly inherit speaker without speech cue or active dialogue)
  const mainVerbTok = stage3.mainClause.mainVerb.token;
  const hasSpeechVerb = Boolean(mainVerbTok && SPEECH_VERBS.has(mainVerbTok));
  const hasVocative = stage3.mainClause.vocatives.length > 0;
  const hasIti = tokens.some((t) => t.normalized === "इति");

  let speakerDetected: string | null = null;
  let listenerDetected: string | null = null;
  let dialogueBoundary: Stage4ContextualParse["dialogueBoundary"] = "narrative";

  if (hasSpeechVerb) {
    speakerDetected = stage3.mainClause.subject.token;
    listenerDetected = stage3.mainClause.recipient.token || stage3.mainClause.object.token;
    dialogueBoundary = "dialogue_start";
  } else if (hasVocative && prevContext.inDialogue) {
    dialogueBoundary = "dialogue_turn";
    speakerDetected = prevContext.activeSpeaker?.token || null;
    listenerDetected = stage3.mainClause.vocatives[0] || prevContext.activeListener?.token || null;
  } else if (hasIti && prevContext.activeSpeaker) {
    dialogueBoundary = "dialogue_turn";
    speakerDetected = prevContext.activeSpeaker.token;
  }

  // Pronoun resolution (strict anti-nearest-name guessing: require unique matching candidate & no unresolved nominative)
  const pronounResolutions: Stage4ContextualParse["pronounResolutions"] = [];
  for (const m of entityMentions) {
    if (m.category !== "pronoun") continue;
    const pSpec = PRONOUN_NUM_MAP[m.token];
    const matchingCandidates = prevContext.recentProperNames.filter((cand) => {
      if (!pSpec) return true;
      if (cand.number && cand.number !== pSpec.number) return false;
      if (pSpec.gender && cand.gender && cand.gender !== pSpec.gender) return false;
      return true;
    });
    const uniqueNames = Array.from(new Set(matchingCandidates.map((c) => c.token)));

    if (!roles.hasUnresolvedNominative && uniqueNames.length === 1) {
      pronounResolutions.push({
        pronoun: m.token,
        resolvedTo: uniqueNames[0],
        status: "resolved_unambiguous",
        candidates: uniqueNames,
        evidence: `Unique Vacana/Linga match from preceding Sarga context (${prevContext.lastCoordinate || "prior"})`,
      });
    } else if (uniqueNames.length > 1) {
      pronounResolutions.push({
        pronoun: m.token,
        resolvedTo: null,
        status: "ambiguous_multiple_candidates",
        candidates: uniqueNames.slice(0, 4),
        evidence: `Multiple matching entities (${uniqueNames.length}); ambiguity preserved.`,
      });
    } else {
      pronounResolutions.push({
        pronoun: m.token,
        resolvedTo: null,
        status: "unresolved",
        candidates: [],
        evidence: "No unambiguous entity referent in Sarga context.",
      });
    }
  }

  // Cross-shloka sentence continuity
  let crossShlokaContinuity: Stage4ContextualParse["crossShlokaContinuity"] = {
    type: "none",
    sourceCoordinate: null,
    evidence: null,
  };

  if (
    !stage3.mainClause.subject.token &&
    stage3.mainClause.mainVerb.token &&
    prevContext.pendingIncompleteSubject
  ) {
    crossShlokaContinuity = {
      type: "subject_carried_from_prev",
      sourceCoordinate: prevContext.pendingIncompleteSubject.coordinate,
      evidence: `Subject "${prevContext.pendingIncompleteSubject.token}" introduced without finite verb in ${prevContext.pendingIncompleteSubject.coordinate}`,
    };
  } else if (dialogueBoundary === "dialogue_turn" && prevContext.lastCoordinate) {
    crossShlokaContinuity = {
      type: "dialogue_continuity",
      sourceCoordinate: prevContext.lastCoordinate,
      evidence: `Continued dialogue turn from ${prevContext.lastCoordinate}`,
    };
  }

  // Ranked alternative parses (explicit grammar always ranks highest)
  const alternativeParses: Stage4ContextualParse["alternativeParses"] = [
    {
      parseType: "direct_grammatical",
      subject: stage3.mainClause.subject.token,
      mainVerb: stage3.mainClause.mainVerb.token,
      score: stage3.confidence,
      evidence: "Explicit Sanskrit grammar in current shloka",
    },
  ];

  const resolvedPron = pronounResolutions.find((p) => p.status === "resolved_unambiguous");
  if (resolvedPron && stage3.mainClause.subject.token === resolvedPron.pronoun) {
    alternativeParses.push({
      parseType: "contextual_pronoun",
      subject: resolvedPron.resolvedTo,
      mainVerb: stage3.mainClause.mainVerb.token,
      score: Number(Math.max(0.5, stage3.confidence - 0.08).toFixed(2)),
      evidence: resolvedPron.evidence,
    });
  }
  if (crossShlokaContinuity.type === "subject_carried_from_prev" && prevContext.pendingIncompleteSubject) {
    alternativeParses.push({
      parseType: "cross_shloka_continuity",
      subject: prevContext.pendingIncompleteSubject.token,
      mainVerb: stage3.mainClause.mainVerb.token,
      score: Number(Math.max(0.45, stage3.confidence - 0.1).toFixed(2)),
      evidence: crossShlokaContinuity.evidence || "Cross-shloka continuation",
    });
  }

  // Update next Sarga context
  const newProperNames = entityMentions.filter((e) => e.category === "proper_name");
  const updatedRecent = [...newProperNames, ...prevContext.recentProperNames].slice(0, 6);
  const nextPendingSubject =
    stage3.mainClause.subject.token && !stage3.mainClause.mainVerb.token
      ? {
          token: stage3.mainClause.subject.token,
          coordinate,
          number: stage3.mainClause.subject.number,
        }
      : null;

  const nextContext: Stage4SargaContext = {
    kaanda,
    sarga,
    activeSpeaker: speakerDetected
      ? { token: speakerDetected, category: "proper_name", coordinate }
      : prevContext.activeSpeaker,
    activeListener: listenerDetected
      ? { token: listenerDetected, category: "proper_name", coordinate }
      : prevContext.activeListener,
    recentProperNames: updatedRecent,
    pendingIncompleteSubject: nextPendingSubject,
    lastCoordinate: coordinate,
    inDialogue: dialogueBoundary !== "narrative",
  };

  return {
    result: {
      coordinate,
      stage3,
      speakerDetected,
      listenerDetected,
      dialogueBoundary,
      entityMentions,
      pronounResolutions,
      crossShlokaContinuity,
      alternativeParses,
    },
    nextContext,
  };
}
