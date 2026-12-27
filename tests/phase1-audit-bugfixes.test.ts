import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { getSargaDetail } from "../lib/corpus/kanda-explorer";
import { resolveShlokaIndexFromParams } from "../components/ShlokaDetailClient";

describe("Phase 1 Audit Bug Fixes — Regression Suite", () => {
  it("BUG 1: resolves duplicate Shloka numbers via ?pos= while preserving ?shloka= deep links", () => {
    const aranya34 = getSargaDetail("aranya-kanda", 34);
    expect(aranya34).not.toBeNull();
    const shlokas = aranya34!.shlokas;
    expect(shlokas.length).toBeGreaterThan(0);

    // Verify ?pos= and ?shloka= resolution including duplicate shloka numbers
    const dupShlokas = [
      { ...shlokas[0], shlokaNumber: 1, originalSanskrit: "verse-1a" },
      { ...shlokas[1], shlokaNumber: 2, originalSanskrit: "verse-2" },
      { ...shlokas[0], shlokaNumber: 1, originalSanskrit: "verse-1b" },
    ];
    expect(resolveShlokaIndexFromParams(dupShlokas, "3", "1")).toBe(2);
    expect(resolveShlokaIndexFromParams(dupShlokas, "1", "1")).toBe(0);

    // Backward-compatible ?shloka=N deep link without pos still resolves cleanly
    const expectedIdx5 = shlokas.findIndex((s) => s.shlokaNumber === 5);
    expect(resolveShlokaIndexFromParams(shlokas, null, "5")).toBe(expectedIdx5);
    expect(resolveShlokaIndexFromParams(shlokas, null, null)).toBe(0);
  });

  it("BUG 2: AppSidebar combines Ramayana Dharma Samadhana (Ask-GPT) into one entry linking to /ask", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "components", "AppSidebar.tsx"), "utf-8");
    const enSrc = fs.readFileSync(path.join(process.cwd(), "lib", "i18n", "dictionaries", "en.ts"), "utf-8");
    expect(src).toContain('{ labelKey: "nav.dharma", href: "/ask", matchPrefix: "/ask", icon: Scale }');
    expect(src).not.toContain('labelKey: "nav.ask"');
    expect(enSrc).toContain('"nav.dharma": "Ramayana Dharma Samadhana (Ask-GPT)"');
  });

  it("BUG 3: ShlokaDetailClient renders dynamic active Shloka breadcrumb and scrolls reader card on list click", () => {
    const clientSrc = fs.readFileSync(path.join(process.cwd(), "components", "ShlokaDetailClient.tsx"), "utf-8");
    const pageSrc = fs.readFileSync(
      path.join(process.cwd(), "app", "kandas", "[kanda]", "[sarga]", "page.tsx"),
      "utf-8"
    );
    expect(clientSrc).toContain("Shloka {active.shlokaNumber}");
    expect(clientSrc).toContain("readerRef.current?.scrollIntoView");
    expect(clientSrc).toContain("selectShlokaByIndex(idx, true)");
    // Static duplicate breadcrumb removed from page.tsx
    expect(pageSrc).not.toContain('aria-label="Breadcrumb"');
  });

  it("BUG 4: Global Header avoids duplicate lg+ navigation and AppSidebar links AI Chat to /ask", () => {
    const headerSrc = fs.readFileSync(path.join(process.cwd(), "components", "Header.tsx"), "utf-8");
    const sidebarSrc = fs.readFileSync(path.join(process.cwd(), "components", "AppSidebar.tsx"), "utf-8");
    expect(headerSrc).toContain("lg:hidden");
    expect(sidebarSrc).toContain('href: "/ask"');
  });
});
