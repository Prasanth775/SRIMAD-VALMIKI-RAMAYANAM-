import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as askPost } from "@/app/api/ask/route";
import { buildDefaultStoriesFallback } from "@/lib/phase3/default-stories";

const ROOT = process.cwd();

describe("Mission — Always Display All 3 Default Ramayana Stories When No Relevant Answer Exists", () => {
  it("1 & 2. Preserves direct and thematic matches without attaching defaultStoriesFallback", async () => {
    const directReq = new NextRequest("http://localhost:3000/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: "How did Hanuman overcome fear in Ashoka Vatika?",
      }),
    });
    const directRes = await askPost(directReq);
    expect(directRes.status).toBe(200);
    const directJson = await directRes.json();
    expect(directJson.phase3Answer.responseType).toBe("GUIDANCE");
    expect(directJson.phase3Answer.relevantIncidents.length).toBeGreaterThan(0);
    expect(directJson.phase3Answer.defaultStoriesFallback).toBeUndefined();

    const thematicReq = new NextRequest("http://localhost:3000/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: "How should a leader handle self-doubt before a huge responsibility?",
      }),
    });
    const thematicRes = await askPost(thematicReq);
    expect(thematicRes.status).toBe(200);
    const thematicJson = await thematicRes.json();
    expect(thematicJson.phase3Answer.responseType).toBe("GUIDANCE");
    expect(thematicJson.phase3Answer.relevantIncidents.length).toBeGreaterThan(0);
    expect(thematicJson.phase3Answer.defaultStoriesFallback).toBeUndefined();
  });

  it("3, 4, 5, 6 & 7. Returns all 3 default stories in EN & TE with valid refs, separate practical guidance, and zero no-match messages on no-match queries", async () => {
    const req = new NextRequest("http://localhost:3000/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: "What is the best quantum computer programming language for Mars rovers?",
      }),
    });
    const res = await askPost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    const p3 = json.phase3Answer;

    // Must not emit any no-match message
    expect(p3.noMatchMessage).toBeUndefined();
    const serialized = JSON.stringify(p3);
    expect(serialized).not.toContain("No relevant incident found.");
    expect(serialized).not.toContain("I could not verify a directly relevant incident");
    expect(serialized).not.toContain("No answer available in Valmiki Ramayana.");

    // Must include all 3 default stories in exact order
    expect(p3.defaultStoriesFallback).toBeDefined();
    expect(p3.defaultStoriesFallback.stories).toHaveLength(3);
    expect(p3.defaultStoriesFallback.noticeEn).toContain("not as a direct answer");
    expect(p3.defaultStoriesFallback.noticeTe).toContain("నేరుగా సమాధానం కాదు");

    const [s1, s2, s3] = p3.defaultStoriesFallback.stories;
    expect(s1.rank).toBe(1);
    expect(s1.kandaName).toBe("Kishkindha Kanda");
    expect(s1.sargaNumber).toBe("66");
    expect(s1.exactShlokaRef).toBe("4.66.7");

    expect(s2.rank).toBe(2);
    expect(s2.kandaName).toBe("Ayodhya Kanda");
    expect(s2.sargaNumber).toBe("112");
    expect(s2.exactShlokaRef).toBe("2.112.21");

    expect(s3.rank).toBe(3);
    expect(s3.kandaName).toBe("Sundara Kanda");
    expect(s3.sargaNumber).toBe("13");
    expect(s3.exactShlokaRef).toBe("5.13.52");

    // All 3 stories have EN + TE titles, narratives, Sanskrit, meanings, and life lessons
    for (const story of p3.defaultStoriesFallback.stories) {
      expect(story.titleEn.length).toBeGreaterThan(5);
      expect(story.titleTe.length).toBeGreaterThan(5);
      expect(story.narrativeEn.length).toBeGreaterThan(20);
      expect(story.narrativeTe.length).toBeGreaterThan(20);
      expect(story.originalSanskritShloka.length).toBeGreaterThan(5);
      expect(story.lifeLessonEn.length).toBeGreaterThan(10);
      expect(story.lifeLessonTe.length).toBeGreaterThan(10);
    }

    // Separate general practical guidance remains intact
    expect(p3.generalGuidanceFallback).toBeDefined();
    expect(p3.generalGuidanceFallback.isScripturalEvidence).toBe(false);
    expect(p3.generalGuidanceFallback.steps.length).toBeGreaterThan(0);

    // UI components render defaultStoriesFallback in normal answer format without special fallback heading/disclaimer
    const p3ViewSrc = fs.readFileSync(path.join(ROOT, "components/Phase3AnswerView.tsx"), "utf8");
    const popupSrc = fs.readFileSync(path.join(ROOT, "components/FloatingDharmaPopup.tsx"), "utf8");
    expect(p3ViewSrc).toContain('data-testid="phase3-answer-view"');
    expect(p3ViewSrc).toContain('data-testid="incident-card"');
    expect(p3ViewSrc).not.toContain('data-testid="phase3-default-stories-fallback"');
    expect(p3ViewSrc).not.toContain('data-testid="default-stories-notice"');
    expect(p3ViewSrc).not.toContain("noticeEn");
    expect(p3ViewSrc).not.toContain("noticeTe");
    expect(p3ViewSrc).not.toContain("phase3.noMatchMessage");

    expect(popupSrc).not.toContain("noticeEn");
    expect(popupSrc).not.toContain("noticeTe");
    expect(popupSrc).not.toContain("స్ఫూర్తి కోసం అదనపు వాల్మీకి రామాయణ కథలు");

    // Helper returns same 3 stories deterministically
    expect(buildDefaultStoriesFallback().stories).toHaveLength(3);
  });
});
