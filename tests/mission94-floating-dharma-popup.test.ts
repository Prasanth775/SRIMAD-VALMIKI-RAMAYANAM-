import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

describe("Mission 94 — Floating Ramayana Dharma Samadhana Popup on Homepage", () => {
  it("mounts FloatingDharmaPopup on HomeClient only (not in AppSidebar or /ask)", () => {
    const homeSrc = fs.readFileSync(path.join(ROOT, "components/HomeClient.tsx"), "utf8");
    const sidebarSrc = fs.readFileSync(path.join(ROOT, "components/AppSidebar.tsx"), "utf8");
    const askSrc = fs.readFileSync(path.join(ROOT, "app/ask/page.tsx"), "utf8");

    expect(homeSrc).toContain("<FloatingDharmaPopup />");
    expect(sidebarSrc).not.toContain("FloatingDharmaPopup");
    expect(askSrc).not.toContain("FloatingDharmaPopup");
  });

  it("renders icon-only fixed launcher using Header Scale icon and golden flame animation, plus right-side popup", () => {
    const popupSrc = fs.readFileSync(path.join(ROOT, "components/FloatingDharmaPopup.tsx"), "utf8");
    const headerSrc = fs.readFileSync(path.join(ROOT, "components/Header.tsx"), "utf8");
    const cssSrc = fs.readFileSync(path.join(ROOT, "app/globals.css"), "utf8");

    // Fixed bottom-right launcher with Header's Scale icon + golden flame classes (no Bala Rama photo in launcher)
    expect(headerSrc).toContain("<Scale ");
    expect(popupSrc).toContain('data-testid="floating-dharma-launcher"');
    expect(popupSrc).toContain("fixed bottom-3 right-3 sm:bottom-5 sm:right-5");
    expect(popupSrc).toContain("dharma-launcher-enter");
    expect(popupSrc).toContain("dharma-flame-ring");
    expect(popupSrc).toContain("dharma-flame-glow");
    expect(popupSrc).toContain("<Scale ");
    const launcherBlock = popupSrc.slice(
      popupSrc.indexOf('data-testid="floating-dharma-launcher"'),
      popupSrc.indexOf('data-testid="floating-dharma-popup"')
    );
    expect(launcherBlock).not.toContain("bala-rama-logo.jpg");

    // CSS animations and reduced-motion accessibility
    expect(cssSrc).toContain("@keyframes dharma-flame-spin");
    expect(cssSrc).toContain("prefers-reduced-motion: reduce");

    // Right-side popup with branding, title, minimize, close
    expect(popupSrc).toContain('data-testid="floating-dharma-popup"');
    expect(popupSrc).toContain("Ramayana Dharma Samadhana");
    expect(popupSrc).toContain('data-testid="floating-dharma-minimize"');
    expect(popupSrc).toContain('data-testid="floating-dharma-close"');

    // Reuses /api/ask and website i18n
    expect(popupSrc).toContain('fetch("/api/ask"');
    expect(popupSrc).toContain("useI18n()");

    // On-demand local translation using existing resolveLocalAnswerTranslation
    expect(popupSrc).toContain("resolveLocalAnswerTranslation");
    expect(popupSrc).toContain('data-testid="floating-dharma-translate-btn"');
    expect(popupSrc).toContain('data-testid="floating-dharma-translated-panel"');
    expect(popupSrc).toContain("showTranslation: false");
    expect(popupSrc).toContain('t("popup.hideTranslation")');
    expect(popupSrc).toContain("answer.localTranslationUnavailable");
  });
});
