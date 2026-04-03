"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { X, Loader2, Plus } from "lucide-react";

const BUDGET_OPTIONS = [
  { value: "UNDER_5K", label: "Under $5K" },
  { value: "BETWEEN_5K_15K", label: "$5K – $15K" },
  { value: "BETWEEN_15K_50K", label: "$15K – $50K" },
  { value: "ABOVE_50K", label: "$50K+" },
];

const URGENCY_OPTIONS = [
  { value: "ASAP", label: "ASAP" },
  { value: "WITHIN_1_MONTH", label: "Within 1 month" },
  { value: "WITHIN_3_MONTHS", label: "Within 3 months" },
  { value: "FLEXIBLE", label: "Flexible" },
];

interface FieldError {
  title?: string[];
  description?: string[];
  budgetRange?: string[];
  urgency?: string[];
  contactName?: string[];
  contactEmail?: string[];
}

export function NewBriefModal() {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldError>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    budgetRange: "",
    urgency: "",
    contactName: "",
    contactEmail: "",
  });

  useEffect(() => {
    if (open) dialogRef.current?.showModal();
    else dialogRef.current?.close();
  }, [open]);

  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setForm((f) => ({ ...f, [key]: e.target.value }));
      setFieldErrors((fe) => ({ ...fe, [key]: undefined }));
    },
  });

  const reset = () => {
    setForm({ title: "", description: "", budgetRange: "", urgency: "", contactName: "", contactEmail: "" });
    setFieldErrors({});
    setServerError(null);
  };

  const close = () => { reset(); setOpen(false); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setServerError(null);
    setFieldErrors({});

    try {
      const res = await fetch("/api/briefs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const json = await res.json() as { data?: { id: string }; error?: string; details?: { fieldErrors: FieldError } };

      if (res.status === 422 && json.details?.fieldErrors) {
        setFieldErrors(json.details.fieldErrors);
        return;
      }

      if (!res.ok) {
        setServerError(json.error ?? "Something went wrong.");
        return;
      }

      close();
      router.refresh();
    } catch {
      setServerError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (err?: string[]) =>
    `w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-black/10 ${
      err?.length ? "border-red-400 bg-red-50" : "border-gray-300 focus:border-gray-400"
    }`;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-lg bg-black px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-gray-800"
      >
        <Plus className="h-4 w-4" />
        New Brief
      </button>

      <dialog
        ref={dialogRef}
        onClose={close}
        className="w-full max-w-lg rounded-2xl border border-gray-200 p-0 shadow-xl backdrop:bg-black/40"
      >
        <form onSubmit={handleSubmit} noValidate>
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
            <h2 className="text-base font-semibold text-gray-900">New Project Brief</h2>
            <button type="button" onClick={close} className="rounded-md p-1 text-gray-400 hover:text-gray-600">
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          <div className="space-y-4 px-6 py-5">
            {serverError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
                {serverError}
              </p>
            )}

            {/* Title */}
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Project title</label>
              <input type="text" placeholder="e.g. Customer Portal Redesign" className={inputClass(fieldErrors.title)} {...field("title")} />
              {fieldErrors.title && <p className="mt-0.5 text-xs text-red-600">{fieldErrors.title[0]}</p>}
            </div>

            {/* Description */}
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Description</label>
              <textarea
                rows={4}
                placeholder="Describe the project scope, goals, and requirements…"
                className={`${inputClass(fieldErrors.description)} resize-none`}
                {...field("description")}
              />
              {fieldErrors.description && <p className="mt-0.5 text-xs text-red-600">{fieldErrors.description[0]}</p>}
            </div>

            {/* Budget + Urgency */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Budget range</label>
                <select className={inputClass(fieldErrors.budgetRange)} {...field("budgetRange")}>
                  <option value="">Select…</option>
                  {BUDGET_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                {fieldErrors.budgetRange && <p className="mt-0.5 text-xs text-red-600">{fieldErrors.budgetRange[0]}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Timeline</label>
                <select className={inputClass(fieldErrors.urgency)} {...field("urgency")}>
                  <option value="">Select…</option>
                  {URGENCY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                {fieldErrors.urgency && <p className="mt-0.5 text-xs text-red-600">{fieldErrors.urgency[0]}</p>}
              </div>
            </div>

            {/* Contact */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Contact name</label>
                <input type="text" placeholder="Jane Smith" className={inputClass(fieldErrors.contactName)} {...field("contactName")} />
                {fieldErrors.contactName && <p className="mt-0.5 text-xs text-red-600">{fieldErrors.contactName[0]}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Contact email</label>
                <input type="email" placeholder="jane@company.com" className={inputClass(fieldErrors.contactEmail)} {...field("contactEmail")} />
                {fieldErrors.contactEmail && <p className="mt-0.5 text-xs text-red-600">{fieldErrors.contactEmail[0]}</p>}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-2 border-t border-gray-100 px-6 py-4">
            <button type="button" onClick={close} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create Brief
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
