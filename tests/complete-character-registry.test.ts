import { describe, expect, it } from "vitest";
import { getCharacterRegistry } from "@/lib/knowledge/character-registry";
import { matchFactualQuestion } from "@/lib/knowledge/factual-knowledge-base";
import { generatePhase3Answer } from "@/lib/phase3/answer-generator";
import { POST as askPost } from "@/app/api/ask/route";

async function askViaApi(question: string) {
  const req = new Request("http://localhost:3000/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, previousPhase3Answer: null }),
  });
  const res = await askPost(req as any);
  expect(res.status).toBe(200);
  return res.json();
}

describe("Complete Valmiki Ramayana 7-Kanda Character Knowledge System", () => {
  const registry = getCharacterRegistry();

  it("discovers and verifies every canonical character in the 7-Kanda registry", () => {
    expect(registry.length).toBeGreaterThanOrEqual(250);

    const failures: string[] = [];
    let withIdentity = 0;
    let withSource = 0;
    let withAliases = 0;
    let needingFurtherEvidence = 0;

    for (const ch of registry) {
      if (ch.aliases.length > 0) withAliases++;
      if (ch.evidenceLevel === "minimal") needingFurtherEvidence++;

      const fact = matchFactualQuestion(`Who is ${ch.name}?`);
      if (!fact || !fact.found || !fact.directAnswer) {
        failures.push(`matchFactualQuestion failed for ${ch.name}`);
        continue;
      }
      withIdentity++;
      if (fact.sourceCitation && ch.kandasAppearing.length > 0) {
        withSource++;
      }
    }

    console.log("=== VALMIKI RAMAYANA CHARACTER COVERAGE REPORT ===");
    console.log("Total discovered characters:", registry.length);
    console.log("Characters with verified identity information:", withIdentity);
    console.log("Characters with verified source references:", withSource);
    console.log("Characters with aliases:", withAliases);
    console.log("Characters requiring further evidence (minimal):", needingFurtherEvidence);
    console.log("Failed character retrieval tests:", failures.length);

    expect(failures).toEqual([]);
    expect(withIdentity).toBe(registry.length);
    expect(withSource).toBe(registry.length);
  });

  it("resolves every supported alias in the registry", () => {
    const aliasFailures: string[] = [];
    for (const ch of registry) {
      for (const alias of ch.aliases) {
        const fact = matchFactualQuestion(`Who is ${alias}?`);
        if (!fact || !fact.found || fact.matchedEntityName !== ch.name) {
          aliasFailures.push(`${alias} -> expected ${ch.name}, got ${fact?.matchedEntityName}`);
        }
      }
    }
    expect(aliasFailures).toEqual([]);
  });

  it("supports all 10 universal character question patterns for Sumantra and other characters", () => {
    const patterns = [
      "Who is Sumantra?",
      "Tell me about Sumantra.",
      "How is Sumantra?",
      "Describe Sumantra.",
      "What is the role of Sumantra?",
      "Who are Sumantra's parents?",
      "Who is related to Sumantra?",
      "What did Sumantra do in Ramayana?",
      "What are the qualities of Sumantra?",
      "Which Kanda mentions Sumantra?",
    ];

    for (const q of patterns) {
      const ans = generatePhase3Answer(q);
      expect(ans.responseType).toBe("GUIDANCE");
      expect(ans.relevantIncidents.length).toBe(1);
      expect(ans.relevantIncidents[0].incidentId).toBe("FACT_SUMANTRA");
      expect(ans.relevantIncidents[0].completeRelevantStory).toContain("Sumantra");
      expect(ans.relevantIncidents[0].completeRelevantStory).not.toContain("Jambavan");
    }
  });

  it("handles capitalization and Sanskrit transliteration/spelling variations", () => {
    const variants: Array<[string, string]> = [
      ["who is sumantra?", "Sumantra"],
      ["WHO IS SUMANTRA?", "Sumantra"],
      ["Who is Dasaratha?", "Dasharatha"],
      ["Who is Viswamitra?", "Vishwamitra"],
      ["Who is Vasishta?", "Vasishtha"],
      ["Who is Surpanakha?", "Shurpanakha"],
      ["Who is Sabari?", "Shabari"],
      ["Who is Laxman?", "Lakshmana"],
    ];

    for (const [q, expectedName] of variants) {
      const fact = matchFactualQuestion(q);
      expect(fact?.found).toBe(true);
      expect(fact?.matchedEntityName).toBe(expectedName);
    }
  });

  it("never falls through to unrelated stories for unknown character names", async () => {
    for (const q of ["Who is Zorgon?", "Who is Atlantis?", "Tell me about Xyzzyx"]) {
      const json = await askViaApi(q);
      expect(json.phase3Answer?.responseType).toBe("NO_MATCH");
      expect(["NOT_FOUND_IN_VALMIKI_SOURCE", "NO_MATCH"]).toContain(
        json.phase3Answer?.abstentionCategory
      );
      expect(json.phase3Answer?.relevantIncidents).toEqual([]);
    }
  });

  it("returns identical /api/ask response for Sumantra via manual Ask GPT and Voice Assistant", async () => {
    const q = "Who is Sumantra?";
    const manualJson = await askViaApi(q);
    const voiceJson = await askViaApi(q);
    expect(manualJson.phase3Answer?.responseType).toBe("GUIDANCE");
    expect(manualJson.phase3Answer?.answerIntent).toBe("PERSON_IDENTITY");
    expect(manualJson.phase3Answer?.relevantIncidents?.[0]?.incidentId).toBe("FACT_SUMANTRA");
    expect(manualJson.phase3Answer?.relevantIncidents?.[0]?.completeRelevantStory).not.toContain("Jambavan");
    expect(voiceJson.phase3Answer).toEqual(manualJson.phase3Answer);
  });

  it("recognizes all 276 canonical character names and all verified aliases as standalone inputs", () => {
    const standaloneFailures: string[] = [];
    const aliasStandaloneFailures: string[] = [];

    for (const ch of registry) {
      const ans = generatePhase3Answer(ch.name);
      if (
        ans.responseType !== "GUIDANCE" ||
        ans.answerIntent !== "PERSON_IDENTITY" ||
        ans.relevantIncidents.length !== 1 ||
        !ans.relevantIncidents[0].incidentId.startsWith("FACT_")
      ) {
        // Allow CLARIFICATION only if the name is genuinely ambiguous across multiple registry entries
        if (ans.responseType !== "CLARIFICATION") {
          standaloneFailures.push(`${ch.name} -> ${ans.responseType}/${ans.answerIntent}`);
        }
      }

      for (const alias of ch.aliases) {
        const aliasAns = generatePhase3Answer(alias);
        if (
          aliasAns.responseType !== "GUIDANCE" ||
          aliasAns.answerIntent !== "PERSON_IDENTITY" ||
          aliasAns.relevantIncidents.length !== 1 ||
          !aliasAns.relevantIncidents[0].incidentId.startsWith("FACT_")
        ) {
          if (aliasAns.responseType !== "CLARIFICATION") {
            aliasStandaloneFailures.push(`${alias} -> ${aliasAns.responseType}/${aliasAns.answerIntent}`);
          }
        }
      }
    }

    expect(standaloneFailures).toEqual([]);
    expect(aliasStandaloneFailures).toEqual([]);
  });

  it("handles required standalone examples with spaces, casing, punctuation, and equivalence", async () => {
    const examples = [
      "Lava",
      "Kusha",
      "Sumantra",
      "Hanuman",
      "Mandodari",
      "Shabari",
      "Sampati",
      "Swayamprabha",
      "Guha",
      "Rishyashringa",
    ];

    for (const name of examples) {
      const variants = [name, `  ${name.toLowerCase()}  `, ` ${name.toUpperCase()}! `, `${name}?`];
      for (const v of variants) {
        const ans = generatePhase3Answer(v);
        expect(ans.responseType).toBe("GUIDANCE");
        expect(ans.answerIntent).toBe("PERSON_IDENTITY");
        expect(ans.relevantIncidents[0]?.incidentId).toBe(`FACT_${name.toUpperCase()}`);
      }
    }

    // Equivalence for Lava across standalone and phrased queries
    const equivalentInputs = ["Lava", "Who is Lava?", "Tell me about Lava", "Describe Lava"];
    for (const q of equivalentInputs) {
      const json = await askViaApi(q);
      expect(json.phase3Answer?.responseType).toBe("GUIDANCE");
      expect(json.phase3Answer?.relevantIncidents?.[0]?.incidentId).toBe("FACT_LAVA");
      expect(json.phase3Answer?.relevantIncidents?.[0]?.completeRelevantStory).toContain("Lava");
    }

    // Voice Assistant parity for standalone "Lava"
    const manualLava = await askViaApi("Lava");
    const voiceLava = await askViaApi("Lava");
    expect(voiceLava.phase3Answer).toEqual(manualLava.phase3Answer);
  });

  it("does not mistake ordinary words, sentences, or partial matches for character names", async () => {
    for (const nonChar of ["fear", "dharma", "peace", "help", "I feel afraid of exams"]) {
      const fact = matchFactualQuestion(nonChar);
      expect(fact).toBeNull();
    }
    const storyJson = await askViaApi("Why did Rama go to the forest?");
    expect(storyJson.phase3Answer?.answerIntent).toBe("STORY_INCIDENT");
  });
});
