import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { searchGlobalContent } from "@/lib/search/global-search";

const ROOT = process.cwd();

describe("Six Separate Sidebar Pages & Navigation", () => {
  it("adds all 6 new items to AppSidebar while preserving all 6 existing items and Settings (/library)", () => {
    const sidebarSrc = fs.readFileSync(path.join(ROOT, "components/AppSidebar.tsx"), "utf8");

    // Existing 6 items preserved
    expect(sidebarSrc).toContain('{ labelKey: "nav.home", href: "/", icon: Home }');
    expect(sidebarSrc).toContain('{ labelKey: "nav.kandas", href: "/kandas", matchPrefix: "/kandas", icon: BookOpen }');
    expect(sidebarSrc).toContain('{ labelKey: "nav.dharma", href: "/ask", matchPrefix: "/ask", icon: Scale }');
    expect(sidebarSrc).toContain('{ labelKey: "nav.topics", href: "/topics", matchPrefix: "/topics", icon: Lightbulb }');
    expect(sidebarSrc).toContain('{ labelKey: "nav.daily", href: "/daily", matchPrefix: "/daily", icon: Sun }');
    expect(sidebarSrc).not.toContain('{ labelKey: "nav.settings", href: "/library"');
    expect(sidebarSrc).toContain('data-testid="source-grounded-settings-button"');
    expect(sidebarSrc).toContain('href="/library"');

    // Remaining 5 new items with separate routes & active matchPrefix highlighting (overview item removed from sidebar)
    expect(sidebarSrc).not.toContain('labelKey: "nav.sthothrasKshethras"');
    expect(sidebarSrc).toContain('labelKey: "nav.sthothras", href: "/sthothras", matchPrefix: "/sthothras"');
    expect(sidebarSrc).toContain('labelKey: "nav.sriRamaKshethras", href: "/sri-rama-kshethras", matchPrefix: "/sri-rama-kshethras"');
    expect(sidebarSrc).toContain('labelKey: "nav.sargaParayana", href: "/sarga-parayana-punya-phala", matchPrefix: "/sarga-parayana-punya-phala"');
    expect(sidebarSrc).toContain('labelKey: "nav.phalastuthi", href: "/phalastuthi", matchPrefix: "/phalastuthi"');
    expect(sidebarSrc).toContain('labelKey: "nav.acknowledgement", href: "/acknowledgement", matchPrefix: "/acknowledgement"');
  });

  it("creates all 6 separate page routes and links overview cards to /sthothras and /sri-rama-kshethras", () => {
    const pages = [
      "app/sthothras-kshethras/page.tsx",
      "app/sthothras/page.tsx",
      "app/sri-rama-kshethras/page.tsx",
      "app/sarga-parayana-punya-phala/page.tsx",
      "app/phalastuthi/page.tsx",
      "app/acknowledgement/page.tsx",
    ];
    for (const p of pages) {
      expect(fs.existsSync(path.join(ROOT, p)), `Missing ${p}`).toBe(true);
    }

    const overviewSrc = fs.readFileSync(path.join(ROOT, "components/DevotionalPagesClient.tsx"), "utf8");
    expect(overviewSrc).toContain('href="/sthothras"');
    expect(overviewSrc).toContain('href="/sri-rama-kshethras"');

    // Settings /library remains untouched as Settings
    const settingsSrc = fs.readFileSync(path.join(ROOT, "app/library/page.tsx"), "utf8");
    expect(settingsSrc).toContain("Settings");
  });

  it("indexes all 6 new pages in Global Search", () => {
    expect(searchGlobalContent("Sthothras & Sri Rama Kshethras").results[0]).toMatchObject({
      category: "navigation",
      href: "/sthothras-kshethras",
    });
    expect(searchGlobalContent("Sri Rama and Hanuman Sthothras").results[0]).toMatchObject({
      category: "navigation",
      href: "/sthothras",
    });
    expect(searchGlobalContent("Sri Rama Kshethras").results[0]).toMatchObject({
      category: "navigation",
      href: "/sri-rama-kshethras",
    });
    expect(searchGlobalContent("Sarga Parayana Punya Phala").results[0]).toMatchObject({
      category: "navigation",
      href: "/sarga-parayana-punya-phala",
    });
    expect(searchGlobalContent("Phalasruthi").results[0]).toMatchObject({
      category: "navigation",
      href: "/phalastuthi",
    });
    expect(searchGlobalContent("Life Guidance Principles").results[0]).toMatchObject({
      category: "navigation",
      href: "/topics",
    });
    expect(searchGlobalContent("Acknowledgement").results[0]).toMatchObject({
      category: "navigation",
      href: "/acknowledgement",
    });
  });
});
