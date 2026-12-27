import type { AnalyzedToken, SyntacticRoleAssignment } from "./types";
import { identifyVibhaktiAndKaraka } from "./vibhakti-analyzer";
import { analyzeVerbToken } from "./verb-analyzer";

/**
 * Modules 7, 8, 9: Clause-Aware Subject, Object, Agent, Recipient, Location & Time Identification
 */
const INDECLINABLE_PARTICLES = new Set([
  "इव", "यथा", "अपि", "एव", "च", "तु", "हि", "न", "इति", "ह", "वै", "खलु", "अत्र", "तत्र", "कुत्र", "एवम्",
]);

const VOCATIVE_FORMS = new Set([
  "महर्षे", "मुने", "राघव", "राम", "लक्ष्मण", "नृप", "राजन्", "ब्रह्मन्", "विभो", "प्रभो",
  "देवि", "सीते", "तात", "सौम्य", "वीर", "महाबाहो", "नृपते", "वानरश्रेष्ठ", "कपिपुङ्गव",
]);

function isLikelyGenitiveOrOblique(norm: string, vibhakti?: number): boolean {
  if (vibhakti === 3 || vibhakti === 4 || vibhakti === 5 || vibhakti === 6 || vibhakti === 7) {
    return true;
  }
  return /(?:स्य|स्याः|आयाः|आनाम्|एभ्यः|भ्यः|एषु|आसु)$/.test(norm);
}

export function assignSyntacticRoles(tokens: AnalyzedToken[]): SyntacticRoleAssignment {
  let subject: AnalyzedToken | null = null;
  let object: AnalyzedToken | null = null;
  let participleObject: AnalyzedToken | null = null;
  let agent: AnalyzedToken | null = null;
  let recipient: AnalyzedToken | null = null;
  let location: AnalyzedToken | null = null;
  let time: AnalyzedToken | null = null;
  let mainVerb: AnalyzedToken | null = null;
  let instrument: AnalyzedToken | null = null;
  let ablative: AnalyzedToken | null = null;
  const participles: AnalyzedToken[] = [];
  const modifiers: AnalyzedToken[] = [];
  const vocatives: AnalyzedToken[] = [];
  const genitives: AnalyzedToken[] = [];
  const secondaryVerbs: AnalyzedToken[] = [];

  const nominatives: AnalyzedToken[] = [];
  const accusatives: Array<{ idx: number; tok: AnalyzedToken }> = [];
  let mainVerbIdx = -1;
  let firstParticipleIdx = -1;

  let quotedVerbCandidate: { tok: AnalyzedToken; idx: number } | null = null;
  let unattestedVerbCandidate: { tok: AnalyzedToken; idx: number } | null = null;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const vInfo = tok.bestMorph?.pos === "noun" ? null : analyzeVerbToken(tok);
    if (vInfo) {
      const isQuotedByIti = tokens[i + 1]?.normalized === "इति";
      const hasMeaning = Boolean(tok.isKnown && (tok.teMeaning || tok.enMeaning));
      if (isQuotedByIti) {
        if (!quotedVerbCandidate) quotedVerbCandidate = { tok, idx: i };
        secondaryVerbs.push(tok);
      } else if (!hasMeaning) {
        if (!unattestedVerbCandidate) unattestedVerbCandidate = { tok, idx: i };
        secondaryVerbs.push(tok);
      } else if (!mainVerb) {
        mainVerb = tok;
        mainVerbIdx = i;
      } else {
        secondaryVerbs.push(tok);
      }
      continue;
    }
    if (tok.bestMorph?.pos === "participle") {
      participles.push(tok);
      if (firstParticipleIdx === -1) firstParticipleIdx = i;
      continue;
    }

    const { vibhakti, karaka } = identifyVibhaktiAndKaraka(tok);
    const isSimileTarget =
      tokens[i + 1]?.normalized === "इव" || tokens[i + 1]?.normalized === "यथा";
    const isInanimateSpeechObject =
      tok.normalized === "वचः" || tok.normalized === "वाक्यम्" || tok.normalized === "वचनम्";
    const isParticle =
      tok.bestMorph?.pos === "indeclinable" || INDECLINABLE_PARTICLES.has(tok.normalized);
    const isObliqueCase = isLikelyGenitiveOrOblique(tok.normalized, vibhakti ?? undefined);

    const isSimileArgument =
      tokens[i - 1]?.normalized === "इव" || tokens[i - 1]?.normalized === "यथा";

    if (tok.normalized === "ततः" || tok.normalized === "अथ" || tok.normalized === "तदा" || tok.normalized === "सर्वदा" || tok.normalized === "सदा") {
      if (!time) time = tok;
    } else if (karaka === "sambodhana" || vibhakti === 8 || VOCATIVE_FORMS.has(tok.normalized)) {
      vocatives.push(tok);
    } else if (karaka === "adhikarana" || vibhakti === 7) {
      if (!location) location = tok;
    } else if (karaka === "sampradana" || vibhakti === 4) {
      if (!recipient) recipient = tok;
    } else if (karaka === "karana" || vibhakti === 3) {
      if (!isSimileArgument && !instrument) instrument = tok;
      if (tok.isKnown && !isSimileArgument) modifiers.push(tok);
    } else if (karaka === "apadana" || vibhakti === 5) {
      if (!ablative) ablative = tok;
      if (tok.isKnown) modifiers.push(tok);
    } else if (karaka === "sambandha" || vibhakti === 6) {
      genitives.push(tok);
      if (tok.isKnown) modifiers.push(tok);
    } else if (
      (karaka === "karta" || vibhakti === 1) &&
      !tok.isInterrogative &&
      !isSimileTarget &&
      !isInanimateSpeechObject &&
      !isParticle &&
      !isObliqueCase
    ) {
      // Ignore bare known adjectives, simile standards (उपमान), and inanimate speech objects (वचः)
      if (!(tok.isKnown && tok.bestMorph?.pos === "adjective")) {
        nominatives.push(tok);
      } else if (tok.isKnown) {
        modifiers.push(tok);
      }
    } else if (karaka === "karma" || vibhakti === 2 || isInanimateSpeechObject) {
      accusatives.push({ idx: i, tok });
    } else if (tok.isKnown && !tok.isNegation) {
      modifiers.push(tok);
    }
  }

  if (!mainVerb && quotedVerbCandidate) {
    mainVerb = quotedVerbCandidate.tok;
    mainVerbIdx = quotedVerbCandidate.idx;
  }
  if (!mainVerb && unattestedVerbCandidate) {
    mainVerb = unattestedVerbCandidate.tok;
    mainVerbIdx = unattestedVerbCandidate.idx;
  }

  // Check if any nominative token is unknown (e.g. an unresolved character name)
  const hasUnresolvedNominative = nominatives.some((n) => !n.isKnown);

  // Known named nominatives (non-pronoun) ranked by proper-epic-name preference + Vacana agreement + proximity to mainVerb
  const namedNominatives = nominatives.filter((n) => n.isKnown && !n.isPronoun);
  const properEpicNominatives = namedNominatives.filter((n) =>
    /^(राम|सीता|लक्ष्मण|भरत|शत्रुघ्न|हनुम|रावण|वाल्मीकि|नारद|दशरथ|वसिष्ठ|विश्वामित्र|सुग्रीव|वालि|लव|कुश|विभीषण|हनुमान्)/.test(n.normalized)
  );
  const candidateNominatives = properEpicNominatives.length > 0 ? properEpicNominatives : namedNominatives;
  const nonCompoundPrefixNominatives = candidateNominatives.filter((n) => {
    const idx = tokens.indexOf(n);
    const next = idx >= 0 ? tokens[idx + 1] : undefined;
    const isBareStem = !/[ःोाी]$/.test(n.normalized);
    return !(isBareStem && next && !next.isKnown);
  });
  const finalCandidates = nonCompoundPrefixNominatives.length > 0 ? nonCompoundPrefixNominatives : candidateNominatives;
  const mainVerbNumber = mainVerb?.bestMorph?.number;
  if (finalCandidates.length > 0) {
    if (mainVerbIdx >= 0) {
      let bestScore = Infinity;
      for (const n of finalCandidates) {
        const nIdx = tokens.indexOf(n);
        const dist = Math.abs(nIdx - mainVerbIdx);
        const agreementPenalty =
          mainVerbNumber && n.bestMorph?.number && mainVerbNumber !== n.bestMorph.number ? 10 : 0;
        const score = dist + agreementPenalty;
        if (score < bestScore) {
          bestScore = score;
          agent = n;
        }
      }
    } else {
      agent = finalCandidates[0];
    }
    subject = agent;
  } else if (nominatives.length > 0) {
    subject = nominatives.find((n) => n.isKnown) || nominatives[0];
    agent = subject;
  }

  // Clause-aware accusative assignment:
  // Accusatives preceding the participle belong to the participle;
  // for the main verb, prefer the accusative nearest to mainVerbIdx.
  const mainAccusatives: Array<{ idx: number; tok: AnalyzedToken }> = [];
  for (const acc of accusatives) {
    if (firstParticipleIdx >= 0 && acc.idx < firstParticipleIdx) {
      if (!participleObject) participleObject = acc.tok;
    } else {
      mainAccusatives.push(acc);
    }
  }
  if (mainAccusatives.length > 0) {
    if (mainVerbIdx >= 0) {
      mainAccusatives.sort((a, b) => Math.abs(a.idx - mainVerbIdx) - Math.abs(b.idx - mainVerbIdx));
    }
    object = mainAccusatives[0].tok;
  }
  if (!object && participleObject && participles.length === 0) {
    object = participleObject;
    participleObject = null;
  }

  return {
    subject,
    object,
    participleObject,
    agent,
    recipient,
    location,
    time,
    mainVerb,
    participles,
    modifiers,
    instrument,
    ablative,
    vocatives,
    genitives,
    secondaryVerbs: secondaryVerbs.filter((v) => v !== mainVerb),
    hasUnresolvedNominative,
    nominativeCount: namedNominatives.length,
  };
}
