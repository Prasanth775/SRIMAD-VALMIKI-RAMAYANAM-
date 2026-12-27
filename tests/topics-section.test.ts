import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { LIFE_TOPICS } from "@/lib/topics/life-topics";
import { POST as askPost } from "@/app/api/ask/route";
import { TRANSLATIONS } from "@/lib/i18n/translations";

const ROOT = process.cwd();

const EXPECTED_TITLES = [
  "Fear and Anxiety",
  "Anger Management",
  "Lack of Self-Confidence",
  "Betrayal and Broken Trust",
  "Family Conflicts and Relationships",
  "Leadership and Responsibility",
  "Ego and Arrogance",
  "Moral Confusion and Difficult Decisions",
  "Grief and Emotional Suffering",
  "Patience, Discipline, and Self-Control",
  "Duty and Personal Desires",
  "Forgiveness and Letting Go",
  "Jealousy and Comparison",
  "Fear of Failure and Rejection",
  "Friendship and Loyalty",
  "Making the Right Choices",
  "Respect and Humility",
  "Handling Criticism and Insults",
  "Courage During Difficult Times",
  "Truthfulness and Integrity",
  "Overcoming Temptations",
  "Managing Expectations",
  "Trust and Faith",
  "Balancing Work and Family",
  "Dealing with Injustice",
  "Sacrifice and Selflessness",
  "Commitment and Keeping Promises",
  "Controlling Negative Thoughts",
  "Finding Purpose in Life",
  "Hope and Staying Positive",
];

describe("Topics Section — 30 Life Topics & Dharma Samadhana Reuse", () => {
  it("registers all 30 topics in exact order with unique codes and distinct topic-specific questions", () => {
    expect(LIFE_TOPICS).toHaveLength(30);
    expect(LIFE_TOPICS.map((t) => t.title)).toEqual(EXPECTED_TITLES);
    expect(LIFE_TOPICS.map((t) => t.code)).toEqual(
      Array.from({ length: 30 }, (_, i) => String(i + 1).padStart(2, "0"))
    );
    const uniqueQuestions = new Set(LIFE_TOPICS.map((t) => t.question));
    expect(uniqueQuestions.size).toBe(30);
  });

  it("places Topics below Ramayana Dharma Samadhana (Ask-GPT) in AppSidebar and removes SuggestedQuestions from /ask", () => {
    const sidebarSrc = fs.readFileSync(path.join(ROOT, "components/AppSidebar.tsx"), "utf8");
    const askSrc = fs.readFileSync(path.join(ROOT, "app/ask/page.tsx"), "utf8");
    const topicsClientSrc = fs.readFileSync(path.join(ROOT, "components/TopicsClient.tsx"), "utf8");

    const dharmaIdx = sidebarSrc.indexOf('labelKey: "nav.dharma"');
    const topicsIdx = sidebarSrc.indexOf('labelKey: "nav.topics"');
    const dailyIdx = sidebarSrc.indexOf('labelKey: "nav.daily"');
    expect(dharmaIdx).toBeGreaterThan(-1);
    expect(topicsIdx).toBeGreaterThan(dharmaIdx);
    expect(dailyIdx).toBeGreaterThan(topicsIdx);
    expect(sidebarSrc).toContain('href: "/topics"');

    expect(askSrc).not.toContain("SuggestedQuestions");
    expect(topicsClientSrc).toContain('fetch("/api/ask"');
    expect(topicsClientSrc).toContain("Phase3AnswerView");
  });

  it("routes topic questions through the existing /api/ask Dharma Samadhana engine", async () => {
    const sampleTopics = [LIFE_TOPICS[0], LIFE_TOPICS[1], LIFE_TOPICS[4], LIFE_TOPICS[5], LIFE_TOPICS[14]];
    for (const topic of sampleTopics) {
      const req = new Request("http://localhost:3000/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: topic.question }),
      });
      const res = await askPost(req as any);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(Boolean(json.answer || json.phase3Answer)).toBe(true);
    }
  });

  it("renames sidebar nav.topics to Principles, displays single Life Guidance Principles heading, and renames Read Normally to Read", () => {
    expect(TRANSLATIONS.en["nav.topics"]).toBe("Life Guidance Principles");
    expect(TRANSLATIONS.en["topics.title"]).toBe("Life Guidance Principles");
    expect(TRANSLATIONS.en["topics.badge"]).toBe("Life Guidance Principles");
    expect(TRANSLATIONS.en["parayana.readNormally"]).toBe("Read");

    const topicsClientSrc = fs.readFileSync(path.join(ROOT, "components/TopicsClient.tsx"), "utf8");
    expect(topicsClientSrc).toContain('t("topics.title")');
    expect(topicsClientSrc).not.toContain('t("topics.badge")');

    for (const [lang, dict] of Object.entries(TRANSLATIONS)) {
      const badge = dict["topics.badge"];
      const title = dict["topics.title"];
      expect(badge, `Empty topics.badge for ${lang}`).toBeTruthy();
      expect(title, `Empty topics.title for ${lang}`).toBeTruthy();
      expect(/30|३०|৩০/.test(badge), `Numeric 30 found in ${lang}: ${badge}`).toBe(false);
    }
  });
});
