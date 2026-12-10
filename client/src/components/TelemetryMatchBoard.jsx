import React, { useState } from "react";
import {
  Bot,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Ticket,
  AlertTriangle,
  Eye,
  Compass,
  Shield,
  PackageCheck,
} from "lucide-react";

const STATUS_BADGE = {
  REPORTED: "bg-slate-100 text-slate-700 border-slate-200",
  MATCHED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  VERIFIED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  RECOVERED: "bg-teal-600 text-white border-teal-600",
};

const MATCH_STATUS_BADGE = {
  PENDING_VERIFICATION: {
    label: "Ready to Verify",
    classes: "bg-amber-50 text-amber-800 border-amber-200",
  },
  NEEDS_REVIEW: {
    label: "Needs Review",
    classes: "bg-orange-50 text-orange-800 border-orange-200",
  },
  REJECTED: {
    label: "Claim Rejected",
    classes: "bg-rose-50 text-rose-700 border-rose-200",
  },
  VERIFIED: {
    label: "Verified · Pass Ready",
    classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  RECOVERED: {
    label: "Recovered",
    classes: "bg-teal-600 text-white border-teal-600",
  },
};

const AGENT_META = [
  { num: 1, name: "Vision & Metadata", icon: Eye, color: "text-sky-600 bg-sky-50 border-sky-200" },
  { num: 2, name: "Spatial-Temporal", icon: Compass, color: "text-indigo-600 bg-indigo-50 border-indigo-200" },
  { num: 3, name: "Ownership Gatekeeper", icon: Shield, color: "text-amber-600 bg-amber-50 border-amber-200" },
  { num: 4, name: "Recovery Coordinator", icon: PackageCheck, color: "text-emerald-600 bg-emerald-50 border-emerald-200" },
];

function formatRelativeTime(iso) {
  if (!iso) return "";
  const diffMins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const hrs = Math.floor(diffMins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString();
}

export default function TelemetryMatchBoard({
  items = [],
  matches = [],
  telemetryLogs = [],
  onOpenVerify,
  onOpenRecoveryPass,
}) {
  const [activeTab, setActiveTab] = useState("matches");
  const [filterType, setFilterType] = useState("ALL");

  const itemsById = new Map(items.map((item) => [item.id, item]));
  const matchesByItemId = new Map();
  for (const m of matches) {
    matchesByItemId.set(m.lostItemId, m);
    matchesByItemId.set(m.foundItemId, m);
  }

  const filteredItems = items.filter((item) =>
    filterType === "ALL" ? true : item.type === filterType
  );

  return (
    <div className="space-y-5">
      {/* Multi-Agent Telemetry Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-indigo-400" />
            <h2 className="text-sm font-semibold">Back2You Multi-Agent Telemetry</h2>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {AGENT_META.map((a) => {
              const Icon = a.icon;
              return (
                <span
                  key={a.num}
                  className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 border border-slate-700"
                >
                  <Icon className="w-3 h-3 text-indigo-300" />
                  <span>
                    {a.num}. {a.name}
                  </span>
                </span>
              );
            })}
          </div>
        </div>

        <div className="p-4 max-h-52 overflow-y-auto space-y-2 bg-slate-950/[0.02]">
          {telemetryLogs.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">
              Submit an item or verify a match to stream live agent telemetry.
            </p>
          ) : (
            telemetryLogs.slice(0, 10).map((log) => {
              const agent = AGENT_META.find((a) => a.num === log.agentNumber) || AGENT_META[0];
              return (
                <div
                  key={log.id}
                  className="flex items-start gap-2.5 text-xs bg-white border border-slate-100 rounded-xl px-3 py-2 shadow-sm"
                >
                  <span
                    className={`shrink-0 mt-0.5 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${agent.color}`}
                  >
                    Agent {log.agentNumber}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800">{log.stage}</span>
                      {log.status === "fallback" && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-medium">
                          Fallback
                        </span>
                      )}
                      {log.status === "warning" && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 font-medium">
                          Alert
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">{log.message}</p>
                  </div>
                  <span className="shrink-0 text-[10px] text-slate-400">
                    {formatRelativeTime(log.timestamp)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Match Board & Campus Inventory Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("matches")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
                activeTab === "matches"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              High-Confidence Matches ({matches.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("inventory")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                activeTab === "inventory"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              All Campus Items ({items.length})
            </button>
          </div>

          {activeTab === "inventory" && (
            <div className="flex items-center gap-1 text-xs">
              {["ALL", "LOST", "FOUND"].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilterType(f)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition ${
                    filterType === f
                      ? "bg-slate-900 text-white"
                      : "text-slate-500 hover:bg-slate-100"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-5">
          {activeTab === "matches" ? (
            matches.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-sm">
                No actionable matches (&ge;75%) yet. Try submitting one of the sample items!
              </div>
            ) : (
              <div className="space-y-4">
                {matches.map((match) => {
                  const lostItem = itemsById.get(match.lostItemId);
                  const foundItem = itemsById.get(match.foundItemId);
                  if (!lostItem || !foundItem) return null;

                  const badge =
                    MATCH_STATUS_BADGE[match.status] || MATCH_STATUS_BADGE.PENDING_VERIFICATION;
                  const isVerifiedOrRecovered =
                    match.status === "VERIFIED" || match.status === "RECOVERED";

                  return (
                    <div
                      key={match.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 hover:border-indigo-200 transition"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-600 text-white">
                            {match.score}% Match
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${badge.classes}`}
                          >
                            {match.status === "RECOVERED" && <CheckCircle2 className="w-3 h-3" />}
                            {match.status === "REJECTED" && <AlertTriangle className="w-3 h-3" />}
                            {badge.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {isVerifiedOrRecovered ? (
                            <button
                              type="button"
                              onClick={() => onOpenRecoveryPass(match, lostItem, foundItem)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition"
                            >
                              <Ticket className="w-3.5 h-3.5" />
                              {match.status === "RECOVERED"
                                ? "View Recovery Receipt"
                                : "Open Recovery Pass & OTP"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenVerify(match, lostItem, foundItem)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Verify Ownership
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Side-by-side Lost vs Found */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="bg-white rounded-xl p-3 border border-rose-100">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-rose-50 text-rose-700">
                              Lost Report
                            </span>
                            <span className="text-[11px] text-slate-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatRelativeTime(lostItem.timestamp)}
                            </span>
                          </div>
                          <h3 className="text-sm font-semibold text-slate-900">{lostItem.title}</h3>
                          <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                            {lostItem.description}
                          </p>
                          <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-500">
                            <MapPin className="w-3 h-3 text-rose-400" />
                            <span>{lostItem.location}</span>
                          </div>
                        </div>

                        <div className="bg-white rounded-xl p-3 border border-emerald-100">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                              Found Item
                            </span>
                            <span className="text-[11px] text-slate-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatRelativeTime(foundItem.timestamp)}
                            </span>
                          </div>
                          <div className="flex items-start gap-2.5">
                            {foundItem.imagePreview && (
                              <img
                                src={foundItem.imagePreview}
                                alt={foundItem.title}
                                className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <h3 className="text-sm font-semibold text-slate-900">
                                {foundItem.title}
                              </h3>
                              <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                                {foundItem.description}
                              </p>
                            </div>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-500 flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-emerald-500" />
                              {foundItem.location}
                            </span>
                            <span className="inline-flex items-center gap-1 text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 font-medium">
                              <Lock className="w-3 h-3" />
                              {foundItem.extracted?.hiddenDetailsCount || 0} hidden cue(s) sealed
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="mt-2.5 text-xs text-slate-600 bg-white/80 rounded-lg px-3 py-2 border border-slate-100">
                        <span className="font-semibold text-slate-800">AI Match Reasoning: </span>
                        {match.reason}
                      </p>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredItems.map((item) => {
                const linkedMatch = matchesByItemId.get(item.id);
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 p-3.5 bg-white hover:border-slate-300 transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            item.type === "LOST"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {item.type}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            STATUS_BADGE[item.status] || STATUS_BADGE.REPORTED
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>

                      <div className="flex items-start gap-2.5">
                        {item.imagePreview && (
                          <img
                            src={item.imagePreview}
                            alt={item.title}
                            className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        )}
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {item.location}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          {item.extracted?.category || "Item"}
                        </span>
                        {linkedMatch && (linkedMatch.status === "VERIFIED" || linkedMatch.status === "RECOVERED") && (
                          <button
                            type="button"
                            onClick={() => {
                              const lost = itemsById.get(linkedMatch.lostItemId);
                              const found = itemsById.get(linkedMatch.foundItemId);
                              onOpenRecoveryPass(linkedMatch, lost, found);
                            }}
                            className="text-emerald-700 font-semibold hover:underline"
                          >
                            Pass &rarr;
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
