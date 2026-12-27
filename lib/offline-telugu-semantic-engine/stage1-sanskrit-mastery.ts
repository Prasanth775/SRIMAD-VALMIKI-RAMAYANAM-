import crypto from "node:crypto";
import { tokenizeSanskritShloka } from "./tokenizer";
import { analyzeTokensWithSandhiExpansion } from "./morphology-analyzer";
import { analyzeSandhi } from "./sandhi-analyzer";
import { analyzeSamasa } from "./samasa-analyzer";
import { assignSyntacticRoles } from "./syntactic-roles";
import { reconstructAnvayaOrder } from "./anvaya-reconstructor";
import { detectNegation } from "./negation-detector";

export type SargaSplit = "train" | "validation" | "test";

/**
 * Deterministic Sarga-grouped split (~70% train / ~15% validation / ~15% test)
 * so all shlokas from a held-out Sarga stay completely out of training.
 */
export function getSargaGroupedSplit(kaanda: number, sarga: number): SargaSplit {
  const hash = crypto.createHash("sha256").update(`Sarga:${kaanda}.${sarga}`).digest();
  const bucket = hash.readUInt16BE(0) % 100;
  if (bucket < 70) return "train";
  if (bucket < 85) return "validation";
  return "test";
}

export function normalizeVerseForLeakageCheck(sanskrit: string): string {
  return (sanskrit || "")
    .normalize("NFC")
    .replace(/॥[^॥]*॥/g, " ")
    .replace(/[।॥\d०-९.,;:!?'"()\[\]{}\-—]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface Stage1TokenRecord {
  surface: string;
  normalized: string;
  stem: string | null;
  dhatu: string | null;
  pos: string;
  vibhakti: number | null;
  number: string | null;
  person: string | null;
  lakara: string | null;
  karaka: string | null;
  sandhiParts: string[];
  samasaType: string;
  samasaParts: string[];
  provenance: "rule_attested" | "unresolved";
  confidence: number;
  alternativeCount: number;
}

export interface Stage1SanskritLearningRecord {
  coordinate: string;
  kaanda: number;
  sarga: number;
  shloka: number;
  split: SargaSplit;
  normalizedText: string;
  tokens: Stage1TokenRecord[];
  sentenceStructure: {
    subjectToken: string | null;
    mainVerbToken: string | null;
    objectToken: string | null;
    recipientToken: string | null;
    locationToken: string | null;
    timeToken: string | null;
    participles: string[];
    negated: boolean;
    anvayaOrder: string[];
  };
}

/**
 * Constructs a pure Sanskrit-only learning record (no Telugu/English translation).
 */
export function extractSanskritLearningRecord(params: {
  kaanda: number;
  sarga: number;
  shloka: number;
  coordinate: string;
  sourceSanskrit: string;
  split: SargaSplit;
}): Stage1SanskritLearningRecord {
  const { kaanda, sarga, shloka, coordinate, sourceSanskrit, split } = params;
  const raw = tokenizeSanskritShloka(sourceSanskrit);
  const analyzed = analyzeTokensWithSandhiExpansion(raw);
  const roles = assignSyntacticRoles(analyzed);
  const { negated } = detectNegation(analyzed);
  const anvayaOrder = reconstructAnvayaOrder(roles, analyzed);

  const tokens: Stage1TokenRecord[] = analyzed.map((t) => {
    const bm = t.bestMorph;
    const sandhi = analyzeSandhi(t.normalized);
    const samasa = analyzeSamasa(t.normalized);
    const isRuleAttested = Boolean(bm && !bm.rule?.startsWith("learned_sanskrit_model_"));
    return {
      surface: t.surface,
      normalized: t.normalized,
      stem: bm?.stem || null,
      dhatu: bm?.dhatu || null,
      pos: bm?.pos || "unknown",
      vibhakti: bm?.vibhakti ?? null,
      number: bm?.number || null,
      person: bm?.person || null,
      lakara: bm?.lakara || null,
      karaka: bm?.karaka || null,
      sandhiParts: sandhi.sandhiType !== "none" ? sandhi.parts : [],
      samasaType: samasa.isCompound ? samasa.samasaType : "none",
      samasaParts: samasa.isCompound ? samasa.components : [],
      provenance: isRuleAttested ? "rule_attested" : "unresolved",
      confidence: Number((bm?.confidence ?? 0).toFixed(2)),
      alternativeCount: t.morph.length,
    };
  });

  return {
    coordinate,
    kaanda,
    sarga,
    shloka,
    split,
    normalizedText: normalizeVerseForLeakageCheck(sourceSanskrit),
    tokens,
    sentenceStructure: {
      subjectToken: roles.agent?.normalized || roles.subject?.normalized || null,
      mainVerbToken: roles.mainVerb?.normalized || null,
      objectToken: roles.object?.normalized || null,
      recipientToken: roles.recipient?.normalized || null,
      locationToken: roles.location?.normalized || null,
      timeToken: roles.time?.normalized || null,
      participles: roles.participles.map((p) => p.normalized),
      negated,
      anvayaOrder,
    },
  };
}
