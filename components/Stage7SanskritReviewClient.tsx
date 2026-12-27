"use client";

import React, { useEffect, useState } from "react";
import type {
  Stage7FieldAnnotation,
  Stage7FieldAnnotations,
  Stage7FieldConfidence,
  Stage7FieldVerdict,
  Stage7JudgmentFields,
  Stage7ReviewRecord,
  Stage7ReviewStatus,
} from "@/lib/offline-telugu-semantic-engine/stage7-sanskrit-review-store";

const EMPTY_JUDGMENTS: Stage7JudgmentFields = {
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

const mkEmptyAnnotation = (): Stage7FieldAnnotation => ({
  verdict: "",
  evidenceRef: "",
  confidence: "",
  uncertain: false,
  uncertaintyNote: "",
});

const EMPTY_ANNOTATIONS = (): Stage7FieldAnnotations => ({
  wordSegmentation: mkEmptyAnnotation(),
  contextualWordMeanings: mkEmptyAnnotation(),
  posAndVibhakti: mkEmptyAnnotation(),
  vacanaLakaraPurusha: mkEmptyAnnotation(),
  sandhiAndSamasa: mkEmptyAnnotation(),
  subjectPredicateObject: mkEmptyAnnotation(),
  karakaRelationships: mkEmptyAnnotation(),
  completeSentenceMeaning: mkEmptyAnnotation(),
  anvaya: mkEmptyAnnotation(),
  contextualReferences: mkEmptyAnnotation(),
});

function segmentSanskritWords(sourceSanskrit: string): string[] {
  return sourceSanskrit
    .replace(/॥[^॥]*॥/g, " ")
    .replace(/।/g, " । ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0 && w !== "।");
}

const FIELD_LABELS: Array<{ key: keyof Stage7JudgmentFields; label: string }> = [
  { key: "wordSegmentation", label: "1. Correct Sanskrit Word Segmentation" },
  { key: "contextualWordMeanings", label: "2. Word Meanings in Context" },
  { key: "posAndVibhakti", label: "3. POS and Vibhakti" },
  { key: "vacanaLakaraPurusha", label: "4. Vacana, Lakara and Purusha" },
  { key: "sandhiAndSamasa", label: "5. Sandhi and Samasa" },
  { key: "subjectPredicateObject", label: "6. Subject, Predicate and Object" },
  { key: "karakaRelationships", label: "7. Karaka Relationships" },
  { key: "completeSentenceMeaning", label: "8. Complete Sentence Meaning" },
  { key: "anvaya", label: "9. Anvaya" },
  { key: "contextualReferences", label: "10. Contextual References" },
];

export const Stage7SanskritReviewClient: React.FC = () => {
  const [items, setItems] = useState<Stage7ReviewRecord[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [firstBatchCoords, setFirstBatchCoords] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("FIRST_10");
  const [selectedCoord, setSelectedCoord] = useState<string>("");
  const [reviewRole, setReviewRole] = useState<"primary" | "second" | "resolution">("primary");
  const [reviewerId, setReviewerId] = useState<string>("");
  const [displayName, setDisplayName] = useState<string>("");
  const [passcode, setPasscode] = useState<string>("");
  const [authStatus, setAuthStatus] = useState<{
    verified: boolean;
    label: string;
    role?: string;
    error?: string;
  }>({
    verified: false,
    label: "Not authenticated locally",
  });
  const [requestedStatus, setRequestedStatus] = useState<Stage7ReviewStatus>("HUMAN_CORRECTED");
  const [judgments, setJudgments] = useState<Stage7JudgmentFields>(EMPTY_JUDGMENTS);
  const [fieldAnnotations, setFieldAnnotations] = useState<Stage7FieldAnnotations>(EMPTY_ANNOTATIONS);
  const [evidenceAndNotes, setEvidenceAndNotes] = useState<string>("");
  const [message, setMessage] = useState<string>("");

  const loadQueue = (filter = statusFilter) => {
    fetch(`/api/stage7-review?status=${encodeURIComponent(filter)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!data?.success) return;
        const list = (data.items as Stage7ReviewRecord[]) || [];
        setItems(list);
        setCounts(data.counts || {});
        setFirstBatchCoords(Array.isArray(data.firstBatchCoordinates) ? data.firstBatchCoordinates : []);
        if (list.length > 0 && (!selectedCoord || !list.some((x) => x.coordinate === selectedCoord))) {
          selectItem(list[0]);
        }
      })
      .catch(() => {});
  };

  const handleAuthenticate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthStatus({ verified: false, label: "Verifying..." });
    const res = await fetch("/api/stage7-review/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewerId, displayName, passcode }),
    });
    const data = await res.json();
    if (data?.success) {
      setPasscode("");
      setAuthStatus({
        verified: true,
        role: data.role,
        label: `Session Active: ${data.displayName} (${data.reviewerId}, role=${data.role})${data.isNewRegistration ? " · Registered locally" : ""}`,
      });
    } else {
      setAuthStatus({
        verified: false,
        label: "Not authenticated locally",
        error: data?.error || "Authentication failed.",
      });
    }
  };

  const handleLogout = async () => {
    await fetch("/api/stage7-review/auth", { method: "DELETE" });
    setAuthStatus({ verified: false, label: "Not authenticated locally" });
  };

  useEffect(() => {
    fetch("/api/stage7-review/auth")
      .then((r) => r.json())
      .then((data) => {
        if (data?.authenticated && data?.session) {
          setReviewerId(data.session.reviewerId);
          setDisplayName(data.session.displayName);
          setAuthStatus({
            verified: true,
            role: data.session.role,
            label: `Session Active: ${data.session.displayName} (${data.session.reviewerId}, role=${data.session.role})`,
          });
        }
      })
      .catch(() => {});
  }, []);

  const selectItem = (rec: Stage7ReviewRecord) => {
    setSelectedCoord(rec.coordinate);
    // Never auto-fill reviewer answers from Stage 5 model predictions
    const base = rec.primaryReview?.judgments || EMPTY_JUDGMENTS;
    setJudgments({ ...EMPTY_JUDGMENTS, ...base });
    const baseAnn = rec.primaryReview?.fieldAnnotations || EMPTY_ANNOTATIONS();
    setFieldAnnotations({ ...EMPTY_ANNOTATIONS(), ...baseAnn });
    setEvidenceAndNotes(rec.primaryReview?.evidenceAndNotes || "");
    setRequestedStatus(rec.status === "PENDING" ? "HUMAN_CORRECTED" : rec.status);
    setMessage("");
  };

  useEffect(() => {
    loadQueue(statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const active = items.find((x) => x.coordinate === selectedCoord) || null;
  const pred = (active?.originalModelPrediction || {}) as any;

  const submitReview = async (statusToSubmit: Stage7ReviewStatus) => {
    if (!active) return;
    if (!authStatus.verified) {
      setMessage("Please verify or register your local reviewer identity above before submitting.");
      return;
    }
    setMessage("");
    const requestId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const res = await fetch("/api/stage7-review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        coordinate: active.coordinate,
        reviewRole,
        requestId,
        judgments,
        fieldAnnotations,
        evidenceAndNotes,
        requestedStatus: statusToSubmit,
      }),
    });
    const data = await res.json();
    if (data?.success) {
      setMessage(`Saved v${data.record.versionHistory.length} (${data.record.status}).`);
      loadQueue(statusFilter);
    } else {
      setMessage(data?.error || "Failed to save.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitReview(requestedStatus);
  };

  const handleRollback = async (version: number) => {
    if (!active) return;
    const requestId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const res = await fetch("/api/stage7-review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        coordinate: active.coordinate,
        action: "rollback",
        targetVersion: version,
        requestId,
      }),
    });
    const data = await res.json();
    if (data?.success) {
      setMessage(`Rolled back to v${version}.`);
      loadQueue(statusFilter);
    } else {
      setMessage(data?.error || "Rollback failed.");
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF5E9] text-maroon-950 p-4 sm:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="rounded-2xl bg-[#FFFDF7] border border-[#B89550]/40 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-cinzel text-xl sm:text-2xl font-bold text-maroon-950">
              Stage 7 — Sanskrit Expert Review & Gold Reference Workbench
            </h1>
            <p className="text-sm text-[#8C6A18] mt-1">
              210 Held-Out Srimad Valmiki Ramayanam Shlokas · Human-verified provenance & versioned corrections
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {["FIRST_10", "ALL", "PENDING", "IN_REVIEW", "HUMAN_CORRECTED", "INDEPENDENTLY_VERIFIED", "DISPUTED", "INSUFFICIENT_EVIDENCE"].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-full border font-medium ${
                  statusFilter === st
                    ? "bg-[#8C6A18] text-white border-[#8C6A18]"
                    : "bg-white text-maroon-900 border-[#B89550]/40"
                }`}
              >
                {st === "FIRST_10"
                  ? `First 10 Batch (${firstBatchCoords.length})`
                  : st === "ALL"
                  ? `ALL (${Object.values(counts).reduce((a, b) => a + b, 0)})`
                  : `${st} (${counts[st] || 0})`}
              </button>
            ))}
          </div>
        </header>

        {/* Local Reviewer Identity & Progress Summary */}
        <section className="rounded-2xl bg-[#FFFDF7] border border-[#B89550]/35 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 text-xs">
          <form onSubmit={handleAuthenticate} className="flex flex-wrap items-end gap-2">
            <div>
              <label className="block font-semibold mb-1">Reviewer ID</label>
              <input
                type="text"
                placeholder="e.g. scholar-1"
                value={reviewerId}
                onChange={(e) => {
                  setReviewerId(e.target.value);
                  setAuthStatus({ verified: false, label: "Not authenticated locally" });
                }}
                className="rounded-lg border border-stone-300 p-2 bg-white w-36"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Display Name</label>
              <input
                type="text"
                placeholder="e.g. Dr. Sharma"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="rounded-lg border border-stone-300 p-2 bg-white w-40"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Local Passcode</label>
              <input
                type="password"
                placeholder="min 4 chars"
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  setAuthStatus({ verified: false, label: "Not authenticated locally" });
                }}
                className="rounded-lg border border-stone-300 p-2 bg-white w-32"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-[#8C6A18] text-white font-semibold hover:bg-[#735612]"
            >
              Verify Local Identity
            </button>
            <span className={`px-2.5 py-1.5 rounded-full font-medium ${authStatus.verified ? "bg-emerald-100 text-emerald-900" : "bg-stone-100 text-stone-700"}`}>
              {authStatus.error ? authStatus.error : authStatus.label}
            </span>
            {authStatus.verified && (
              <button
                type="button"
                onClick={handleLogout}
                className="px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
              >
                Sign Out
              </button>
            )}
          </form>
          <div className="flex flex-wrap gap-3 text-xs text-maroon-900">
            <span><strong>First Batch:</strong> {firstBatchCoords.length}</span>
            <span><strong>Pending:</strong> {counts.PENDING || 0}</span>
            <span><strong>Primary Done:</strong> {items.filter((x) => x.primaryReview !== null).length}</span>
            <span><strong>Second Done:</strong> {items.filter((x) => x.secondReview !== null).length}</span>
            <span><strong>Drafts (IN_REVIEW):</strong> {counts.IN_REVIEW || 0}</span>
            <span><strong>Disputed:</strong> {counts.DISPUTED || 0}</span>
            <span><strong>Independently Verified:</strong> {counts.INDEPENDENTLY_VERIFIED || 0}</span>
            <span><strong>Insufficient Evidence:</strong> {counts.INSUFFICIENT_EVIDENCE || 0}</span>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Queue List */}
          <aside className="lg:col-span-3 rounded-2xl bg-[#FFFDF7] border border-[#B89550]/35 p-4 max-h-[75vh] overflow-y-auto space-y-2">
            <h2 className="font-cinzel text-sm font-bold text-[#8C6A18] uppercase tracking-wider mb-2">
              Review Queue ({items.length})
            </h2>
            {items.map((item) => (
              <button
                key={item.coordinate}
                onClick={() => selectItem(item)}
                className={`w-full text-left rounded-xl p-3 border text-xs transition ${
                  item.coordinate === selectedCoord
                    ? "bg-[#FAF5E9] border-[#8C6A18] font-semibold"
                    : "bg-white border-[#B89550]/20 hover:border-[#B89550]"
                }`}
              >
                <div className="flex justify-between items-center">
                  <span>{item.coordinate} · {item.kandaName}</span>
                  <span className="px-2 py-0.5 rounded-full bg-stone-100 text-[10px]">{item.status}</span>
                </div>
              </button>
            ))}
          </aside>

          {/* Active Shloka Workbench (Side-by-Side) */}
          {active && (
            <main className="lg:col-span-9 grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
              <section className="rounded-2xl bg-[#FFFDF7] border border-[#B89550]/35 p-5 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="font-cinzel text-sm font-bold text-[#8C6A18]">
                    {active.coordinate} · {active.kandaName}
                  </span>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-semibold">
                    Status: {active.status}
                  </span>
                </div>
                <p className="text-base sm:text-lg font-serif text-maroon-950 leading-relaxed">
                  {active.sourceSanskrit}
                </p>

                {/* Clear Word Segmentation of Original Sanskrit */}
                <div className="rounded-xl bg-white border border-[#B89550]/30 p-3 space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#8C6A18] uppercase">
                    Original Sanskrit Word Segmentation ({segmentSanskritWords(active.sourceSanskrit).length} words)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {segmentSanskritWords(active.sourceSanskrit).map((word, idx) => (
                      <span
                        key={`${word}-${idx}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF5E9] border border-[#B89550]/30 text-xs font-serif text-maroon-950"
                      >
                        <span className="text-[10px] text-[#8C6A18] font-sans">{idx + 1}.</span>
                        {word}
                      </span>
                    ))}
                  </div>
                </div>

                {active.status === "INSUFFICIENT_EVIDENCE" && (
                  <div className="rounded-lg bg-amber-50 border border-amber-300 p-3 text-xs text-amber-950">
                    <strong>Insufficient Evidence Marked:</strong> This shloka is explicitly flagged as lacking sufficient verified evidence for a complete judgment.
                  </div>
                )}

                {active.disagreementDetected && (
                  <div className="rounded-lg bg-rose-50 border border-rose-300 p-3 text-xs text-rose-900 space-y-2">
                    <div>
                      <strong>Disagreement Detected (DISPUTED):</strong> Fields differing between primary and second reviewer:{" "}
                      {active.disagreementFields.join(", ")}
                    </div>
                    {active.primaryReview && active.secondReview && (
                      <div className="space-y-1 bg-white/80 rounded p-2 border border-rose-200">
                        {active.disagreementFields.map((fieldKey) => (
                          <div key={fieldKey} className="text-[11px]">
                            <div className="font-semibold">{fieldKey}:</div>
                            <div><strong>Primary ({active.primaryReview?.reviewerId}):</strong> {(active.primaryReview?.judgments as any)?.[fieldKey] || "—"}</div>
                            <div><strong>Second ({active.secondReview?.reviewerId}):</strong> {(active.secondReview?.judgments as any)?.[fieldKey] || "—"}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Explicit Warning + Stage 5 Unverified Hypothesis */}
                <div className="rounded-lg bg-amber-50/90 border border-amber-400/60 p-3 text-xs text-amber-950">
                  <strong>Warning — UNVERIFIED Hypothesis Only:</strong> Stage 5 model predictions below are automated hypotheses,{" "}
                  <strong>NOT authoritative Sanskrit references</strong>. Reviewer fields on the right are never auto-filled from model outputs.
                </div>

                <div className="rounded-xl bg-[#FAF5E9]/70 border border-[#B89550]/25 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-cinzel font-bold text-[#8C6A18] uppercase">
                      Stage 5 UNVERIFIED Hypothesis (Reference Only — Not Gold)
                    </span>
                    {typeof pred.evidenceSummary?.overallConfidence === "number" && (
                      <span className="px-2 py-0.5 rounded bg-stone-200 text-stone-800 text-[10px]">
                        Model Confidence: {pred.evidenceSummary.overallConfidence} (UNVERIFIED)
                      </span>
                    )}
                  </div>
                  <div>
                    <strong>Sentence Meaning Hypothesis (UNVERIFIED):</strong>{" "}
                    Sanskrit-only structural parse; expert must author verified complete sentence meaning.{" "}
                    {Array.isArray(pred.secondaryClauses) && pred.secondaryClauses.length > 0
                      ? `Clauses: ${pred.secondaryClauses.length}. `
                      : ""}
                    {pred.sargaContext?.dialogueBoundary ? `Context: ${pred.sargaContext.dialogueBoundary}.` : ""}
                  </div>
                  <div>
                    <strong>Subject:</strong> {pred.mainSentence?.subject?.token || "—"} |{" "}
                    <strong>Main Verb:</strong> {pred.mainSentence?.mainVerb?.token || "—"} |{" "}
                    <strong>Object:</strong> {pred.mainSentence?.object?.token || "—"}
                  </div>
                  <div>
                    <strong>Karaka Roles:</strong> Inst={pred.mainSentence?.instrument?.token || "—"}, Recip={pred.mainSentence?.recipient?.token || "—"}, Abl={pred.mainSentence?.ablative?.token || "—"}, Loc={pred.mainSentence?.location?.token || "—"}, Voc={(pred.mainSentence?.vocatives || []).join(", ") || "—"}
                  </div>
                  <div>
                    <strong>Primary Anvaya:</strong> {(pred.anvaya?.primary || []).join(" → ") || "—"}
                  </div>
                  {pred.anvaya?.alternatives?.length > 0 && (
                    <div>
                      <strong>Alt Anvaya:</strong> {pred.anvaya.alternatives.map((a: string[]) => a.join(" → ")).join(" | ")}
                    </div>
                  )}
                  <div>
                    <strong>Tokens / Grammar / Sandhi / Samasa:</strong>{" "}
                    {(pred.tokens || [])
                      .map((t: any) => `${t.normalized}[${t.pos}${t.vibhakti ? `:v${t.vibhakti}` : ""}${t.samasaType !== "none" ? `,${t.samasaType}` : ""}${t.sandhiParts?.length > 1 ? `,sandhi:${t.sandhiParts.join("+")}` : ""}]`)
                      .join(" · ")}
                  </div>
                  {pred.unresolvedQuestions?.length > 0 && (
                    <div className="text-amber-900">
                      <strong>Unresolved Questions:</strong> {pred.unresolvedQuestions.join("; ")}
                    </div>
                  )}
                </div>

                {(active as any)?.unverifiedStage8to10 && (
                  <div className="rounded-xl bg-[#FAF5E9]/70 border border-[#B89550]/25 p-4 space-y-2 text-xs">
                    <div className="font-cinzel font-bold text-[#8C6A18] uppercase">
                      Stage 8–10 UNVERIFIED Hypotheses (Reference Only — Not Gold)
                    </div>
                    <div>
                      <strong>Stage 8 Improvements (UNVERIFIED):</strong> Predicate={((active as any).unverifiedStage8to10.stage8PredicateToken) || "—"} (
                      {(active as any).unverifiedStage8to10.stage8PredicateType}) · Subject={((active as any).unverifiedStage8to10.stage8SubjectToken) || "—"}
                    </div>
                    <div>
                      <strong>Stage 9 Sentence (UNVERIFIED):</strong> Clauses={((active as any).unverifiedStage8to10.stage9Clauses || []).join(", ")} · Negated=
                      {String((active as any).unverifiedStage8to10.stage9Negated)} · Conditional={String((active as any).unverifiedStage8to10.stage9Conditional)}
                    </div>
                    <div>
                      <strong>Stage 10 Semantic Reconstruction (UNVERIFIED):</strong>{" "}
                      {(active as any).unverifiedStage8to10.stage10Completeness} · Speaker={((active as any).unverifiedStage8to10.stage10Speaker) || "—"} · Addressee=
                      {((active as any).unverifiedStage8to10.stage10Addressee) || "—"} · Actor=
                      {((active as any).unverifiedStage8to10.stage10MainProposition?.actor) || "—"} · Action=
                      {((active as any).unverifiedStage8to10.stage10MainProposition?.actionOrState) || "—"} · Object=
                      {((active as any).unverifiedStage8to10.stage10MainProposition?.object) || "—"}
                    </div>
                    {((active as any).unverifiedStage8to10.stage10Ambiguities || []).length > 0 && (
                      <div className="text-amber-900">
                        <strong>Stage 10 Ambiguities:</strong> {((active as any).unverifiedStage8to10.stage10Ambiguities || []).join("; ")}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Editable Reviewer Form */}
              <form onSubmit={handleSubmit} className="rounded-2xl bg-[#FFFDF7] border border-[#B89550]/35 p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">Review Mode</label>
                    <select
                      value={reviewRole}
                      onChange={(e) => setReviewRole(e.target.value as "primary" | "second" | "resolution")}
                      className="w-full rounded-lg border border-stone-300 p-2 bg-white"
                    >
                      <option value="primary">Primary Review</option>
                      <option value="second">Independent Second Review</option>
                      <option value="resolution">Disagreement Resolution</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Authenticated Reviewer</label>
                    <input
                      type="text"
                      readOnly
                      value={authStatus.verified ? `${reviewerId} (${authStatus.role || "reviewer"})` : "Not authenticated"}
                      className="w-full rounded-lg border border-stone-300 p-2 bg-stone-100 text-stone-700"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Target Status</label>
                    <select
                      value={requestedStatus}
                      onChange={(e) => setRequestedStatus(e.target.value as Stage7ReviewStatus)}
                      className="w-full rounded-lg border border-stone-300 p-2 bg-white"
                    >
                      <option value="IN_REVIEW">IN_REVIEW</option>
                      <option value="HUMAN_CORRECTED">HUMAN_CORRECTED</option>
                      <option value="INDEPENDENTLY_VERIFIED">INDEPENDENTLY_VERIFIED</option>
                      <option value="DISPUTED">DISPUTED</option>
                      <option value="INSUFFICIENT_EVIDENCE">INSUFFICIENT_EVIDENCE</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  {FIELD_LABELS.map((f) => {
                    const ann = fieldAnnotations[f.key] || mkEmptyAnnotation();
                    return (
                      <div key={f.key} className="rounded-xl border border-stone-200 bg-white/80 p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="font-semibold text-maroon-950">{f.label}</label>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`${f.label} verdict`}
                              value={ann.verdict || ""}
                              onChange={(e) =>
                                setFieldAnnotations({
                                  ...fieldAnnotations,
                                  [f.key]: {
                                    ...ann,
                                    verdict: e.target.value as Stage7FieldVerdict,
                                    uncertain: e.target.value === "UNCERTAIN" ? true : ann.uncertain,
                                  },
                                })
                              }
                              className="rounded border border-stone-300 px-2 py-1 bg-white text-[11px]"
                            >
                              <option value="">Verdict: Unset</option>
                              <option value="CORRECT">CORRECT</option>
                              <option value="INCORRECT">INCORRECT</option>
                              <option value="PARTIALLY_CORRECT">PARTIALLY CORRECT</option>
                              <option value="UNCERTAIN">UNCERTAIN</option>
                              <option value="INSUFFICIENT_EVIDENCE">INSUFFICIENT EVIDENCE</option>
                            </select>
                            <select
                              aria-label={`${f.label} confidence`}
                              value={ann.confidence}
                              onChange={(e) =>
                                setFieldAnnotations({
                                  ...fieldAnnotations,
                                  [f.key]: {
                                    ...ann,
                                    confidence: e.target.value as Stage7FieldConfidence,
                                    uncertain: e.target.value === "uncertain" ? true : ann.uncertain,
                                  },
                                })
                              }
                              className="rounded border border-stone-300 px-2 py-1 bg-white text-[11px]"
                            >
                              <option value="">Confidence: Unset</option>
                              <option value="high">Confidence: High</option>
                              <option value="medium">Confidence: Medium</option>
                              <option value="low">Confidence: Low</option>
                              <option value="uncertain">Confidence: Uncertain</option>
                            </select>
                            <label className="inline-flex items-center gap-1 text-[11px] text-amber-900 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={ann.uncertain}
                                onChange={(e) =>
                                  setFieldAnnotations({
                                    ...fieldAnnotations,
                                    [f.key]: {
                                      ...ann,
                                      uncertain: e.target.checked,
                                      confidence: e.target.checked && !ann.confidence ? "uncertain" : ann.confidence,
                                    },
                                  })
                                }
                              />
                              Mark uncertain
                            </label>
                          </div>
                        </div>
                        <textarea
                          rows={2}
                          placeholder="Enter reviewer correction (never auto-filled from model)..."
                          value={judgments[f.key]}
                          onChange={(e) => setJudgments({ ...judgments, [f.key]: e.target.value })}
                          className="w-full rounded-lg border border-stone-300 p-2 bg-white"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Evidence / source reference (e.g. Panini sutra, commentary)..."
                            value={ann.evidenceRef}
                            onChange={(e) =>
                              setFieldAnnotations({
                                ...fieldAnnotations,
                                [f.key]: { ...ann, evidenceRef: e.target.value },
                              })
                            }
                            className="w-full rounded-lg border border-stone-300 px-2 py-1.5 text-[11px] bg-white"
                          />
                          <input
                            type="text"
                            placeholder="Uncertainty notes (if any)..."
                            value={ann.uncertaintyNote}
                            onChange={(e) =>
                              setFieldAnnotations({
                                ...fieldAnnotations,
                                [f.key]: { ...ann, uncertaintyNote: e.target.value },
                              })
                            }
                            className="w-full rounded-lg border border-stone-300 px-2 py-1.5 text-[11px] bg-white"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="text-xs">
                  <label className="block font-semibold mb-1">Evidence & Grammatical Notes</label>
                  <textarea
                    rows={2}
                    value={evidenceAndNotes}
                    onChange={(e) => setEvidenceAndNotes(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 p-2"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => submitReview("IN_REVIEW")}
                    className="px-4 py-2 rounded-lg border border-[#8C6A18] bg-white text-[#8C6A18] text-xs font-semibold hover:bg-[#FAF5E9]"
                  >
                    Save Draft (IN_REVIEW — Not Verified)
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#8C6A18] text-white text-xs font-semibold hover:bg-[#735612]"
                  >
                    Save Reviewer Judgment
                  </button>
                  {message && <span className="text-xs text-maroon-900">{message}</span>}
                </div>

                {active.versionHistory.length > 0 && (
                  <div className="pt-3 border-t border-stone-200 space-y-1 text-xs">
                    <div className="font-semibold text-[#8C6A18]">Version History ({active.versionHistory.length})</div>
                    {active.versionHistory.map((v) => (
                      <div key={v.version} className="flex justify-between items-center bg-stone-50 p-2 rounded">
                        <span>
                          v{v.version} · {v.action} by {v.actor} → {v.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRollback(v.version)}
                          className="text-[#8C6A18] underline"
                        >
                          Rollback
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </form>
            </main>
          )}
        </div>
      </div>
    </div>
  );
};
