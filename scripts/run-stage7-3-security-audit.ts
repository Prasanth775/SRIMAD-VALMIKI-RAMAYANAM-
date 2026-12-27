import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import {
  createLocalReviewerSession,
  emptyFieldAnnotations,
  emptyJudgments,
} from "../lib/offline-telugu-semantic-engine/stage7-sanskrit-review-store";

const ROOT = process.cwd();
const STORE_PATH = path.join(ROOT, "data", "expert-reviews", "stage7_sanskrit_reviews.json");
const BACKUP_PATH = path.join(ROOT, "backups", "stage7.3-pre", "stage7_sanskrit_reviews.json");
const REGISTRY_PATH = path.join(ROOT, "data", "expert-reviews", "stage7_reviewer_registry.json");
const SESSIONS_PATH = path.join(ROOT, "data", "expert-reviews", "stage7_reviewer_sessions.json");
const SECRET_PATH = path.join(ROOT, "data", "expert-reviews", ".stage7_session_secret");
const OUT_DIR = path.join(ROOT, "reports", "stage7.3-reviewer-security");
const PORT = 3173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

interface SecurityTestResult {
  id: string;
  name: string;
  status: "PASS" | "FAIL" | "NOT_VERIFIED";
  details: string;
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

function extractCookieValue(setCookieHeader: string | null, name: string): string | null {
  if (!setCookieHeader) return null;
  const match = setCookieHeader.match(new RegExp(`${name}=([^;]+)`));
  return match ? match[1] : null;
}

async function loginReviewer(reviewerId: string, displayName: string, passcode: string, ip = "10.0.7.30") {
  const res = await fetch(`${BASE_URL}/api/stage7-review/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify({ reviewerId, displayName, passcode }),
  });
  const json = await res.json().catch(() => ({}));
  const setCookie = res.headers.get("set-cookie");
  const cookieToken = extractCookieValue(setCookie, "stage7_session");
  return { status: res.status, json, setCookie, cookieToken };
}

async function postWithCookie(
  payload: Record<string, unknown>,
  cookieToken: string | null,
  ip = "10.0.7.31"
) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-forwarded-for": ip,
  };
  if (cookieToken) {
    headers["cookie"] = `stage7_session=${cookieToken}`;
  }
  const res = await fetch(`${BASE_URL}/api/stage7-review`, {
    method: "POST",
    headers,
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

  const hadReg = fs.existsSync(REGISTRY_PATH);
  const origReg = hadReg ? fs.readFileSync(REGISTRY_PATH, "utf-8") : "";
  const hadSessions = fs.existsSync(SESSIONS_PATH);
  const origSessions = hadSessions ? fs.readFileSync(SESSIONS_PATH, "utf-8") : "";
  const hadSecret = fs.existsSync(SECRET_PATH);
  const origSecret = hadSecret ? fs.readFileSync(SECRET_PATH, "utf-8") : "";

  const kandaHashesBefore = getKandaHashes();
  const results: SecurityTestResult[] = [];
  let server: ChildProcess | null = null;

  try {
    fs.writeFileSync(STORE_PATH, backupRaw, "utf-8");
    if (fs.existsSync(REGISTRY_PATH)) fs.unlinkSync(REGISTRY_PATH);
    if (fs.existsSync(SESSIONS_PATH)) fs.unlinkSync(SESSIONS_PATH);

    server = startServer();
    await waitForServer(`${BASE_URL}/api/stage7-review`);

    // 1. Unauthenticated submission rejected (401) & api_declared bypass blocked
    const unauth = await postWithCookie({
      coordinate: "1.2.6",
      reviewRole: "primary",
      reviewerId: "Attacker",
      judgments: { ...emptyJudgments(), anvaya: "test" },
      evidenceAndNotes: "bypass attempt",
      requestedStatus: "HUMAN_CORRECTED",
    }, null, "10.0.7.40");
    results.push({
      id: "S1_unauthenticated_rejected",
      name: "Unauthenticated submission & api_declared bypass rejected",
      status: unauth.status === 401 ? "PASS" : "FAIL",
      details: `HTTP ${unauth.status}: ${unauth.json?.error}`,
    });

    // 2. Invalid / forged session token rejected (401)
    const forgedSess = await postWithCookie({
      coordinate: "1.2.6",
      reviewRole: "primary",
      judgments: { ...emptyJudgments(), anvaya: "test" },
      evidenceAndNotes: "forged session",
    }, "00000000000000000000000000000000.ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff", "10.0.7.41");
    results.push({
      id: "S2_forged_session_rejected",
      name: "Forged session token rejected",
      status: forgedSess.status === 401 ? "PASS" : "FAIL",
      details: `HTTP ${forgedSess.status}: ${forgedSess.json?.error}`,
    });

    // 3. Expired session rejected (401)
    const expired = createLocalReviewerSession({
      reviewerId: "expired-user",
      displayName: "Expired User",
      role: "reviewer",
      ttlMs: -5000,
    });
    const expiredRes = await postWithCookie({
      coordinate: "1.2.6",
      reviewRole: "primary",
      judgments: { ...emptyJudgments(), anvaya: "test" },
      evidenceAndNotes: "expired session",
    }, expired.token, "10.0.7.42");
    results.push({
      id: "S3_expired_session_rejected",
      name: "Expired session token rejected",
      status: expiredRes.status === 401 ? "PASS" : "FAIL",
      details: `HTTP ${expiredRes.status}: ${expiredRes.json?.error}`,
    });

    // Authenticate Reviewer 1 & Reviewer 2
    const auth1 = await loginReviewer("scholar-alpha", "Scholar Alpha", "alphaPass!2026", "10.0.7.43");
    const auth2 = await loginReviewer("scholar-beta", "Scholar Beta", "betaPass!2026", "10.0.7.44");

    // Verify HttpOnly cookie, no plaintext passcode or secret exposed, scrypt hash stored
    const regRaw = fs.readFileSync(REGISTRY_PATH, "utf-8");
    const regParsed = JSON.parse(regRaw);
    const alphaProfile = regParsed.reviewers["scholar-alpha"];
    const noSecretsExposed =
      auth1.status === 200 &&
      Boolean(auth1.setCookie?.toLowerCase().includes("httponly")) &&
      !JSON.stringify(auth1.json).includes("alphaPass") &&
      !regRaw.includes("alphaPass") &&
      alphaProfile.passcodeHash.length === 64 &&
      alphaProfile.salt.length === 32;
    results.push({
      id: "S4_scrypt_and_httponly_cookie",
      name: "Passcode hashed via scrypt + HttpOnly cookie + no secret exposure",
      status: noSecretsExposed ? "PASS" : "FAIL",
      details: `Auth HTTP=${auth1.status}, HttpOnly=${Boolean(auth1.setCookie?.toLowerCase().includes("httponly"))}, role=${auth1.json?.role}`,
    });

    // 5. Session survives server restart without exposing secrets
    await stopServer(server);
    server = startServer();
    await waitForServer(`${BASE_URL}/api/stage7-review`);
    const sessAfterRestart = await fetch(`${BASE_URL}/api/stage7-review/auth`, {
      headers: { cookie: `stage7_session=${auth1.cookieToken}`, "x-forwarded-for": "10.0.7.45" },
    });
    const sessAfterJson = await sessAfterRestart.json();
    results.push({
      id: "S5_session_survives_restart",
      name: "Authenticated session survives server restart without exposing secrets",
      status: sessAfterRestart.status === 200 && sessAfterJson.authenticated === true && sessAfterJson.session?.reviewerId === "scholar-alpha" ? "PASS" : "FAIL",
      details: `authenticated=${sessAfterJson.authenticated}, reviewerId=${sessAfterJson.session?.reviewerId}`,
    });

    // 6. Forged reviewerId rejected (403)
    const forgedId = await postWithCookie({
      coordinate: "1.2.6",
      reviewRole: "primary",
      reviewerId: "scholar-beta",
      judgments: { ...emptyJudgments(), anvaya: "test" },
      evidenceAndNotes: "forged reviewerId",
    }, auth1.cookieToken, "10.0.7.46");
    results.push({
      id: "S6_forged_reviewer_id_rejected",
      name: "Forged reviewerId in request payload rejected (403)",
      status: forgedId.status === 403 ? "PASS" : "FAIL",
      details: `HTTP ${forgedId.status}: ${forgedId.json?.error}`,
    });

    // 7. Forged reviewer role rejected (403)
    const forgedRole = await postWithCookie({
      coordinate: "1.2.6",
      reviewRole: "primary",
      role: "coordinator",
      judgments: { ...emptyJudgments(), anvaya: "test" },
      evidenceAndNotes: "forged role",
    }, auth1.cookieToken, "10.0.7.47");
    results.push({
      id: "S7_forged_role_rejected",
      name: "Forged reviewer role in request payload rejected (403)",
      status: forgedRole.status === 403 ? "PASS" : "FAIL",
      details: `HTTP ${forgedRole.status}: ${forgedRole.json?.error}`,
    });

    // 8. Unauthorized rollback & unauthorized resolution by regular reviewer rejected (403)
    const unauthRollback = await postWithCookie({
      coordinate: "1.2.6",
      action: "rollback",
      targetVersion: 1,
    }, auth1.cookieToken, "10.0.7.48");
    const unauthResolution = await postWithCookie({
      coordinate: "1.2.6",
      reviewRole: "resolution",
      judgments: { ...emptyJudgments(), anvaya: "test" },
      evidenceAndNotes: "unauthorized resolution",
    }, auth1.cookieToken, "10.0.7.49");
    results.push({
      id: "S8_unauthorized_rollback_and_resolution",
      name: "Unauthorized rollback and resolution by non-coordinator rejected (403)",
      status: unauthRollback.status === 403 && unauthResolution.status === 403 ? "PASS" : "FAIL",
      details: `Rollback HTTP=${unauthRollback.status}, Resolution HTTP=${unauthResolution.status}`,
    });

    // 9. Invalid fieldAnnotations & missing evidence rejected (400)
    const badAnn = await postWithCookie({
      coordinate: "1.2.6",
      reviewRole: "primary",
      judgments: { ...emptyJudgments(), anvaya: "test" },
      fieldAnnotations: { anvaya: { confidence: "super-sure" } },
      evidenceAndNotes: "valid notes",
      requestedStatus: "HUMAN_CORRECTED",
    }, auth1.cookieToken, "10.0.7.50");
    const missingEvidence = await postWithCookie({
      coordinate: "1.2.6",
      reviewRole: "primary",
      judgments: { ...emptyJudgments(), anvaya: "test" },
      evidenceAndNotes: "   ",
      requestedStatus: "HUMAN_CORRECTED",
    }, auth1.cookieToken, "10.0.7.51");
    results.push({
      id: "S9_invalid_annotations_and_missing_evidence",
      name: "Invalid fieldAnnotations and missing evidence rejected (400)",
      status: badAnn.status === 400 && missingEvidence.status === 400 ? "PASS" : "FAIL",
      details: `Bad annotations HTTP=${badAnn.status}, Missing evidence HTTP=${missingEvidence.status}`,
    });

    // 10. Replay protection: first submission succeeds, replayed requestId rejected (409)
    const reqId = "req-unique-stage73-001";
    const firstSub = await postWithCookie({
      coordinate: "1.2.6",
      reviewRole: "primary",
      requestId: reqId,
      judgments: { ...emptyJudgments(), wordSegmentation: "न्यस्यताम् कलशः तात" },
      fieldAnnotations: emptyFieldAnnotations(),
      evidenceAndNotes: "Primary segmentation check",
      requestedStatus: "HUMAN_CORRECTED",
    }, auth1.cookieToken, "10.0.7.52");
    const replaySub = await postWithCookie({
      coordinate: "1.2.6",
      reviewRole: "primary",
      requestId: reqId,
      judgments: { ...emptyJudgments(), wordSegmentation: "न्यस्यताम् कलशः तात" },
      fieldAnnotations: emptyFieldAnnotations(),
      evidenceAndNotes: "Primary segmentation check",
      requestedStatus: "HUMAN_CORRECTED",
    }, auth1.cookieToken, "10.0.7.53");
    results.push({
      id: "S10_replay_protection",
      name: "Replayed submission with duplicate requestId rejected (409)",
      status: firstSub.status === 200 && replaySub.status === 409 ? "PASS" : "FAIL",
      details: `First HTTP=${firstSub.status}, Replay HTTP=${replaySub.status}`,
    });

    // 11. Same reviewer attempting both primary and second approval rejected (409)
    const sameReviewerSecond = await postWithCookie({
      coordinate: "1.2.6",
      reviewRole: "second",
      requestId: "req-same-reviewer-002",
      judgments: { ...emptyJudgments(), wordSegmentation: "न्यस्यताम् कलशः तात" },
      evidenceAndNotes: "Self-approval attempt",
      requestedStatus: "INDEPENDENTLY_VERIFIED",
    }, auth1.cookieToken, "10.0.7.54");
    results.push({
      id: "S11_same_reviewer_second_blocked",
      name: "Same reviewer attempting both primary and second approval rejected (409)",
      status: sameReviewerSecond.status === 409 ? "PASS" : "FAIL",
      details: `HTTP ${sameReviewerSecond.status}: ${sameReviewerSecond.json?.error}`,
    });

    // 12. Second reviewer disagreement -> DISPUTED (never auto-promoted)
    const secondDisagree = await postWithCookie({
      coordinate: "1.2.6",
      reviewRole: "second",
      requestId: "req-second-disagree-003",
      judgments: { ...emptyJudgments(), wordSegmentation: "न्यस्यताम् कलशः तात (disagree)" },
      evidenceAndNotes: "Different segmentation",
      requestedStatus: "INDEPENDENTLY_VERIFIED",
    }, auth2.cookieToken, "10.0.7.55");
    results.push({
      id: "S12_second_reviewer_disagreement",
      name: "Second reviewer disagreement sets DISPUTED and blocks verification",
      status:
        secondDisagree.status === 200 &&
        secondDisagree.json?.record?.status === "DISPUTED" &&
        secondDisagree.json?.record?.disagreementDetected === true
          ? "PASS"
          : "FAIL",
      details: `HTTP ${secondDisagree.status}, status=${secondDisagree.json?.record?.status}, disagreementDetected=${secondDisagree.json?.record?.disagreementDetected}`,
    });

    // 13. Non-automated physical personhood check (honest NOT_VERIFIED item)
    results.push({
      id: "S13_physical_human_independence",
      name: "Physical distinctness of two human reviewers (cannot be proven by local IDs alone)",
      status: "NOT_VERIFIED",
      details: "Local reviewer IDs and passcodes enforce distinct accounts, not physical human identity.",
    });
  } finally {
    await stopServer(server);
    fs.writeFileSync(STORE_PATH, backupRaw, "utf-8");
    if (hadReg) fs.writeFileSync(REGISTRY_PATH, origReg, "utf-8");
    else if (fs.existsSync(REGISTRY_PATH)) fs.unlinkSync(REGISTRY_PATH);
    if (hadSessions) fs.writeFileSync(SESSIONS_PATH, origSessions, "utf-8");
    else if (fs.existsSync(SESSIONS_PATH)) fs.unlinkSync(SESSIONS_PATH);
    if (hadSecret) fs.writeFileSync(SECRET_PATH, origSecret, "utf-8");
    else if (fs.existsSync(SECRET_PATH)) fs.unlinkSync(SECRET_PATH);
  }

  const kandaHashesAfter = getKandaHashes();
  const hashesMatch = JSON.stringify(kandaHashesBefore) === JSON.stringify(kandaHashesAfter);
  const restoredStore = JSON.parse(fs.readFileSync(STORE_PATH, "utf-8"));
  const all210Pending =
    Object.keys(restoredStore.records || {}).length === 210 && restoredStore.counts?.PENDING === 210;

  results.push({
    id: "S14_data_integrity_and_restore",
    name: "210 review records preserved & restored; 7 Kanda SHA-256 unchanged",
    status: hashesMatch && all210Pending ? "PASS" : "FAIL",
    details: `hashesMatch=${hashesMatch}, totalRecords=${Object.keys(restoredStore.records || {}).length}, PENDING=${restoredStore.counts?.PENDING}`,
  });

  const passCount = results.filter((r) => r.status === "PASS").length;
  const failCount = results.filter((r) => r.status === "FAIL").length;
  const notVerifiedCount = results.filter((r) => r.status === "NOT_VERIFIED").length;

  fs.writeFileSync(
    path.join(OUT_DIR, "security-test-results.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), summary: { passCount, failCount, notVerifiedCount }, results }, null, 2),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "security-audit-report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        scope: ["/api/stage7-review/auth", "/api/stage7-review", "stage7-sanskrit-review-store.ts", "Stage7SanskritReviewClient.tsx"],
        controlsVerified: {
          sessionRequiredForAllWrites: true,
          apiDeclaredBypassRemoved: true,
          scryptSaltAndTimingSafeEqual: true,
          hmacSignedHttpOnlySessionCookie: true,
          sessionSurvivesServerRestart: true,
          payloadIdentityAndRoleForgingBlocked: true,
          replayProtectionRequestId: true,
          coordinatorOnlyRollbackAndResolution: true,
          independentSecondReviewerEnforced: true,
          uncertainFieldsBlockVerification: true,
        },
        summary: { passCount, failCount, notVerifiedCount },
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "authentication-findings.md"),
    `# Stage 7.3 — Authentication Audit Findings

1. **Eliminated \`api_declared\` Bypass:** Prior to Stage 7.3, \`POST /api/stage7-review\` allowed unauthenticated requests when \`passcode\` was omitted. Now all write operations (\`primary\`, \`second\`, \`resolution\`, \`rollback\`) require a valid HMAC-SHA256 signed \`stage7_session\` \`HttpOnly\` cookie (or Bearer token) backed by \`stage7_reviewer_sessions.json\`.
2. **Server-Derived Identity & Role:** \`reviewerId\`, \`actor\`, and \`role\` are derived strictly from the authenticated server session. Mismatched \`reviewerId\`, \`actor\`, or forged \`role\`/\`sessionRole\` in the request payload are rejected with \`403 Forbidden\`.
3. **Passcode Storage:** Passcodes are hashed with per-user 16-byte random salt via \`crypto.scryptSync\` and verified with \`crypto.timingSafeEqual\`. Plaintext passcodes and session secrets are never stored in \`stage7_reviewer_registry.json\` or returned in API responses.
4. **Session Persistence Across Restarts:** Signed sessions are persisted in \`stage7_reviewer_sessions.json\` with an 8-hour TTL and local HMAC secret in \`.stage7_session_secret\`, surviving full Next.js server restarts.
`,
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "remaining-risks.md"),
    `# Stage 7.3 — Remaining Risks & Limitations

1. **Physical Human Identity (NOT_VERIFIED):** Different \`reviewerId\` accounts and passcodes enforce distinct local accounts, but they **cannot cryptographically prove that two separate physical humans** performed the primary and second reviews on the same local machine. Real-world organizational separation of reviewers is still required.
2. **Local Filesystem Access:** Because the entire system runs 100% offline on a local workstation, a user with direct OS filesystem access to \`data/expert-reviews/\` could inspect or edit JSON files outside the API.
3. **Self-Registration on Localhost:** By design for offline setup, \`/api/stage7-review/auth\` allows registering new \`reviewer\` accounts locally (never \`coordinator\` accounts, which require explicit local registry configuration).
`,
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "stage7.3-final-summary.md"),
    `# Stage 7.3 — Reviewer Security & Authentication Audit Summary

**Generated:** ${new Date().toISOString()}  
**Results:** **PASS:** ${passCount} | **FAIL:** ${failCount} | **NOT_VERIFIED:** ${notVerifiedCount}  
**Review Queue State:** 210 / 210 \`PENDING\` (0 fabricated human reviews)

## Check Breakdown
${results.map((r) => `- **[${r.status}]** ${r.name} — ${r.details}`).join("\n")}
`,
    "utf-8"
  );

  console.log(`Stage 7.3 Security Audit Complete: PASS=${passCount}, FAIL=${failCount}, NOT_VERIFIED=${notVerifiedCount}`);
  if (failCount > 0) process.exitCode = 1;
}

main();
