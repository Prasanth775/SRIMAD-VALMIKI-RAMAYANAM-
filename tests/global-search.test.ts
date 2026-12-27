import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as searchRouteGet } from "@/app/api/search/route";
import { searchGlobalContent } from "@/lib/search/global-search";

const ROOT = process.cwd();

describe("Global Search Bar & Complete Local Search Audit", () => {
  it("1 & 3. Case-insensitive searches and extra whitespace return equivalent ranked results", () => {
    const r1 = searchGlobalContent("Ramayana");
    const r2 = searchGlobalContent("ramayana");
    const r3 = searchGlobalContent("RAMAYANA");
    const r4 = searchGlobalContent("  RaMaYaNa   ");

    expect(r1.results.length).toBeGreaterThan(0);
    expect(r2.results.map((x) => x.id)).toEqual(r1.results.map((x) => x.id));
    expect(r3.results.map((x) => x.id)).toEqual(r1.results.map((x) => x.id));
    expect(r4.results.map((x) => x.id)).toEqual(r1.results.map((x) => x.id));
  });

  it("2 & 12. Supports partial-word, reordered multi-word, and minor typo-tolerant matching", () => {
    expect(searchGlobalContent("rama").results.length).toBeGreaterThan(0);
    expect(searchGlobalContent("nitya").results.some((r) => r.href === "/daily")).toBe(true);
    expect(searchGlobalContent("prerana").results.some((r) => r.href === "/daily")).toBe(true);

    // Reordered multi-word
    const reordered = searchGlobalContent("kanda sundara");
    expect(reordered.results.some((r) => r.href === "/kandas/sundara-kanda")).toBe(true);

    // Minor typo tolerance
    const typoSettings = searchGlobalContent("setings");
    expect(typoSettings.results.some((r) => r.category === "navigation" && r.href === "/library")).toBe(true);

    const typoSundar = searchGlobalContent("sundr kanda");
    expect(typoSundar.results.some((r) => r.category === "kanda" && r.href === "/kandas/sundara-kanda")).toBe(true);
  });

  it("4 & 5. Searches all Sidebar & Header navigation items and routes to exact pages", () => {
    expect(searchGlobalContent("settings").results[0]).toMatchObject({
      category: "navigation",
      href: "/library",
    });
    expect(searchGlobalContent("topics").results[0]).toMatchObject({
      category: "navigation",
      href: "/topics",
    });
    expect(searchGlobalContent("daily inspiration").results[0]).toMatchObject({
      category: "navigation",
      href: "/daily",
    });
    expect(searchGlobalContent("dharma samadhana").results[0]).toMatchObject({
      category: "navigation",
      href: "/ask",
    });
    expect(searchGlobalContent("kandas").results[0]).toMatchObject({
      category: "navigation",
      href: "/kandas",
    });
    expect(searchGlobalContent("home").results[0]).toMatchObject({
      category: "navigation",
      href: "/",
    });
  });

  it("6, 7, 8, 9, 10 & 11. Searches Kandas, Sargas, Shlokas (SA/EN/TE), Topics, Daily Inspiration, and Dharma Samadhana", () => {
    // Kanda
    expect(searchGlobalContent("Sundara Kanda").results.some((r) => r.category === "kanda" && r.href === "/kandas/sundara-kanda")).toBe(true);

    // Sarga by coordinate & by name
    expect(searchGlobalContent("5.13").results.some((r) => r.category === "sarga" && r.href === "/kandas/sundara-kanda/13")).toBe(true);
    expect(searchGlobalContent("Sarga 66 Kishkindha").results.some((r) => r.category === "sarga" && r.href === "/kandas/kishkindha-kanda/66")).toBe(true);

    // Shloka by exact coordinate, Sanskrit, and Telugu
    expect(searchGlobalContent("1.1.8").results[0]).toMatchObject({
      category: "shloka",
      href: "/kandas/bala-kanda/1?shloka=8",
    });
    expect(searchGlobalContent("तपस्स्वाध्यायनिरतं").results.some((r) => r.category === "shloka")).toBe(true);
    expect(searchGlobalContent("నారద").results.some((r) => r.category === "shloka")).toBe(true);

    // Topic
    expect(searchGlobalContent("Anger Management").results.some((r) => r.category === "topic" && r.href.startsWith("/topics"))).toBe(true);

    // Daily Inspiration (365-day dataset)
    expect(searchGlobalContent("Day 1").results.some((r) => r.category === "nitya_prerana" && r.href === "/daily")).toBe(true);

    // Dharma Samadhana incident
    expect(searchGlobalContent("Jambavan").results.some((r) => r.category === "dharma_samadhana" && r.href === "/ask")).toBe(true);
  });

  it("13, 14 & 15. Prevents duplicate results, handles empty/no-match queries via /api/search, and preserves Header controls", async () => {
    const res = searchGlobalContent("dharma");
    const keys = res.results.map((r) => `${r.category}::${r.href}::${r.title.toLowerCase()}`);
    expect(new Set(keys).size).toBe(keys.length);

    const emptyReq = new NextRequest("http://localhost:3000/api/search?q=%20%20%20");
    const emptyHttp = await searchRouteGet(emptyReq);
    expect(emptyHttp.status).toBe(200);
    expect((await emptyHttp.json()).results).toEqual([]);

    const noMatchReq = new NextRequest("http://localhost:3000/api/search?q=xyznonexistentterm999");
    const noMatchHttp = await searchRouteGet(noMatchReq);
    expect(noMatchHttp.status).toBe(200);
    expect((await noMatchHttp.json()).results).toEqual([]);

    const headerSrc = fs.readFileSync(path.join(ROOT, "components/Header.tsx"), "utf8");
    const searchSrc = fs.readFileSync(path.join(ROOT, "components/GlobalSearchBar.tsx"), "utf8");
    expect(headerSrc).toContain('<GlobalSearchBar variant="desktop" />');
    expect(searchSrc).not.toContain('hidden md:block relative w-full');
    expect(headerSrc).toContain('data-testid="header-language-button"');
    expect(headerSrc).toContain('data-testid="header-theme-toggle"');
    expect(headerSrc).toContain('data-testid="header-shortcut-dharma"');
    expect(headerSrc).toContain('data-testid="header-shortcut-nitya"');
    expect(headerSrc).not.toContain("hidden md:flex");
    expect(headerSrc).not.toContain("truncate");
    expect(searchSrc).toContain("Ctrl+K");
    expect(searchSrc).toContain("<mark");
  });
});
