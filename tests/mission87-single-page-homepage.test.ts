import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

describe("Mission 87 — Single-Page Scrolling Homepage", () => {
  it("renders all five sections and Footer on HomeClient in exact required order", () => {
    const homeSrc = fs.readFileSync(path.join(ROOT, "components/HomeClient.tsx"), "utf8");
    const ids = [
      'id="home"',
      'id="dharma-samadhana"',
      'id="kandas-slokas"',
      'id="topics"',
      'id="nitya-prerana"',
      "<Footer />",
    ];
    let prevIdx = -1;
    for (const marker of ids) {
      const idx = homeSrc.indexOf(marker);
      expect(idx, `Missing ${marker} in HomeClient.tsx`).toBeGreaterThan(prevIdx);
      prevIdx = idx;
    }
    expect(homeSrc).toContain("scroll-mt-24");
    expect(homeSrc).toContain("<DharmaSamadhanaSection />");
    expect(homeSrc).toContain("<KandasClient");
    expect(homeSrc).toContain("<TopicsClient embedded />");
    expect(homeSrc).toContain("<DailyInspirationClient />");
  });

  it("preserves AppSidebar standalone page routes without homepage scroll interception", () => {
    const sidebarSrc = fs.readFileSync(path.join(ROOT, "components/AppSidebar.tsx"), "utf8");
    expect(sidebarSrc).toContain('{ labelKey: "nav.dharma", href: "/ask", matchPrefix: "/ask", icon: Scale }');
    expect(sidebarSrc).not.toContain("HOMEPAGE_SECTION_BY_HREF");
    expect(sidebarSrc).not.toContain("IntersectionObserver");

    const cssSrc = fs.readFileSync(path.join(ROOT, "app/globals.css"), "utf8");
    expect(cssSrc).toContain("scroll-behavior: smooth;");
  });

  it("renders compact Footer with quote and branding and without footer navigation links or copyright", () => {
    const footerSrc = fs.readFileSync(path.join(ROOT, "components/Footer.tsx"), "utf8");
    expect(footerSrc).toContain('t("footer.quote")');
    expect(footerSrc).toContain('t("footer.attribution")');
    expect(footerSrc).toContain('t("header.brand")');
    expect(footerSrc).not.toContain('aria-label="Footer Section Links"');
    expect(footerSrc).not.toContain("Ramayana GPT · Shrimad Valmiki Ramayana");
  });
});
