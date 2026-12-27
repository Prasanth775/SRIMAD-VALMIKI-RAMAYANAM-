import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AVAILABLE_UI_LANGUAGES, translateKey } from "@/lib/i18n/translations";

const ROOT = process.cwd();

describe("Mission 91 — Header Shortcut Buttons & Kandas Section Controls", () => {
  it("replaces Header Settings & Voice shortcuts with i18n-connected Ramayana Nitya Prerana (/daily) and Ramayana Dharma Samadhana (/ask) buttons", () => {
    const headerSrc = fs.readFileSync(path.join(ROOT, "components/Header.tsx"), "utf8");
    expect(headerSrc).toContain('href="/daily"');
    expect(headerSrc).toContain('t("header.shortcutNitya")');
    expect(headerSrc).toContain('href="/ask"');
    expect(headerSrc).toContain('t("header.shortcutDharma")');
    expect(headerSrc).not.toContain(">Ramayana Nitya Prerana<");
    expect(headerSrc).not.toContain(">Ramayana Dharma Samadhana<");
    expect(headerSrc).not.toContain('href="/#nitya-prerana"');
    expect(headerSrc).not.toContain('href="/#dharma-samadhana"');
    expect(headerSrc).toContain("OPEN_VOICE_ASSISTANT_EVENT");
    expect(headerSrc).toContain("<VoiceAssistantModal");
    expect(headerSrc).toContain("<LanguageModal");
    expect(headerSrc).not.toContain('href="/library"');

    // Verify all supported UI languages resolve non-empty shortcut labels
    for (const lang of AVAILABLE_UI_LANGUAGES) {
      expect(translateKey(lang.code, "header.shortcutDharma").trim().length).toBeGreaterThan(0);
      expect(translateKey(lang.code, "header.shortcutNitya").trim().length).toBeGreaterThan(0);
    }
    expect(translateKey("te", "header.shortcutDharma")).toBe("రామాయణ ధర్మ సమాధానం");
    expect(translateKey("te", "header.shortcutNitya")).toBe("రామాయణ నిత్య ప్రేరణ");
  });

  it("replaces Source Grounded block in AppSidebar with icon-only Settings and Voice Assistant controls", () => {
    const sidebarSrc = fs.readFileSync(path.join(ROOT, "components/AppSidebar.tsx"), "utf8");
    const kandasSrc = fs.readFileSync(path.join(ROOT, "components/KandasClient.tsx"), "utf8");

    expect(sidebarSrc).toContain('data-testid="source-grounded-settings-button"');
    expect(sidebarSrc).toContain('href="/library"');
    expect(sidebarSrc).toContain('aria-label={t("sidebar.settings")}');
    expect(sidebarSrc).toContain('title={t("sidebar.settings")}');
    expect(sidebarSrc).toContain('data-testid="source-grounded-voice-assistant-button"');
    expect(sidebarSrc).toContain('aria-label={t("sidebar.voiceAssistant")}');
    expect(sidebarSrc).toContain('title={t("sidebar.voiceAssistant")}');
    expect(sidebarSrc).toContain("OPEN_VOICE_ASSISTANT_EVENT");
    expect(sidebarSrc).not.toContain(">Settings</span>");
    expect(sidebarSrc).not.toContain(">Voice Assistant</span>");
    expect(sidebarSrc).not.toContain('t("nav.sourceTitle")');
    expect(sidebarSrc).not.toContain('t("nav.sourceDesc")');

    expect(kandasSrc).not.toContain("Source Grounded");
    expect(kandasSrc).not.toContain('data-testid="kandas-settings-button"');
    expect(kandasSrc).not.toContain('data-testid="kandas-voice-assistant-button"');
  });

  it("preserves AppSidebar items and structure unchanged", () => {
    const sidebarSrc = fs.readFileSync(path.join(ROOT, "components/AppSidebar.tsx"), "utf8");
    expect(sidebarSrc).toContain('{ labelKey: "nav.home", href: "/", icon: Home }');
    expect(sidebarSrc).toContain('{ labelKey: "nav.kandas", href: "/kandas", matchPrefix: "/kandas", icon: BookOpen }');
    expect(sidebarSrc).toContain('{ labelKey: "nav.dharma", href: "/ask", matchPrefix: "/ask", icon: Scale }');
    expect(sidebarSrc).toContain('{ labelKey: "nav.topics", href: "/topics", matchPrefix: "/topics", icon: Lightbulb }');
    expect(sidebarSrc).toContain('{ labelKey: "nav.daily", href: "/daily", matchPrefix: "/daily", icon: Sun }');
    expect(sidebarSrc).not.toContain('{ labelKey: "nav.settings", href: "/library"');
  });
});
