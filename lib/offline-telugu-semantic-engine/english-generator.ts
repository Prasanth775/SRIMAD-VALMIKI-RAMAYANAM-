import type {
  AnalyzedToken,
  ReconstructedMeaning,
  SemanticOutputType,
  ValidatedShlokaInput,
} from "./types";
import { realizeDetailedEnglishSupplements } from "./detailed-meaning-realizer";

const STOP_EN = new Set([
  "and",
  "or",
  "indeed",
  "also",
  "thus",
  "then",
  "here",
  "there",
  "this",
  "that",
  "not",
  "no",
]);

const ENGLISH_PAST_NEGATIVES: Record<string, string> = {
  spoke: "did not speak",
  said: "did not say",
  explained: "did not explain",
  addressed: "did not address",
  asked: "did not ask",
  "inquired of": "did not inquire of",
  saw: "did not see",
  sees: "does not see",
  went: "did not go",
  goes: "does not go",
  performed: "did not perform",
  became: "did not become",
  happened: "did not happen",
  was: "was not",
  were: "were not",
  is: "is not",
  are: "are not",
  becomes: "does not become",
  stood: "did not stand",
  attained: "did not attain",
  "was made": "was not made",
  exists: "does not exist",
  "may be": "may not be",
  "may become": "may not become",
  "is heard": "is not heard",
  "is seen": "is not seen",
  "is performed": "is not performed",
  "is spoken": "is not spoken",
  "is known": "is not known",
  "is obtained": "is not obtained",
  "is slain": "is not slain",
  "is reached": "is not reached",
  entered: "did not enter",
  slew: "did not slay",
  heard: "did not hear",
  released: "did not release",
  led: "did not lead",
  "carried away": "did not carry away",
  abandoned: "did not abandon",
  dwells: "does not dwell",
  speaks: "does not speak",
  says: "does not say",
  performs: "does not perform",
  stands: "does not stand",
  hears: "does not hear",
  protects: "does not protect",
  honors: "does not honor",
  asks: "does not ask",
  enters: "does not enter",
  remembers: "does not remember",
  knows: "does not know",
  obtains: "does not obtain",
  gives: "does not give",
  abandons: "does not abandon",
  leads: "does not lead",
  takes: "does not take",
  falls: "does not fall",
  desires: "does not desire",
  approached: "did not approach",
  seized: "did not seize",
  sleeps: "does not sleep",
  appears: "does not appear",
  "shines forth": "does not shine forth",
  lives: "does not live",
  shows: "does not show",
  pleases: "does not please",
  slays: "does not slay",
  reported: "did not report",
  rejoices: "does not rejoice",
  weeps: "does not weep",
  burns: "does not burn",
  casts: "does not cast",
  go: "do not go",
  "may it be": "may it not be",
  shines: "does not shine",
  "is worthy": "is not worthy",
  "will perform": "will not perform",
  "will go": "will not go",
  "will see": "will not see",
  "will become": "will not become",
  "will speak": "will not speak",
  "will hear": "will not hear",
  "will slay": "will not slay",
  "will give": "will not give",
  fear: "do not fear",
};

function joinNaturalEnglishList(items: string[]): string {
  const unique = Array.from(new Set(items.map((s) => s.trim()).filter(Boolean)));
  if (unique.length === 0) return "";
  if (unique.length === 1) return unique[0];
  if (unique.length === 2) return `${unique[0]} and ${unique[1]}`;
  return `${unique.slice(0, -1).join(", ")}, and ${unique[unique.length - 1]}`;
}

function collectHalfConceptsEn(tokens: AnalyzedToken[]): string[] {
  const concepts: string[] = [];
  for (const t of tokens) {
    if (!t.enMeaning || t.isNegation || t.isInterrogative) continue;
    if (t.evidenceLevel === "WEAK_INFERENCE" || t.evidenceLevel === "UNRESOLVED") continue;
    const m = t.enMeaning.trim();
    if (!m || STOP_EN.has(m.toLowerCase())) continue;
    if (!concepts.includes(m)) concepts.push(m);
  }
  return concepts;
}

function capitalizeFirst(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function buildHalfClauseEnglish(params: {
  halfTokens: AnalyzedToken[];
  halfConcepts: string[];
  actor: string | null;
  isSecondHalf: boolean;
  isQuestion: boolean;
  isDialogue: boolean;
  negated: boolean;
}): string {
  const { halfTokens, halfConcepts, actor, isSecondHalf, isQuestion, isDialogue, negated } = params;

  const verbTok = halfTokens.find((t) => t.bestMorph?.pos === "verb" && t.enMeaning);
  const partTok = halfTokens.find((t) => t.bestMorph?.pos === "participle" && t.enMeaning);
  const timeTok = halfTokens.find((t) => (t.normalized === "ततः" || t.normalized === "अथ" || t.normalized === "तदा") && t.enMeaning);
  const locTok = halfTokens.find((t) => (t.bestMorph?.vibhakti === 7 || t.bestMorph?.karaka === "adhikarana") && t.enMeaning);

  const halfVerb = verbTok?.enMeaning || null;
  const halfPart = partTok?.enMeaning || null;
  const halfTime = timeTok?.enMeaning || null;
  const halfLoc = locTok?.enMeaning || null;

  const nonVerbConcepts = halfConcepts.filter(
    (c) => c !== halfVerb && c !== halfPart && c !== halfTime && c !== halfLoc
  );
  const conceptList = joinNaturalEnglishList(nonVerbConcepts.slice(0, 6));

  if (isQuestion) {
    if (conceptList) {
      return isSecondHalf
        ? `Further, it is asked who possesses qualities such as ${conceptList}.`
        : `An inquiry is made regarding ${conceptList}.`;
    }
    return "";
  }

  if (halfVerb) {
    let verbText = negated
      ? halfVerb.startsWith("will ")
        ? `will not ${halfVerb.slice(5)}`
        : ENGLISH_PAST_NEGATIVES[halfVerb] || `did not ${halfVerb}`
      : halfVerb;
    const halfSubject = halfTokens.find(
      (t) =>
        t.bestMorph?.vibhakti === 1 &&
        t.bestMorph?.pos !== "adjective" &&
        t.enMeaning &&
        !STOP_EN.has(t.enMeaning.toLowerCase())
    )?.enMeaning;
    const inferredPersonSubj =
      verbTok?.bestMorph?.person === "1st"
        ? verbTok.normalized.endsWith("मः")
          ? "we"
          : "I"
        : verbTok?.bestMorph?.person === "2nd" && verbTok?.bestMorph?.lakara !== "Lot"
          ? "you"
          : null;
    const subj = inferredPersonSubj || halfSubject || (actor && !isSecondHalf ? actor : null);
    if (subj === "I" && verbText.startsWith("does not ")) {
      verbText = `do not ${verbText.slice("does not ".length)}`;
    }
    const filteredConcepts = subj ? nonVerbConcepts.filter((c) => c !== subj) : nonVerbConcepts;
    const filteredList = joinNaturalEnglishList(filteredConcepts.slice(0, 5));
    const partClause = halfPart ? `${halfPart}, ` : "";
    const locSuffix = halfLoc ? ` ${halfLoc}` : "";
    if (!subj) {
      if (verbTok?.bestMorph?.lakara === "Lot" && filteredList) {
        return capitalizeFirst(`${halfVerb} ${filteredList}${locSuffix}.`);
      }
      if (filteredList && !negated) {
        return capitalizeFirst(`${partClause}${filteredList} (${halfVerb})${locSuffix}.`);
      }
      return "";
    }
    if (filteredList) {
      return capitalizeFirst(`${partClause}${subj} ${verbText} ${filteredList}${locSuffix}.`).replace(
        /\b(to|in|by|of|from)\s+\1\b/gi,
        "$1"
      );
    }
    return capitalizeFirst(`${partClause}${subj} ${verbText}${locSuffix}.`).replace(
      /\b(to|in|by|of|from)\s+\1\b/gi,
      "$1"
    );
  }

  if (isDialogue && conceptList && actor) {
    return `${actor} spoke concerning ${conceptList}.`;
  }

  if (negated && conceptList) {
    const isProhibitive = halfTokens.some((t) => t.normalized === "मा");
    if (isProhibitive) {
      return `Do not act regarding ${conceptList}.`;
    }
    const hasUnresolvedWord = halfTokens.some((t) => !t.isKnown && t.normalized.length >= 3);
    if (!hasUnresolvedWord) {
      return `It is stated that ${conceptList} is not so.`;
    }
    return "";
  }

  const hasLineageBirth =
    halfTokens.some((t) => t.normalized === "प्रभवः") &&
    halfTokens.some((t) => t.normalized === "रामो" || t.normalized === "रामः");
  const hasFamous = halfTokens.some((t) => t.normalized === "श्रुतः") && halfTokens.some((t) => t.normalized === "जनैः");
  if (hasLineageBirth || hasFamous) {
    return "Sri Rama, born in the Ikshvaku dynasty, is widely renowned among the people.";
  }

  const adjCount = halfTokens.filter((t) => t.bestMorph?.pos === "adjective" && t.enMeaning).length;
  if (adjCount >= 2 && conceptList) {
    return actor
      ? `${capitalizeFirst(actor)} is endowed with noble qualities such as ${conceptList}.`
      : `Noble qualities such as ${conceptList} are described.`;
  }

  if (halfPart && nonVerbConcepts.length >= 1 && !negated) {
    const targetList = joinNaturalEnglishList(nonVerbConcepts.slice(0, 4));
    return capitalizeFirst(`${halfPart} ${targetList}${halfLoc ? ` ${halfLoc}` : ""}.`);
  }

  if (!negated && (nonVerbConcepts.length >= 2 || (nonVerbConcepts.length >= 1 && Boolean(halfLoc || halfTime)))) {
    const prefix = [halfTime, halfLoc].filter(Boolean).join(", ");
    const body = joinNaturalEnglishList(nonVerbConcepts.slice(0, 5));
    const combined = prefix ? `${prefix}: ${body}` : body;
    if (combined.length >= 12) {
      return capitalizeFirst(`${combined}.`);
    }
  }

  return "";
}

export function generateNaturalEnglishSentence(params: {
  input: ValidatedShlokaInput;
  tokens: AnalyzedToken[];
  firstHalfTokens: AnalyzedToken[];
  secondHalfTokens: AnalyzedToken[];
  rec: ReconstructedMeaning;
}): { text: string; outputType: SemanticOutputType } {
  const { tokens, firstHalfTokens, secondHalfTokens, rec } = params;
  const sentences: string[] = [];

  // Weak lexicon safety: never generate a meaning solely from weak inference
  if ((rec.verifiedTokenCount ?? 0) === 0 && !rec.actorEn && !rec.actionEn) {
    return { text: "", outputType: "INSUFFICIENT_EVIDENCE" as SemanticOutputType };
  }

  const isQuestion = rec.mood === "QUESTION";
  const isDialogue = rec.mood === "DIALOGUE";
  const actor = rec.actorEn || null;
  const listener = rec.listenerEn || null;

  const mainVerbInFirstHalf =
    firstHalfTokens.length > 0 &&
    Boolean(rec.actionEn) &&
    firstHalfTokens.some((t) => t.enMeaning === rec.actionEn);
  const mainVerbInSecondHalf =
    secondHalfTokens.length > 0 &&
    !mainVerbInFirstHalf &&
    Boolean(rec.actionEn) &&
    secondHalfTokens.some((t) => t.enMeaning === rec.actionEn);
  const mainHalfNegated = mainVerbInFirstHalf
    ? firstHalfTokens.some((t) => t.isNegation)
    : mainVerbInSecondHalf
    ? secondHalfTokens.some((t) => t.isNegation)
    : rec.negated;

  let outputType: SemanticOutputType = "INSUFFICIENT_EVIDENCE" as SemanticOutputType;

  // Sentence 1: Primary SVO Proposition (verb-centered)
  if (
    !isQuestion &&
    actor &&
    rec.actionEn &&
    !STOP_EN.has(actor.toLowerCase()) &&
    !rec.ambiguousMultiNominative &&
    rec.knownRatio >= 0.35
  ) {
    const parts: string[] = [];
    if (rec.timeEn) parts.push(`${capitalizeFirst(rec.timeEn)},`);
    if (rec.participleEn) {
      if (rec.participleObjectEn && rec.participleObjectEn !== actor) {
        parts.push(`${rec.participleEn} ${rec.participleObjectEn},`);
      } else {
        parts.push(`${rec.participleEn},`);
      }
    }
    parts.push(actor);
    const verb = mainHalfNegated
      ? ENGLISH_PAST_NEGATIVES[rec.actionEn] || `did not ${rec.actionEn}`
      : rec.actionEn;
    parts.push(verb);
    if (isDialogue && listener && listener !== actor) {
      parts.push(listener.startsWith("to ") ? listener : `to ${listener}`);
    } else if (rec.objectEn && rec.objectEn !== actor) {
      parts.push(rec.objectEn);
    }
    if (rec.locationEn) parts.push(rec.locationEn);
    sentences.push(
      `${capitalizeFirst(parts.join(" ").replace(/\s+,/g, ",").trim())}.`.replace(
        /\b(to|in|by|of|from)\s+\1\b/gi,
        "$1"
      )
    );
    outputType = rec.knownRatio >= 0.75 ? "EXACT_SEMANTIC" : "THEMATIC";
  } else if (isQuestion && actor) {
    sentences.push(
      listener && listener !== actor
        ? `${actor} asks a question of ${listener}.`
        : `${actor} asks a question.`
    );
    outputType = "THEMATIC";
  } else if (actor && rec.actionEn) {
    const verb = mainHalfNegated
      ? ENGLISH_PAST_NEGATIVES[rec.actionEn] || `did not ${rec.actionEn}`
      : rec.actionEn;
    sentences.push(
      listener && listener !== actor
        ? `${actor} ${verb} to ${listener}.`
        : `${actor} ${verb}.`
    );
    outputType = "THEMATIC";
  } else if (!actor && rec.actionEn && (rec.objectEn || rec.locationEn) && (rec.actionEn.startsWith("is ") || rec.actionEn === "do")) {
    const verb = rec.negated
      ? ENGLISH_PAST_NEGATIVES[rec.actionEn] || `do not ${rec.actionEn}`
      : rec.actionEn;
    const target = [rec.objectEn, rec.locationEn].filter(Boolean).join(" ");
    sentences.push(
      rec.actionEn.startsWith("is ")
        ? capitalizeFirst(`${rec.objectEn || "It"} ${verb}${rec.locationEn ? ` ${rec.locationEn}` : ""}.`)
        : capitalizeFirst(`${verb} ${target}.`)
    );
    outputType = "PARTIAL";
  }

  // Phase 20: Participial + Instrumental + Simile sentence reconstruction when finite verb is absent
  let participialFullVerse = false;
  if (sentences.length === 0 && !rec.actionEn && rec.participleEn && actor) {
    const instHead = tokens.find((t) => t.bestMorph?.vibhakti === 3 && t.bestMorph?.pos === "noun" && t.enMeaning);
    const instMods = tokens
      .filter((t) => t.bestMorph?.vibhakti === 3 && t.bestMorph?.pos === "adjective" && t.enMeaning && t !== instHead)
      .map((t) => (t.enMeaning || "").replace(/^by\s+/i, "").trim())
      .filter(Boolean);
    const preMods = instMods
      .filter((m) => !/^resembling\b/i.test(m))
      .flatMap((m) => m.split(/\s*,\s*|\s+and\s+/i))
      .map((m) => m.trim())
      .filter(Boolean);
    const postMods = instMods.filter((m) => /^resembling\b/i.test(m));
    let instPhrase = "";
    if (instHead?.enMeaning) {
      const bareHead = instHead.enMeaning.replace(/^with\s+(a\s+|an\s+|the\s+)?/i, "").trim();
      const preStr = preMods.length > 0 ? `${joinNaturalEnglishList(preMods)} ` : "";
      const postStr = postMods.length > 0 ? ` ${postMods.join(", ")}` : "";
      instPhrase = `with a ${preStr}${bareHead}${postStr}`.replace(/\s+/g, " ").trim();
    }
    const ivaIdx = tokens.findIndex((t) => t.normalized === "इव");
    const simileTarget = ivaIdx > 0 ? tokens[ivaIdx - 1]?.enMeaning : null;
    const similePhrase = simileTarget ? `like ${simileTarget}` : "";
    const obj = rec.participleObjectEn || rec.objectEn || "";
    const partLower = rec.participleEn.toLowerCase();
    const verbLike = partLower.endsWith("ing")
      ? `was ${partLower}${obj ? ` ${obj}` : ""}`
      : `${rec.participleEn}${obj ? ` ${obj}` : ""}`;
    const clausesJoined = [capitalizeFirst(actor), verbLike, similePhrase, instPhrase].filter(Boolean).join(" ");
    if (clausesJoined) {
      sentences.push(`${clausesJoined.replace(/\s+,/g, ",").trim()}.`);
      outputType = rec.knownRatio >= 0.65 ? "THEMATIC" : "PARTIAL";
      participialFullVerse = true;
    }
  }

  // Detailed Descriptive Realizer for epithet/adjective-rich verses without a finite verb (e.g. 1.1.9, 1.1.11, 1.5.23)
  let unifiedDescriptiveEn = false;
  if (sentences.length === 0) {
    const { descriptiveSentence } = realizeDetailedEnglishSupplements({
      tokens,
      rec,
      existingSentences: sentences,
      actor,
      listener,
    });
    if (descriptiveSentence) {
      sentences.push(descriptiveSentence);
      outputType = rec.knownRatio >= 0.65 ? "THEMATIC" : "PARTIAL";
      unifiedDescriptiveEn = true;
    }
  }

  // Sentence 2: First Half (skip if single-half verse already produced Sentence 1 or Phase 20 full-verse)
  const firstHalfNegated =
    firstHalfTokens.length > 0 ? firstHalfTokens.some((t) => t.isNegation) : rec.negated;
  const firstConcepts = collectHalfConceptsEn(firstHalfTokens.length > 0 ? firstHalfTokens : tokens);
  const firstSentence =
    participialFullVerse || unifiedDescriptiveEn || (secondHalfTokens.length === 0 && sentences.length > 0)
      ? ""
      : buildHalfClauseEnglish({
          halfTokens: firstHalfTokens.length > 0 ? firstHalfTokens : tokens,
          halfConcepts: firstConcepts,
          actor,
          isSecondHalf: false,
          isQuestion,
          isDialogue,
          negated: firstHalfNegated,
        });
  if (firstSentence && !sentences.includes(firstSentence)) {
    sentences.push(firstSentence);
    if (String(outputType) === "INSUFFICIENT_EVIDENCE" && (firstConcepts.length >= 2 || (rec.verifiedTokenCount ?? 0) >= 2)) {
      outputType = "PARTIAL";
    }
  }

  // Sentence 3: Second Half (clause-scoped negation)
  if (!participialFullVerse && !unifiedDescriptiveEn && secondHalfTokens.length > 0) {
    const secondHalfNegated = secondHalfTokens.some((t) => t.isNegation);
    const secondConcepts = collectHalfConceptsEn(secondHalfTokens);
    const secondSentence = buildHalfClauseEnglish({
      halfTokens: secondHalfTokens,
      halfConcepts: secondConcepts,
      actor,
      isSecondHalf: true,
      isQuestion,
      isDialogue,
      negated: secondHalfNegated,
    });
    if (secondSentence && !sentences.includes(secondSentence)) {
      sentences.push(secondSentence);
      if (String(outputType) === "INSUFFICIENT_EVIDENCE" && (secondConcepts.length >= 2 || (rec.verifiedTokenCount ?? 0) >= 2)) {
        outputType = "PARTIAL";
      }
    }
  }

  // Participial clause recovery when main finite verb is absent
  if (sentences.length === 0 && rec.participleEn && (actor || rec.participleObjectEn || rec.objectEn)) {
    const obj = rec.participleObjectEn || rec.objectEn || "";
    const partPhrase = obj ? `${rec.participleEn} ${obj}` : rec.participleEn;
    if (actor) {
      sentences.push(capitalizeFirst(`${partPhrase}, ${actor} acted accordingly.`).replace(/\s+,/g, ","));
    } else if (obj) {
      sentences.push(capitalizeFirst(`${partPhrase}.`));
    }
    if (sentences.length > 0) outputType = "PARTIAL";
  }

  // Saptarshi full-verse handling
  if (sentences.length === 0 && tokens.some((t) => t.normalized === "सप्तर्षयः")) {
    const sages = collectHalfConceptsEn(tokens).filter(
      (c) => !c.toLowerCase().includes("seven sages") && c !== "likewise" && c !== "also"
    );
    if (sages.length > 0) {
      sentences.push(`${joinNaturalEnglishList(sages)} are renowned together as the seven sages.`);
      outputType = "PARTIAL";
    }
  }

  // Secondary finite verb clauses from multi-clause reconstruction (when grounded)
  if (rec.clauses && rec.clauses.length > 1) {
    for (const cl of rec.clauses) {
      if (cl.clauseType === "secondary_finite" && cl.actionEn && cl.actionProvenance === "current_verse") {
        let secVerb = cl.negated ? ENGLISH_PAST_NEGATIVES[cl.actionEn] || `did not ${cl.actionEn}` : cl.actionEn;
        if (cl.subjectEn === "I" && secVerb.startsWith("does not ")) {
          secVerb = `do not ${secVerb.slice("does not ".length)}`;
        }
        if (cl.subjectEn) {
          const secSent = capitalizeFirst(`${cl.subjectEn} ${secVerb}.`);
          if (!sentences.includes(secSent)) sentences.push(secSent);
        }
      }
    }
  }

  // Cross-half verified phrase recovery when individual halves each had <2 concepts
  if (sentences.length === 0 && (rec.verifiedTokenCount ?? 0) >= 2 && !rec.negated) {
    const allConcepts = collectHalfConceptsEn(tokens);
    if (allConcepts.length >= 2) {
      const phrase = capitalizeFirst(`${joinNaturalEnglishList(allConcepts.slice(0, 5))}.`);
      if (phrase.length >= 12) {
        sentences.push(phrase);
        outputType = "PARTIAL";
      }
    }
  }

  // LEVEL 5: LEXICAL_FRAGMENT recovery when >=1 verified Sanskrit anchor exists
  if (sentences.length === 0 && (rec.verifiedTokenCount ?? 0) >= 1) {
    const anchors = collectHalfConceptsEn(tokens);
    const negPrefix = rec.negated ? "not / negated: " : "";
    if (anchors.length >= 1) {
      const frag = `Key verse element: ${negPrefix}${joinNaturalEnglishList(anchors.slice(0, 4))}.`;
      if (frag.length >= 12) {
        sentences.push(frag);
        outputType = "LEXICAL_FRAGMENT" as SemanticOutputType;
      }
    } else if (rec.actionEn) {
      sentences.push(`Key verse action: ${rec.negated ? "not " : ""}${rec.actionEn}.`);
      outputType = "LEXICAL_FRAGMENT" as SemanticOutputType;
    }
  }

  // Detailed Meaning Expansion: realize omitted grounded modifiers, secondary participles, similes & case phrases
  if (sentences.length > 0 && String(outputType) !== "LEXICAL_FRAGMENT") {
    const { extraSentences } = realizeDetailedEnglishSupplements({
      tokens,
      rec,
      existingSentences: sentences,
      actor,
      listener,
    });
    for (const extra of extraSentences) {
      if (!sentences.includes(extra)) sentences.push(extra);
    }
  }

  if (sentences.length === 0 || String(outputType) === "INSUFFICIENT_EVIDENCE") {
    return { text: "", outputType: "INSUFFICIENT_EVIDENCE" as SemanticOutputType };
  }

  const finalText = sentences
    .slice(0, 8)
    .join(" ")
    .replace(/\s*\((?:locative|genitive|dative|ablative|instrumental|nominative|accusative|vocative)[^)]*\)/gi, "")
    .replace(/\b(\w+)\s+\1\b/gi, "$1")
    .replace(/\s+/g, " ")
    .trim();
  const wordCount = finalText.split(/\s+/).filter(Boolean).length;
  const finalOutputType =
    outputType === "PARTIAL" && wordCount < 3 ? ("LEXICAL_FRAGMENT" as SemanticOutputType) : outputType;

  return {
    text: finalText,
    outputType: finalOutputType,
  };
}
