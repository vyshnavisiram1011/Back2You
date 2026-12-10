import React, { useState } from "react";
import {
  X,
  Ticket,
  MapPin,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  PackageCheck,
} from "lucide-react";
import { confirmItemRecovery } from "../api";

const PIPELINE_STEPS = ["Reported", "Matched", "Verified", "Recovered"];

export default function RecoveryPassModal({
  match,
  lostItem,
  foundItem,
  onClose,
  onSnapshotUpdate,
}) {
  const [currentMatch, setCurrentMatch] = useState(match);
  const [otpInput, setOtpInput] = useState(match?.recoveryPass?.otp || "");
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  const pass = currentMatch?.recoveryPass;
  const isRecovered = currentMatch?.status === "RECOVERED";
  const activeStepIndex = isRecovered ? 3 : 2;

  const handleCopyOtp = async () => {
    if (!pass?.otp) return;
    try {
      await navigator.clipboard.writeText(pass.otp);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in non-HTTPS contexts; ignore silently
    }
  };

  const handleConfirmRecovery = async () => {
    if (!foundItem?.id) return;
    setConfirming(true);
    setError("");
    try {
      const res = await confirmItemRecovery(foundItem.id, otpInput);
      if (res.match) setCurrentMatch(res.match);
      if (res.snapshot) onSnapshotUpdate(res.snapshot);
    } catch (err) {
      setError(err.message || "Failed to confirm pickup");
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-700 to-teal-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Ticket className="w-5 h-5 text-emerald-200" />
            <div>
              <h3 className="text-sm font-semibold">Back2You Recovery Pass</h3>
              <p className="text-[11px] text-emerald-100">
                Stage 4 · Recovery Coordinator Handoff Ticket
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-emerald-100 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* 4-Step Status Pipeline */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              Recovery Status Tracker
            </div>
            <div className="grid grid-cols-4 gap-2">
              {PIPELINE_STEPS.map((label, idx) => {
                const done = idx <= activeStepIndex;
                return (
                  <div key={label} className="flex flex-col items-center text-center">
                    <div
                      className={`w-full h-1.5 rounded-full mb-1.5 ${
                        done ? "bg-emerald-500" : "bg-slate-200"
                      }`}
                    />
                    <span
                      className={`text-xs font-semibold ${
                        done ? "text-emerald-700" : "text-slate-400"
                      }`}
                    >
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Item & Pickup Desk */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <div>
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Verified Item
              </div>
              <div className="text-sm font-bold text-slate-900">
                {foundItem?.title || lostItem?.title}
              </div>
            </div>

            <div className="flex items-start gap-2 text-xs text-slate-700 bg-white rounded-lg p-2.5 border border-slate-200">
              <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-slate-900">Assigned Pickup Desk</div>
                <div>{pass?.pickupDesk || "Main Library Security Desk"}</div>
              </div>
            </div>
          </div>

          {/* 6-Digit OTP Card */}
          <div className="rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/70 p-4 text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              6-Digit Campus Pickup OTP
            </div>
            <div className="mt-1.5 flex items-center justify-center gap-3">
              <span className="text-3xl font-extrabold tracking-[0.25em] text-slate-900 font-mono">
                {pass?.otp || "------"}
              </span>
              <button
                type="button"
                onClick={handleCopyOtp}
                className="p-2 rounded-lg bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100 transition"
                title="Copy OTP"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-emerald-800 mt-2">{pass?.instructions}</p>
          </div>

          {/* Handoff Confirmation */}
          {isRecovered ? (
            <div className="rounded-xl bg-teal-50 border border-teal-200 p-3.5 flex items-center gap-2.5 text-teal-900 text-xs">
              <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0" />
              <div>
                <div className="font-bold">Item Recovered & Case Closed</div>
                <div className="text-teal-700">
                  Physical handoff confirmed at {pass?.pickupDesk}.
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="Enter 6-digit OTP to confirm handoff"
                  className="flex-1 px-3 py-2 text-sm font-mono rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={handleConfirmRecovery}
                  disabled={confirming}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm disabled:opacity-60 transition shrink-0"
                >
                  {confirming ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <PackageCheck className="w-4 h-4" />
                  )}
                  Confirm Handoff
                </button>
              </div>
              {error && <p className="text-xs text-rose-600">{error}</p>}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
