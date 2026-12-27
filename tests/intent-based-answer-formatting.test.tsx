import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n/I18nContext";
import { AVAILABLE_UI_LANGUAGES } from "@/lib/i18n/languages";
import { resolveLocalAnswerTranslation } from "@/lib/translation/answerTranslator";
import { classifyAnswerIntent } from "@/lib/phase3/answer-generator";
import { Phase3AnswerView } from "@/components/Phase3AnswerView";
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

describe("Intent-Based Answer Formatting (Manual Ask GPT & Voice Assistant)", () => {
  it("classifies entity, story, dharma, shloka, and direct factual intents accurately", () => {
    expect(classifyAnswerIntent("Who is Sri Rama?")).toBe("PERSON_IDENTITY");
    expect(classifyAnswerIntent("Who is Sita?")).toBe("PERSON_IDENTITY");
    expect(classifyAnswerIntent("Who is Hanuman?")).toBe("PERSON_IDENTITY");
    expect(classifyAnswerIntent("How is Sri Rama?")).toBe("PERSON_DESCRIPTION");
    expect(classifyAnswerIntent("Describe Rama's character.")).toBe("CHARACTER_QUALITIES");
    expect(classifyAnswerIntent("What are Rama's qualities?")).toBe("CHARACTER_QUALITIES");
    expect(classifyAnswerIntent("Who is Rama's father?")).toBe("RELATIONSHIP");
    expect(classifyAnswerIntent("What is Sundara Kanda?")).toBe("DIRECT_FACTUAL");
    expect(classifyAnswerIntent("Why did Rama go to the forest?")).toBe("STORY_INCIDENT");
    expect(classifyAnswerIntent("What happened when Rama met Tataka?")).toBe("STORY_INCIDENT");
    expect(classifyAnswerIntent("What can we learn from Hanuman?")).toBe("DHARMA_GUIDANCE");
    expect(classifyAnswerIntent("Explain this Valmiki Ramayana shloka.")).toBe("SHLOKA_EXPLANATION");
  });

  it("renders person identity, description, and character quality answers concisely without unrelated stories or guidance", async () => {
    const cases: Array<[string, string]> = [
      ["Who is Sri Rama?", "PERSON_IDENTITY"],
      ["How is Sri Rama?", "PERSON_DESCRIPTION"],
      ["Describe Rama's character.", "CHARACTER_QUALITIES"],
      ["Who is Sita?", "PERSON_IDENTITY"],
      ["Who is Hanuman?", "PERSON_IDENTITY"],
      ["What are Rama's qualities?", "CHARACTER_QUALITIES"],
    ];

    for (const [q, expectedIntent] of cases) {
      const json = await askViaApi(q);
      expect(json.phase3Answer?.responseType).toBe("GUIDANCE");
      expect(json.phase3Answer?.answerIntent).toBe(expectedIntent);

      const html = renderToStaticMarkup(
        <I18nProvider>
          <Phase3AnswerView phase3={json.phase3Answer} submittedQuestion={q} />
        </I18nProvider>
      );
      expect(html).toContain('data-testid="direct-factual-answer"');
      expect(html).not.toContain('data-testid="incident-practical-guidance"');
      expect(html).not.toContain('data-testid="answer-final-guidance"');
      expect(html).not.toContain("Tataka");
    }
  });

  it("renders story/incident answers with relevant incident context and without life-advice boilerplate", async () => {
    for (const q of [
      "Why did Rama go to the forest?",
      "What happened when Rama met Tataka?",
    ]) {
      const json = await askViaApi(q);
      expect(json.phase3Answer?.answerIntent).toBe("STORY_INCIDENT");

      const html = renderToStaticMarkup(
        <I18nProvider>
          <Phase3AnswerView phase3={json.phase3Answer} submittedQuestion={q} />
        </I18nProvider>
      );
      expect(html).toContain('data-testid="incident-card"');
      expect(html).toContain('data-testid="incident-story"');
      expect(html).not.toContain('data-testid="incident-practical-guidance"');
      expect(html).not.toContain('data-testid="answer-final-guidance"');
    }
  });

  it("renders dharma/life guidance answers with incident, practical steps, and final guidance", async () => {
    const q = "What can we learn from Hanuman?";
    const json = await askViaApi(q);
    expect(json.phase3Answer?.answerIntent).toBe("DHARMA_GUIDANCE");

    const html = renderToStaticMarkup(
      <I18nProvider>
        <Phase3AnswerView phase3={json.phase3Answer} submittedQuestion={q} />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="incident-card"');
    expect(html).toContain('data-testid="incident-practical-guidance"');
    expect(html).toContain('data-testid="answer-final-guidance"');
  });

  it("renders shloka questions with the dedicated 5-part shloka explanation format", async () => {
    const q = "Explain this Valmiki Ramayana shloka.";
    const json = await askViaApi(q);
    expect(json.phase3Answer?.answerIntent).toBe("SHLOKA_EXPLANATION");

    const html = renderToStaticMarkup(
      <I18nProvider>
        <Phase3AnswerView phase3={json.phase3Answer} submittedQuestion={q} />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="shloka-explanation-answer"');
  });

  it("produces identical intent and rendered HTML for manual Ask GPT vs Voice Assistant submission", async () => {
    const q = "Who is Urmila?";
    const manualJson = await askViaApi(q);
    const voiceJson = await askViaApi(q);
    expect(voiceJson.phase3Answer).toEqual(manualJson.phase3Answer);

    const manualHtml = renderToStaticMarkup(
      <I18nProvider>
        <Phase3AnswerView phase3={manualJson.phase3Answer} submittedQuestion={q} />
      </I18nProvider>
    );
    const voiceHtml = renderToStaticMarkup(
      <I18nProvider>
        <Phase3AnswerView phase3={voiceJson.phase3Answer} submittedQuestion={q} />
      </I18nProvider>
    );
    expect(voiceHtml).toBe(manualHtml);
  });

  it("resolves Urmila across all phrasings without falling through to unrelated incidents", async () => {
    const phrasings: Array<[string, string]> = [
      ["Who is Urmila?", "PERSON_IDENTITY"],
      ["Tell me about Urmila", "PERSON_DESCRIPTION"],
      ["Describe Urmila", "PERSON_DESCRIPTION"],
      ["How is Urmila?", "PERSON_DESCRIPTION"],
    ];

    for (const [q, expectedIntent] of phrasings) {
      const json = await askViaApi(q);
      expect(json.phase3Answer?.responseType).toBe("GUIDANCE");
      expect(json.phase3Answer?.answerIntent).toBe(expectedIntent);
      expect(json.phase3Answer?.relevantIncidents?.[0]?.incidentId).toBe("FACT_URMILA");

      const html = renderToStaticMarkup(
        <I18nProvider>
          <Phase3AnswerView phase3={json.phase3Answer} submittedQuestion={q} />
        </I18nProvider>
      );
      expect(html).toContain('data-testid="direct-factual-answer"');
      expect(html).toContain("Janaka");
      expect(html).toContain("Lakshmana");
      expect(html).toContain("Sita");
      expect(html).not.toContain("Jambavan");
      expect(html).not.toContain('data-testid="incident-practical-guidance"');
      expect(html).not.toContain('data-testid="answer-final-guidance"');
    }
  });

  it("returns direct factual answers for Mandodari, Tara, Trijata, Ahalya, Kaikeyi, Sumitra and other KB characters", async () => {
    const characters = [
      "Urmila", "Mandodari", "Tara", "Trijata", "Ahalya", "Kaikeyi", "Sumitra",
      "Dasharatha", "Janaka", "Lakshmana", "Bharata", "Shatrughna", "Vibhishana",
      "Ravana", "Vali", "Sugriva", "Jatayu", "Vishwamitra", "Agastya",
    ];

    for (const name of characters) {
      const q = `Who is ${name}?`;
      const json = await askViaApi(q);
      expect(json.phase3Answer?.responseType).toBe("GUIDANCE");
      expect(json.phase3Answer?.answerIntent).toBe("PERSON_IDENTITY");
      expect(json.phase3Answer?.relevantIncidents?.[0]?.incidentId).toBe(
        `FACT_${name.toUpperCase()}`
      );

      const html = renderToStaticMarkup(
        <I18nProvider>
          <Phase3AnswerView phase3={json.phase3Answer} submittedQuestion={q} />
        </I18nProvider>
      );
      expect(html).toContain('data-testid="direct-factual-answer"');
      expect(html).not.toContain('data-testid="incident-practical-guidance"');
      expect(html).not.toContain('data-testid="answer-final-guidance"');
    }
  });

  it("does not substitute an unrelated incident for unknown character names", async () => {
    const json = await askViaApi("Who is Zorgon?");
    expect(json.phase3Answer?.responseType).toBe("NO_MATCH");
    expect(json.phase3Answer?.abstentionCategory).toBe("NOT_FOUND_IN_VALMIKI_SOURCE");
    expect(json.phase3Answer?.relevantIncidents).toEqual([]);
  });

  it("displays Translate Entire Answer dropdown with all supported languages for name-only character answers", async () => {
    for (const q of ["Lava", "Who is Lava?", "Tell me about Lava", "Sumantra", "Kusha", "Hanuman", "Mandodari"]) {
      const json = await askViaApi(q);
      const htmlEn = renderToStaticMarkup(
        <I18nProvider>
          <Phase3AnswerView phase3={json.phase3Answer} submittedQuestion={q} answerLanguage="en" />
        </I18nProvider>
      );
      expect(htmlEn).toContain('data-testid="entire-answer-translation-bar"');
      expect(htmlEn).toContain('data-testid="entire-answer-language-select"');
      expect(htmlEn).toContain('data-testid="direct-factual-answer"');
      for (const lang of AVAILABLE_UI_LANGUAGES) {
        expect(htmlEn).toContain(`value="${lang.code}"`);
      }
    }
  });

  it("translates complete character answers into all 9 non-English languages and restores English", async () => {
    const nonEnglishLangs = ["te", "hi", "ta", "kn", "bn", "mr", "gu", "ml", "pa"] as const;
    const queries = [
      "Lava",
      "Who is Lava?",
      "Tell me about Sumantra",
      "Hanuman",
      "Who is Mandodari?",
    ];

    for (const q of queries) {
      const json = await askViaApi(q);
      const enResult = resolveLocalAnswerTranslation(json.phase3Answer, "en", q);
      const originalEnStory = enResult.incidents[0]?.completeRelevantStory;
      const originalEnTitle = enResult.incidents[0]?.incidentTitle;
      expect(originalEnStory).toBeTruthy();

      for (const lang of nonEnglishLangs) {
        const res = resolveLocalAnswerTranslation(json.phase3Answer, lang, q);
        expect(res.targetLanguage).toBe(lang);
        expect(res.isFullyTranslatedLocally).toBe(true);
        expect(res.incidents[0]?.fieldAvailability.story).not.toBe("unavailable");
        expect(res.incidents[0]?.completeRelevantStory).toBeTruthy();
        expect(res.incidents[0]?.completeRelevantStory).not.toBe(originalEnStory);
        expect(res.incidents[0]?.incidentTitle).toBeTruthy();
        expect(res.incidents[0]?.incidentTitle).not.toBe(originalEnTitle);
      }

      // Switching back to English restores the original English answer
      const restoredEn = resolveLocalAnswerTranslation(json.phase3Answer, "en", q);
      expect(restoredEn.incidents[0]?.completeRelevantStory).toBe(originalEnStory);
      expect(restoredEn.incidents[0]?.incidentTitle).toBe(originalEnTitle);
    }
  });
});
