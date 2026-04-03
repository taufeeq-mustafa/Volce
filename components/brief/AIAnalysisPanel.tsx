"use client";
// Client: useState for edit form, toast, retry; PATCH fetch calls

import { useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import type { Analysis, Role } from "@prisma/client";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const COMPLEXITY_RING: Record<number, string> = {
  1: "text-green-600 ring-green-400",
  2: "text-lime-600 ring-lime-400",
  3: "text-yellow-600 ring-yellow-400",
  4: "text-orange-500 ring-orange-400",
  5: "text-red-600 ring-red-400",
};

const CATEGORY_LABELS: Record<string, string> = {
  WEB_APP: "Web App",
  MOBILE: "Mobile",
  AI_ML: "AI / ML",
  AUTOMATION: "Automation",
  INTEGRATION: "Integration",
};

function ComplexityRing({ value }: { value: number }) {
  const colors = COMPLEXITY_RING[value] ?? "text-gray-500 ring-gray-300";
  return (
    <div
      className={`inline-flex h-14 w-14 items-center justify-center rounded-full ring-4 ${colors}`}
      aria-label={`Complexity ${value} out of 5`}
    >
      <span className={`text-xl font-bold ${colors.split(" ")[0]}`}>{value}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Override form
// ---------------------------------------------------------------------------

interface OverrideFormProps {
  analysis: Analysis;
  briefId: string;
  onSaved: (updated: Analysis) => void;
  onCancel: () => void;
}

function OverrideForm({ analysis, briefId, onSaved, onCancel }: OverrideFormProps) {
  const [effortMin, setEffortMin] = useState(String(analysis.effortMin));
  const [effortMax, setEffortMax] = useState(String(analysis.effortMax));
  const [complexity, setComplexity] = useState(String(analysis.complexity));
  const [techStack, setTechStack] = useState(analysis.techStack.join(", "));
  const [overrideReason, setOverrideReason] = useState(analysis.overrideReason ?? "");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setReasonError(null);
    setServerError(null);

    if (overrideReason.trim().length < 10) {
      setReasonError("Override reason must be at least 10 characters.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/briefs/${briefId}/override`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          effortMin: Number(effortMin),
          effortMax: Number(effortMax),
          complexity: Number(complexity),
          techStack: techStack.split(",").map((s) => s.trim()).filter(Boolean),
          overrideReason: overrideReason.trim(),
        }),
      });

      if (!res.ok) throw new Error("Server error");

      const json = await res.json() as { data: Analysis };
      onSaved(json.data);
    } catch {
      setServerError("Failed to save overrides. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="mt-4 space-y-3 border-t border-gray-100 pt-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600">
            Min hours
          </label>
          <input
            type="number"
            min={0}
            value={effortMin}
            onChange={(e) => setEffortMin(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-gray-400 focus:ring-2 focus:ring-black/10"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600">
            Max hours
          </label>
          <input
            type="number"
            min={0}
            value={effortMax}
            onChange={(e) => setEffortMax(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-gray-400 focus:ring-2 focus:ring-black/10"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-gray-600">
          Complexity (1–5)
        </label>
        <select
          value={complexity}
          onChange={(e) => setComplexity(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-gray-400"
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-gray-600">
          Tech stack (comma-separated)
        </label>
        <input
          type="text"
          value={techStack}
          onChange={(e) => setTechStack(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-gray-400 focus:ring-2 focus:ring-black/10"
          placeholder="React, Node.js, PostgreSQL"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-gray-600">
          Override reason <span className="text-red-500">*</span>
        </label>
        <textarea
          rows={2}
          value={overrideReason}
          onChange={(e) => { setOverrideReason(e.target.value); setReasonError(null); }}
          className={`w-full resize-none rounded-lg border px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-black/10 ${
            reasonError ? "border-red-400 bg-red-50" : "border-gray-300"
          }`}
          placeholder="Explain why the AI estimate is being adjusted…"
        />
        {reasonError && (
          <p role="alert" className="mt-0.5 text-xs text-red-600">{reasonError}</p>
        )}
      </div>

      {serverError && (
        <p role="alert" className="text-xs text-red-600">{serverError}</p>
      )}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-1.5 rounded-lg bg-black px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-gray-800 disabled:opacity-60"
        >
          {saving && <Loader2 className="h-3 w-3 animate-spin" />}
          Save
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 transition hover:bg-gray-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Main panel
// ---------------------------------------------------------------------------

interface Props {
  analysis: Analysis | null;
  briefId: string;
  userRole: Role;
  analysisError?: string;
}

export function AIAnalysisPanel({ analysis: initialAnalysis, briefId, userRole, analysisError }: Props) {
  const [analysis, setAnalysis] = useState<Analysis | null>(initialAnalysis);
  const [editOpen, setEditOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  const isAdmin = userRole === "ADMIN";

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleSaved = (updated: Analysis) => {
    setAnalysis(updated);
    setEditOpen(false);
    showToast("Estimates updated");
  };

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await fetch(`/api/briefs/${briefId}/reanalyze`, { method: "POST" });
      showToast("Re-analysis triggered. Refresh in a moment.");
    } catch {
      showToast("Failed to trigger re-analysis.");
    } finally {
      setRetrying(false);
    }
  };

  // ---- Pending / processing skeleton ----
  if (!analysis || analysis.status === "PENDING" || analysis.status === "PROCESSING") {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-sm font-semibold text-gray-700">AI Analysis</h3>
        <div className="flex items-center gap-3 text-sm text-gray-500">
          <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
          Analyzing brief…
        </div>
        <div className="mt-4 space-y-2">
          {[60, 80, 50].map((w, i) => (
            <div
              key={i}
              className="h-3 animate-pulse rounded-full bg-gray-100"
              style={{ width: `${w}%` }}
            />
          ))}
        </div>
      </div>
    );
  }

  // ---- Failed state ----
  if (analysis.status === "FAILED") {
    // Extract the raw AI output from the error message if present
    const rawAiOutput = analysisError?.startsWith("AI returned non-JSON content:")
      ? analysisError.replace("AI returned non-JSON content:", "").trim()
      : null;

    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 shadow-sm">
        <h3 className="mb-2 text-sm font-semibold text-red-700">Analysis Failed</h3>

        {rawAiOutput ? (
          <div className="mb-3">
            <p className="mb-1.5 text-xs font-medium text-red-600">
              The AI returned an unexpected response:
            </p>
            <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg bg-white/70 p-3 text-xs text-gray-700 ring-1 ring-red-200">
              {rawAiOutput}
            </pre>
          </div>
        ) : (
          <p className="mb-3 text-sm text-red-600">
            {analysisError ?? "The AI analysis could not be completed."}
          </p>
        )}

        {isAdmin && (
          <button
            onClick={handleRetry}
            disabled={retrying}
            className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            {retrying ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            Retry analysis
          </button>
        )}
      </div>
    );
  }

  // ---- Complete ----
  return (
    <div className="relative rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="absolute -top-10 left-1/2 -translate-x-1/2 rounded-lg bg-gray-900 px-3 py-1.5 text-xs text-white shadow"
        >
          {toast}
        </div>
      )}

      <div className="mb-4 flex items-start justify-between">
        <h3 className="text-sm font-semibold text-gray-700">AI Analysis</h3>
        {isAdmin && !editOpen && (
          <button
            onClick={() => setEditOpen(true)}
            className="text-xs font-medium text-gray-500 underline hover:text-gray-800"
          >
            Edit estimates
          </button>
        )}
      </div>

      {/* Override badge */}
      {analysis.overriddenAt && (
        <p className="mb-3 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-700">
          Manually overridden on{" "}
          {new Date(analysis.overriddenAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </p>
      )}

      {/* Complexity + Category */}
      <div className="mb-4 flex items-center gap-4">
        <ComplexityRing value={analysis.complexity} />
        <div>
          <p className="text-xs text-gray-400 mb-0.5">Complexity</p>
          {analysis.category && (
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              {CATEGORY_LABELS[analysis.category] ?? analysis.category}
            </span>
          )}
        </div>
      </div>

      {/* Effort */}
      <div className="mb-4">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
          Estimate
        </p>
        <p className="mt-0.5 text-lg font-bold text-gray-900">
          {analysis.effortMin}–{analysis.effortMax}{" "}
          <span className="text-sm font-normal text-gray-500">hours</span>
        </p>
      </div>

      {/* Tech stack */}
      {analysis.techStack.length > 0 && (
        <div className="mb-4">
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">
            Tech stack
          </p>
          <div className="flex flex-wrap gap-1.5">
            {analysis.techStack.map((t) => (
              <span
                key={t}
                className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Features */}
      {analysis.features.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">
            Key features
          </p>
          <ol className="list-decimal space-y-0.5 pl-4">
            {analysis.features.map((f, i) => (
              <li key={i} className="text-sm text-gray-700">
                {f}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Override form */}
      {isAdmin && editOpen && (
        <OverrideForm
          analysis={analysis}
          briefId={briefId}
          onSaved={handleSaved}
          onCancel={() => setEditOpen(false)}
        />
      )}
    </div>
  );
}
