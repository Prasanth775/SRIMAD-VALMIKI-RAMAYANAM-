import type { AnalyzedToken, SyntacticRoleAssignment } from "./types";

/**
 * Module 12: Pedagogical Anvaya Prose-Order Reconstruction
 * Groups vocatives -> time/location -> genitives + agreeing modifiers + subject ->
 * recipient -> genitives + agreeing modifiers + object -> participles -> remaining modifiers -> main verb.
 */
export function reconstructAnvayaOrder(
  roles: SyntacticRoleAssignment,
  tokens: AnalyzedToken[] = []
): string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();
  const pushTok = (t?: AnalyzedToken | null) => {
    if (!t || !t.normalized || seen.has(t.normalized)) return;
    seen.add(t.normalized);
    ordered.push(t.normalized);
  };

  for (const t of tokens) {
    if (t.bestMorph?.vibhakti === 8) pushTok(t);
  }
  pushTok(roles.time);
  pushTok(roles.location);

  // Nominative adjectives/epithets before subject
  for (const t of tokens) {
    if (t.bestMorph?.vibhakti === 1 && t.bestMorph.pos === "adjective") pushTok(t);
  }
  pushTok(roles.agent || roles.subject);

  // Genitives and recipients
  for (const t of tokens) {
    if (t.bestMorph?.vibhakti === 6) pushTok(t);
  }
  pushTok(roles.recipient);

  // Accusative modifiers before object
  for (const t of tokens) {
    if (t.bestMorph?.vibhakti === 2 && t.bestMorph.pos === "adjective") pushTok(t);
  }
  pushTok(roles.participleObject);
  pushTok(roles.object);

  for (const p of roles.participles) pushTok(p);
  for (const m of roles.modifiers) pushTok(m);
  for (const t of tokens) {
    if (t !== roles.mainVerb) pushTok(t);
  }
  pushTok(roles.mainVerb);

  return ordered;
}
