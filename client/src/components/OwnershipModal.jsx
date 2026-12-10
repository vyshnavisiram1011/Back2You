import React, { useEffect, useState } from "react";
import {
  X,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Ticket,
  Lock,
} from "lucide-react";
import { requestChallengeQuestions, submitVerificationAnswers } from "../api";

export default function OwnershipModal({
  match,
  lostItem,
  foundItem,
  onClose,
  onSnapshotUpdate,
  onOpenRecoveryPass,
}) {
  const [questions, setQuestions] = useState(match?.questions || []);
  const [answers, setAnswers] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [result, setResult] = useState(match?.verification || null);
  const [latestMatch, setLatestMatch] = useState(match);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function initQuestions() {
      if (match?.questions && match.questions.length > 0) {
        setQuestions(match.questions);
        setAnswers(match.questions.map((_, i) => match.verification?.answers?.[i] || ""));
        return;
      }
      setLoadingQuestions(true);
      setError("");
      try {
        const res = await requestChallengeQuestions(match.id);
        if (!active) return;
        const qs = res.questions || [];
        setQuestions(qs);
        setAnswers(qs.map(() => ""));
        if (res.match) setLatestMatch(res.match);
        if (res.snapshot) onSnapshotUpdate(res.snapshot);
      } catch (err) {
        if (!active) return;
        setError(err.message || "Failed to generate challenge questions");
      } finally {
        if (active) setLoadingQuestions(false);
      }
    }
    initQuestions();
    return () => {
      active = false;
    };
  }, [match?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (answers.some((a) => !a.trim())) {
      setError("Please answer all challenge questions before submitting.");
      return;
    }
    setEvaluating(true);
    setError("");
    try {
      const res = await submitVerificationAnswers(match.id, answers);
      setResult(res.verification);
      if (res.match) setLatestMatch(res.match);
      if (res.snapshot) onSnapshotUpdate(res.snapshot);
    } catch (err) {
      setError(err.message || "Verification failed");
    } finally {
      setEvaluating(false);
    }
  };

  const verdict = result?.verdict;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-sm font-semibold">Ownership Gatekeeper Challenge</h3>
              <p className="text-[11px] text-slate-300">
                Anti-fraud check using sealed attributes of the found item
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Item context */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
                Claiming Found Item
              </div>
              <div className="text-sm font-semibold text-slate-900">{foundItem?.title}</div>
              <div className="text-xs text-slate-500">
                Zone: {foundItem?.location} · Match Score: {match?.score}%
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-medium shrink-0">
              <Lock className="w-3 h-3" />
              Zero-Leak Quiz
            </span>
          </div>

          {loadingQuestions ? (
            <div className="py-10 flex flex-col items-center justify-center text-slate-500 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
              <span className="text-xs font-medium">
                Ownership Gatekeeper is synthesizing challenge questions...
              </span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {questions.map((q, idx) => (
                <div key={idx}>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Q{idx + 1}. {q}
                  </label>
                  <input
                    type="text"
                    value={answers[idx] || ""}
                    onChange={(e) => {
                      const next = [...answers];
                      next[idx] = e.target.value;
                      setAnswers(next);
                    }}
                    disabled={verdict === "VERIFIED"}
                    placeholder="Enter specific detail only the owner would know..."
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
                  />
                </div>
              ))}

              {error && (
                <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {error}
                </div>
              )}

              {/* Result Feedback */}
              {result && (
                <div
                  className={`rounded-xl p-3.5 border ${
                    verdict === "VERIFIED"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                      : verdict === "NEEDS_REVIEW"
                      ? "bg-amber-50 border-amber-200 text-amber-900"
                      : "bg-rose-50 border-rose-200 text-rose-900"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 font-bold text-xs uppercase tracking-wide">
                      {verdict === "VERIFIED" && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                      {verdict === "NEEDS_REVIEW" && (
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                      )}
                      {verdict === "REJECTED" && <XCircle className="w-4 h-4 text-rose-600" />}
                      <span>Verdict: {verdict}</span>
                    </div>
                    <span className="text-xs font-semibold">
                      {result.confidence}% confidence
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed">{result.explanation}</p>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                >
                  Close
                </button>

                {verdict === "VERIFIED" ? (
                  <button
                    type="button"
                    onClick={() => onOpenRecoveryPass(latestMatch, lostItem, foundItem)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition"
                  >
                    <Ticket className="w-4 h-4" />
                    Open Recovery Pass & OTP &rarr;
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={evaluating}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm disabled:opacity-60 transition"
                  >
                    {evaluating ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Evaluating Claim...
                      </>
                    ) : verdict ? (
                      <>
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Re-Evaluate Answers
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Submit Ownership Answers
                      </>
                    )}
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
