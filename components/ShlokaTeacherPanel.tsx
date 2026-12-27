"use client";

import React, { useEffect, useState } from "react";
import type { TeacherShlokaGuide } from "@/lib/offline-telugu-semantic-engine/types";
import type { TatparyaLanguage } from "@/lib/tatparya/tatparya-store";

interface ShlokaTeacherPanelProps {
  kanda: number;
  sarga: number;
  shloka: number;
  lang: TatparyaLanguage;
}

export const ShlokaTeacherPanel: React.FC<ShlokaTeacherPanelProps> = ({
  kanda,
  sarga,
  shloka,
  lang,
}) => {
  const [guide, setGuide] = useState<TeacherShlokaGuide | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [correctedTe, setCorrectedTe] = useState("");
  const [correctedEn, setCorrectedEn] = useState("");
  const [grammaticalNotes, setGrammaticalNotes] = useState("");
  const [uncertainNotes, setUncertainNotes] = useState("");
  const [approvalStatusTe, setApprovalStatusTe] = useState<"pending" | "approved" | "rejected">("pending");
  const [approvalStatusEn, setApprovalStatusEn] = useState<"pending" | "approved" | "rejected">("pending");
  const [errorCategory, setErrorCategory] = useState("lexicon");
  const [reviewStatusMsg, setReviewStatusMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/tatparya?kanda=${kanda}&sarga=${sarga}&shloka=${shloka}&lang=${lang}&teacher=1`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const g = (data?.teacherGuide as TeacherShlokaGuide) || null;
        setGuide(g);
        if (g) {
          setCorrectedTe(g.directMeaningTe || "");
          setCorrectedEn(g.directMeaningEn || "");
        }
      })
      .catch(() => {
        if (!cancelled) setGuide(null);
      });
    return () => {
      cancelled = true;
    };
  }, [kanda, sarga, shloka, lang]);

  if (!guide) return null;

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewStatusMsg("");
    try {
      const sourceSanskrit = guide.semanticGraph.tokens.map((t) => t.surface).join(" ");
      const res = await fetch("/api/expert-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coordinate: guide.coordinate,
          sourceSanskrit,
          originalAiTe: guide.directMeaningTe,
          originalAiEn: guide.directMeaningEn,
          correctedTe,
          correctedEn,
          grammaticalNotes,
          uncertainNotes,
          errorCategory,
          approvalStatus: "pending",
          approvalStatusTe,
          approvalStatusEn,
        }),
      });
      const data = await res.json();
      setReviewStatusMsg(
        data?.success
          ? `Saved to ${data.review?.split || "train"} split (${data.review?.approvalStatus || "pending"}).`
          : data?.error || "Unable to save review."
      );
    } catch {
      setReviewStatusMsg("Network error saving review.");
    }
  };

  return (
    <div data-testid="shloka-teacher-panel" className="space-y-3 mt-3">
      {/* D. Teacher-Style Simple Explanation */}
      <div className="rounded-xl bg-[#FAF5E9]/70 border border-[#B89550]/25 p-4 space-y-1.5">
        <h4 className="text-[11px] font-cinzel uppercase tracking-wider text-[#8C6A18] font-bold">
          {lang === "te" ? "ఆచార్య వివరణ (Teacher Explanation)" : "Teacher-Style Explanation"}
        </h4>
        <p className="text-xs sm:text-sm text-maroon-900 leading-relaxed">
          {lang === "te" ? guide.teacherExplanationTe : guide.teacherExplanationEn}
        </p>
      </div>

      {/* Phrase-by-Phrase Breakdown */}
      {guide.phraseByPhrase && guide.phraseByPhrase.length > 0 && (
        <details className="rounded-xl bg-[#FFFDF7] border border-[#B89550]/25 p-4">
          <summary className="cursor-pointer text-xs font-cinzel uppercase tracking-wider text-[#8C6A18] font-bold">
            {lang === "te"
              ? `పదబంధాల వారీగా వివరణ (${guide.phraseByPhrase.length})`
              : `Phrase-by-Phrase Explanation (${guide.phraseByPhrase.length})`}
          </summary>
          <div className="mt-3 space-y-2 text-xs">
            {guide.phraseByPhrase.map((ph, idx) => (
              <div
                key={idx}
                className="rounded-lg bg-[#FAF5E9]/60 border border-[#B89550]/20 p-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
              >
                <span className="font-semibold text-maroon-950">{ph.sanskritPhrase}</span>
                <span className="text-maroon-900">{lang === "te" ? ph.te : ph.en}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* B. Difficult Word & Phrase Explanations */}
      {guide.difficultPhrases.length > 0 && (
        <details className="rounded-xl bg-[#FFFDF7] border border-[#B89550]/25 p-4">
          <summary className="cursor-pointer text-xs font-cinzel uppercase tracking-wider text-[#8C6A18] font-bold">
            {lang === "te"
              ? `కఠిన పదాలు & పదబంధాల అర్థాలు (${guide.difficultPhrases.length})`
              : `Difficult Words & Phrase Explanations (${guide.difficultPhrases.length})`}
          </summary>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {guide.difficultPhrases.map((p, idx) => (
              <div
                key={`${p.sanskrit}-${idx}`}
                className="rounded-lg bg-[#FAF5E9]/60 border border-[#B89550]/20 p-2.5 space-y-0.5"
              >
                <div className="font-semibold text-maroon-950">{p.sanskrit}</div>
                <div className="text-[11px] text-[#8C6A18]">{p.grammar}</div>
                <div className="text-maroon-900">{lang === "te" ? p.te : p.en}</div>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* C. Optional Anvaya & Grammar Details */}
      <details className="rounded-xl bg-[#FFFDF7] border border-[#B89550]/25 p-4">
        <summary className="cursor-pointer text-xs font-cinzel uppercase tracking-wider text-[#8C6A18] font-bold">
          {lang === "te" ? "అన్వయము & వ్యాకరణ వివరము (Anvaya & Grammar)" : "Anvaya & Grammar Analysis"}
        </summary>
        <div className="mt-3 space-y-2 text-xs text-maroon-900">
          {guide.anvayaAndGrammar.anvayaReadable && (
            <div>
              <span className="font-semibold text-[#8C6A18]">Anvaya: </span>
              <span>{guide.anvayaAndGrammar.anvayaReadable}</span>
            </div>
          )}
          <ul className="list-disc pl-4 space-y-1">
            {(lang === "te"
              ? guide.anvayaAndGrammar.grammarNotesTe
              : guide.anvayaAndGrammar.grammarNotesEn
            ).map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      </details>

      {/* E. Optional Practical Life Lesson (only when supported) */}
      {(guide.lifeLessonTe || guide.lifeLessonEn) && (
        <div className="rounded-xl bg-amber-50/70 border border-amber-300/50 p-4 space-y-1">
          <h4 className="text-[11px] font-cinzel uppercase tracking-wider text-amber-900 font-bold">
            {lang === "te" ? "జీవన సందేశం (Practical Insight)" : "Practical Life Lesson"}
          </h4>
          <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
            {lang === "te" ? guide.lifeLessonTe : guide.lifeLessonEn}
          </p>
        </div>
      )}

      {/* Phase 5: Expert Review & Correction Drawer */}
      <details
        open={reviewOpen}
        onToggle={(e) => setReviewOpen((e.target as HTMLDetailsElement).open)}
        className="rounded-xl bg-stone-50 border border-stone-300/70 p-4"
      >
        <summary className="cursor-pointer text-xs font-cinzel uppercase tracking-wider text-stone-700 font-bold">
          Sanskrit Expert Review & Correction ({guide.coordinate})
        </summary>
        <form onSubmit={handleSaveReview} className="mt-3 space-y-2.5 text-xs">
          <div>
            <label className="block font-medium text-stone-700 mb-1">Corrected Telugu Meaning</label>
            <textarea
              value={correctedTe}
              onChange={(e) => setCorrectedTe(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-stone-300 p-2 text-xs"
            />
          </div>
          <div>
            <label className="block font-medium text-stone-700 mb-1">Corrected English Meaning</label>
            <textarea
              value={correctedEn}
              onChange={(e) => setCorrectedEn(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-stone-300 p-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block font-medium text-stone-700 mb-1">Error Category</label>
              <select
                value={errorCategory}
                onChange={(e) => setErrorCategory(e.target.value)}
                className="w-full rounded-lg border border-stone-300 p-2 text-xs bg-white"
              >
                <option value="lexicon">Lexicon / Word Sense</option>
                <option value="sandhi">Sandhi Splitting</option>
                <option value="samasa">Samasa Decomposition</option>
                <option value="karaka_vibhakti">Karaka / Vibhakti</option>
                <option value="verb_lakara">Verb / Lakara / Purusha</option>
                <option value="subject_attribution">Subject / Agent Attribution</option>
                <option value="realization">Telugu / English Realization</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-stone-700 mb-1">Grammatical Notes</label>
              <input
                type="text"
                value={grammaticalNotes}
                onChange={(e) => setGrammaticalNotes(e.target.value)}
                placeholder="e.g. Anvaya, compound split, dhatu..."
                className="w-full rounded-lg border border-stone-300 p-2 text-xs"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block font-medium text-stone-700 mb-1">Telugu Approval</label>
              <select
                value={approvalStatusTe}
                onChange={(e) => setApprovalStatusTe(e.target.value as "pending" | "approved" | "rejected")}
                className="w-full rounded-lg border border-stone-300 p-2 text-xs bg-white"
              >
                <option value="pending">Pending Review</option>
                <option value="approved">Approved (Gold)</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-stone-700 mb-1">English Approval</label>
              <select
                value={approvalStatusEn}
                onChange={(e) => setApprovalStatusEn(e.target.value as "pending" | "approved" | "rejected")}
                className="w-full rounded-lg border border-stone-300 p-2 text-xs bg-white"
              >
                <option value="pending">Pending Review</option>
                <option value="approved">Approved (Gold)</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-stone-700 mb-1">Uncertain Interpretations</label>
            <input
              type="text"
              value={uncertainNotes}
              onChange={(e) => setUncertainNotes(e.target.value)}
              placeholder="Mark ambiguous words or competing parses..."
              className="w-full rounded-lg border border-stone-300 p-2 text-xs"
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#8C6A18] text-white font-medium hover:bg-[#735612]"
            >
              Submit Correction
            </button>
            <a
              href="/api/expert-review?export=approved"
              target="_blank"
              rel="noreferrer"
              className="text-[#8C6A18] underline"
            >
              Export Approved Gold JSON
            </a>
            {reviewStatusMsg && <span className="text-stone-700">{reviewStatusMsg}</span>}
          </div>
        </form>
      </details>
    </div>
  );
};
