import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export type ExpertErrorCategory =
  | "lexicon"
  | "sandhi"
  | "samasa"
  | "karaka_vibhakti"
  | "verb_lakara"
  | "subject_attribution"
  | "realization"
  | "other";

export type ExpertSplit = "train" | "validation" | "test";

export interface ExpertReviewRevision {
  timestamp: string;
  reviewer: string;
  approvalStatus: "pending" | "approved" | "rejected";
  approvalStatusTe?: "pending" | "approved" | "rejected";
  approvalStatusEn?: "pending" | "approved" | "rejected";
  errorCategory: ExpertErrorCategory;
  correctedTe: string;
  correctedEn: string;
  grammaticalNotes: string;
  uncertainNotes?: string;
}

export interface ExpertReviewRecord {
  coordinate: string;
  sourceSanskrit: string;
  originalAiTe: string;
  originalAiEn: string;
  correctedTe: string;
  correctedEn: string;
  grammaticalNotes: string;
  uncertainNotes?: string;
  errorCategory: ExpertErrorCategory;
  approvalStatus: "pending" | "approved" | "rejected";
  approvalStatusTe: "pending" | "approved" | "rejected";
  approvalStatusEn: "pending" | "approved" | "rejected";
  reviewer: string;
  split: ExpertSplit;
  updatedAt: string;
  revisionHistory: ExpertReviewRevision[];
}

const REVIEWS_FILE = path.join(process.cwd(), "data", "expert-reviews", "shloka_reviews.json");

/**
 * Deterministic coordinate-level split (70% train / 15% validation / 15% test)
 * to prevent data leakage across evaluation sets.
 */
export function getCoordinateSplit(coordinate: string): ExpertSplit {
  const hash = crypto.createHash("sha256").update(coordinate).digest();
  const bucket = hash.readUInt16BE(0) % 100;
  if (bucket < 70) return "train";
  if (bucket < 85) return "validation";
  return "test";
}

export function loadExpertReviews(): Record<string, ExpertReviewRecord> {
  try {
    if (!fs.existsSync(REVIEWS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(REVIEWS_FILE, "utf-8"));
    return (parsed?.reviews as Record<string, ExpertReviewRecord>) || {};
  } catch {
    return {};
  }
}

export function getApprovedExpertCorrection(coordinate: string): ExpertReviewRecord | null {
  const all = loadExpertReviews();
  const rec = all[coordinate];
  if (!rec || rec.approvalStatus !== "approved") return null;
  return rec;
}

export function exportApprovedExpertCorrections(): ExpertReviewRecord[] {
  const all = loadExpertReviews();
  return Object.values(all).filter(
    (r) =>
      r.approvalStatus === "approved" ||
      r.approvalStatusTe === "approved" ||
      r.approvalStatusEn === "approved"
  );
}

export function saveExpertReview(input: {
  coordinate: string;
  sourceSanskrit: string;
  originalAiTe?: string;
  originalAiEn?: string;
  correctedTe: string;
  correctedEn: string;
  grammaticalNotes: string;
  uncertainNotes?: string;
  errorCategory: ExpertErrorCategory;
  approvalStatus: "pending" | "approved" | "rejected";
  approvalStatusTe?: "pending" | "approved" | "rejected";
  approvalStatusEn?: "pending" | "approved" | "rejected";
  reviewer: string;
}): ExpertReviewRecord {
  const all = loadExpertReviews();
  const prev = all[input.coordinate];
  const now = new Date().toISOString();
  const statusTe = input.approvalStatusTe || input.approvalStatus;
  const statusEn = input.approvalStatusEn || input.approvalStatus;
  const overallStatus =
    statusTe === "approved" && statusEn === "approved"
      ? "approved"
      : statusTe === "rejected" && statusEn === "rejected"
      ? "rejected"
      : input.approvalStatus;
  const revisionEntry: ExpertReviewRevision = {
    timestamp: now,
    reviewer: input.reviewer,
    approvalStatus: overallStatus,
    approvalStatusTe: statusTe,
    approvalStatusEn: statusEn,
    errorCategory: input.errorCategory,
    correctedTe: input.correctedTe,
    correctedEn: input.correctedEn,
    grammaticalNotes: input.grammaticalNotes,
    uncertainNotes: input.uncertainNotes,
  };
  const record: ExpertReviewRecord = {
    coordinate: input.coordinate,
    sourceSanskrit: input.sourceSanskrit,
    originalAiTe: prev?.originalAiTe || input.originalAiTe || "",
    originalAiEn: prev?.originalAiEn || input.originalAiEn || "",
    correctedTe: input.correctedTe,
    correctedEn: input.correctedEn,
    grammaticalNotes: input.grammaticalNotes,
    uncertainNotes: input.uncertainNotes || "",
    errorCategory: input.errorCategory,
    approvalStatus: overallStatus,
    approvalStatusTe: statusTe,
    approvalStatusEn: statusEn,
    reviewer: input.reviewer,
    split: getCoordinateSplit(input.coordinate),
    updatedAt: now,
    revisionHistory: [...(prev?.revisionHistory || []), revisionEntry],
  };
  all[input.coordinate] = record;

  fs.mkdirSync(path.dirname(REVIEWS_FILE), { recursive: true });
  const counts = { train: 0, validation: 0, test: 0, approved: 0 };
  for (const r of Object.values(all)) {
    counts[r.split]++;
    if (r.approvalStatus === "approved") counts.approved++;
  }
  fs.writeFileSync(
    REVIEWS_FILE,
    JSON.stringify({ schemaVersion: 1, updatedAt: new Date().toISOString(), counts, reviews: all }, null, 2),
    "utf-8"
  );
  return record;
}
