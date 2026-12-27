import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export type Stage7ReviewStatus =
  | "PENDING"
  | "IN_REVIEW"
  | "HUMAN_CORRECTED"
  | "INDEPENDENTLY_VERIFIED"
  | "DISPUTED"
  | "INSUFFICIENT_EVIDENCE";

export interface Stage7JudgmentFields {
  wordSegmentation: string;
  contextualWordMeanings: string;
  posAndVibhakti: string;
  vacanaLakaraPurusha: string;
  sandhiAndSamasa: string;
  subjectPredicateObject: string;
  karakaRelationships: string;
  completeSentenceMeaning: string;
  anvaya: string;
  contextualReferences: string;
}

export type Stage7FieldConfidence = "" | "high" | "medium" | "low" | "uncertain";
export type Stage7FieldVerdict =
  | ""
  | "CORRECT"
  | "INCORRECT"
  | "PARTIALLY_CORRECT"
  | "UNCERTAIN"
  | "INSUFFICIENT_EVIDENCE";

export interface Stage7FieldAnnotation {
  verdict?: Stage7FieldVerdict;
  evidenceRef: string;
  confidence: Stage7FieldConfidence;
  uncertain: boolean;
  uncertaintyNote: string;
}

export type Stage7FieldAnnotations = Record<keyof Stage7JudgmentFields, Stage7FieldAnnotation>;

export interface Stage7ReviewerSubmission {
  reviewerId: string;
  timestamp: string;
  judgments: Stage7JudgmentFields;
  fieldAnnotations?: Stage7FieldAnnotations;
  evidenceAndNotes: string;
  authMethod?: "local_passcode_verified" | "api_declared";
}

export interface Stage7VersionEntry {
  version: number;
  timestamp: string;
  action: "primary_review" | "second_review" | "resolution" | "rollback";
  actor: string;
  status: Stage7ReviewStatus;
  judgments: Stage7JudgmentFields;
  fieldAnnotations?: Stage7FieldAnnotations;
  notes: string;
  authMethod?: "local_passcode_verified" | "api_declared";
}

export interface Stage7ReviewRecord {
  coordinate: string;
  kandaName: string;
  sourceSanskrit: string;
  status: Stage7ReviewStatus;
  originalModelPrediction: Record<string, unknown>;
  primaryReview: Stage7ReviewerSubmission | null;
  secondReview: Stage7ReviewerSubmission | null;
  disagreementDetected: boolean;
  disagreementFields: string[];
  resolutionNotes: string;
  versionHistory: Stage7VersionEntry[];
  updatedAt: string;
}

const ROOT = process.cwd();
const STORE_PATH = path.join(ROOT, "data", "expert-reviews", "stage7_sanskrit_reviews.json");
const REGISTRY_PATH = path.join(ROOT, "data", "expert-reviews", "stage7_reviewer_registry.json");
const SESSIONS_PATH = path.join(ROOT, "data", "expert-reviews", "stage7_reviewer_sessions.json");
const SESSION_SECRET_PATH = path.join(ROOT, "data", "expert-reviews", ".stage7_session_secret");
const STAGE6_PRED_PATH = path.join(ROOT, "reports", "stage6-independent-sanskrit-audit", "stage6_210_test_predictions.json");
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

export type Stage7ReviewerRole = "reviewer" | "coordinator";

export interface LocalReviewerProfile {
  reviewerId: string;
  displayName: string;
  role: Stage7ReviewerRole;
  salt: string;
  passcodeHash: string;
  createdAt: string;
  lastVerifiedAt: string;
}

export interface LocalReviewerSession {
  sessionId: string;
  tokenHash: string;
  reviewerId: string;
  displayName: string;
  role: Stage7ReviewerRole;
  issuedAt: string;
  expiresAt: string;
  revoked: boolean;
  usedRequestIds: string[];
}

function getOrCreateSessionSecret(): string {
  fs.mkdirSync(path.dirname(SESSION_SECRET_PATH), { recursive: true });
  if (fs.existsSync(SESSION_SECRET_PATH)) {
    const existing = fs.readFileSync(SESSION_SECRET_PATH, "utf-8").trim();
    if (existing.length >= 32) return existing;
  }
  const secret = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(SESSION_SECRET_PATH, secret, { encoding: "utf-8", mode: 0o600 });
  return secret;
}

function loadSessions(): Record<string, LocalReviewerSession> {
  if (!fs.existsSync(SESSIONS_PATH)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(SESSIONS_PATH, "utf-8"));
    return parsed?.sessions && typeof parsed.sessions === "object" ? parsed.sessions : {};
  } catch {
    return {};
  }
}

function saveSessions(sessions: Record<string, LocalReviewerSession>): void {
  fs.mkdirSync(path.dirname(SESSIONS_PATH), { recursive: true });
  fs.writeFileSync(SESSIONS_PATH, JSON.stringify({ schemaVersion: 1, updatedAt: new Date().toISOString(), sessions }, null, 2), "utf-8");
}

export function createLocalReviewerSession(params: {
  reviewerId: string;
  displayName: string;
  role: Stage7ReviewerRole;
  ttlMs?: number;
}): { token: string; session: Omit<LocalReviewerSession, "tokenHash" | "usedRequestIds"> } {
  const secret = getOrCreateSessionSecret();
  const sessionId = crypto.randomBytes(16).toString("hex");
  const sig = crypto.createHmac("sha256", secret).update(sessionId).digest("hex");
  const token = `${sessionId}.${sig}`;
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const nowMs = Date.now();
  const issuedAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + (params.ttlMs ?? SESSION_TTL_MS)).toISOString();

  const sessions = loadSessions();
  sessions[sessionId] = {
    sessionId,
    tokenHash,
    reviewerId: params.reviewerId,
    displayName: params.displayName,
    role: params.role,
    issuedAt,
    expiresAt,
    revoked: false,
    usedRequestIds: [],
  };
  saveSessions(sessions);
  return {
    token,
    session: {
      sessionId,
      reviewerId: params.reviewerId,
      displayName: params.displayName,
      role: params.role,
      issuedAt,
      expiresAt,
      revoked: false,
    },
  };
}

export function verifyLocalReviewerSession(token: string | null | undefined): LocalReviewerSession | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.trim().split(".");
  if (parts.length !== 2) return null;
  const [sessionId, sig] = parts;
  if (!sessionId || !sig || !/^[0-9a-f]+$/i.test(sessionId) || !/^[0-9a-f]+$/i.test(sig)) return null;

  const secret = getOrCreateSessionSecret();
  const expectedSig = crypto.createHmac("sha256", secret).update(sessionId).digest("hex");
  const sigBuf = Buffer.from(sig, "hex");
  const expBuf = Buffer.from(expectedSig, "hex");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  const sessions = loadSessions();
  const sess = sessions[sessionId];
  if (!sess || sess.revoked) return null;
  if (Date.now() >= Date.parse(sess.expiresAt)) return null;

  const tokenHash = crypto.createHash("sha256").update(token.trim()).digest("hex");
  const thBuf = Buffer.from(tokenHash, "hex");
  const storedBuf = Buffer.from(sess.tokenHash, "hex");
  if (thBuf.length !== storedBuf.length || !crypto.timingSafeEqual(thBuf, storedBuf)) {
    return null;
  }
  return sess;
}

export function revokeLocalReviewerSession(token: string | null | undefined): boolean {
  const sess = verifyLocalReviewerSession(token);
  if (!sess) return false;
  const sessions = loadSessions();
  if (sessions[sess.sessionId]) {
    sessions[sess.sessionId].revoked = true;
    saveSessions(sessions);
    return true;
  }
  return false;
}

export function consumeSessionRequestId(sessionId: string, requestId: string): boolean {
  const trimmed = requestId.trim();
  if (!trimmed) return true;
  const sessions = loadSessions();
  const sess = sessions[sessionId];
  if (!sess) return false;
  if (sess.usedRequestIds.includes(trimmed)) {
    return false;
  }
  sess.usedRequestIds.push(trimmed);
  if (sess.usedRequestIds.length > 500) {
    sess.usedRequestIds = sess.usedRequestIds.slice(-500);
  }
  saveSessions(sessions);
  return true;
}

export function verifyOrRegisterLocalReviewer(params: {
  reviewerId: string;
  displayName?: string;
  passcode: string;
}): { authenticated: boolean; isNewRegistration: boolean; reviewerId: string; displayName: string; role: Stage7ReviewerRole } {
  const reviewerId = params.reviewerId.trim();
  const passcode = params.passcode;
  if (!reviewerId) throw new Error("reviewerId is required.");
  if (!passcode || passcode.trim().length < 4) {
    throw new Error("Local reviewer passcode must be at least 4 characters.");
  }

  fs.mkdirSync(path.dirname(REGISTRY_PATH), { recursive: true });
  let registry: Record<string, LocalReviewerProfile> = {};
  if (fs.existsSync(REGISTRY_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(REGISTRY_PATH, "utf-8"));
      if (parsed?.reviewers && typeof parsed.reviewers === "object") {
        registry = parsed.reviewers;
      }
    } catch {
      registry = {};
    }
  }

  const key = reviewerId.toLowerCase();
  const existing = registry[key];
  const now = new Date().toISOString();

  if (existing) {
    const candidateHash = crypto.scryptSync(passcode, existing.salt, 32).toString("hex");
    if (!crypto.timingSafeEqual(Buffer.from(candidateHash, "hex"), Buffer.from(existing.passcodeHash, "hex"))) {
      throw new Error(`Invalid local passcode for reviewer "${existing.reviewerId}".`);
    }
    existing.lastVerifiedAt = now;
    if (params.displayName?.trim()) {
      existing.displayName = params.displayName.trim();
    }
    if (!existing.role) existing.role = "reviewer";
    registry[key] = existing;
    fs.writeFileSync(REGISTRY_PATH, JSON.stringify({ schemaVersion: 1, updatedAt: now, reviewers: registry }, null, 2), "utf-8");
    return {
      authenticated: true,
      isNewRegistration: false,
      reviewerId: existing.reviewerId,
      displayName: existing.displayName,
      role: existing.role,
    };
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const passcodeHash = crypto.scryptSync(passcode, salt, 32).toString("hex");
  const profile: LocalReviewerProfile = {
    reviewerId,
    displayName: params.displayName?.trim() || reviewerId,
    role: "reviewer",
    salt,
    passcodeHash,
    createdAt: now,
    lastVerifiedAt: now,
  };
  registry[key] = profile;
  fs.writeFileSync(REGISTRY_PATH, JSON.stringify({ schemaVersion: 1, updatedAt: now, reviewers: registry }, null, 2), "utf-8");
  return {
    authenticated: true,
    isNewRegistration: true,
    reviewerId: profile.reviewerId,
    displayName: profile.displayName,
    role: profile.role,
  };
}

const FIRST_BATCH_QUOTAS: Array<[string, number]> = [
  ["Bala Kanda", 2],
  ["Ayodhya Kanda", 2],
  ["Aranya Kanda", 1],
  ["Kishkindha Kanda", 1],
  ["Sundara Kanda", 1],
  ["Yuddha Kanda", 2],
  ["Uttara Kanda", 1],
];

export function selectFirst10BatchCoordinates(records: Record<string, Stage7ReviewRecord>): string[] {
  const byKanda = new Map<string, Stage7ReviewRecord[]>();
  for (const rec of Object.values(records)) {
    const list = byKanda.get(rec.kandaName) || [];
    list.push(rec);
    byKanda.set(rec.kandaName, list);
  }
  const selected: string[] = [];
  for (const [kanda, quota] of FIRST_BATCH_QUOTAS) {
    const list = byKanda.get(kanda) || [];
    for (let i = 0; i < quota && i < list.length; i++) {
      selected.push(list[i].coordinate);
    }
  }
  return selected;
}

export function emptyJudgments(): Stage7JudgmentFields {
  return {
    wordSegmentation: "",
    contextualWordMeanings: "",
    posAndVibhakti: "",
    vacanaLakaraPurusha: "",
    sandhiAndSamasa: "",
    subjectPredicateObject: "",
    karakaRelationships: "",
    completeSentenceMeaning: "",
    anvaya: "",
    contextualReferences: "",
  };
}

export function emptyFieldAnnotations(): Stage7FieldAnnotations {
  const mk = (): Stage7FieldAnnotation => ({
    verdict: "",
    evidenceRef: "",
    confidence: "",
    uncertain: false,
    uncertaintyNote: "",
  });
  return {
    wordSegmentation: mk(),
    contextualWordMeanings: mk(),
    posAndVibhakti: mk(),
    vacanaLakaraPurusha: mk(),
    sandhiAndSamasa: mk(),
    subjectPredicateObject: mk(),
    karakaRelationships: mk(),
    completeSentenceMeaning: mk(),
    anvaya: mk(),
    contextualReferences: mk(),
  };
}

export function loadStage7Reviews(): Record<string, Stage7ReviewRecord> {
  if (fs.existsSync(STORE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, "utf-8"));
      if (parsed?.records && typeof parsed.records === "object") {
        return parsed.records as Record<string, Stage7ReviewRecord>;
      }
    } catch {
      // Fall through to seed from Stage 6 queue
    }
  }
  const seeded: Record<string, Stage7ReviewRecord> = {};
  if (fs.existsSync(STAGE6_PRED_PATH)) {
    const s6 = JSON.parse(fs.readFileSync(STAGE6_PRED_PATH, "utf-8"));
    for (const p of s6.predictions || []) {
      seeded[p.coordinate] = {
        coordinate: p.coordinate,
        kandaName: p.kandaName,
        sourceSanskrit: p.sourceSanskrit,
        status: "PENDING",
        originalModelPrediction: p.understanding || {},
        primaryReview: null,
        secondReview: null,
        disagreementDetected: false,
        disagreementFields: [],
        resolutionNotes: "",
        versionHistory: [],
        updatedAt: new Date().toISOString(),
      };
    }
    persistStage7Reviews(seeded);
  }
  return seeded;
}

export function persistStage7Reviews(records: Record<string, Stage7ReviewRecord>): void {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  const counts: Record<Stage7ReviewStatus, number> = {
    PENDING: 0,
    IN_REVIEW: 0,
    HUMAN_CORRECTED: 0,
    INDEPENDENTLY_VERIFIED: 0,
    DISPUTED: 0,
    INSUFFICIENT_EVIDENCE: 0,
  };
  for (const r of Object.values(records)) {
    counts[r.status] = (counts[r.status] || 0) + 1;
  }
  fs.writeFileSync(
    STORE_PATH,
    JSON.stringify({ schemaVersion: 1, updatedAt: new Date().toISOString(), counts, records }, null, 2),
    "utf-8"
  );
}

export function detectJudgmentDisagreements(
  a: Stage7JudgmentFields,
  b: Stage7JudgmentFields
): string[] {
  const diffs: string[] = [];
  for (const key of Object.keys(a) as Array<keyof Stage7JudgmentFields>) {
    const va = (a[key] || "").trim();
    const vb = (b[key] || "").trim();
    if (va && vb && va.toLowerCase() !== vb.toLowerCase()) {
      diffs.push(key);
    }
  }
  return diffs;
}

export function submitStage7Review(params: {
  coordinate: string;
  reviewRole: "primary" | "second" | "resolution";
  reviewerId: string;
  judgments: Stage7JudgmentFields;
  fieldAnnotations?: Stage7FieldAnnotations;
  evidenceAndNotes: string;
  requestedStatus: Stage7ReviewStatus;
  authMethod?: "local_passcode_verified" | "api_declared";
}): Stage7ReviewRecord {
  const records = loadStage7Reviews();
  const rec = records[params.coordinate];
  if (!rec) {
    throw new Error(`Coordinate ${params.coordinate} not found in Stage 7 queue.`);
  }

  const now = new Date().toISOString();
  const authMethod = params.authMethod || "api_declared";
  const fieldAnnotations = params.fieldAnnotations || emptyFieldAnnotations();
  const submission: Stage7ReviewerSubmission = {
    reviewerId: params.reviewerId.trim() || "Anonymous Reviewer",
    timestamp: now,
    judgments: params.judgments,
    fieldAnnotations,
    evidenceAndNotes: params.evidenceAndNotes.trim(),
    authMethod,
  };

  let nextStatus: Stage7ReviewStatus = params.requestedStatus;
  const hasHumanContent = Object.values(params.judgments).some((v) => v.trim().length > 0);
  const hasUncertainFields = Object.values(fieldAnnotations).some((a) => a.uncertain || a.confidence === "uncertain");
  if ((nextStatus === "INDEPENDENTLY_VERIFIED" || nextStatus === "HUMAN_CORRECTED") && !hasHumanContent) {
    nextStatus = "IN_REVIEW";
  }
  if (nextStatus === "INDEPENDENTLY_VERIFIED" && hasUncertainFields) {
    nextStatus = "IN_REVIEW";
  }

  if (params.reviewRole === "primary") {
    // Primary reviewer approval alone can NEVER create INDEPENDENTLY_VERIFIED
    if (nextStatus === "INDEPENDENTLY_VERIFIED") {
      nextStatus = hasHumanContent ? "HUMAN_CORRECTED" : "IN_REVIEW";
    }
    rec.primaryReview = submission;
    if (rec.secondReview) {
      rec.disagreementFields = detectJudgmentDisagreements(
        rec.primaryReview.judgments,
        rec.secondReview.judgments
      );
      rec.disagreementDetected = rec.disagreementFields.length > 0;
      if (rec.disagreementDetected) nextStatus = "DISPUTED";
    }
  } else if (params.reviewRole === "second") {
    if (rec.primaryReview && submission.reviewerId.toLowerCase() === rec.primaryReview.reviewerId.toLowerCase()) {
      throw new Error("Independent second review requires a different reviewerId from the primary reviewer.");
    }
    rec.secondReview = submission;
    if (rec.primaryReview) {
      const primaryHasContent = Object.values(rec.primaryReview.judgments).some((v) => v.trim().length > 0);
      rec.disagreementFields = detectJudgmentDisagreements(
        rec.primaryReview.judgments,
        rec.secondReview.judgments
      );
      rec.disagreementDetected = rec.disagreementFields.length > 0;
      if (rec.disagreementDetected) {
        nextStatus = "DISPUTED";
      } else if (nextStatus === "INDEPENDENTLY_VERIFIED" && (!hasHumanContent || !primaryHasContent)) {
        nextStatus = "IN_REVIEW";
      }
    } else if (nextStatus === "INDEPENDENTLY_VERIFIED") {
      nextStatus = hasHumanContent ? "HUMAN_CORRECTED" : "IN_REVIEW";
    }
  } else if (params.reviewRole === "resolution") {
    const hadBothReviews = Boolean(rec.primaryReview && rec.secondReview);
    if (!hadBothReviews) {
      throw new Error("Disagreement resolution requires both primary and second reviewer judgments.");
    }
    if (!params.evidenceAndNotes.trim()) {
      throw new Error("Disagreement resolution requires explicit evidence and grammatical notes.");
    }
    if (nextStatus === "INDEPENDENTLY_VERIFIED" && (!hasHumanContent || hasUncertainFields)) {
      nextStatus = "IN_REVIEW";
    }
    rec.primaryReview = submission;
    rec.disagreementDetected = false;
    rec.disagreementFields = [];
    rec.resolutionNotes = params.evidenceAndNotes.trim();
  }

  rec.status = nextStatus;
  rec.updatedAt = now;
  rec.versionHistory.push({
    version: rec.versionHistory.length + 1,
    timestamp: now,
    action:
      params.reviewRole === "primary"
        ? "primary_review"
        : params.reviewRole === "second"
        ? "second_review"
        : "resolution",
    actor: submission.reviewerId,
    status: nextStatus,
    judgments: params.judgments,
    fieldAnnotations,
    notes: params.evidenceAndNotes.trim(),
    authMethod,
  });

  records[params.coordinate] = rec;
  persistStage7Reviews(records);
  return rec;
}

export function rollbackStage7Review(params: {
  coordinate: string;
  targetVersion: number;
  actor: string;
}): Stage7ReviewRecord {
  const records = loadStage7Reviews();
  const rec = records[params.coordinate];
  if (!rec) throw new Error(`Coordinate ${params.coordinate} not found.`);
  const snap = rec.versionHistory.find((v) => v.version === params.targetVersion);
  if (!snap) throw new Error(`Version ${params.targetVersion} not found for ${params.coordinate}.`);

  const now = new Date().toISOString();
  rec.status = snap.status;
  rec.primaryReview = {
    reviewerId: snap.actor,
    timestamp: now,
    judgments: { ...snap.judgments },
    fieldAnnotations: snap.fieldAnnotations ? { ...snap.fieldAnnotations } : emptyFieldAnnotations(),
    evidenceAndNotes: `Rolled back to v${snap.version}: ${snap.notes}`,
  };
  rec.disagreementDetected = false;
  rec.disagreementFields = [];
  rec.updatedAt = now;
  rec.versionHistory.push({
    version: rec.versionHistory.length + 1,
    timestamp: now,
    action: "rollback",
    actor: params.actor.trim() || "Reviewer",
    status: snap.status,
    judgments: { ...snap.judgments },
    fieldAnnotations: snap.fieldAnnotations ? { ...snap.fieldAnnotations } : emptyFieldAnnotations(),
    notes: `Rollback to version ${snap.version}`,
  });

  records[params.coordinate] = rec;
  persistStage7Reviews(records);
  return rec;
}
