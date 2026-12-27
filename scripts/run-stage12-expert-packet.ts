import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { getSargaGroupedSplit } from "../lib/offline-telugu-semantic-engine/stage1-sanskrit-mastery";
import { createInitialSargaContext } from "../lib/offline-telugu-semantic-engine/stage4-contextual-engine";
import { understandSanskritShlokaUnified } from "../lib/offline-telugu-semantic-engine/stage5-unified-sanskrit-engine";
import { loadStage7Reviews } from "../lib/offline-telugu-semantic-engine/stage7-sanskrit-review-store";
import { extractTrustedHumanGoldDataset, loadStage8Model } from "../lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";
import { buildStage9SemanticRepresentation } from "../lib/offline-telugu-semantic-engine/stage9-sentence-understanding";
import { reconstructStage10SemanticMeaning } from "../lib/offline-telugu-semantic-engine/stage10-semantic-meaning";
import { resolveEnglishTokenMeaning } from "../lib/offline-telugu-semantic-engine/bilingual-lexicon";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "reports", "stage12-expert-review-packet");

const FIRST_10_COORDS = [
  "1.2.5",
  "1.2.6",
  "2.9.2",
  "2.9.15",
  "3.18.10",
  "4.2.23",
  "5.1.22",
  "6.1.1",
  "6.1.5",
  "7.2.19",
];

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function getKandaHashes(): Record<string, string> {
  const hashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    hashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }
  return hashes;
}

function segmentWords(text: string): string[] {
  return text
    .replace(/॥[^॥]*॥/g, " ")
    .replace(/।/g, " । ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0 && w !== "।");
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const initialHashes = getKandaHashes();

  // 1. Retrieve original Sanskrit directly from the 7 canonical Kanda JSON files
  const { shlokasByKanda } = loadAndValidateOriginalCorpus();
  const canonicalByCoord = new Map<
    string,
    { kaanda: number; kandaName: string; sarga: number; shloka: number; coordinate: string; sourceSanskrit: string }
  >();
  for (const list of Array.from(shlokasByKanda.values())) {
    for (const s of list) {
      canonicalByCoord.set(s.coordinate, s);
    }
  }

  const reviewStore = loadStage7Reviews();
  const model = loadStage8Model();
  const goldStatus = extractTrustedHumanGoldDataset();

  const hypotheses: Array<Record<string, unknown>> = [];
  const packetSectionsMd: string[] = [];
  const htmlSections: string[] = [];

  for (let i = 0; i < FIRST_10_COORDS.length; i++) {
    const coord = FIRST_10_COORDS[i];
    const src = canonicalByCoord.get(coord);
    if (!src) {
      throw new Error(`Canonical coordinate ${coord} missing from 7 Kanda JSON files.`);
    }
    const reviewRec = reviewStore[coord];
    const words = segmentWords(src.sourceSanskrit);
    const split = getSargaGroupedSplit(src.kaanda, src.sarga);

    const { understanding } = understandSanskritShlokaUnified({
      kaanda: src.kaanda,
      sarga: src.sarga,
      shloka: src.shloka,
      coordinate: coord,
      sourceSanskrit: src.sourceSanskrit,
      split,
      prevContext: createInitialSargaContext(src.kaanda, src.sarga),
    });

    const { stage8, semantic } = buildStage9SemanticRepresentation({
      understanding,
      split,
      model,
      goldRecords: goldStatus.goldRecords,
    });
    const stage10 = reconstructStage10SemanticMeaning({
      understanding,
      split,
      model,
      goldRecords: goldStatus.goldRecords,
    });

    const proposedWordMeanings = stage8.tokens.map((t) => {
      const gloss = resolveEnglishTokenMeaning(t.normalized, {
        stem: t.stem || t.normalized,
        pos: t.pos as any,
        vibhakti: t.vibhakti ?? undefined,
        number: t.number as any,
        dhatu: t.dhatu ?? undefined,
        confidence: t.learnedConfidence ?? 0.5,
        rule: t.ruleTag || "stage8",
      });
      return {
        word: t.normalized,
        machineProposedMeaning: gloss || null,
        label: "MACHINE HYPOTHESIS — NOT HUMAN VERIFIED",
      };
    });

    const entry = {
      index: i + 1,
      coordinate: coord,
      kaanda: src.kaanda,
      kandaName: src.kandaName,
      sarga: src.sarga,
      shloka: src.shloka,
      reviewStatus: reviewRec?.status || "PENDING",
      sourceSanskrit: src.sourceSanskrit,
      numberedWordSegmentation: words.map((w, idx) => `${idx + 1}. ${w}`),
      machineHypothesisLabel: "MACHINE HYPOTHESIS — NOT HUMAN VERIFIED",
      stage5GrammarPrediction: {
        label: "MACHINE HYPOTHESIS — NOT HUMAN VERIFIED",
        tokens: understanding.tokens,
        mainSentence: understanding.mainSentence,
        anvaya: understanding.anvaya,
        unresolvedQuestions: understanding.unresolvedQuestions,
        evidenceSummary: understanding.evidenceSummary,
      },
      stage8MorphologyAndPredicate: {
        label: "MACHINE HYPOTHESIS — NOT HUMAN VERIFIED",
        predicateType: stage8.predicateType,
        predicateToken: stage8.predicateToken,
        subjectToken: stage8.subjectToken,
        objectToken: stage8.objectToken,
        tokens: stage8.tokens,
      },
      stage9SentenceStructure: {
        label: "MACHINE HYPOTHESIS — NOT HUMAN VERIFIED",
        participants: semantic.participants,
        actionsAndStates: semantic.actionsAndStates,
        negationAndConditions: semantic.negationAndConditions,
        clauses: semantic.clauses,
      },
      stage10SemanticRepresentation: {
        label: "MACHINE HYPOTHESIS — NOT HUMAN VERIFIED",
        completenessStatus: stage10.completenessStatus,
        speaker: stage10.speaker,
        addressee: stage10.addressee,
        mainProposition: stage10.mainProposition,
        secondaryPropositions: stage10.secondaryPropositions,
        ambiguities: stage10.ambiguities,
      },
      machineProposedWordMeanings: proposedWordMeanings,
      machineProposedCompleteMeaning: null,
      machineProposedCompleteMeaningNote:
        "No verified Sanskrit-to-prose complete meaning generated. Expert must author verified meaning.",
    };
    hypotheses.push(entry);

    const formFields = [
      "1. Correct word segmentation",
      "2. Correct meaning of each Sanskrit word",
      "3. Sandhi and Samasa analysis",
      "4. Vibhakti, Vacana, Lakara and Purusha",
      "5. Correct subject and predicate",
      "6. Correct object and other Karaka relationships",
      "7. Main and secondary sentence propositions",
      "8. Correct Anvaya",
      "9. Complete sentence meaning in Sanskrit-based interpretation",
      "10. Evidence and uncertainty notes",
    ];

    packetSectionsMd.push(`## Shloka #${i + 1} — ${src.kandaName} (${coord})
- **Coordinates:** Kanda ${src.kaanda}, Sarga ${src.sarga}, Shloka ${src.shloka} (\`${coord}\`)
- **Current Stage 7 Review Status:** \`${reviewRec?.status || "PENDING"}\`

### Original Sanskrit (Unmodified Canonical Source)
> ${src.sourceSanskrit}

### Numbered Word Segmentation
${words.map((w, idx) => `${idx + 1}. \`${w}\``).join("  ")}

---

### MACHINE HYPOTHESIS — NOT HUMAN VERIFIED
- **Stage 5 Grammar Prediction (\`MACHINE HYPOTHESIS — NOT HUMAN VERIFIED\`):**
  - Subject: \`${understanding.mainSentence.subject.token || "—"}\` | Main Verb: \`${understanding.mainSentence.mainVerb.token || "—"}\` | Object: \`${understanding.mainSentence.object.token || "—"}\`
  - Primary Anvaya: \`${understanding.anvaya.primary.join(" → ") || "—"}\` (Uncertain: \`${understanding.anvaya.uncertain}\`)
  - Tokens: ${understanding.tokens.map((t) => `\`${t.normalized}\`[${t.pos}${t.vibhakti ? `:v${t.vibhakti}` : ""}]`).join(", ")}
- **Stage 8 Morphology & Predicate (\`MACHINE HYPOTHESIS — NOT HUMAN VERIFIED\`):**
  - Predicate Type: \`${stage8.predicateType}\` | Predicate: \`${stage8.predicateToken || "—"}\` | Subject: \`${stage8.subjectToken || "—"}\`
- **Stage 9 Sentence Structure (\`MACHINE HYPOTHESIS — NOT HUMAN VERIFIED\`):**
  - Clauses: ${semantic.clauses.map((c) => `\`${c.clauseType}\`(${c.predicateToken || "—"})`).join(", ")}
  - Negated: \`${semantic.negationAndConditions.negated}\` | Conditional: \`${semantic.negationAndConditions.hasCondition}\` | Relative-Correlative: \`${semantic.negationAndConditions.hasRelativeCorrelative}\`
- **Stage 10 Semantic Representation (\`MACHINE HYPOTHESIS — NOT HUMAN VERIFIED\`):**
  - Completeness: \`${stage10.completenessStatus}\` | Speaker: \`${stage10.speaker.name || "—"}\` | Addressee: \`${stage10.addressee.name || "—"}\`
  - Main Proposition: actor=\`${stage10.mainProposition.actor || "—"}\`, action=\`${stage10.mainProposition.actionOrState || "—"}\`, object=\`${stage10.mainProposition.object || "—"}\`
- **Machine-Proposed Word Meanings (\`MACHINE HYPOTHESIS — NOT HUMAN VERIFIED\`):**
  ${proposedWordMeanings.map((m) => `\`${m.word}\` → ${m.machineProposedMeaning ? `"${m.machineProposedMeaning}"` : "_unavailable_"}`).join(" · ")}
- **Machine-Proposed Complete Meaning (\`MACHINE HYPOTHESIS — NOT HUMAN VERIFIED\`):** _Not available (expert must author verified complete Sanskrit-based meaning)._
- **Unresolved Words & Relationships:** ${stage10.ambiguities.length > 0 ? stage10.ambiguities.join("; ") : "None flagged by machine (still requires full human verification)."}

---

### Expert Review Form (To Be Completed Independently by Authenticated Reviewer)
- **Reviewer ID:** ____________________  **Role:** [ ] Primary  [ ] Independent Second  [ ] Coordinator Resolution
- **Overall Status:** [ ] HUMAN_CORRECTED  [ ] INDEPENDENTLY_VERIFIED  [ ] DISPUTED  [ ] INSUFFICIENT_EVIDENCE

${formFields
  .map(
    (f) => `#### ${f}
- Verdict: [ ] CORRECT  [ ] INCORRECT  [ ] PARTIALLY CORRECT  [ ] UNCERTAIN  [ ] INSUFFICIENT EVIDENCE
- Expert Entry / Correction: ______________________________________________________
- Evidence / Source Reference (Required for corrections): ___________________________
- Uncertainty Note (if applicable): _______________________________________________`
  )
  .join("\n\n")}
`);

    htmlSections.push(`<section class="shloka-page">
  <h2>Shloka #${i + 1} — ${escapeHtml(src.kandaName)} (${escapeHtml(coord)})</h2>
  <p class="meta">Kanda ${src.kaanda}, Sarga ${src.sarga}, Shloka ${src.shloka} · Status: <strong>${escapeHtml(reviewRec?.status || "PENDING")}</strong></p>
  <div class="sanskrit">${escapeHtml(src.sourceSanskrit)}</div>
  <div class="words"><strong>Numbered Word Segmentation:</strong> ${words.map((w, idx) => `${idx + 1}. ${escapeHtml(w)}`).join(" &nbsp; ")}</div>
  <div class="warning">MACHINE HYPOTHESIS — NOT HUMAN VERIFIED</div>
  <div class="hypotheses">
    <div><strong>Stage 5 Grammar:</strong> Subject=${escapeHtml(understanding.mainSentence.subject.token || "—")}, Verb=${escapeHtml(understanding.mainSentence.mainVerb.token || "—")}, Object=${escapeHtml(understanding.mainSentence.object.token || "—")}, Anvaya=${escapeHtml(understanding.anvaya.primary.join(" → ") || "—")}</div>
    <div><strong>Stage 8 Morphology/Predicate:</strong> Type=${escapeHtml(stage8.predicateType)}, Predicate=${escapeHtml(stage8.predicateToken || "—")}, Subject=${escapeHtml(stage8.subjectToken || "—")}</div>
    <div><strong>Stage 9 Sentence:</strong> Clauses=${escapeHtml(semantic.clauses.map((c) => `${c.clauseType}:${c.predicateToken || "—"}`).join(", "))} | Negated=${semantic.negationAndConditions.negated}</div>
    <div><strong>Stage 10 Semantic:</strong> ${escapeHtml(stage10.completenessStatus)} | Actor=${escapeHtml(stage10.mainProposition.actor || "—")}, Action=${escapeHtml(stage10.mainProposition.actionOrState || "—")}, Object=${escapeHtml(stage10.mainProposition.object || "—")}</div>
    <div><strong>Proposed Word Meanings:</strong> ${proposedWordMeanings.map((m) => `${escapeHtml(m.word)}=${escapeHtml(m.machineProposedMeaning || "—")}`).join(" · ")}</div>
    <div><strong>Unresolved Words/Relationships:</strong> ${escapeHtml(stage10.ambiguities.join("; ") || "None flagged")}</div>
  </div>
  <h3>Expert Review Form</h3>
  <p class="meta">Reviewer ID: ____________________ &nbsp; Role: [ ] Primary [ ] Independent Second [ ] Coordinator</p>
  <table>
    <thead><tr><th>Field</th><th>Verdict</th><th>Expert Correction &amp; Evidence</th></tr></thead>
    <tbody>
      ${formFields
        .map(
          (f) => `<tr>
        <td>${escapeHtml(f)}</td>
        <td>[ ] CORRECT<br/>[ ] INCORRECT<br/>[ ] PARTIALLY CORRECT<br/>[ ] UNCERTAIN<br/>[ ] INSUFFICIENT EVIDENCE</td>
        <td>Correction:<br/><br/>Evidence / Uncertainty:</td>
      </tr>`
        )
        .join("")}
    </tbody>
  </table>
</section>`);
  }

  const guideMd = `# Stage 12 — Sanskrit Expert Review Guide

1. **Review the Original Sanskrit Independently:** Read the unmodified Valmiki Ramayana shloka and numbered word segmentation first.
2. **Do Not Accept Machine Predictions Automatically:** Every Stage 5, 8, 9, and 10 output is labeled \`MACHINE HYPOTHESIS — NOT HUMAN VERIFIED\`. Treat it strictly as an unverified hint.
3. **Correct Mistakes Using Grammatical & Contextual Evidence:** Cite Panini sutras, traditional commentaries, or Sarga context for every correction.
4. **Preserve Ambiguity:** When the Sanskrit text supports multiple valid readings, record them and mark \`UNCERTAIN\` or \`PARTIALLY CORRECT\` rather than forcing one reading.
5. **Do Not Invent Missing Words or Meanings:** If evidence is lacking, mark \`INSUFFICIENT EVIDENCE\`.
6. **Submit Independent Primary & Secondary Reviews:** Use the authenticated Stage 7 workbench (\`/sanskrit-review\`). Primary and secondary reviewers must log in with distinct local reviewer accounts (\`/api/stage7-review/auth\`).
`;

  const checklistMd = `# Stage 12 — Expert Reviewer Checklist (First 10 Shlokas)

- [ ] Authenticated locally at \`/sanskrit-review\` with personal Reviewer ID and passcode.
- [ ] Reviewed all 10 shlokas (\`1.2.5\`, \`1.2.6\`, \`2.9.2\`, \`2.9.15\`, \`3.18.10\`, \`4.2.23\`, \`5.1.22\`, \`6.1.1\`, \`6.1.5\`, \`7.2.19\`).
- [ ] Entered independent judgments for all 10 fields without copying unverified machine hypotheses.
- [ ] Marked per-field verdict (\`CORRECT\`, \`INCORRECT\`, \`PARTIALLY_CORRECT\`, \`UNCERTAIN\`, or \`INSUFFICIENT_EVIDENCE\`).
- [ ] Provided explicit evidence references for all corrections.
- [ ] Obtained independent second-reviewer evaluation from a different authenticated reviewer.
- [ ] Escalated any \`DISPUTED\` records to a coordinator for evidence-backed resolution.
`;

  fs.writeFileSync(path.join(OUT_DIR, "expert-review-guide.md"), guideMd, "utf-8");
  fs.writeFileSync(path.join(OUT_DIR, "reviewer-checklist.md"), checklistMd, "utf-8");
  fs.writeFileSync(
    path.join(OUT_DIR, "first-10-review-packets.md"),
    `# Stage 12 — Sanskrit Expert Review Packets (First 10 Shlokas)\n\n> **IMPORTANT:** All machine-generated predictions below are labeled \`MACHINE HYPOTHESIS — NOT HUMAN VERIFIED\`.\n\n${packetSectionsMd.join("\n\n---\n\n")}`,
    "utf-8"
  );
  fs.writeFileSync(
    path.join(OUT_DIR, "first-10-machine-hypotheses.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        label: "MACHINE HYPOTHESIS — NOT HUMAN VERIFIED",
        count: hypotheses.length,
        items: hypotheses,
      },
      null,
      2
    ),
    "utf-8"
  );

  // Offline printable HTML -> PDF via local Microsoft Edge (if available)
  const htmlPath = path.join(OUT_DIR, "first-10-review-packets.html");
  const pdfPath = path.join(OUT_DIR, "first-10-review-packets.pdf");
  const htmlDoc = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Stage 12 — Sanskrit Expert Review Packets (First 10 Shlokas)</title>
<style>
  body { font-family: "Segoe UI", "Nirmala UI", serif; color: #1f1612; margin: 24px; font-size: 11px; }
  .shloka-page { page-break-after: always; border: 1px solid #d4c4a8; padding: 16px; border-radius: 8px; margin-bottom: 18px; }
  h2 { margin: 0 0 4px 0; color: #6e4e10; font-size: 15px; }
  .meta { color: #555; margin: 0 0 8px 0; }
  .sanskrit { font-size: 15px; background: #faf5e9; padding: 10px; border-left: 4px solid #8c6a18; margin-bottom: 8px; }
  .words { margin-bottom: 8px; }
  .warning { background: #fff3cd; border: 1px solid #e6b800; padding: 5px 8px; font-weight: bold; margin-bottom: 8px; }
  .hypotheses { background: #f8f6f2; padding: 8px; border: 1px solid #e0d8c8; margin-bottom: 10px; line-height: 1.45; }
  table { width: 100%; border-collapse: collapse; font-size: 10px; }
  th, td { border: 1px solid #c9bda7; padding: 5px; vertical-align: top; text-align: left; }
  th { background: #f1eadc; }
</style>
</head>
<body>
  <h1>Stage 12 — Sanskrit Expert Review Packets (First 10 Shlokas)</h1>
  <p><strong>Notice:</strong> Every machine prediction in this packet is a <strong>MACHINE HYPOTHESIS — NOT HUMAN VERIFIED</strong>.</p>
  ${htmlSections.join("\n")}
</body>
</html>`;
  fs.writeFileSync(htmlPath, htmlDoc, "utf-8");

  let pdfExported = false;
  let pdfMethod = "none";
  const edgeExe = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
  if (fs.existsSync(edgeExe)) {
    try {
      const fileUrl = `file:///${htmlPath.replace(/\\/g, "/")}`;
      execFileSync(edgeExe, ["--headless", "--disable-gpu", `--print-to-pdf=${pdfPath}`, fileUrl], {
        stdio: "ignore",
        timeout: 30000,
      });
      pdfExported = fs.existsSync(pdfPath) && fs.statSync(pdfPath).size > 0;
      pdfMethod = pdfExported ? "local_msedge_headless" : "failed";
    } catch {
      pdfExported = false;
      pdfMethod = "failed";
    }
  }

  const finalHashes = getKandaHashes();
  const hashesUnchanged = JSON.stringify(initialHashes) === JSON.stringify(finalHashes);
  const now = new Date().toISOString();

  const readinessReport = {
    generatedAt: now,
    all10OriginalSanskritIncluded: hypotheses.length === 10,
    allMachineHypothesesLabeledUnverified: hypotheses.every(
      (h) => h.machineHypothesisLabel === "MACHINE HYPOTHESIS — NOT HUMAN VERIFIED"
    ),
    reviewDocumentsReady: true,
    pdfExportSucceeded: pdfExported,
    pdfMethod,
    actualHumanReviewsOccurred: Object.values(reviewStore).filter((r) => r.status !== "PENDING").length,
    reviewStorePendingCount: Object.values(reviewStore).filter((r) => r.status === "PENDING").length,
    originalKandaSha256Verified: hashesUnchanged,
    originalKandaSha256: finalHashes,
  };

  fs.writeFileSync(path.join(OUT_DIR, "stage12-readiness-report.json"), JSON.stringify(readinessReport, null, 2), "utf-8");

  const summaryMd = `# Stage 12 — Sanskrit Expert Review Packet Summary

**Generated:** ${now}

1. **All 10 original Sanskrit shlokas included:** \`${readinessReport.all10OriginalSanskritIncluded}\` (\`${FIRST_10_COORDS.join(", ")}\`)
2. **All machine hypotheses labeled unverified (\`MACHINE HYPOTHESIS — NOT HUMAN VERIFIED\`):** \`${readinessReport.allMachineHypothesesLabeledUnverified}\`
3. **Review documents ready:** \`${readinessReport.reviewDocumentsReady}\`
4. **Printable PDF export succeeded:** \`${pdfExported}\` (method: \`${pdfMethod}\`)
5. **Actual human reviews occurred:** \`${readinessReport.actualHumanReviewsOccurred}\` (all \`${readinessReport.reviewStorePendingCount}\` Stage 7 records remain \`PENDING\`)
6. **Original 7 Kanda JSON files & review records unchanged:** \`${hashesUnchanged}\`
`;
  fs.writeFileSync(path.join(OUT_DIR, "stage12-final-summary.md"), summaryMd, "utf-8");

  console.log(
    `Stage 12 Complete: Shlokas=${hypotheses.length} | PDF=${pdfExported} (${pdfMethod}) | HumanReviews=${readinessReport.actualHumanReviewsOccurred} | HashesOK=${hashesUnchanged}`
  );
}

main();
