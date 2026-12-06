"use client";

import React, { useEffect, useState } from "react";
import {
  Send,
  CheckCircle2,
  AlertCircle,
  Eye,
} from "lucide-react";
import { api } from "@/lib/api";
import { District } from "@/types";

export default function AlertComposerPage() {
  const [districts, setDistricts] = useState<District[]>([]);

  // Form State
  const [title, setTitle] = useState("");
  const [type, setType] = useState("flood");
  const [severity, setSeverity] = useState("high");
  const [issuer, setIssuer] = useState("District Disaster Operations Command");
  const [description, setDescription] = useState("");
  const [selectedDistrictId, setSelectedDistrictId] = useState<number>(2);
  const [validFrom, setValidFrom] = useState(new Date().toISOString().slice(0, 16));
  const [validTo, setValidTo] = useState(
    new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 16)
  );
  const [isOfficial, setIsOfficial] = useState(false); // Default to simulated exercise alert

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const dists = await api.getDistricts();
        setDistricts(dists);

        // Default: Select first district (officer would normally have this from JWT claims)
        if (dists.length > 0) {
          setSelectedDistrictId(dists[0].id);
        }
      } catch (err: any) {
        console.error("Failed to load initial data", err);
      }
    }
    loadData();
  }, []);

  const handleSubmitAlert = async (asDraft: boolean) => {
    if (!title.trim() || !description.trim()) {
      setError("Please provide an alert title and emergency advisory instructions.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      await api.createAlert({
        title,
        type,
        severity,
        issuer,
        description,
        valid_from: new Date(validFrom).toISOString(),
        valid_to: new Date(validTo).toISOString(),
        district_ids: [selectedDistrictId],
        is_official: isOfficial,
        as_draft: asDraft,
      });

      setSuccessMessage(
        asDraft
          ? "Alert drafted successfully. Saved to draft bulletins."
          : "Disaster Alert issued & broadcasted live to citizen portal!"
      );

      // Reset
      setTitle("");
      setDescription("");
    } catch (err: any) {
      setError(err.message || "Failed to create alert.");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedDistObj = districts.find((d) => d.id === selectedDistrictId);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-[#12151a] border border-[#2a3039] rounded-lg p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Send className="w-5 h-5 text-orange-500 shrink-0" />
            <span>Emergency Alert Composer</span>
          </h2>
          <p className="text-xs text-[#8590a0] mt-0.5">
            Authoritative bulletin creation with geographic targeting and live broadcast preview
          </p>
        </div>

        {/* Official vs Exercise Simulation Tag */}
        <div className="h-9 flex items-center gap-2.5 bg-[#0b0d11] px-3 rounded-lg border border-[#2a3039] text-xs shrink-0">
          <input
            type="checkbox"
            id="official-check"
            checked={isOfficial}
            onChange={(e) => setIsOfficial(e.target.checked)}
            className="rounded border-[#2a3039] text-red-600 focus:ring-red-500"
          />
          <label htmlFor="official-check" className="cursor-pointer text-slate-200 font-semibold inline-flex items-center gap-2 whitespace-nowrap">
            <span className={`inline-block w-2 h-2 rounded-full ${isOfficial ? "bg-red-500" : "bg-amber-400"}`} />
            <span>{isOfficial ? "Official Govt Warning" : "Simulated Platform Exercise"}</span>
          </label>
        </div>
      </div>

      {error && (
        <div className="bg-red-950/60 border border-red-800 p-3 rounded-lg text-xs text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="bg-emerald-950 border border-emerald-800 p-3 rounded-lg text-xs text-emerald-300 flex items-center gap-2 font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Form Inputs (2 Cols) */}
        <div className="lg:col-span-2 bg-[#12151a] border border-[#2a3039] rounded-lg p-5 shadow-sm space-y-4">
          {/* Title */}
          <div className="space-y-1.5">
            <label htmlFor="alert-title" className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
              Alert Title *
            </label>
            <input
              id="alert-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Flash Flood Warning: Rapid Inundation in Low-Lying Wards"
              className="w-full h-9 bg-[#0b0d11] border border-[#2a3039] rounded-lg px-3 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-orange-500 font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Hazard Type */}
            <div className="space-y-1.5">
              <label htmlFor="alert-hazard" className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
                Hazard Category *
              </label>
              <select
                id="alert-hazard"
                aria-label="Hazard Category"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full h-9 bg-[#0b0d11] border border-[#2a3039] rounded-lg px-2.5 text-xs text-white"
              >
                <option value="flood">Flood / Inundation</option>
                <option value="cyclone">Cyclone / Gale Wind</option>
                <option value="fire">Wildfire / Structural Fire</option>
                <option value="earthquake">Earthquake Tremor</option>
                <option value="landslide">Landslide / Rockfall</option>
              </select>
            </div>

            {/* Severity Level */}
            <div className="space-y-1.5">
              <label htmlFor="alert-severity" className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
                Severity Level *
              </label>
              <select
                id="alert-severity"
                aria-label="Severity Level"
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="w-full h-9 bg-[#0b0d11] border border-[#2a3039] rounded-lg px-2.5 text-xs text-white font-bold"
              >
                <option value="critical">CRITICAL (Red Alert - Immediate Danger)</option>
                <option value="high">HIGH (Orange Alert - Severe Threat)</option>
                <option value="medium">MEDIUM (Yellow Alert - Be Aware)</option>
                <option value="low">LOW (Green / Advisory)</option>
              </select>
            </div>
          </div>

          {/* Issuer Agency */}
          <div className="space-y-1.5">
            <label htmlFor="alert-issuer" className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
              Issuing Agency / Control Room *
            </label>
            <input
              id="alert-issuer"
              type="text"
              required
              value={issuer}
              onChange={(e) => setIssuer(e.target.value)}
              className="w-full h-9 bg-[#0b0d11] border border-[#2a3039] rounded-lg px-3 text-xs text-white font-medium"
            />
          </div>

          {/* Geographic Targeting (District) */}
          <div className="space-y-1.5">
            <label htmlFor="alert-district" className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
              Targeted District Jurisdiction *
            </label>
            <select
              id="alert-district"
              aria-label="Targeted District Jurisdiction"
              value={selectedDistrictId}
              onChange={(e) => setSelectedDistrictId(parseInt(e.target.value))}
              className="w-full h-9 bg-[#0b0d11] border border-[#2a3039] rounded-lg px-2.5 text-xs text-white font-bold"
            >
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} (District ID #{d.id})
                </option>
              ))}
            </select>
            <span className="text-[11px] text-[#8590a0] block">
              Backend strictly enforces officer assignment (Attempting to alert outside jurisdiction returns HTTP 403).
            </span>
          </div>

          {/* Validity Times */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="alert-valid-from" className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
                Valid From *
              </label>
              <input
                id="alert-valid-from"
                type="datetime-local"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                className="w-full h-9 bg-[#0b0d11] border border-[#2a3039] rounded-lg px-2.5 text-xs text-white"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="alert-valid-to" className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
                Valid Until *
              </label>
              <input
                id="alert-valid-to"
                type="datetime-local"
                value={validTo}
                onChange={(e) => setValidTo(e.target.value)}
                className="w-full h-9 bg-[#0b0d11] border border-[#2a3039] rounded-lg px-2.5 text-xs text-white"
              />
            </div>
          </div>

          {/* Description & Advisory Instructions */}
          <div className="space-y-1.5">
            <label htmlFor="alert-description" className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
              Advisory Instructions &amp; Safety Protocol *
            </label>
            <textarea
              id="alert-description"
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Evacuate ground floor basements. Move to designated high school shelters. Do not enter moving floodwaters."
              className="w-full bg-[#0b0d11] border border-[#2a3039] rounded-lg p-3 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-orange-500 leading-relaxed"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmitAlert(false)}
              className="flex-1 h-10 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold px-4 rounded-lg text-xs transition shadow-sm inline-flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span>{submitting ? "Publishing..." : "Publish Bulletin Immediately"}</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmitAlert(true)}
              className="h-10 bg-[#1a1e25] hover:bg-slate-700 border border-[#2a3039] text-slate-200 font-semibold px-4 rounded-lg text-xs transition whitespace-nowrap"
            >
              Save as Draft
            </button>
          </div>
        </div>

        {/* Live Citizen Preview Card (1 Col Sticky Aligned) */}
        <div className="space-y-3 lg:sticky lg:top-24">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Eye className="w-4 h-4 text-indigo-400 shrink-0" />
            <span>Citizen Preview</span>
          </h3>

          <div className="bg-[#12151a] border border-[#2a3039] rounded-lg p-5 shadow-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-black px-2 py-0.5 rounded uppercase border ${
                severity === "critical"
                  ? "bg-red-700 text-white border-red-800"
                  : severity === "high"
                  ? "bg-orange-700 text-white border-orange-800"
                  : "bg-yellow-500 text-slate-950 border-yellow-600 font-bold"
              }`}>
                {severity} ALERT
              </span>
              <span className="text-[10px] text-slate-400">
                {isOfficial ? "Govt Warning" : "Platform Exercise"}
              </span>
            </div>

            <h4 className="font-bold text-sm text-white">
              {title || "Untitled Warning Bulletin"}
            </h4>

            <p className="text-xs text-slate-300 leading-relaxed line-clamp-4">
              {description || "No advisory instructions entered yet. The instructions you compose will appear here on citizen mobile screens."}
            </p>

            <div className="bg-slate-950 p-2.5 rounded border border-slate-800 text-[11px] text-slate-400 space-y-1">
              <p>
                <strong>Issuer:</strong> {issuer}
              </p>
              <p>
                <strong>Target District:</strong> {selectedDistObj?.name || `District #${selectedDistrictId}`}
              </p>
              <p>
                <strong>Valid:</strong> {new Date(validFrom).toLocaleTimeString()} - {new Date(validTo).toLocaleTimeString()}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
