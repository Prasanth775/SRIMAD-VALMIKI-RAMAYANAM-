import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getKandaSargas } from "@/lib/corpus/kanda-explorer";

const ROOT = process.cwd();

describe("SargaExplorerClient — Display All Sargas Without Pagination", () => {
  it("removes the Paginate (30/page) button and pagination state while preserving search and count", () => {
    const src = fs.readFileSync(
      path.join(ROOT, "components", "SargaExplorerClient.tsx"),
      "utf8"
    );

    expect(src).not.toContain("kandas.paginate");
    expect(src).not.toContain("kandas.showAll");
    expect(src).not.toContain("PAGE_SIZE");
    expect(src).not.toContain("showAll");
    expect(src).not.toContain("ChevronLeft");
    expect(src).toContain("kandas.searchPlaceholder");
    expect(src).toContain("kandas.showingCount");
    expect(src).toContain("filtered.map");
  });

  it("loads all 77 Bala Kanda Sargas from the local corpus", () => {
    const bala = getKandaSargas(1);
    expect(bala?.sargas).toHaveLength(77);
  });
});
