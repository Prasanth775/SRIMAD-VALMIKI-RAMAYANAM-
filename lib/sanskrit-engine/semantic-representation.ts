import type { TokenUnderstanding } from "./morphology-candidates";
import type { PadachhedaResult } from "./padachheda";
import type { AnvayaStructure } from "./anvaya-engine";
import type { ShlokaIntermediateRepresentation } from "./context-engine";

export interface MeaningCandidate {
  meaning: string;
  source: string;
  confidence: number;
  status: "VERIFIED" | "CONTEXTUAL_CANDIDATE";
}

export interface EpithetResolution {
  surface: string;
  canonicalEntity: string;
  en: string;
  te: string;
  source: string;
}

export interface ShlokaMeaningRepresentation {
  coordinate: string;
  mainAction: { token: string; root?: string; en?: string | null; te?: string | null } | null;
  agent: { token: string; en?: string | null; te?: string | null } | null;
  object: { token: string; en?: string | null; te?: string | null } | null;
  relevantAttributes: Array<{ token: string; role: string; en?: string | null; te?: string | null }>;
  negation: { present: boolean; tokens: string[] };
  relationships: string[];
  contextualEntities: string[];
  uncertainty: {
    unresolvedTokenCount: number;
    ambiguousTokenCount: number;
    completeness: "COMPLETE" | "PARTIAL" | "INSUFFICIENT";
  };
}

const EPITHET_MAP: Record<string, { entity: string; en: string; te: string }> = {
  "राघव": { entity: "Rama", en: "Raghava (descendant of Raghu, Rama)", te: "రాఘవుడు (శ్రీరాముడు)" },
  "राघवः": { entity: "Rama", en: "Raghava (Rama)", te: "రాఘవుడు (శ్రీరాముడు)" },
  "दाशरथिः": { entity: "Rama", en: "son of Dasharatha (Rama)", te: "దశరథ కుమారుడు (శ్రీరాముడు)" },
  "काकुत्स्थः": { entity: "Rama", en: "Kakutstha (Rama)", te: "కాకుత్స్థుడు (శ్రీరాముడు)" },
  "मैथिली": { entity: "Sita", en: "Maithili (princess of Mithila, Sita)", te: "మైథిలి (సీతాదేవి)" },
  "मैथिलीम्": { entity: "Sita", en: "Maithili (Sita)", te: "మైథిలిని (సీతాదేవిని)" },
  "जानकी": { entity: "Sita", en: "Janaki (daughter of Janaka, Sita)", te: "జానకి (సీతాదేవి)" },
  "वैदेही": { entity: "Sita", en: "Vaidehi (Sita)", te: "వైదేహి (సీతాదేవి)" },
  "सौमित्रिः": { entity: "Lakshmana", en: "Saumitri (son of Sumitra, Lakshmana)", te: "సౌమిత్రి (లక్ష్మణుడు)" },
  "मारुतिः": { entity: "Hanuman", en: "Maruti (son of Maruta/Vayu, Hanuman)", te: "మారుతి (హనుమంతుడు)" },
  "कपिश्रेष्ठः": { entity: "Hanuman", en: "foremost among Vanaras", te: "వానరశ్రేష్ఠుడు" },
  "वानरः": { entity: "Vanara", en: "the Vanara", te: "వానరుడు" },
  "दशग्रीवः": { entity: "Ravana", en: "Dashagriva (ten-necked Ravana)", te: "దశగ్రీవుడు (రావణుడు)" },
};

const UPASARGA_PREFIXES = ["प्र", "उप", "वि", "सम्", "नि", "अभि", "परि", "आ"];

export function resolveEpithetOrName(token: string): EpithetResolution | null {
  const norm = (token || "").normalize("NFC").trim();
  const hit = EPITHET_MAP[norm];
  if (!hit) return null;
  return {
    surface: norm,
    canonicalEntity: hit.entity,
    en: hit.en,
    te: hit.te,
    source: "ramayana_epithet_lexicon",
  };
}

export function detectUpasargaPrefix(token: string): { prefix: string; remainder: string } | null {
  const norm = (token || "").normalize("NFC").trim();
  for (const p of UPASARGA_PREFIXES) {
    if (norm.startsWith(p) && norm.length >= p.length + 2) {
      return { prefix: p, remainder: norm.slice(p.length) };
    }
  }
  return null;
}

export function buildShlokaMeaningRepresentation(
  imr: ShlokaIntermediateRepresentation,
  padachheda: PadachhedaResult,
  anvaya: AnvayaStructure
): ShlokaMeaningRepresentation {
  const bySurface = new Map<string, TokenUnderstanding>();
  for (const t of padachheda.tokenAnalyses) {
    bySurface.set(t.normalizedToken, t);
  }

  let mainAction: ShlokaMeaningRepresentation["mainAction"] = null;
  if (anvaya.verbs.length > 0) {
    const vTok = anvaya.verbs[0];
    const u = bySurface.get(vTok);
    const root = u?.morphCandidates.find((c) => c.root)?.root;
    if (u?.knownInLexicon || root) {
      mainAction = {
        token: vTok,
        root,
        en: u?.englishMeaning || null,
        te: u?.teluguMeaning || null,
      };
    }
  }

  let agent: ShlokaMeaningRepresentation["agent"] = null;
  for (const sTok of anvaya.subjects) {
    const u = bySurface.get(sTok);
    const ep = resolveEpithetOrName(sTok);
    if (u?.knownInLexicon || ep) {
      agent = {
        token: sTok,
        en: u?.englishMeaning || ep?.en || null,
        te: u?.teluguMeaning || ep?.te || null,
      };
      break;
    }
  }

  let object: ShlokaMeaningRepresentation["object"] = null;
  for (const oTok of anvaya.objects) {
    const u = bySurface.get(oTok);
    const ep = resolveEpithetOrName(oTok);
    if (u?.knownInLexicon || ep) {
      object = {
        token: oTok,
        en: u?.englishMeaning || ep?.en || null,
        te: u?.teluguMeaning || ep?.te || null,
      };
      break;
    }
  }

  const relevantAttributes: ShlokaMeaningRepresentation["relevantAttributes"] = [];
  for (const mTok of anvaya.modifiers) {
    const u = bySurface.get(mTok);
    if (u?.knownInLexicon) {
      relevantAttributes.push({
        token: mTok,
        role: u.morphCandidates[0]?.karaka || "modifier",
        en: u.englishMeaning,
        te: u.teluguMeaning,
      });
    }
  }

  const relationships: string[] = [];
  if (agent && mainAction) relationships.push(`agent(${agent.token}) -> action(${mainAction.token})`);
  if (mainAction && object) relationships.push(`action(${mainAction.token}) -> object(${object.token})`);

  const entities = new Set<string>(imr.entitiesDetected);
  for (const t of padachheda.tokenAnalyses) {
    const ep = resolveEpithetOrName(t.normalizedToken);
    if (ep) entities.add(ep.canonicalEntity);
  }

  const unresolvedTokenCount = padachheda.tokenAnalyses.filter((t) => !t.knownInLexicon && !resolveEpithetOrName(t.normalizedToken)).length;
  const ambiguousTokenCount = padachheda.tokenAnalyses.filter((t) => t.morphCandidates.length > 1).length;

  const completeness: ShlokaMeaningRepresentation["uncertainty"]["completeness"] =
    mainAction && agent && unresolvedTokenCount === 0
      ? "COMPLETE"
      : mainAction || agent || object || relevantAttributes.length > 0
        ? "PARTIAL"
        : "INSUFFICIENT";

  return {
    coordinate: imr.coordinate,
    mainAction,
    agent,
    object,
    relevantAttributes,
    negation: { present: anvaya.negations.length > 0, tokens: anvaya.negations },
    relationships,
    contextualEntities: Array.from(entities),
    uncertainty: {
      unresolvedTokenCount,
      ambiguousTokenCount,
      completeness,
    },
  };
}
