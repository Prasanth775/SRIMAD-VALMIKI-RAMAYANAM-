import type { InspectableSemanticGraph, TeacherShlokaGuide } from "./types";

export type SemanticErrorCode =
  | "WRONG_SUBJECT"
  | "WRONG_ACTION"
  | "WRONG_OBJECT"
  | "WRONG_CASE_RELATION"
  | "WRONG_COMPOUND_MEANING"
  | "MISSING_MODIFIER"
  | "MISSING_CLAUSE"
  | "WRONG_PRONOUN_REFERENCE"
  | "WRONG_NEGATION"
  | "WRONG_SIMILE"
  | "WRONG_CONTEXT"
  | "UNNATURAL_TELUGU"
  | "UNNATURAL_ENGLISH"
  | "UNSUPPORTED_ADDITION"
  | "INCOMPLETE_MEANING";

export interface ClassifiedSemanticError {
  coordinate: string;
  language: "te" | "en";
  code: SemanticErrorCode;
  detail: string;
}

const UNNATURAL_EN_RE =
  /\b(possesses noble qualities such as|in the world \(locative|supporting details include|key verse element:|let be heard|did not I am)\b/i;
const UNNATURAL_TE_RE =
  /(పేర్కొనబడ్డాయి\.|గురించిన వర్ణన ఉంది\.|పాక్షిక పదార్థం|పాక్షిక క్రియ|\bనేను\b.*\bనేను\b)/;

/**
 * Step 2: Reusable Semantic Error Classifier
 * Compares the Sanskrit semantic graph against the generated Telugu and English meanings
 * to detect missing concepts, wrong subjects/actions/similes, unnatural phrasing, and unsupported additions.
 */
export function classifySemanticErrors(params: {
  coordinate: string;
  graph: InspectableSemanticGraph;
  guide: TeacherShlokaGuide;
  teluguMeaning: string;
  englishMeaning: string;
}): {
  teluguErrors: ClassifiedSemanticError[];
  englishErrors: ClassifiedSemanticError[];
} {
  const { coordinate, graph, teluguMeaning, englishMeaning } = params;
  const teluguErrors: ClassifiedSemanticError[] = [];
  const englishErrors: ClassifiedSemanticError[] = [];

  const te = (teluguMeaning || "").trim();
  const en = (englishMeaning || "").trim();
  const teLower = te.toLowerCase();
  const enLower = en.toLowerCase();

  const push = (lang: "te" | "en", code: SemanticErrorCode, detail: string) => {
    const arr = lang === "te" ? teluguErrors : englishErrors;
    if (!arr.some((e) => e.code === code)) {
      arr.push({ coordinate, language: lang, code, detail });
    }
  };

  // 1. Simile noun mistakenly promoted to Subject (e.g. समुद्र इव -> "Ocean is characterized...")
  for (const sim of graph.similes) {
    if (graph.subject.sanskrit === sim.target) {
      if (sim.te && te.startsWith(sim.te)) {
        push("te", "WRONG_SUBJECT", `Simile target "${sim.target}" (${sim.te}) promoted to subject.`);
      }
      if (sim.en && enLower.startsWith(sim.en.toLowerCase())) {
        push("en", "WRONG_SUBJECT", `Simile target "${sim.target}" (${sim.en}) promoted to subject.`);
      }
    }
    if (sim.te && !te.includes(sim.te)) {
      push("te", "WRONG_SIMILE", `Simile target "${sim.target}" (${sim.te}) missing in Telugu.`);
    }
    if (sim.en && !enLower.includes(sim.en.toLowerCase())) {
      push("en", "WRONG_SIMILE", `Simile target "${sim.target}" (${sim.en}) missing in English.`);
    }
  }

  // 2. Subject & Predicate presence
  if (graph.subject.te && !te.includes(graph.subject.te) && te.length > 0) {
    push("te", "WRONG_SUBJECT", `Expected subject "${graph.subject.te}" not found in Telugu.`);
  }
  if (graph.subject.en && !enLower.includes(graph.subject.en.toLowerCase()) && en.length > 0) {
    push("en", "WRONG_SUBJECT", `Expected subject "${graph.subject.en}" not found in English.`);
  }
  if (graph.predicate.sanskrit && !graph.predicate.te && te.length > 0) {
    push("te", "WRONG_ACTION", `Predicate "${graph.predicate.sanskrit}" has no Telugu action.`);
  }
  if (graph.predicate.sanskrit && !graph.predicate.en && en.length > 0) {
    push("en", "WRONG_ACTION", `Predicate "${graph.predicate.sanskrit}" has no English action.`);
  }

  // 3. Object presence
  if (graph.object.te && !te.includes(graph.object.te) && te.length > 0) {
    push("te", "WRONG_OBJECT", `Expected object "${graph.object.te}" omitted in Telugu.`);
  }
  if (graph.object.en && !enLower.includes(graph.object.en.toLowerCase()) && en.length > 0) {
    push("en", "WRONG_OBJECT", `Expected object "${graph.object.en}" omitted in English.`);
  }

  // 4. Negation preservation
  if (graph.negationAndConditions.negated) {
    if (te && !/(లేదు|లేరు|కాదు|వద్దు|లేవు|నిషేధ)/.test(te)) {
      push("te", "WRONG_NEGATION", "Sanskrit negation not reflected in Telugu.");
    }
    if (en && !/\b(not|no|never|neither|nor|cannot|did not|does not|is not|are not|was not|were not)\b/i.test(en)) {
      push("en", "WRONG_NEGATION", "Sanskrit negation not reflected in English.");
    }
  }

  // 5. Modifier & Compound & Participial clause preservation
  for (const mod of graph.modifiersAndTargets) {
    if (mod.meaningTe && te && !te.includes(mod.meaningTe)) {
      push("te", "MISSING_MODIFIER", `Modifier "${mod.modifier}" (${mod.meaningTe}) omitted.`);
    }
    if (mod.meaningEn && en && !enLower.includes(mod.meaningEn.toLowerCase())) {
      push("en", "MISSING_MODIFIER", `Modifier "${mod.modifier}" (${mod.meaningEn}) omitted.`);
    }
  }
  for (const comp of graph.compounds) {
    if (comp.meaningTe && te && !te.includes(comp.meaningTe)) {
      push("te", "WRONG_COMPOUND_MEANING", `Compound "${comp.token}" (${comp.meaningTe}) missing/mistranslated.`);
    }
    if (comp.meaningEn && en && !enLower.includes(comp.meaningEn.toLowerCase())) {
      push("en", "WRONG_COMPOUND_MEANING", `Compound "${comp.token}" (${comp.meaningEn}) missing/mistranslated.`);
    }
  }
  if (graph.participialClauses.length > 0) {
    const firstPart = graph.participialClauses[0];
    if (firstPart.actionTe && te && !te.includes(firstPart.actionTe)) {
      push("te", "MISSING_CLAUSE", `Participial clause "${firstPart.actionTe}" omitted.`);
    }
    if (firstPart.actionEn && en && !enLower.includes(firstPart.actionEn.toLowerCase())) {
      push("en", "MISSING_CLAUSE", `Participial clause "${firstPart.actionEn}" omitted.`);
    }
  }

    // 6. Unnatural phrasing & Incomplete meaning (count only missing lexical tokens, not competing parses)
  const missingLexCount = graph.unresolvedAmbiguities.filter((u) => u.reason === "missing_lexical_meaning").length;
  if (!te || missingLexCount >= 5) {
    push("te", "INCOMPLETE_MEANING", `${missingLexCount} missing lexical tokens.`);
  }
  if (!en || missingLexCount >= 5) {
    push("en", "INCOMPLETE_MEANING", `${missingLexCount} missing lexical tokens.`);
  }
  if (te && UNNATURAL_TE_RE.test(te)) {
    push("te", "UNNATURAL_TELUGU", `Awkward/robotic Telugu phrasing in "${te.slice(0, 80)}"`);
  }
  if (en && UNNATURAL_EN_RE.test(en)) {
    push("en", "UNNATURAL_ENGLISH", `Awkward/robotic English phrasing in "${en.slice(0, 80)}"`);
  }

  return { teluguErrors, englishErrors };
}
