import type { AnvayaClause, MultiClauseAnvaya } from "./anvaya-parser";
import type { MorphemeAnalysis } from "./sanskrit-morphology";

function firstGloss(text: string | null): string {
  if (!text) return "";
  return text.split(",")[0].trim();
}

function formatTeluguToken(m: MorphemeAnalysis): string {
  const base = firstGloss(m.teluguMeaning);
  if (!base) return "";
  const pluralSuffix = m.number === "plural" && !base.endsWith("లు") ? "లు" : "";
  const stem = `${base}${pluralSuffix}`;

  switch (m.karaka) {
    case "karma":
      return stem.endsWith("ను") || stem.endsWith("ని") ? stem : `${stem}ను`;
    case "karana":
      return stem.endsWith("తో") ? stem : `${stem}తో`;
    case "sampradana":
      return stem.endsWith("కొరకు") ? stem : `${stem} కొరకు`;
    case "apadana":
      return stem.endsWith("నుండి") ? stem : `${stem} నుండి`;
    case "sambandha":
      return stem.endsWith("యొక్క") ? stem : `${stem} యొక్క`;
    case "adhikarana":
      return stem.endsWith("లో") ? stem : `${stem}లో`;
    default:
      return stem;
  }
}

export function generateTeluguSentence(clauseOrMulti: AnvayaClause | MultiClauseAnvaya): string {
  if ("clauses" in clauseOrMulti) {
    const rendered = clauseOrMulti.clauses
      .map((c) => generateTeluguSentence(c))
      .filter(Boolean);
    return rendered.join(" ");
  }
  const parts = clauseOrMulti.orderedTokens
    .map(formatTeluguToken)
    .filter(Boolean);

  if (parts.length === 0) return "";
  const sentence = parts.join(" ").replace(/\s+/g, " ").trim();
  return sentence.endsWith(".") || sentence.endsWith("।") ? sentence : `${sentence}.`;
}

export function generateEnglishSentence(clauseOrMulti: AnvayaClause | MultiClauseAnvaya): string {
  if ("clauses" in clauseOrMulti) {
    const rendered = clauseOrMulti.clauses
      .map((c) => generateEnglishSentence(c))
      .filter(Boolean);
    return rendered.join(" ");
  }
  const subjects: string[] = [];
  const verbs: string[] = [];
  const objects: string[] = [];
  const modifiers: string[] = [];
  const particles: string[] = [];

  for (const m of clauseOrMulti.orderedTokens) {
    const base = firstGloss(m.englishMeaning);
    if (!base) continue;

    switch (m.karaka) {
      case "karta":
        subjects.push(base);
        break;
      case "kriya":
        verbs.push(base);
        break;
      case "karma":
        objects.push(base);
        break;
      case "adhikarana":
        modifiers.push(`in ${base}`);
        break;
      case "sambandha":
        modifiers.push(`of ${base}`);
        break;
      case "karana":
        modifiers.push(`with ${base}`);
        break;
      case "apadana":
        modifiers.push(`from ${base}`);
        break;
      case "sampradana":
        modifiers.push(`for ${base}`);
        break;
      case "avyaya":
        particles.push(base);
        break;
      default:
        modifiers.push(base);
        break;
    }
  }

  const ordered = [...subjects, ...verbs, ...objects, ...modifiers, ...particles].filter(Boolean);
  if (ordered.length === 0) return "";
  const joined = ordered.join(" ").replace(/\s+/g, " ").trim();
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)}.`;
}
