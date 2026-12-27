import type { AnalyzedToken, ClauseMood, SyntacticRoleAssignment } from "./types";
import { analyzeVerbToken } from "./verb-analyzer";

/**
 * Module 13: Semantic Role & Clause Mood Identification
 */
export function identifySemanticMoodAndRoles(params: {
  tokens: AnalyzedToken[];
  roles: SyntacticRoleAssignment;
  negated: boolean;
}): {
  mood: ClauseMood;
  isSpeech: boolean;
  isQuestion: boolean;
  isCommand: boolean;
} {
  const { tokens, roles, negated } = params;
  const vInfo = roles.mainVerb ? analyzeVerbToken(roles.mainVerb) : null;
  const isSpeech = Boolean(vInfo?.isSpeechVerb);
  const isQuestion = tokens.some((t) => t.isInterrogative);
  const isCommand = Boolean(vInfo?.isCommandMood);

  let mood: ClauseMood = "UNDETERMINED";
  if (isQuestion) mood = "QUESTION";
  else if (isCommand) mood = "COMMAND_REQUEST";
  else if (isSpeech) mood = "DIALOGUE";
  else if (negated && roles.mainVerb) mood = "NEGATED_STATEMENT";
  else if (roles.mainVerb && (roles.agent || roles.subject)) mood = "NARRATIVE_ACTION";
  else if (roles.subject && roles.modifiers.length >= 2) mood = "DESCRIPTIVE";

  return { mood, isSpeech, isQuestion, isCommand };
}
