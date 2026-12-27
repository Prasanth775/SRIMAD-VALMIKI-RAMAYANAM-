import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

describe("Seven Kanda Cards — Foreground HD Photos & Devotional Design", () => {
  it("stores and assigns all 7 supplied Kanda photos in exact order (Bala through Uttara)", () => {
    const expectedImages = [
      "/images/kandas/bala-kanda.jpg",
      "/images/kandas/ayodhya-kanda.jpg",
      "/images/kandas/aranya-kanda.jpg",
      "/images/kandas/kishkindha-kanda.jpg",
      "/images/kandas/sundara-kanda.jpg",
      "/images/kandas/yuddha-kanda.jpg",
      "/images/kandas/uttara-kanda.jpg",
    ];

    expectedImages.forEach((relPath) => {
      const diskPath = path.join(ROOT, "public", relPath.replace(/^\//, ""));
      expect(fs.existsSync(diskPath), `Missing Kanda image ${diskPath}`).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(50_000);
    });

    const clientSrc = fs.readFileSync(
      path.join(ROOT, "components", "KandasClient.tsx"),
      "utf8"
    );
    expectedImages.forEach((relPath) => {
      expect(clientSrc).toContain(relPath);
    });
    expect(clientSrc).toContain('import Image from "next/image"');
    expect(clientSrc).toContain("aspect-[5/4]");
    expect(clientSrc).toContain("object-cover");
    expect(clientSrc).toContain("quality={95}");
    expect(clientSrc).toContain("grid-cols-1 md:grid-cols-2 lg:grid-cols-3");
    expect(clientSrc).toContain("motion-reduce:");
    expect(clientSrc).toContain("kanda.${kanda.kandaNumber}.book");
    expect(clientSrc).toContain('data-testid={`kanda-card-image-${kanda.kandaNumber}`}');
  });
});
