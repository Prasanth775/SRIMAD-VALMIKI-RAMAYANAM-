import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as getDailyInspirationRoute } from "@/app/api/daily-inspiration/route";
import {
  NITYA_PRERANA_POPUP_DELAY_MS,
  NITYA_PRERANA_POPUP_SESSION_KEY,
  resolvePopupLessonContent,
} from "@/components/NityaPreranaPopup";
import { toLocalDateKey, type DailyInspirationEntry } from "@/lib/daily/daily-date";

const ROOT = process.cwd();

describe("Mission 86 — Automatic Ramayana Nitya Prerana Popup", () => {
  it("configures exact 12-second delay and once-per-session key", () => {
    expect(NITYA_PRERANA_POPUP_DELAY_MS).toBe(12_000);
    expect(NITYA_PRERANA_POPUP_SESSION_KEY).toBe("rgpt_nitya_prerana_popup_shown");
  });

  it("mounts NityaPreranaPopup in shared AppSidebar layout shell so route navigation does not restart the timer", () => {
    const sidebarSrc = fs.readFileSync(path.join(ROOT, "components/AppSidebar.tsx"), "utf8");
    expect(sidebarSrc).toContain('import("./NityaPreranaPopup")');
    expect(sidebarSrc).toContain("<NityaPreranaPopup />");
  });

  it("implements timer cleanup, session guard, Escape handling, EN/TE life lessons, and SPA Link to /daily", () => {
    const popupSrc = fs.readFileSync(path.join(ROOT, "components/NityaPreranaPopup.tsx"), "utf8");

    // 12s timer + cleanup
    expect(popupSrc).toContain("window.setTimeout");
    expect(popupSrc).toContain("window.clearTimeout(timer)");

    // Once-per-session guard
    expect(popupSrc).toContain("window.sessionStorage.getItem(NITYA_PRERANA_POPUP_SESSION_KEY)");
    expect(popupSrc).toContain('window.sessionStorage.setItem(NITYA_PRERANA_POPUP_SESSION_KEY, "1")');

    // Keyboard Escape cleanup
    expect(popupSrc).toContain('window.addEventListener("keydown", onKeyDown)');
    expect(popupSrc).toContain('window.removeEventListener("keydown", onKeyDown)');

    // Existing daily API & language support
    expect(popupSrc).toContain("/api/daily-inspiration?date=");
    expect(popupSrc).toContain("toLocalDateKey(new Date())");
    expect(popupSrc).toContain("useI18n()");
    expect(popupSrc).toContain('translateKey(popupLang, "daily.todayLessonHeading")');
    expect(popupSrc).toContain('t("daily.title")');

    // Existing devotional image & SPA Link to /daily
    expect(popupSrc).toContain("/images/bala-rama-logo.jpg");
    expect(popupSrc).toContain('href="/daily"');
    expect(popupSrc).not.toContain("window.location");

    // English default + on-demand Translate to Telugu / Show English toggle
    expect(popupSrc).toContain('useState<"en" | "te">("en")');
    expect(popupSrc).toContain('data-testid="nitya-prerana-popup-translate-btn"');
    expect(popupSrc).toContain("Translate to Telugu");
    expect(popupSrc).toContain("Show English");
  });

  it("resolves English by default, translates complete lesson to Telugu, restores English, and handles missing Telugu honestly", async () => {
    const dateKey = toLocalDateKey(new Date());
    const req = new NextRequest(`http://localhost:3000/api/daily-inspiration?date=${dateKey}`);
    const res = await getDailyInspirationRoute(req);
    const payload = await res.json();
    const entry = payload.entry as DailyInspirationEntry;

    // 1. English default
    const enContent = resolvePopupLessonContent(entry, "en");
    expect(enContent.lang).toBe("en");
    expect(enContent.lessonHeading).toBe("TODAY'S LIFE LESSON");
    expect(enContent.lessonBody).toBe(entry.practicalApplication || entry.dailyWisdom);
    expect(enContent.teluguUnavailable).toBe(false);

    // 2. Telugu translation of the same day's lesson
    const teContent = resolvePopupLessonContent(entry, "te");
    expect(teContent.lang).toBe("te");
    expect(teContent.lessonHeading).not.toBe("TODAY'S LIFE LESSON");
    expect(teContent.referenceText).toContain("సర్గ");
    expect(teContent.lessonBody).toBe(
      entry.teluguGuidance?.practicalApplication ||
        entry.teluguGuidance?.dailyWisdom ||
        entry.teluguTranslation
    );
    expect(teContent.teluguUnavailable).toBe(false);

    // 3. Restoring English returns exact original English content
    const restoredEn = resolvePopupLessonContent(entry, "en");
    expect(restoredEn).toEqual(enContent);

    // 4. Missing Telugu translation handling
    const missingTeEntry: DailyInspirationEntry = {
      ...entry,
      teluguAvailable: false,
      teluguTranslation: "",
      teluguGuidance: undefined,
    };
    const unavailable = resolvePopupLessonContent(missingTeEntry, "te");
    expect(unavailable.teluguUnavailable).toBe(true);
    expect(unavailable.unavailableMessage.length).toBeGreaterThan(0);
    expect(unavailable.lessonBody).toBe("");
  });

  it("loads today's verified Daily Inspiration entry with English and Telugu life lesson content via /api/daily-inspiration", async () => {
    const dateKey = toLocalDateKey(new Date());
    const req = new NextRequest(`http://localhost:3000/api/daily-inspiration?date=${dateKey}`);
    const res = await getDailyInspirationRoute(req);
    expect(res.status).toBe(200);

    const payload = await res.json();
    expect(payload.success).toBe(true);
    expect(payload.dateKey).toBe(dateKey);
    expect(payload.entry?.originalSanskrit).toBeTruthy();
    expect(payload.entry?.practicalApplication).toBeTruthy();
    expect(payload.entry?.teluguGuidance?.practicalApplication).toBeTruthy();
  });
});
