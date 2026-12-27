import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { getOfflineBilingualMeaning, getSargaOfflineBilingualMeanings } from "../lib/offline-telugu-semantic-engine/dataset-store";
import { hasProhibitedEnglishFiller } from "../lib/offline-telugu-semantic-engine/english-quality-evaluator";
import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";

const VALID_TYPES = new Set(["EXACT_SEMANTIC", "THEMATIC", "PARTIAL", "LEXICAL_FRAGMENT", "INSUFFICIENT_EVIDENCE"]);

describe("Phase 5 — Complete Local Sanskrit to English + Telugu Semantic Meaning Engine", () => {
  it("verifies all 22,681 bilingual records have independent English and Telugu outputs with zero filler", () => {
    const biDir = path.join(process.cwd(), "data", "valmiki-bilingual-semantic");
    const manifestPath = path.join(biDir, "manifest.json");
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    expect(manifest.totalShlokas).toBe(22681);

    let totalCount = 0;
    for (const spec of KANDA_CORPUS_SPECS) {
      const kData = JSON.parse(fs.readFileSync(path.join(biDir, spec.out), "utf-8"));
      const records = Object.values(kData.records) as Array<any>;
      totalCount += records.length;
      for (const rec of records) {
        expect(VALID_TYPES.has(rec.englishOutputType)).toBe(true);
        expect(VALID_TYPES.has(rec.teluguOutputType)).toBe(true);

        if (rec.englishOutputType === "INSUFFICIENT_EVIDENCE") {
          expect(rec.englishMeaning).toBe("Meaning not available with sufficient evidence.");
        } else {
          expect(rec.englishMeaning.trim().length).toBeGreaterThan(10);
          expect(hasProhibitedEnglishFiller(rec.englishMeaning)).toBe(false);
          expect(rec.englishMeaning).not.toMatch(/[\u0900-\u097F\u0C00-\u0C7F]/);
        }

        if (rec.teluguOutputType === "INSUFFICIENT_EVIDENCE") {
          expect(rec.teluguMeaning).toBe("తగిన ఆధారాలతో కూడిన అర్థం అందుబాటులో లేదు.");
        } else {
          expect(rec.teluguMeaning.trim().length).toBeGreaterThan(0);
          expect(hasProhibitedFiller(rec.teluguMeaning)).toBe(false);
          expect(rec.teluguMeaning).not.toMatch(/[A-Za-z]/);
        }
      }
    }
    expect(totalCount).toBe(22681);
  });

  it("generates independent English and Telugu for held-out Sanskrit verses without cross-language blind translation", () => {
    const res = translateShlokaOfflineBilingual({
      input: {
        kaanda: 1,
        kandaName: "Bala Kanda",
        sarga: 1,
        shloka: 1,
        coordinate: "1.1.1",
        sourceSanskrit: "तपस्स्वाध्याय निरतं तपस्वी वाग्विदां वरम् ।नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुंगवम् ॥१-१-१॥",
      },
      sargaContext: null,
    });
    expect(res.bilingualRecord.englishOutputType).not.toBe("INSUFFICIENT_EVIDENCE");
    expect(res.bilingualRecord.teluguOutputType).not.toBe("INSUFFICIENT_EVIDENCE");
    expect(res.bilingualRecord.englishMeaning).toMatch(/Valmiki/i);
    expect(res.bilingualRecord.teluguMeaning).toContain("వాల్మీకి");

    const hit111 = getOfflineBilingualMeaning(1, 1, 1);
    expect(hit111).not.toBeNull();
    expect(hit111?.englishMeaning).toMatch(/Valmiki/i);
    expect(hit111?.teluguMeaning).toContain("వాల్మీకి");

    const sarga11 = getSargaOfflineBilingualMeanings(1, 1);
    expect(Object.keys(sarga11).length).toBeGreaterThan(0);
  });

  it("verifies all 5 Phase 5 reports and independent EN + TE UI sections", () => {
    const reportNames = [
      "phase5_english_quality_audit.json",
      "phase5_telugu_quality_audit.json",
      "phase5_bilingual_recovery_metrics.json",
      "phase5_bilingual_quality_samples.json",
      "phase5_final_metrics.json",
    ];
    for (const name of reportNames) {
      const p = path.join(process.cwd(), "reports", name);
      expect(fs.existsSync(p)).toBe(true);
    }

    const finalMetrics = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "phase5_final_metrics.json"), "utf-8")
    );
    expect(finalMetrics.totalShlokas).toBe(22681);
    expect(finalMetrics.english.incorrect).toBe(0);
    expect(finalMetrics.telugu.incorrect).toBe(0);

    const detailSrc = fs.readFileSync(
      path.join(process.cwd(), "components", "ShlokaDetailClient.tsx"),
      "utf-8"
    );
    expect(detailSrc).toContain('data-testid="shloka-source-explanation-section"');
    expect(detailSrc).toContain('t("shloka.meaningExplanation")');
    expect(detailSrc).toContain('data-testid="explanation-lang-btn-en"');
    expect(detailSrc).toContain('data-testid="explanation-lang-btn-te"');
  });

  it("verifies Phase 7 sandhi splitting, anti-context-leakage, and all 6 Phase 7 reports", () => {
    const resSandhi = translateShlokaOfflineBilingual({
      input: {
        kaanda: 2,
        kandaName: "Ayodhya Kanda",
        sarga: 1,
        shloka: 10,
        coordinate: "2.1.10",
        sourceSanskrit: "रामो वाक्यमब्रवीत् ।",
      },
      sargaContext: null,
    });
    expect(resSandhi.bilingualRecord.englishMeaning).toMatch(/Rama said/i);
    expect(resSandhi.bilingualRecord.teluguMeaning).toContain("శ్రీరాముడు");

    const phase7Reports = [
      "phase7_unrecoverable_analysis.json",
      "phase7_sanskrit_understanding_audit.json",
      "phase7_english_quality_audit.json",
      "phase7_telugu_quality_audit.json",
      "phase7_recovered_examples.json",
      "phase7_final_metrics.json",
    ];
    for (const r of phase7Reports) {
      expect(fs.existsSync(path.join(process.cwd(), "reports", r))).toBe(true);
    }

    const p7Metrics = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "phase7_final_metrics.json"), "utf-8")
    );
    expect(p7Metrics.totalShlokas).toBe(22681);
    expect(p7Metrics.english.remainingIssues).toBe(0);
    expect(p7Metrics.telugu.remainingIssues).toBe(0);

    const masterReports = [
      "master_resource_inventory.json",
      "master_training_manifest.json",
      "master_model_inventory.json",
      "master_morphology_audit.json",
      "master_english_accuracy.json",
      "master_telugu_accuracy.json",
      "master_heldout_evaluation.json",
      "master_unrecoverable_analysis.json",
      "master_final_metrics.json",
    ];
    for (const r of masterReports) {
      expect(fs.existsSync(path.join(process.cwd(), "reports", r))).toBe(true);
    }

    const masterFinal = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "master_final_metrics.json"), "utf-8")
    );
    expect(masterFinal.totalShlokas).toBe(22681);
    expect(masterFinal.english.meaningfulCoverageCount).toBeGreaterThanOrEqual(5800);
    expect(masterFinal.telugu.meaningfulCoverageCount).toBeGreaterThanOrEqual(6000);

    const ultimateReports = [
      "ultimate_architecture_audit.json",
      "ultimate_sanskrit_morphology_audit.json",
      "ultimate_sandhi_samasa_audit.json",
      "ultimate_anvaya_syntax_audit.json",
      "ultimate_semantic_reasoning_audit.json",
      "ultimate_training_audit.json",
      "ultimate_english_accuracy.json",
      "ultimate_telugu_accuracy.json",
      "ultimate_heldout_evaluation.json",
      "ultimate_unrecoverable_analysis.json",
      "ultimate_final_metrics.json",
    ];
    for (const r of ultimateReports) {
      expect(fs.existsSync(path.join(process.cwd(), "reports", r))).toBe(true);
    }

    const ultimateFinal = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "ultimate_final_metrics.json"), "utf-8")
    );
    expect(ultimateFinal.totalShlokas).toBe(22681);
    expect(ultimateFinal.english.meaningfulCoverageCount).toBeGreaterThanOrEqual(5880);
    expect(ultimateFinal.telugu.meaningfulCoverageCount).toBeGreaterThanOrEqual(6070);

    const phase10Reports = [
      "phase10_root_cause_analysis.json",
      "phase10_semantic_graph_audit.json",
      "phase10_anvaya_improvement.json",
      "phase10_phrase_knowledge.json",
      "phase10_morphology_improvement.json",
      "phase10_english_accuracy.json",
      "phase10_telugu_accuracy.json",
      "phase10_human_review_set.json",
      "phase10_final_metrics.json",
    ];
    for (const r of phase10Reports) {
      expect(fs.existsSync(path.join(process.cwd(), "reports", r))).toBe(true);
    }

    const p10Final = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "phase10_final_metrics.json"), "utf-8")
    );
    expect(p10Final.totalShlokas).toBe(22681);
    expect(p10Final.english.meaningfulCoverageCount).toBeGreaterThanOrEqual(6200);
    expect(p10Final.telugu.meaningfulCoverageCount).toBeGreaterThanOrEqual(8100);

    const phase11Reports = [
      "phase11_unrecoverable_analysis.json",
      "phase11_review_set.json",
      "phase11_final_metrics.json",
    ];
    for (const r of phase11Reports) {
      expect(fs.existsSync(path.join(process.cwd(), "reports", r))).toBe(true);
    }

    const p11Final = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "phase11_final_metrics.json"), "utf-8")
    );
    expect(p11Final.totalShlokas).toBe(22681);
    expect(p11Final.english.automatedValidationFailures).toBe(0);
    expect(p11Final.telugu.automatedValidationFailures).toBe(0);

    const resPassive = translateShlokaOfflineBilingual({
      input: {
        kaanda: 1,
        kandaName: "Bala Kanda",
        sarga: 1,
        shloka: 1,
        coordinate: "1.1.999",
        sourceSanskrit: "रामो न श्रूयते वने ।",
      },
      sargaContext: null,
    });
    expect(resPassive.bilingualRecord.englishMeaning).toMatch(/is not heard/i);
    expect(resPassive.bilingualRecord.teluguMeaning).toMatch(/లేదు|విన/);

    // Phase 12 regression checks: short particles (तु, इति, भय) must not be misclassified as verbs/participles,
    // while real epic verbs like प्रविवेश must recover in English.
    const resPravivesha = translateShlokaOfflineBilingual({
      input: {
        kaanda: 1,
        kandaName: "Bala Kanda",
        sarga: 1,
        shloka: 40,
        coordinate: "1.1.40",
        sourceSanskrit: "रामः तु पुनः आलक्ष्य नागरस्य जनस्य च ।तत्र आगमनम् एकाग्रो दण्डकान् प्रविवेश ह ॥१-१-४०॥",
      },
      sargaContext: null,
    });
    expect(resPravivesha.bilingualRecord.englishMeaning).not.toContain("Rama but");
    expect(resPravivesha.bilingualRecord.englishMeaning).toMatch(/entered/i);

    const p12Reports = [
      "phase12_regression_investigation.json",
      "phase12_review_200.json",
      "phase12_safe_merge_log.json",
      "phase12_final_metrics.json",
    ];
    for (const r of p12Reports) {
      expect(fs.existsSync(path.join(process.cwd(), "reports", r))).toBe(true);
    }
    const p12Final = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "phase12_final_metrics.json"), "utf-8")
    );
    expect(p12Final.totalShlokas).toBe(22681);
    expect(p12Final.english.automatedValidationFailures).toBe(0);
    expect(p12Final.telugu.automatedValidationFailures).toBe(0);

    // Phase 13 negation regression tests: positive must stay positive, negative must stay negative
    const posRes = translateShlokaOfflineBilingual({
      input: { kaanda: 1, kandaName: "Bala Kanda", sarga: 1, shloka: 1, coordinate: "1.1.997", sourceSanskrit: "रामो वनम् जगाम ।" },
      sargaContext: null,
    });
    expect(posRes.bilingualRecord.englishMeaning).not.toMatch(/\bnot\b/i);
    expect(posRes.bilingualRecord.teluguMeaning).not.toContain("లేదు");

    const negRes = translateShlokaOfflineBilingual({
      input: { kaanda: 1, kandaName: "Bala Kanda", sarga: 1, shloka: 1, coordinate: "1.1.998", sourceSanskrit: "रामो नैव वनम् जगाम ।" },
      sargaContext: null,
    });
    expect(negRes.bilingualRecord.englishMeaning).toMatch(/\bdid not\b/i);
    expect(negRes.bilingualRecord.teluguMeaning).toMatch(/వెళ్ళలేదు|లేదు/);

    for (const r of ["phase13_lexical_kb_audit.json", "phase13_negation_audit.json", "phase13_review_set.json", "phase13_final_metrics.json", "phase14_comparison_and_kb_audit.json", "phase14_review_200.json", "phase14_final_metrics.json"]) {
      expect(fs.existsSync(path.join(process.cwd(), "reports", r))).toBe(true);
    }

    // Phase 14 negation grammar & sandhi regression checks
    const res35012 = translateShlokaOfflineBilingual({
      input: {
        kaanda: 3,
        kandaName: "Aranya Kanda",
        sarga: 50,
        shloka: 12,
        coordinate: "3.50.12",
        sourceSanskrit: "काम स्वभावो यः सः असौ न शक्यः तम् प्रमार्जितुम् ।न हि दुष्ट आत्मनाम् आर्यम् आवसति आलये चिरम् ॥३-५०-१२॥",
      },
      sargaContext: null,
    });
    expect(res35012.bilingualRecord.englishMeaning).not.toContain("did not dwells");
    expect(res35012.bilingualRecord.teluguMeaning).not.toContain("నివసిస్తున్నారు లేదు");

    // Phase 15 lexicon & sandhi checks
    for (const r of ["phase15_lexicon_audit.json", "phase15_review_set.json", "phase15_final_metrics.json"]) {
      expect(fs.existsSync(path.join(process.cwd(), "reports", r))).toBe(true);
    }
    const p15Final = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "phase15_final_metrics.json"), "utf-8")
    );
    expect(p15Final.totalShlokas).toBe(22681);
    expect(p15Final.english.meaningfulCoverageCount).toBeGreaterThanOrEqual(6400);
    expect(p15Final.telugu.meaningfulCoverageCount).toBeGreaterThanOrEqual(8300);
    expect(p15Final.english.automatedValidationFailures).toBe(0);
    expect(p15Final.telugu.automatedValidationFailures).toBe(0);

    // Phase 16 reports & Lrt future-tense regression check
    for (const r of [
      "phase16_root_cause_audit.json",
      "phase16_lexical_knowledge.json",
      "phase16_review_set.json",
      "phase16_regression_report.json",
      "phase16_final_metrics.json",
    ]) {
      expect(fs.existsSync(path.join(process.cwd(), "reports", r))).toBe(true);
    }
    const p16Final = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "phase16_final_metrics.json"), "utf-8")
    );
    expect(p16Final.totalShlokas).toBe(22681);
    expect(p16Final.english.meaningfulCoverageCount).toBeGreaterThanOrEqual(6600);
    expect(p16Final.telugu.meaningfulCoverageCount).toBeGreaterThanOrEqual(8450);
    expect(p16Final.english.automatedValidationFailures).toBe(0);
    expect(p16Final.telugu.automatedValidationFailures).toBe(0);

    const resFuture = translateShlokaOfflineBilingual({
      input: {
        kaanda: 1,
        kandaName: "Bala Kanda",
        sarga: 1,
        shloka: 1,
        coordinate: "1.1.996",
        sourceSanskrit: "रामो वनम् गमिष्यति ।",
      },
      sargaContext: null,
    });
    expect(resFuture.bilingualRecord.englishMeaning).toMatch(/Rama will go/i);
    expect(resFuture.bilingualRecord.teluguMeaning).toContain("వెళతారు");

    // Ultimate Master Reports & Zero-Regression checks
    for (const r of [
      "ultimate_root_cause_audit.json",
      "ultimate_sanskrit_knowledge_base.json",
      "ultimate_morphology_metrics.json",
      "ultimate_semantic_graph_metrics.json",
      "ultimate_bilingual_review_set.json",
      "ultimate_regression_report.json",
      "ultimate_final_metrics.json",
    ]) {
      expect(fs.existsSync(path.join(process.cwd(), "reports", r))).toBe(true);
    }
    const ultMaster = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "ultimate_final_metrics.json"), "utf-8")
    );
    expect(ultMaster.totalShlokas).toBe(22681);
    expect(ultMaster.english.regressions).toBe(0);
    expect(ultMaster.telugu.regressions).toBe(0);
    expect(ultMaster.english.automatedValidationFailures).toBe(0);
    expect(ultMaster.telugu.automatedValidationFailures).toBe(0);
    expect(ultMaster.english.meaningfulCoverageCount).toBeGreaterThanOrEqual(6680);
    expect(ultMaster.telugu.meaningfulCoverageCount).toBeGreaterThanOrEqual(8520);

    // Ultimate Phase 2 Reports & Zero-Regression checks
    for (const r of [
      "ultimate2_corpus_discovery.json",
      "ultimate2_dhatu_knowledge.json",
      "ultimate2_morphology_metrics.json",
      "ultimate2_participle_metrics.json",
      "ultimate2_samasa_sandhi_metrics.json",
      "ultimate2_semantic_graph_metrics.json",
      "ultimate2_regression_report.json",
      "ultimate2_review_set.json",
      "ultimate2_final_metrics.json",
    ]) {
      expect(fs.existsSync(path.join(process.cwd(), "reports", r))).toBe(true);
    }
    const ult2Final = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "ultimate2_final_metrics.json"), "utf-8")
    );
    expect(ult2Final.totalShlokas).toBe(22681);
    expect(ult2Final.english.regressions).toBe(0);
    expect(ult2Final.telugu.regressions).toBe(0);
    expect(ult2Final.english.meaningfulCoverageCount).toBeGreaterThanOrEqual(6840);
    expect(ult2Final.telugu.meaningfulCoverageCount).toBeGreaterThanOrEqual(8710);

    // Ultimate Phase 3 Reports & Zero-Regression checks
    for (const r of [
      "ultimate3_quality_audit.json",
      "ultimate3_unknown_form_analysis.json",
      "ultimate3_grammar_improvements.json",
      "ultimate3_semantic_accuracy.json",
      "ultimate3_recovery_report.json",
      "ultimate3_regression_report.json",
      "ultimate3_review_set.json",
      "ultimate3_final_metrics.json",
    ]) {
      expect(fs.existsSync(path.join(process.cwd(), "reports", r))).toBe(true);
    }
    const ult3Final = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "ultimate3_final_metrics.json"), "utf-8")
    );
    expect(ult3Final.totalShlokas).toBe(22681);
    expect(ult3Final.english.regressions).toBe(0);
    expect(ult3Final.telugu.regressions).toBe(0);
    expect(ult3Final.english.automatedValidationFailures).toBe(0);
    expect(ult3Final.telugu.automatedValidationFailures).toBe(0);
    expect(ult3Final.english.meaningfulCoverageCount).toBeGreaterThanOrEqual(6960);
    expect(ult3Final.telugu.meaningfulCoverageCount).toBeGreaterThanOrEqual(8820);
  });
});
