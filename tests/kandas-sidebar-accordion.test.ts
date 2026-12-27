import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SIDEBAR_KANDAS } from "@/components/AppSidebar";

const ROOT = process.cwd();

describe("Kandas-Only Sidebar Accordion Dropdown", () => {
  it("defines all 7 Kandas with exact slugs, English book titles, and descriptions", () => {
    expect(SIDEBAR_KANDAS).toHaveLength(7);
    expect(SIDEBAR_KANDAS.map((k) => k.slug)).toEqual([
      "bala-kanda",
      "ayodhya-kanda",
      "aranya-kanda",
      "kishkindha-kanda",
      "sundara-kanda",
      "yuddha-kanda",
      "uttara-kanda",
    ]);
    expect(SIDEBAR_KANDAS.map((k) => k.bookTitle)).toEqual([
      "The Book of Youth",
      "The Book of Ayodhya",
      "The Book of the Forest",
      "The Book of Kishkindha",
      "The Book of Beauty",
      "The Book of War",
      "The Book of Uttara",
    ]);
    for (const k of SIDEBAR_KANDAS) {
      expect(k.description.length).toBeGreaterThan(30);
    }
  });

  it("implements single selectedKanda state, initial ALL expansion, route-aware auto-expand, and zero Sargas/Shlokas", () => {
    const sidebarSrc = fs.readFileSync(path.join(ROOT, "components/AppSidebar.tsx"), "utf8");

    expect(sidebarSrc).toContain('data-testid="sidebar-kandas-toggle"');
    expect(sidebarSrc).toContain('data-testid="sidebar-kandas-accordion"');
    expect(sidebarSrc).toContain('const [selectedKanda, setSelectedKanda] = useState<string | null>');
    expect(sidebarSrc).toContain('selectedKanda === "ALL" || selectedKanda === kanda.slug');
    expect(sidebarSrc).toContain("if (selectedKanda === kanda.slug)");
    expect(sidebarSrc).toContain("e.preventDefault()");
    expect(sidebarSrc).toContain("setSelectedKanda(null)");
    expect(sidebarSrc).toContain("setSelectedKanda(kanda.slug)");
    expect(sidebarSrc).toContain('const m = pathname.match(/^\\/kandas\\/([^/]+)/)');

    // Must NOT render Sargas or Shlokas inside the sidebar dropdown
    const accordionBlock = sidebarSrc.slice(
      sidebarSrc.indexOf('data-testid="sidebar-kandas-accordion"'),
      sidebarSrc.indexOf("return (\n          <Link")
    );
    expect(accordionBlock).not.toContain("sargaNumber");
    expect(accordionBlock).not.toContain("shlokaNumber");
    expect(accordionBlock).not.toContain("getSargas");
  });
});
