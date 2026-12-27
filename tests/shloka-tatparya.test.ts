import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { GET as getTatparya } from "../app/api/tatparya/route";
import { getShlokaTatparya } from "../lib/tatparya/tatparya-store";

describe("Shloka-wise Tatparya System (English + Telugu)", () => {
  it("covers all 22,681 unique coordinates across all 7 Kandas with VERIFIED, NEEDS_REVIEW, and PENDING statuses", () => {
    const manifestPath = path.join(process.cwd(), "data", "shloka-tatparya", "manifest.json");
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    expect(manifest.totalUniqueCoordinates).toBe(22681);
    expect(manifest.en.VERIFIED + manifest.en.NEEDS_REVIEW + manifest.en.PENDING).toBe(22681);
    expect(manifest.te.VERIFIED + manifest.te.NEEDS_REVIEW + manifest.te.PENDING).toBe(22681);
    expect(manifest.en.VERIFIED).toBe(57);
    expect(manifest.te.VERIFIED).toBe(57);
    expect(manifest.en.NEEDS_REVIEW).toBe(23);
    expect(manifest.te.NEEDS_REVIEW).toBe(23);

    for (const lang of ["en", "te"] as const) {
      const seenTexts = new Map<string, string>();
      for (let k = 1; k <= 7; k++) {
        const kandaDir = path.join(process.cwd(), "data", "shloka-tatparya", lang);
        const file = fs.readdirSync(kandaDir).find((f) => f.startsWith(`${k}_`));
        expect(file).toBeDefined();
        const pack = JSON.parse(fs.readFileSync(path.join(kandaDir, file!), "utf-8"));
        for (const [coord, rec] of Object.entries(pack.records) as Array<[string, any]>) {
          if (rec.status === "VERIFIED" || rec.status === "NEEDS_REVIEW") {
            expect(rec.tatparya.trim().length).toBeGreaterThan(10);
            expect(seenTexts.has(rec.tatparya)).toBe(false);
            seenTexts.set(rec.tatparya, coord);
          } else {
            expect(rec.status).toBe("PENDING");
            expect(rec.tatparya).toBe("");
          }
        }
      }
    }
  });

  it("returns exact VERIFIED/NEEDS_REVIEW Tatparya and PENDING for unverified coordinates via /api/tatparya", async () => {
    // 3.50.12 (VERIFIED in both EN and TE)
    const enReq = new NextRequest("http://localhost:3000/api/tatparya?kanda=3&sarga=50&shloka=12&lang=en");
    const enRes = await (await getTatparya(enReq)).json();
    expect(enRes.success).toBe(true);
    expect(enRes.record.status).toBe("VERIFIED");
    expect(enRes.record.tatparya).toContain("desire");

    const teReq = new NextRequest("http://localhost:3000/api/tatparya?kanda=3&sarga=50&shloka=12&lang=te");
    const teRes = await (await getTatparya(teReq)).json();
    expect(teRes.success).toBe(true);
    expect(teRes.record.status).toBe("VERIFIED");
    expect(teRes.record.tatparya).toContain("కోరికలే");

    // 7.5.1 and 1.1.10 (PENDING)
    const pending1 = getShlokaTatparya(7, 5, 1, "en");
    const pending2 = getShlokaTatparya(1, 1, 10, "te");
    expect(pending1.status).toBe("PENDING");
    expect(pending1.tatparya).toBe("");
    expect(pending2.status).toBe("PENDING");
    expect(pending2.tatparya).toBe("");
  });

  it("integrates ShlokaTatparyaSection below transliteration, reuses scriptLang, and hides when PENDING", () => {
    const detailSrc = fs.readFileSync(
      path.join(process.cwd(), "components", "ShlokaDetailClient.tsx"),
      "utf-8"
    );
    const tatparyaSrc = fs.readFileSync(
      path.join(process.cwd(), "components", "ShlokaTatparyaSection.tsx"),
      "utf-8"
    );

    const translitIdx = detailSrc.indexOf('data-testid="shloka-transliteration-section"');
    const explanationIdx = detailSrc.indexOf('data-testid="shloka-source-explanation-section"');
    expect(translitIdx).toBeGreaterThan(-1);
    expect(explanationIdx).toBeGreaterThan(translitIdx);
    expect(detailSrc).toContain('data-testid="explanation-lang-btn-en"');
    expect(detailSrc).toContain('data-testid="explanation-lang-btn-te"');

    expect(tatparyaSrc).toContain("తాత్పర్యం");
    expect(tatparyaSrc).toContain("if (!hasReliableTatparya)");
    expect(tatparyaSrc).toContain("return null;");
    expect(tatparyaSrc).not.toContain("<select");
  });

  it("verifies Sanskrit Knowledge Base, disjoint statistical training checkpoint, and 636-Sarga full-corpus report", () => {
    const kbStats = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "knowledge-base", "corpus_morphology_stats.json"), "utf-8")
    );
    expect(kbStats.totalUniqueShlokas).toBe(22681);
    expect(kbStats.totalSargas).toBe(636);
    expect(kbStats.knownLexiconAndMorphTokens).toBeGreaterThan(500);

    const checkpoint = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "tatparya-model", "checkpoint.json"), "utf-8")
    );
    const evalReport = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "tatparya_model_eval.json"), "utf-8")
    );
    expect(checkpoint.modelType).toBe("statistical_ibm1_lexical_alignment");
    expect(checkpoint.trainCount).toBe(64);
    expect(checkpoint.validationCount).toBe(16);
    expect(checkpoint.trainValOverlap).toBe(0);
    expect(evalReport.trainValOverlap).toBe(0);

    const fullReport = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "tatparya_full_corpus_report.json"), "utf-8")
    );
    expect(fullReport.totalUniqueCoordinates).toBe(22681);
    expect(fullReport.totalLanguageRecords).toBe(45362);
    expect(fullReport.totalSargas).toBe(636);
  });
});
