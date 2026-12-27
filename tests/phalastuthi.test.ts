import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  KUTUMBA_VRUDDHI_SHLOKA_LINES,
  KUTUMBA_VRUDDHI_SHLOKA_TEXT,
  PHALASTUTHI_IMAGE,
  PHALASTUTHI_LANGUAGES,
  PHALASTUTHI_SANSKRIT_HEADER,
  PHALASTUTHI_SOURCE,
  PHALASTUTHI_TRANSLATIONS,
  resolvePhalastuthiTranslation,
} from "@/lib/devotional/phalastuthi-data";

const ROOT = process.cwd();

describe("Sri Valmiki Ramayana — Phalastuthi Page", () => {
  it("stores the uploaded Pattabhishekam artwork locally in public/images/phalastuthi", () => {
    const imgPath = path.join(ROOT, "public", PHALASTUTHI_IMAGE.src.replace(/^\//, ""));
    expect(fs.existsSync(imgPath)).toBe(true);
    expect(fs.statSync(imgPath).size).toBeGreaterThan(50_000);
    expect(PHALASTUTHI_IMAGE.width).toBe(1500);
    expect(PHALASTUTHI_IMAGE.height).toBe(443);
  });

  it("preserves the exact Kutumba Vruddhi Sanskrit headings, shloka, and source coordinates", () => {
    expect(PHALASTUTHI_SANSKRIT_HEADER.heading).toBe("श्री वाल्मीकि रामायणम् – युद्धकाण्डम्");
    expect(PHALASTUTHI_SANSKRIT_HEADER.title).toBe("कुटुम्बवृद्धि श्लोकः");
    expect(PHALASTUTHI_SANSKRIT_HEADER.label).toBe("॥ श्लोकः ॥");

    expect(KUTUMBA_VRUDDHI_SHLOKA_LINES).toEqual([
      "कुटुम्बवृद्धिं धनधान्यवृद्धिं",
      "स्त्रियश्च मुख्याः सुखमुत्तमं च ।",
      "श्रुत्वा शुभं काव्यमिदं महार्थं",
      "प्राप्नोति सर्वां भुवि चार्थसिद्धिम् ॥",
    ]);

    expect(PHALASTUTHI_SOURCE.text).toBe("Srimad Valmiki Ramayanam");
    expect(PHALASTUTHI_SOURCE.kanda).toBe("Yuddha Kanda");
    expect(PHALASTUTHI_SOURCE.reference).toBe("Sarga 128, Sloka 124");
    expect(PHALASTUTHI_SOURCE.editionNote).toBe("In some editions, Sarga 131, Sloka 120.");
  });

  it("includes exact Telugu pronunciation, meaning, and special significance", () => {
    const te = PHALASTUTHI_TRANSLATIONS.te;
    expect(te.breadcrumbHome).toBe("హోమ్");
    expect(te.pageTitle).toBe("శ్రీ వాల్మీకి రామాయణం");
    expect(te.sectionTitle).toBe("ఫలశ్రుతి");
    expect(te.sourceKanda).toBe("యుద్ధ కాండ");
    expect(te.sourceReference).toBe("సర్గ 128, శ్లోకం 124");
    expect(te.editionNote).toBe("కొన్ని ముద్రణలలో సర్గ 131, శ్లోకం 120.");
    expect(te.shlokaHeading).toBe("కుటుంబవృద్ధి శ్లోకః");
    expect(te.pronunciationHeading).toBe("తెలుగు ఉచ్చారణ:");
    expect(te.pronunciationLines).toEqual([
      "కుటుంబవృద్ధిం ధనధాన్యవృద్ధిం",
      "స్త్రియశ్చ ముఖ్యాః సుఖముత్తమం చ।",
      "శ్రుత్వా శుభం కావ్యమిదం మహార్థం",
      "ప్రాప్నోతి సర్వాం భువి చార్థసిద్ధిమ్॥",
    ]);
    expect(te.meaningHeading).toBe("ఫలశ్రుతి");
    expect(te.meaningIntro).toBe(
      "ఈ పవిత్రమైన, మహత్తరమైన రామాయణ కావ్యాన్ని శ్రద్ధాభక్తులతో వినడం వల్ల:"
    );
    expect(te.meaningBullets).toEqual([
      "కుటుంబ అభివృద్ధి కలుగుతుంది.",
      "ధనధాన్య సంపద వృద్ధి చెందుతుంది.",
      "కుటుంబ సౌఖ్యం, సంతోషం లభిస్తాయి.",
      "జీవితంలో శుభాలు, సర్వ కార్యసిద్ధి కలుగుతాయి.",
    ]);
    expect(te.significanceHeading).toBe("ప్రత్యేకత:");
    expect(te.significanceText).toBe(
      "ఇది కుటుంబ అభివృద్ధి, సంపద, సుఖసంతోషాలు, కార్యసిద్ధిని ప్రస్తావించే రామాయణ ఫలశ్రుతి శ్లోకం."
    );
    expect(te.copyShlokaLabel).toBe("శ్లోకం కాపీ చేయండి");
    expect(te.copyPronunciationLabel).toBe("ఉచ్చారణ కాపీ చేయండి");
    expect(te.shareLabel).toBe("భాగస్వామ్యం చేయండి");
    expect(te.openSargaReaderLabel).toBe("యుద్ధ కాండ సర్గ 128 చదవండి");
  });

  it("supports all 10 required languages with complete non-fallback translations", () => {
    const codes = PHALASTUTHI_LANGUAGES.map((l) => l.code);
    expect(codes).toEqual(["en", "te", "hi", "ta", "kn", "ml", "sa", "ne", "pt", "ru"]);

    const en = PHALASTUTHI_TRANSLATIONS.en;
    for (const code of codes) {
      const resolved = resolvePhalastuthiTranslation(code);
      expect(resolved.isFallback).toBe(false);
      expect(resolved.translation.pronunciationLines).toHaveLength(4);
      expect(resolved.translation.meaningBullets).toHaveLength(4);
      if (code !== "en") {
        expect(resolved.translation.meaningIntro).not.toBe(en.meaningIntro);
        expect(resolved.translation.significanceText).not.toBe(en.significanceText);
      }
      expect(resolved.translation.meaningHeading).toBe(resolved.translation.sectionTitle);
    }

    const unknown = resolvePhalastuthiTranslation("xx");
    expect(unknown.isFallback).toBe(true);
    expect(unknown.translation.languageCode).toBe("en");
  });

  it("keeps English mode completely free of Telugu text and restores both languages on switching", () => {
    const en = resolvePhalastuthiTranslation("en").translation;
    expect(en.pageTitle).toBe("Srimad Valmiki Ramayanam");
    expect(en.sectionTitle).toBe("Phalasruthi");
    expect(en.subtitle).toBe("Sacred Benefits of Listening to Srimad Valmiki Ramayanam");
    expect(`${en.sourceText} · ${en.sourceKanda} · ${en.sourceReference}`).toBe(
      "Srimad Valmiki Ramayanam · Yuddha Kanda · Sarga 128, Sloka 124"
    );
    expect(en.shlokaHeading).toBe("Kutumba Vruddhi Shloka");
    expect(en.pronunciationHeading).toBe("Pronunciation");
    expect(en.meaningHeading).toBe("Phalasruthi");
    expect(en.significanceHeading).toBe("Special Significance");
    expect(en.sourceHeading).toBe("Scriptural Source");
    expect(en.shareLabel).toBe("Share");
    expect(en.copyShlokaLabel).toBe("Copy Shloka");
    expect(en.copyPronunciationLabel).toBe("Copy Pronunciation");
    expect(en.openSargaReaderLabel).toBe("Open Yuddha Kanda Sarga 128");

    const teluguUnicodeRegex = /[\u0C00-\u0C7F]/;
    const enStringValues = [
      en.breadcrumbHome,
      en.pageTitle,
      en.sectionTitle,
      en.subtitle,
      en.sourceHeading,
      en.sourceText,
      en.sourceKanda,
      en.sourceReference,
      en.editionNote,
      en.shlokaHeading,
      en.pronunciationHeading,
      ...en.pronunciationLines,
      en.meaningHeading,
      en.meaningIntro,
      ...en.meaningBullets,
      en.significanceHeading,
      en.significanceText,
      en.translateLabel,
      en.copyShlokaLabel,
      en.copyPronunciationLabel,
      en.copiedLabel,
      en.shareLabel,
      en.sharedLabel,
      en.openSargaReaderLabel,
      en.translationUnavailableNotice,
    ];
    for (const value of enStringValues) {
      expect(teluguUnicodeRegex.test(value), `Unexpected Telugu text in EN: ${value}`).toBe(false);
    }

    // English -> Telugu -> English switching restores exact content
    const step1En = resolvePhalastuthiTranslation("en").translation;
    const step2Te = resolvePhalastuthiTranslation("te").translation;
    const step3En = resolvePhalastuthiTranslation("en").translation;
    expect(step2Te.pageTitle).toBe("శ్రీ వాల్మీకి రామాయణం");
    expect(step2Te.sectionTitle).toBe("ఫలశ్రుతి");
    expect(step3En).toEqual(step1En);

    // Gopuram inscription across all 10 languages
    expect(PHALASTUTHI_TRANSLATIONS.en.gopuramInscription).toBe("JAI SRI RAM");
    expect(PHALASTUTHI_TRANSLATIONS.te.gopuramInscription).toBe("జై శ్రీరామ్");
    expect(PHALASTUTHI_TRANSLATIONS.hi.gopuramInscription).toBe("जय श्री राम");
    expect(PHALASTUTHI_TRANSLATIONS.ta.gopuramInscription).toBe("ஜெய் ஸ்ரீ ராம்");
    expect(PHALASTUTHI_TRANSLATIONS.kn.gopuramInscription).toBe("ಜೈ ಶ್ರೀ ರಾಮ್");
    expect(PHALASTUTHI_TRANSLATIONS.ml.gopuramInscription).toBe("ജയ് ശ്രീറാം");
    expect(PHALASTUTHI_TRANSLATIONS.sa.gopuramInscription).toBe("जय श्रीराम");
    expect(PHALASTUTHI_TRANSLATIONS.ne.gopuramInscription).toBe("जय श्री राम");
    expect(PHALASTUTHI_TRANSLATIONS.pt.gopuramInscription).toBe("Jai Sri Ram");
    expect(PHALASTUTHI_TRANSLATIONS.ru.gopuramInscription).toBe("Джай Шри Рам");
  });

  it("renders foreground artwork, English default, copy/share controls, and dark mode support", () => {
    const clientSrc = fs.readFileSync(
      path.join(ROOT, "components/PhalastuthiClient.tsx"),
      "utf8"
    );
    expect(clientSrc).toContain('useState<PhalastuthiLanguageCode>("en")');
    expect(clientSrc).toContain("PHALASTUTHI_IMAGE.src");
    expect(clientSrc).toContain("PHALASTUTHI_SANSKRIT_HEADER.heading");
    expect(clientSrc).toContain("PHALASTUTHI_SANSKRIT_HEADER.title");
    expect(clientSrc).toContain("PHALASTUTHI_SANSKRIT_HEADER.label");
    expect(clientSrc).not.toContain("translation.shlokaHeading");
    expect(clientSrc).toContain("phalastuthi-palm-leaf");
    expect(clientSrc).toContain("phalastuthi-palm-fibers");
    expect(clientSrc).toContain("tadapatra-body-grad");
    expect(clientSrc).not.toContain("TempleArchFrame");
    expect(clientSrc).not.toContain("TemplePillar");
    expect(clientSrc).not.toContain("phalastuthi-temple-pillar");
    expect(clientSrc).not.toContain("phalastuthi-temple-arch");
    expect(clientSrc).toContain("Phalasruthi Shlokam");
    expect(clientSrc).toContain("<Footer />");
    expect(clientSrc).not.toContain("phalastuthi-source-heading");
    expect(clientSrc).not.toContain("translation.sourceKanda");
    expect(clientSrc).not.toContain("translation.sourceReference");
    expect(clientSrc).not.toContain("translation.editionNote");
    expect(clientSrc).not.toContain("translation.openSargaReaderLabel");
    expect(clientSrc).not.toContain("phalastuthi-significance-heading");
    expect(clientSrc).not.toContain("translation.significanceHeading");
    expect(clientSrc).not.toContain("translation.significanceText");
    expect(clientSrc).toContain("break-words");
    expect(clientSrc).toContain('aria-hidden="true"');
    expect(clientSrc).toContain('data-testid="phalastuthi-palm-leaf-card"');
    expect(clientSrc).toContain('data-testid="kutumba-vruddhi-shloka-lines"');
    expect(clientSrc).toContain("text-[#14532D] dark:text-[#4ADE80]");
    // Every visible text element inside the Palm Leaf section must use green, with no brown/maroon/gold overrides
    const palmLeafSlice = clientSrc.slice(
      clientSrc.indexOf('data-testid="phalastuthi-palm-leaf-card"'),
      clientSrc.indexOf("{/* Pronunciation & Meaning */}")
    );
    expect(palmLeafSlice).not.toContain("text-[#5C3414]");
    expect(palmLeafSlice).not.toContain("text-[#4A1812]");
    expect(palmLeafSlice).not.toContain("text-[#6E441A]");
    expect(palmLeafSlice).not.toContain("text-[#4A2B0D]");
    expect(palmLeafSlice).not.toContain("text-[#3B160E]");

    expect(fs.existsSync(path.join(ROOT, "components/TempleArchFrame.tsx"))).toBe(false);

    // Copy Shloka payload contains ONLY the 4 Sanskrit shloka lines
    expect(KUTUMBA_VRUDDHI_SHLOKA_TEXT.split("\n")).toEqual([
      "कुटुम्बवृद्धिं धनधान्यवृद्धिं",
      "स्त्रियश्च मुख्याः सुखमुत्तमं च ।",
      "श्रुत्वा शुभं काव्यमिदं महार्थं",
      "प्राप्नोति सर्वां भुवि चार्थसिद्धिम् ॥",
    ]);

    const globalsCss = fs.readFileSync(path.join(ROOT, "app/globals.css"), "utf8");
    expect(globalsCss).toContain(".phalastuthi-palm-leaf");
    expect(globalsCss).toContain("--leaf-base-start: #FFE6C2;");
    expect(globalsCss).toContain("--leaf-base-start: #4A250B;");
    expect(globalsCss).toContain(".dark .phalastuthi-palm-leaf");
    expect(globalsCss).toContain(".phalastuthi-palm-fibers");
    expect(globalsCss).not.toContain(".phalastuthi-temple-arch");
    expect(globalsCss).not.toContain(".phalastuthi-gopuram-jamb");
    expect(globalsCss).not.toContain(".phalastuthi-gopuram-inscription");
    expect(globalsCss).not.toContain(".phalastuthi-temple-pillar");
    expect(globalsCss).toContain("prefers-reduced-motion");
    expect(clientSrc).toContain("object-contain");
    expect(clientSrc).toContain("copyShlokaLabel");
    expect(clientSrc).toContain("copyPronunciationLabel");
    expect(clientSrc).toContain("handleShare");
    expect(clientSrc).toContain("dark:bg-");
    expect(clientSrc).not.toContain("backgroundImage");

    const pageSrc = fs.readFileSync(path.join(ROOT, "app/phalastuthi/page.tsx"), "utf8");
    expect(pageSrc).toContain("PhalastuthiClient");
  });
});
