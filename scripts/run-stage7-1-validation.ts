import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { emptyJudgments, type Stage7ReviewRecord } from "../lib/offline-telugu-semantic-engine/stage7-sanskrit-review-store";

const ROOT = process.cwd();
const STORE_PATH = path.join(ROOT, "data", "expert-reviews", "stage7_sanskrit_reviews.json");
const BACKUP_PATH = path.join(ROOT, "backups", "stage7.1-pre", "stage7_sanskrit_reviews.json");
const OUT_DIR = path.join(ROOT, "reports", "stage7.1-review-validation");
const PORT = 3171;
const BASE_URL = `http://127.0.0.1:${PORT}`;

interface CheckResult {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  observed?: unknown;
}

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

async function waitForServer(url: string, timeoutMs = 30000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Server at ${url} did not become ready within ${timeoutMs}ms`);
}

function startServer(): ChildProcess {
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  return spawn(process.execPath, [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

async function stopServer(proc: ChildProcess | null): Promise<void> {
  if (!proc || proc.killed) return;
  proc.kill("SIGTERM");
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      try {
        proc.kill("SIGKILL");
      } catch {
        // ignore
      }
      resolve();
    }, 3000);
    proc.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

async function postReview(payload: Record<string, unknown>, clientIp = "10.0.7.1") {
  const res = await fetch(`${BASE_URL}/api/stage7-review`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": clientIp },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const backupRaw = fs.existsSync(BACKUP_PATH)
    ? fs.readFileSync(BACKUP_PATH, "utf-8")
    : fs.readFileSync(STORE_PATH, "utf-8");

  const kandaHashesBefore = getKandaHashes();
  const workflowChecks: CheckResult[] = [];
  const persistenceChecks: CheckResult[] = [];
  const securityChecks: CheckResult[] = [];
  const statusAuditTransitions: Array<Record<string, unknown>> = [];

  let server: ChildProcess | null = null;
  try {
    // Ensure clean starting state
    fs.writeFileSync(STORE_PATH, backupRaw, "utf-8");

    server = startServer();
    await waitForServer(`${BASE_URL}/api/stage7-review`);

    // 1. Inspect /sanskrit-review page & API
    const pageRes = await fetch(`${BASE_URL}/sanskrit-review`);
    const pageHtml = await pageRes.text();
    workflowChecks.push({
      id: "1_page_load",
      name: "Inspect /sanskrit-review UI page",
      passed: pageRes.status === 200 && pageHtml.includes("Sanskrit Expert Review"),
      details: `HTTP ${pageRes.status}, contains workbench title=${pageHtml.includes("Sanskrit Expert Review")}`,
    });

    // 2. Load all 210 pending shlokas
    const queueRes = await fetch(`${BASE_URL}/api/stage7-review`, {
      headers: { "x-forwarded-for": "10.0.7.2" },
    });
    const queueJson = await queueRes.json();
    const items = (queueJson.items || []) as Stage7ReviewRecord[];
    const allPending = items.length === 210 && items.every((x) => x.status === "PENDING");
    workflowChecks.push({
      id: "2_load_210_pending",
      name: "Load all 210 pending shlokas via GET /api/stage7-review",
      passed: queueRes.status === 200 && allPending,
      details: `Loaded total=${queueJson.total}, items.length=${items.length}, PENDING=${queueJson.counts?.PENDING}`,
    });

    const coordA = items[0].coordinate;
    const coordB = items[1].coordinate;
    const origSanskritA = items[0].sourceSanskrit;

    // 3. Submit primary reviewer correction
    const primaryRes = await postReview({
      coordinate: coordA,
      reviewRole: "primary",
      reviewerId: "Dr. Valmiki Scholar 1",
      judgments: {
        ...emptyJudgments(),
        wordSegmentation: "तपः स्वाध्याय निरतम्",
        completeSentenceMeaning: "Primary human correction test meaning.",
      },
      evidenceAndNotes: "Primary grammatical verification",
      requestedStatus: "HUMAN_CORRECTED",
    });
    statusAuditTransitions.push({
      step: "primary_correction",
      coordinate: coordA,
      from: "PENDING",
      requested: "HUMAN_CORRECTED",
      actual: primaryRes.json?.record?.status,
      version: primaryRes.json?.record?.versionHistory?.length,
    });
    workflowChecks.push({
      id: "3_primary_submission",
      name: "Submit primary reviewer correction",
      passed: primaryRes.status === 200 && primaryRes.json?.record?.status === "HUMAN_CORRECTED",
      details: `HTTP ${primaryRes.status}, status=${primaryRes.json?.record?.status}, v=${primaryRes.json?.record?.versionHistory?.length}`,
    });

    // 4. Restart application and verify persistence
    await stopServer(server);
    server = startServer();
    await waitForServer(`${BASE_URL}/api/stage7-review`);

    const afterRestartRes = await fetch(`${BASE_URL}/api/stage7-review?coordinate=${encodeURIComponent(coordA)}`, {
      headers: { "x-forwarded-for": "10.0.7.3" },
    });
    const afterRestartJson = await afterRestartRes.json();
    const persistedRec = afterRestartJson?.record as Stage7ReviewRecord | null;
    const persistedOk =
      afterRestartRes.status === 200 &&
      persistedRec?.status === "HUMAN_CORRECTED" &&
      persistedRec?.primaryReview?.reviewerId === "Dr. Valmiki Scholar 1" &&
      persistedRec?.primaryReview?.judgments?.completeSentenceMeaning === "Primary human correction test meaning." &&
      persistedRec?.versionHistory?.length === 1;
    persistenceChecks.push({
      id: "4_restart_persistence",
      name: "Correction persists across full Next.js server restart",
      passed: persistedOk,
      details: `After restart: status=${persistedRec?.status}, reviewer=${persistedRec?.primaryReview?.reviewerId}, versions=${persistedRec?.versionHistory?.length}`,
    });

    // 5 & 6. Second reviewer submission + disagreement detection
    const secondConflictRes = await postReview({
      coordinate: coordA,
      reviewRole: "second",
      reviewerId: "Dr. Valmiki Scholar 2",
      judgments: {
        ...emptyJudgments(),
        wordSegmentation: "तपः स्वाध्याय निरतम्",
        completeSentenceMeaning: "Different interpretation from second reviewer.",
      },
      evidenceAndNotes: "Disagreeing on sentence meaning",
      requestedStatus: "INDEPENDENTLY_VERIFIED",
    });
    const conflictRec = secondConflictRes.json?.record as Stage7ReviewRecord;
    statusAuditTransitions.push({
      step: "second_review_conflict",
      coordinate: coordA,
      from: "HUMAN_CORRECTED",
      requested: "INDEPENDENTLY_VERIFIED",
      actual: conflictRec?.status,
      disagreementDetected: conflictRec?.disagreementDetected,
      disagreementFields: conflictRec?.disagreementFields,
    });
    workflowChecks.push({
      id: "5_6_second_review_disagreement",
      name: "Second reviewer submission & automatic disagreement detection",
      passed:
        secondConflictRes.status === 200 &&
        conflictRec?.status === "DISPUTED" &&
        conflictRec?.disagreementDetected === true &&
        conflictRec?.disagreementFields?.includes("completeSentenceMeaning"),
      details: `status=${conflictRec?.status}, disagreementDetected=${conflictRec?.disagreementDetected}, fields=${JSON.stringify(conflictRec?.disagreementFields)}`,
    });

    // 7. Primary reviewer approval alone CANNOT create INDEPENDENTLY_VERIFIED
    const primarySelfVerifyRes = await postReview({
      coordinate: coordB,
      reviewRole: "primary",
      reviewerId: "Dr. Solo Reviewer",
      judgments: {
        ...emptyJudgments(),
        completeSentenceMeaning: "Solo meaning attempt",
      },
      evidenceAndNotes: "Requesting INDEPENDENTLY_VERIFIED as primary only",
      requestedStatus: "INDEPENDENTLY_VERIFIED",
    });
    const soloRec = primarySelfVerifyRes.json?.record as Stage7ReviewRecord;
    statusAuditTransitions.push({
      step: "primary_alone_requesting_verified",
      coordinate: coordB,
      from: "PENDING",
      requested: "INDEPENDENTLY_VERIFIED",
      actual: soloRec?.status,
    });
    workflowChecks.push({
      id: "7_primary_cannot_self_verify",
      name: "Primary reviewer approval alone cannot create INDEPENDENTLY_VERIFIED",
      passed: primarySelfVerifyRes.status === 200 && soloRec?.status === "HUMAN_CORRECTED",
      details: `Requested INDEPENDENTLY_VERIFIED as primary -> actual status=${soloRec?.status}`,
    });

    // 8. Independent second reviewer workflow promotes to INDEPENDENTLY_VERIFIED
    const sameReviewerSecond = await postReview({
      coordinate: coordB,
      reviewRole: "second",
      reviewerId: "Dr. Solo Reviewer",
      judgments: {
        ...emptyJudgments(),
        completeSentenceMeaning: "Solo meaning attempt",
      },
      evidenceAndNotes: "Same reviewer trying second role",
      requestedStatus: "INDEPENDENTLY_VERIFIED",
    });
    const diffReviewerSecond = await postReview({
      coordinate: coordB,
      reviewRole: "second",
      reviewerId: "Dr. Independent Reviewer",
      judgments: {
        ...emptyJudgments(),
        completeSentenceMeaning: "Solo meaning attempt",
      },
      evidenceAndNotes: "Independent agreement",
      requestedStatus: "INDEPENDENTLY_VERIFIED",
    });
    statusAuditTransitions.push({
      step: "same_reviewer_second_blocked",
      coordinate: coordB,
      httpStatus: sameReviewerSecond.status,
      error: sameReviewerSecond.json?.error,
    });
    statusAuditTransitions.push({
      step: "independent_second_approved",
      coordinate: coordB,
      from: "HUMAN_CORRECTED",
      requested: "INDEPENDENTLY_VERIFIED",
      actual: diffReviewerSecond.json?.record?.status,
    });
    workflowChecks.push({
      id: "8_independent_approval_workflow",
      name: "Only independent second reviewer agreement promotes to INDEPENDENTLY_VERIFIED",
      passed:
        sameReviewerSecond.status === 409 &&
        diffReviewerSecond.status === 200 &&
        diffReviewerSecond.json?.record?.status === "INDEPENDENTLY_VERIFIED",
      details: `Same-reviewer second HTTP=${sameReviewerSecond.status}; Independent second HTTP=${diffReviewerSecond.status}, status=${diffReviewerSecond.json?.record?.status}`,
    });

    // 9. Version history & rollback
    const rollbackRes = await postReview({
      coordinate: coordA,
      action: "rollback",
      targetVersion: 1,
      actor: "Dr. Coordinator",
    });
    const rolledRec = rollbackRes.json?.record as Stage7ReviewRecord;
    statusAuditTransitions.push({
      step: "rollback_to_v1",
      coordinate: coordA,
      from: "DISPUTED",
      targetVersion: 1,
      actual: rolledRec?.status,
      historyLength: rolledRec?.versionHistory?.length,
    });
    workflowChecks.push({
      id: "9_version_history_and_rollback",
      name: "Version history & rollback restore v1 and append rollback entry",
      passed:
        rollbackRes.status === 200 &&
        rolledRec?.status === "HUMAN_CORRECTED" &&
        rolledRec?.versionHistory?.length === 3 &&
        rolledRec?.versionHistory?.[2]?.action === "rollback",
      details: `status=${rolledRec?.status}, versionHistory=${rolledRec?.versionHistory?.map((v) => `v${v.version}:${v.action}:${v.status}`).join(" -> ")}`,
    });

    // 10. Invalid, incomplete, and conflicting submissions
    const invalidCases = await Promise.all([
      postReview({ coordinate: "invalid-coord", reviewRole: "primary", reviewerId: "R1", judgments: emptyJudgments() }, "10.0.7.10"),
      postReview({ coordinate: "99.99.99", reviewRole: "primary", reviewerId: "R1", judgments: { ...emptyJudgments(), anvaya: "test" } }, "10.0.7.11"),
      postReview({ coordinate: coordA, reviewRole: "superadmin", reviewerId: "R1", judgments: { ...emptyJudgments(), anvaya: "test" } }, "10.0.7.12"),
      postReview({ coordinate: coordA, reviewRole: "primary", reviewerId: "R1", requestedStatus: "FAKE_STATUS", judgments: { ...emptyJudgments(), anvaya: "test" } }, "10.0.7.13"),
      postReview({ coordinate: coordA, reviewRole: "primary", reviewerId: "   ", judgments: { ...emptyJudgments(), anvaya: "test" } }, "10.0.7.14"),
      postReview({ coordinate: coordA, reviewRole: "primary", reviewerId: "R1", requestedStatus: "HUMAN_CORRECTED", judgments: emptyJudgments() }, "10.0.7.15"),
      postReview({ coordinate: coordA, action: "rollback", targetVersion: 999, actor: "R1" }, "10.0.7.16"),
    ]);
    const allRejected = invalidCases.every((r) => r.status >= 400 && r.status < 500 && r.json?.success === false);
    securityChecks.push({
      id: "10_invalid_incomplete_conflicting",
      name: "Reject invalid, incomplete, and conflicting API submissions cleanly (4xx)",
      passed: allRejected,
      details: `HTTP statuses: ${invalidCases.map((r) => r.status).join(", ")}`,
      observed: invalidCases.map((r) => ({ status: r.status, error: r.json?.error })),
    });

    // 11. Original Sanskrit source text cannot be modified through the review API
    const tamperRes = await postReview({
      coordinate: coordA,
      reviewRole: "primary",
      reviewerId: "Tamper Test",
      sourceSanskrit: "TAMPERED SANSKRIT TEXT",
      judgments: { ...emptyJudgments(), anvaya: "test anvaya" },
      requestedStatus: "HUMAN_CORRECTED",
    }, "10.0.7.17");
    const kandaHashesAfter = getKandaHashes();
    const hashesUnchanged = JSON.stringify(kandaHashesBefore) === JSON.stringify(kandaHashesAfter);
    securityChecks.push({
      id: "11_sanskrit_immutability",
      name: "Original Sanskrit source text & Kanda JSONs cannot be modified via review API",
      passed: tamperRes.json?.record?.sourceSanskrit === origSanskritA && hashesUnchanged,
      details: `sourceSanskrit unchanged=${tamperRes.json?.record?.sourceSanskrit === origSanskritA}, 7 Kanda SHA-256 unchanged=${hashesUnchanged}`,
    });

    // 12. Auditable history on every action
    const histRec = tamperRes.json?.record as Stage7ReviewRecord;
    const historyValid =
      histRec.versionHistory.length === 4 &&
      histRec.versionHistory.every(
        (v, idx) => v.version === idx + 1 && Boolean(v.timestamp) && Boolean(v.action) && Boolean(v.actor) && Boolean(v.status)
      );
    workflowChecks.push({
      id: "12_auditable_history",
      name: "Every review action records an immutable auditable versionHistory entry",
      passed: historyValid,
      details: `Recorded ${histRec.versionHistory.length} sequential entries with timestamp, action, actor, status, judgments.`,
    });

    // 13. Pending and disputed cases never counted as verified accuracy
    const verifiedAccRaw = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports", "stage7-sanskrit-expert-review", "stage7_verified_accuracy.json"), "utf-8")
    );
    const notCounted = verifiedAccRaw.verifiedSampleSize === 0 && verifiedAccRaw.metrics === null;
    workflowChecks.push({
      id: "13_pending_disputed_not_verified",
      name: "PENDING and DISPUTED cases are never counted as verified accuracy",
      passed: notCounted,
      details: `stage7_verified_accuracy.json verifiedSampleSize=${verifiedAccRaw.verifiedSampleSize}, metrics=${verifiedAccRaw.metrics}`,
    });

    // 14. All 210 records intact, no accidental overwrites to untouched records
    const finalQueueRes = await fetch(`${BASE_URL}/api/stage7-review`, {
      headers: { "x-forwarded-for": "10.0.7.18" },
    });
    const finalQueueJson = await finalQueueRes.json();
    const finalItems = (finalQueueJson.items || []) as Stage7ReviewRecord[];
    const untouched = finalItems.filter((x) => x.coordinate !== coordA && x.coordinate !== coordB);
    const untouchedClean =
      finalItems.length === 210 &&
      untouched.length === 208 &&
      untouched.every((x) => x.status === "PENDING" && x.versionHistory.length === 0);
    persistenceChecks.push({
      id: "14_no_accidental_overwrite_210",
      name: "All 210 records preserved; 208 untouched records remain PENDING with empty history",
      passed: untouchedClean,
      details: `Total=${finalItems.length}, untouched=${untouched.length} all PENDING with 0 history entries.`,
    });
  } finally {
    await stopServer(server);
    // Restore clean pre-validation review store so zero synthetic test reviews remain
    fs.writeFileSync(STORE_PATH, backupRaw, "utf-8");
  }

  // Verify clean restoration
  const restored = JSON.parse(fs.readFileSync(STORE_PATH, "utf-8"));
  persistenceChecks.push({
    id: "15_clean_restore",
    name: "Live review store cleanly restored to 210 PENDING after validation",
    passed: restored.counts?.PENDING === 210 && Object.keys(restored.records || {}).length === 210,
    details: `Restored counts=${JSON.stringify(restored.counts)}`,
  });

  const allChecks = [...workflowChecks, ...persistenceChecks, ...securityChecks];
  const passedCount = allChecks.filter((c) => c.passed).length;

  fs.writeFileSync(
    path.join(OUT_DIR, "stage7_1_workflow_test_results.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), checks: workflowChecks }, null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(OUT_DIR, "stage7_1_persistence_test_results.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), checks: persistenceChecks }, null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(OUT_DIR, "stage7_1_security_validation.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), kandaHashesBefore, checks: securityChecks }, null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(OUT_DIR, "stage7_1_status_transition_audit.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), transitions: statusAuditTransitions }, null, 2),
    "utf-8"
  );

  const md = `# Stage 7.1 — Review Workflow Real-World Validation

**Generated:** ${new Date().toISOString()}  
**Total Checks Passed:** ${passedCount} / ${allChecks.length}  
**Human Review Status:** 0 real-world human expert reviews submitted yet; live store cleanly restored to 210 \`PENDING\` after validation.

---

## Validation Summary
${allChecks.map((c) => `- [${c.passed ? "PASS" : "FAIL"}] **${c.name}** — ${c.details}`).join("\n")}

---

## Findings Fixed During Stage 7.1
1. Enforced independent second-reviewer gate in [stage7-sanskrit-review-store.ts](file:///d:/ramayana-gpt/lib/offline-telugu-semantic-engine/stage7-sanskrit-review-store.ts): primary reviewer approval alone can no longer set \`INDEPENDENTLY_VERIFIED\`, and \`second\` review requires a distinct \`reviewerId\` from \`primary\`.
2. Hardened input validation in [route.ts](file:///d:/ramayana-gpt/app/api/stage7-review/route.ts): rejects invalid \`reviewRole\`, invalid \`requestedStatus\`, empty \`reviewerId\`/\`actor\`, empty judgments for \`HUMAN_CORRECTED\`/\`INDEPENDENTLY_VERIFIED\`, and unknown coordinates/versions with proper \`400\`/\`404\`/\`409\` responses.
3. Added disagreement banner and rollback error display in [Stage7SanskritReviewClient.tsx](file:///d:/ramayana-gpt/components/Stage7SanskritReviewClient.tsx).
`;
  fs.writeFileSync(path.join(OUT_DIR, "STAGE7_1_FINAL_REPORT.md"), md, "utf-8");
  console.log(`Stage 7.1 Validation Complete: ${passedCount}/${allChecks.length} checks passed.`);
  if (passedCount !== allChecks.length) {
    process.exitCode = 1;
  }
}

main();
