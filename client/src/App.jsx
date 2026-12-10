import React, { useEffect, useState } from "react";
import { RotateCcw, Sparkles, ShieldCheck, Cpu, CheckCircle2 } from "lucide-react";
import { fetchItemsState, submitItemReport, resetDemoStore } from "./api";
import ReportForm from "./components/ReportForm";
import TelemetryMatchBoard from "./components/TelemetryMatchBoard";
import OwnershipModal from "./components/OwnershipModal";
import RecoveryPassModal from "./components/RecoveryPassModal";

export default function App() {
  const [snapshot, setSnapshot] = useState({
    items: [],
    matches: [],
    telemetryLogs: [],
    zones: [
      "Main Library",
      "Student Union",
      "Engineering Hall",
      "Science Quad",
      "Campus Recreation Center",
      "Dining Commons",
      "Auditorium / Event Hall",
    ],
    ai: { configured: false, model: "gemini-2.5-flash" },
  });
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [toast, setToast] = useState(null);

  const [verifyTarget, setVerifyTarget] = useState(null);
  const [recoveryTarget, setRecoveryTarget] = useState(null);

  const showToast = (message, tone = "info") => {
    setToast({ message, tone });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    let active = true;
    fetchItemsState()
      .then((data) => {
        if (active) setSnapshot(data);
      })
      .catch((err) => {
        if (active) showToast(err.message || "Could not load initial items", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmitReport = async (formData) => {
    setIsSubmitting(true);
    try {
      const res = await submitItemReport(formData);
      if (res.snapshot) setSnapshot(res.snapshot);
      const count = res.newMatches?.length || 0;
      if (count > 0) {
        showToast(
          `Pipeline complete: ${count} high-confidence match(es) found! Click "Verify Ownership" to proceed.`,
          "success"
        );
      } else {
        showToast("Item logged and indexed. No >=75% match yet — waiting for counterpart.", "info");
      }
      return true;
    } catch (err) {
      showToast(err.message || "Submission failed", "error");
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetDemo = async () => {
    setIsResetting(true);
    try {
      const res = await resetDemoStore();
      if (res.snapshot) setSnapshot(res.snapshot);
      setVerifyTarget(null);
      setRecoveryTarget(null);
      showToast("Demo dataset reset to fresh campus seed.", "info");
    } catch (err) {
      showToast(err.message || "Failed to reset demo", "error");
    } finally {
      setIsResetting(false);
    }
  };

  const recoveredCount = snapshot.items.filter((i) => i.status === "RECOVERED").length;
  const actionableCount = snapshot.matches.filter(
    (m) => m.status === "PENDING_VERIFICATION" || m.status === "NEEDS_REVIEW"
  ).length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">Back2You</h1>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Campus Lost &amp; Found AI
                </span>
              </div>
              <p className="text-xs text-slate-500">
                4-Agent Multimodal Matching, Zero-Leak Verification &amp; Recovery Handoff
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                snapshot.ai?.configured
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
              title="Backend GEMINI_API_KEY status"
            >
              <Cpu className="w-3.5 h-3.5" />
              {snapshot.ai?.configured ? "Gemini 2.5 Flash Live" : "Deterministic Demo Fallback"}
            </div>

            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600 bg-slate-100 px-3 py-1.5 rounded-full">
              <span className="font-semibold text-slate-900">{actionableCount}</span> to verify
              <span className="text-slate-300">|</span>
              <span className="font-semibold text-emerald-700">{recoveredCount}</span> recovered
            </div>

            <button
              type="button"
              onClick={handleResetDemo}
              disabled={isResetting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-60 transition"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? "animate-spin" : ""}`} />
              Reset Demo
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-4">
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-medium flex items-center gap-2 border shadow-sm ${
              toast.tone === "success"
                ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                : toast.tone === "error"
                ? "bg-rose-50 text-rose-900 border-rose-200"
                : "bg-indigo-50 text-indigo-900 border-indigo-200"
            }`}
          >
            {toast.tone === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Main Content Grid */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex-1">
        {loading ? (
          <div className="py-20 text-center text-sm text-slate-500">
            Loading campus Lost &amp; Found store...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4">
              <ReportForm
                zones={snapshot.zones}
                onSubmitReport={handleSubmitReport}
                isSubmitting={isSubmitting}
              />
            </div>
            <div className="lg:col-span-8">
              <TelemetryMatchBoard
                items={snapshot.items}
                matches={snapshot.matches}
                telemetryLogs={snapshot.telemetryLogs}
                onOpenVerify={(match, lostItem, foundItem) =>
                  setVerifyTarget({ match, lostItem, foundItem })
                }
                onOpenRecoveryPass={(match, lostItem, foundItem) =>
                  setRecoveryTarget({ match, lostItem, foundItem })
                }
              />
            </div>
          </div>
        )}
      </main>

      {/* Ownership Verification Modal */}
      {verifyTarget && (
        <OwnershipModal
          match={verifyTarget.match}
          lostItem={verifyTarget.lostItem}
          foundItem={verifyTarget.foundItem}
          onClose={() => setVerifyTarget(null)}
          onSnapshotUpdate={(next) => setSnapshot(next)}
          onOpenRecoveryPass={(updatedMatch, lostItem, foundItem) => {
            setVerifyTarget(null);
            setRecoveryTarget({ match: updatedMatch, lostItem, foundItem });
          }}
        />
      )}

      {/* Recovery Pass & OTP Modal */}
      {recoveryTarget && (
        <RecoveryPassModal
          match={recoveryTarget.match}
          lostItem={recoveryTarget.lostItem}
          foundItem={recoveryTarget.foundItem}
          onClose={() => setRecoveryTarget(null)}
          onSnapshotUpdate={(next) => setSnapshot(next)}
        />
      )}
    </div>
  );
}
