import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { POST as postShlokaTranslate } from "../app/api/shlokas/translate/route";
import { POST as postUniversalTranslate } from "../app/api/translate/route";
import { GET as getSargaShlokas } from "../app/api/shlokas/route";

describe("Application-Level Translation API Integration Tests", () => {
  it("POST /api/shlokas/translate returns APPROVED Telugu & English for 3.50.12 and PENDING_REVIEW for 1.22.13", async () => {
    const reqTe = new NextRequest("http://localhost:3000/api/shlokas/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kanda: 3, sarga: 50, shloka: 12, targetLang: "te", bypassCache: true }),
    });
    const resTe = await postShlokaTranslate(reqTe);
    expect(resTe.status).toBe(200);
    const jsonTe = await resTe.json();
    expect(jsonTe.success).toBe(true);
    expect(jsonTe.translation.status).toBe("approved");
    expect(jsonTe.translation.translationText).toContain("కోరికలే స్వభావంగా");
    expect(jsonTe.quality.isComplete).toBe(true);

    const reqExp = new NextRequest("http://localhost:3000/api/shlokas/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kanda: 1, sarga: 22, shloka: 13, targetLang: "te", bypassCache: true }),
    });
    const resExp = await postShlokaTranslate(reqExp);
    expect(resExp.status).toBe(200);
    const jsonExp = await resExp.json();
    expect(jsonExp.success).toBe(true);
    expect(jsonExp.translation.status).toBe("pending_review");
    expect(jsonExp.translation.isCompleteTranslation).toBe(false);
    expect(jsonExp.translation.explanatoryText).toContain("విద్యల ప్రభావము");
    expect(jsonExp.translation.translationText).toContain("పూర్తి ప్రత్యక్ష అనువాదం ఇంకా అందుబాటులో లేదు");
  });

  it("POST /api/shlokas/translate returns honest PARTIAL for 4.2.1 and UNAVAILABLE for 1.1.10 in te & en", async () => {
    for (const lang of ["te", "en"] as const) {
      const reqPartial = new NextRequest("http://localhost:3000/api/shlokas/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kanda: 4, sarga: 2, shloka: 1, targetLang: lang, bypassCache: true }),
      });
      const resPartial = await postShlokaTranslate(reqPartial);
      expect(resPartial.status).toBe(200);
      const jsonPartial = await resPartial.json();
      expect(jsonPartial.success).toBe(true);
      expect(jsonPartial.translation.status).toBe("partial");
      expect(jsonPartial.translation.isCompleteTranslation).toBe(false);
      expect(jsonPartial.translation.nlpDetails.resolvedWords.length).toBeGreaterThan(0);

      const reqUnavail = new NextRequest("http://localhost:3000/api/shlokas/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kanda: 1, sarga: 1, shloka: 10, targetLang: lang, bypassCache: true }),
      });
      const resUnavail = await postShlokaTranslate(reqUnavail);
      expect(resUnavail.status).toBe(200);
      const jsonUnavail = await resUnavail.json();
      expect(jsonUnavail.success).toBe(true);
      expect(jsonUnavail.translation.status).toBe("unavailable");
      expect(jsonUnavail.translation.isCompleteTranslation).toBe(false);
      expect(jsonUnavail.translation.nlpDetails.resolvedWords.length).toBe(0);
    }
  });

  it("POST /api/shlokas/translate handles unseen shlokas honestly without fabricating complete sentences", async () => {
    const reqUnseen = new NextRequest("http://localhost:3000/api/shlokas/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kanda: 4, sarga: 2, shloka: 1, targetLang: "te", bypassCache: true }),
    });
    const res = await postShlokaTranslate(reqUnseen);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(["partial", "unavailable"]).toContain(json.translation.status);
    expect(json.translation.translationText).not.toContain("పాక్షిక పదాల అర్థం (");
    expect(json.translation.nlpDetails.unresolvedWords.length).toBeGreaterThan(0);
  });

  it("POST /api/translate translates English <-> Telugu Daily Life Lessons and validates input", async () => {
    const reqBad = new NextRequest("http://localhost:3000/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sourceText: "", targetLanguage: "te" }),
    });
    const resBad = await postUniversalTranslate(reqBad);
    expect(resBad.status).toBe(400);

    const reqShloka = new NextRequest("http://localhost:3000/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceText: "काम स्वभावो यः सः असौ",
        targetLanguage: "en",
        contentType: "shloka",
        coordinate: { kanda: 3, sarga: 50, shloka: 12 },
      }),
    });
    const resShloka = await postUniversalTranslate(reqShloka);
    expect(resShloka.status).toBe(200);
    const jsonShloka = await resShloka.json();
    expect(jsonShloka.success).toBe(true);
    expect(jsonShloka.translation.status).toBe("APPROVED");
    expect(jsonShloka.quality.isComplete).toBe(true);
  });

  it("serves pre-computed batch cache across all 7 Kandas and verifies 22,681-coordinate manifest", async () => {
    const coords = [
      [1, 1, 1],
      [2, 19, 22],
      [3, 50, 12],
      [4, 2, 1],
      [5, 13, 52],
      [6, 22, 45],
      [7, 49, 1],
    ];
    for (const [kanda, sarga, shloka] of coords) {
      for (const targetLang of ["en", "te"] as const) {
        const req = new NextRequest("http://localhost:3000/api/shlokas/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kanda, sarga, shloka, targetLang }),
        });
        const res = await postShlokaTranslate(req);
        expect(res.status).toBe(200);
        const json = await res.json();
        expect(json.success).toBe(true);
        expect(json.fromCache).toBe(true);
        expect(["approved", "generated", "pending_review", "partial", "unavailable"]).toContain(
          json.translation.status
        );
      }
    }

    const manifestPath = path.join(process.cwd(), "data", "shloka-translations", "generated", "manifest.json");
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    expect(manifest.totalUniqueCoordinates).toBe(22681);
    for (const lang of ["en", "te"] as const) {
      const c = manifest.languages[lang];
      expect(c.failed).toBe(0);
      expect(c.approved + c.generated + c.pending_review + c.partial + c.unavailable).toBe(22681);
    }
  });

  it("ShlokaDetailClient places English / తెలుగు script selector at former Select language position behind Translation tab", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "components", "ShlokaDetailClient.tsx"), "utf-8");
    const displaySrc = fs.readFileSync(path.join(process.cwd(), "components", "SanskritThreeScriptDisplay.tsx"), "utf-8");
    expect(src).not.toContain("shloka-reader-language-select");
    expect(src).not.toContain("AVAILABLE_UI_LANGUAGES");
    expect(src).toContain('data-testid="shloka-translation-tab"');
    expect(src).toContain('data-testid="shloka-header-script-selector"');
    expect(src).toContain('data-testid="shloka-script-lang-en"');
    expect(src).toContain('data-testid="shloka-script-lang-te"');
    expect(src).toContain("externalSelectedScript={showTranslationPanel ? scriptLang : null}");
    expect(src).toContain("hideInternalToggle");
    expect(displaySrc).not.toContain("Shloka Translation");
    expect(displaySrc).not.toContain("Unavailable");
  });

  it("GET /api/shlokas returns exact approved English & Telugu translations for 3.50.12 / 1.1.1 and unavailable for 1.1.10", async () => {
    const req3En = new NextRequest("http://localhost:3000/api/shlokas?kanda=3&sarga=50&lang=en");
    const res3En = await (await getSargaShlokas(req3En)).json();
    expect(res3En.translations["3.50.12"].available).toBe(true);
    expect(res3En.translations["3.50.12"].translation).toContain("It is not possible to wipe away");

    const req3Te = new NextRequest("http://localhost:3000/api/shlokas?kanda=3&sarga=50&lang=te");
    const res3Te = await (await getSargaShlokas(req3Te)).json();
    expect(res3Te.translations["3.50.12"].available).toBe(true);
    expect(res3Te.translations["3.50.12"].translation).toContain("కోరికలే స్వభావంగా");

    const req1En = new NextRequest("http://localhost:3000/api/shlokas?kanda=1&sarga=1&lang=en");
    const res1En = await (await getSargaShlokas(req1En)).json();
    expect(res1En.translations["1.1.1"].available).toBe(true);
    expect(res1En.translations["1.1.10"].available).toBe(false);
    expect(res1En.translations["1.1.10"].translation).toBe("");

    const req1Te = new NextRequest("http://localhost:3000/api/shlokas?kanda=1&sarga=1&lang=te");
    const res1Te = await (await getSargaShlokas(req1Te)).json();
    expect(res1Te.translations["1.1.1"].available).toBe(true);
    expect(res1Te.translations["1.1.10"].available).toBe(false);
    expect(res1Te.translations["1.1.10"].translation).toBe("");
  });
});
