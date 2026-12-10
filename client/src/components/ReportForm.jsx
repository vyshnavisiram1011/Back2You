import React, { useState, useRef } from "react";
import {
  Sparkles,
  Upload,
  MapPin,
  Clock,
  ShieldAlert,
  Loader2,
  X,
  Search,
  PackageCheck,
} from "lucide-react";
import { analyzeItemPreview } from "../api";

function toLocalDateTimeValue(minutesAgo = 0) {
  const d = new Date(Date.now() - minutesAgo * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function ReportForm({ zones = [], onSubmitReport, isSubmitting }) {
  const [type, setType] = useState("LOST");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState(zones[0] || "Main Library");
  const [timestamp, setTimestamp] = useState(() => toLocalDateTimeValue(30));
  const [hiddenNotes, setHiddenNotes] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
  const [aiPreviewTags, setAiPreviewTags] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  const handleLoadSampleLost = () => {
    setType("LOST");
    setTitle("Brown Leather Bifold Wallet (Fossil)");
    setDescription(
      "Lost my slim cognac brown leather Fossil wallet near the coffee counter in the Student Union. Corners are slightly worn."
    );
    setLocation("Student Union");
    setTimestamp(toLocalDateTimeValue(95));
    setHiddenNotes("");
    setAiPreviewTags(null);
    setError("");
  };

  const handleLoadSampleFound = () => {
    setType("FOUND");
    setTitle("State University Student ID Card");
    setDescription(
      "Found a blue and white campus student ID card with a lanyard hole on top near the Dining Commons patio."
    );
    setLocation("Dining Commons");
    setTimestamp(toLocalDateTimeValue(5));
    setHiddenNotes(
      "Cardholder first name Jordan R.; Engineering major gold sticker on back; Campus ID ends in 4829"
    );
    setAiPreviewTags(null);
    setError("");
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    const url = URL.createObjectURL(file);
    setImagePreviewUrl(url);
    setError("");
  };

  const clearImage = () => {
    setImageFile(null);
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImagePreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAiAutoFill = async () => {
    if (!imageFile && !title.trim() && !description.trim()) {
      setError("Upload a photo or enter a brief title/description first to run AI Auto-Fill.");
      return;
    }
    setIsAnalyzing(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("type", type);
      fd.append("title", title);
      fd.append("description", description);
      fd.append("location", location);
      fd.append("timestamp", timestamp ? new Date(timestamp).toISOString() : new Date().toISOString());
      if (hiddenNotes) fd.append("hiddenNotes", hiddenNotes);
      if (imageFile) fd.append("image", imageFile);

      const res = await analyzeItemPreview(fd);
      if (res.extracted) {
        if (!title.trim() && res.extracted.suggested_title) {
          setTitle(res.extracted.suggested_title);
        }
        if (!description.trim() && res.extracted.suggested_description) {
          setDescription(res.extracted.suggested_description);
        }
        if (
          type === "FOUND" &&
          !hiddenNotes.trim() &&
          Array.isArray(res.extracted.hidden_details) &&
          res.extracted.hidden_details.length > 0
        ) {
          setHiddenNotes(res.extracted.hidden_details.join("; "));
        }
        setAiPreviewTags(res.extracted);
      }
    } catch (err) {
      setError(err.message || "AI Auto-Fill failed");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() && !imageFile) {
      setError("Please enter an item title or upload a photo.");
      return;
    }
    setError("");
    const fd = new FormData();
    fd.append("type", type);
    fd.append("title", title.trim());
    fd.append("description", description.trim());
    fd.append("location", location);
    fd.append(
      "timestamp",
      timestamp ? new Date(timestamp).toISOString() : new Date().toISOString()
    );
    if (type === "FOUND" && hiddenNotes.trim()) {
      fd.append("hiddenNotes", hiddenNotes.trim());
    }
    if (imageFile) {
      fd.append("image", imageFile);
    }

    const ok = await onSubmitReport(fd);
    if (ok) {
      setTitle("");
      setDescription("");
      setHiddenNotes("");
      setAiPreviewTags(null);
      clearImage();
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-indigo-50/40">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Report Lost or Found Item</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Triggers the 4-stage Back2You multi-agent pipeline
            </p>
          </div>
        </div>

        {/* One-Click Demo Sample Buttons */}
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button
            type="button"
            onClick={handleLoadSampleLost}
            className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition flex items-center justify-center gap-1.5"
          >
            <Search className="w-3.5 h-3.5" />
            Load Sample Lost
          </button>
          <button
            type="button"
            onClick={handleLoadSampleFound}
            className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition flex items-center justify-center gap-1.5"
          >
            <PackageCheck className="w-3.5 h-3.5" />
            Load Sample Found
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        {/* Lost / Found Switch */}
        <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setType("LOST")}
            className={`py-2 text-xs font-semibold rounded-lg transition ${
              type === "LOST"
                ? "bg-white text-rose-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            I Lost Something
          </button>
          <button
            type="button"
            onClick={() => setType("FOUND")}
            className={`py-2 text-xs font-semibold rounded-lg transition ${
              type === "FOUND"
                ? "bg-white text-emerald-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            I Found Something
          </button>
        </div>

        {/* Optional Photo Upload + AI Auto-Fill */}
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer hover:text-indigo-600">
              <Upload className="w-4 h-4 text-indigo-500" />
              <span>{imageFile ? imageFile.name : "Attach item photo (optional)"}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <div className="flex items-center gap-1.5">
              {imagePreviewUrl && (
                <button
                  type="button"
                  onClick={clearImage}
                  className="p-1 text-slate-400 hover:text-rose-500"
                  title="Remove photo"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={handleAiAutoFill}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                {isAnalyzing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                AI Auto-Fill
              </button>
            </div>
          </div>

          {imagePreviewUrl && (
            <div className="mt-2.5 flex items-center gap-3">
              <img
                src={imagePreviewUrl}
                alt="Uploaded item preview"
                className="w-14 h-14 object-cover rounded-lg border border-slate-200"
              />
              <span className="text-[11px] text-slate-500">
                Multimodal Vision Agent will inspect this image for brand, color, and verification cues.
              </span>
            </div>
          )}

          {aiPreviewTags && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-medium">
                {aiPreviewTags.category}
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                {aiPreviewTags.color}
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                {aiPreviewTags.brand}
              </span>
            </div>
          )}
        </div>

        {/* Title */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Item Name</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              type === "LOST"
                ? "e.g., Space Gray MacBook Air or AirPods Pro"
                : "e.g., Blue Hydro Flask with stickers"
            }
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Zone & Timestamp */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="flex items-center gap-1 text-xs font-medium text-slate-700 mb-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              Campus Zone
            </label>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="flex items-center gap-1 text-xs font-medium text-slate-700 mb-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              Time {type === "LOST" ? "Lost" : "Found"}
            </label>
            <input
              type="datetime-local"
              value={timestamp}
              onChange={(e) => setTimestamp(e.target.value)}
              className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Public Description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Color, brand, where in the building, visible scratches or case..."
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          />
        </div>

        {/* Private Hidden Details (FOUND items only) */}
        {type === "FOUND" && (
          <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 mb-1">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
              Private Details for Gatekeeper Quiz (Kept Secret)
            </label>
            <textarea
              rows={2}
              value={hiddenNotes}
              onChange={(e) => setHiddenNotes(e.target.value)}
              placeholder="e.g., Lock screen photo, sticker inside lid, last 4 digits of card, name written inside..."
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-amber-200 bg-white focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
            />
          </div>
        )}

        {error && (
          <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm disabled:opacity-60 transition flex items-center justify-center gap-2"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Running Vision & Spatial-Temporal Agents...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Submit & Run Agent Pipeline
            </>
          )}
        </button>
      </form>
    </div>
  );
}
