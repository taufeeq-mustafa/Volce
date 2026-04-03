"use client";
// Client: react-hook-form, useState for submit status, fetch POST

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { intakeFormSchema, type IntakeFormInput } from "@/lib/validations/brief";

type FormStatus =
  | { type: "idle" }
  | { type: "loading" }
  | { type: "success"; email: string }
  | { type: "error"; message: string };

const BUDGET_OPTIONS = [
  { value: "UNDER_5K", label: "Under $5K" },
  { value: "BETWEEN_5K_15K", label: "$5K – $15K" },
  { value: "BETWEEN_15K_50K", label: "$15K – $50K" },
  { value: "ABOVE_50K", label: "$50K+" },
] as const;

const URGENCY_OPTIONS = [
  { value: "ASAP", label: "ASAP" },
  { value: "WITHIN_1_MONTH", label: "Within 1 month" },
  { value: "WITHIN_3_MONTHS", label: "Within 3 months" },
  { value: "FLEXIBLE", label: "Flexible" },
] as const;

export function IntakeForm() {
  const [status, setStatus] = useState<FormStatus>({ type: "idle" });

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<IntakeFormInput>({
    resolver: zodResolver(intakeFormSchema),
  });

  const descriptionValue = watch("description") ?? "";

  const onSubmit = async (data: IntakeFormInput) => {
    setStatus({ type: "loading" });

    try {
      const res = await fetch("/api/briefs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (res.status === 429) {
        setStatus({
          type: "error",
          message: "Too many submissions. Please wait a minute and try again.",
        });
        return;
      }

      if (res.status === 422) {
        const json = await res.json();
        const fieldErrors = json.details?.fieldErrors as
          | Record<string, string[]>
          | undefined;
        if (fieldErrors) {
          (Object.keys(fieldErrors) as (keyof IntakeFormInput)[]).forEach(
            (field) => {
              const messages = fieldErrors[field];
              if (messages?.[0]) {
                setError(field, { message: messages[0] });
              }
            }
          );
        }
        setStatus({ type: "idle" });
        return;
      }

      if (!res.ok) {
        setStatus({
          type: "error",
          message: "Something went wrong. Please try again.",
        });
        return;
      }

      setStatus({ type: "success", email: data.contactEmail });
    } catch {
      setStatus({
        type: "error",
        message: "Something went wrong. Please try again.",
      });
    }
  };

  if (status.type === "success") {
    return (
      <div
        role="alert"
        className="rounded-xl border border-green-200 bg-green-50 p-8 text-center"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
          <svg
            className="h-6 w-6 text-green-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 13l4 4L19 7"
            />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-gray-900">
          Brief submitted!
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          Your brief has been submitted. We&apos;ll be in touch at{" "}
          <span className="font-medium text-gray-900">{status.email}</span>.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
    >
      {status.type === "error" && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {status.message}
        </div>
      )}

      {/* Project Title */}
      <div className="space-y-1.5">
        <label
          htmlFor="title"
          className="block text-sm font-medium text-gray-700"
        >
          Project Title <span aria-hidden="true" className="text-red-500">*</span>
        </label>
        <input
          id="title"
          type="text"
          autoComplete="off"
          aria-required="true"
          aria-describedby={errors.title ? "title-error" : undefined}
          aria-invalid={!!errors.title}
          className={`block w-full rounded-lg border px-3 py-2 text-sm text-gray-900 placeholder-gray-400 shadow-sm outline-none transition focus:ring-2 focus:ring-black/10 ${
            errors.title
              ? "border-red-400 bg-red-50 focus:border-red-400"
              : "border-gray-300 bg-white focus:border-gray-400"
          }`}
          placeholder="e.g. Customer portal for SaaS product"
          {...register("title")}
        />
        {errors.title && (
          <p id="title-error" role="alert" className="text-xs text-red-600">
            {errors.title.message}
          </p>
        )}
      </div>

      {/* Project Description */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <label
            htmlFor="description"
            className="block text-sm font-medium text-gray-700"
          >
            Project Description <span aria-hidden="true" className="text-red-500">*</span>
          </label>
          <span
            aria-live="polite"
            aria-atomic="true"
            className={`text-xs tabular-nums ${
              descriptionValue.length > 5000
                ? "text-red-600"
                : "text-gray-400"
            }`}
          >
            {descriptionValue.length} / 5000
          </span>
        </div>
        <textarea
          id="description"
          rows={6}
          aria-required="true"
          aria-describedby={errors.description ? "description-error" : undefined}
          aria-invalid={!!errors.description}
          style={{ minHeight: "160px" }}
          className={`block w-full resize-y rounded-lg border px-3 py-2 text-sm text-gray-900 placeholder-gray-400 shadow-sm outline-none transition focus:ring-2 focus:ring-black/10 ${
            errors.description
              ? "border-red-400 bg-red-50 focus:border-red-400"
              : "border-gray-300 bg-white focus:border-gray-400"
          }`}
          placeholder="Describe your project in detail — goals, target users, key features…"
          {...register("description")}
        />
        {errors.description && (
          <p id="description-error" role="alert" className="text-xs text-red-600">
            {errors.description.message}
          </p>
        )}
      </div>

      {/* Budget + Urgency side by side */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Budget Range */}
        <div className="space-y-1.5">
          <label
            htmlFor="budgetRange"
            className="block text-sm font-medium text-gray-700"
          >
            Budget Range <span aria-hidden="true" className="text-red-500">*</span>
          </label>
          <select
            id="budgetRange"
            aria-required="true"
            aria-describedby={errors.budgetRange ? "budgetRange-error" : undefined}
            aria-invalid={!!errors.budgetRange}
            className={`block w-full rounded-lg border px-3 py-2 text-sm text-gray-900 shadow-sm outline-none transition focus:ring-2 focus:ring-black/10 ${
              errors.budgetRange
                ? "border-red-400 bg-red-50 focus:border-red-400"
                : "border-gray-300 bg-white focus:border-gray-400"
            }`}
            defaultValue=""
            {...register("budgetRange")}
          >
            <option value="" disabled>
              Select range…
            </option>
            {BUDGET_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {errors.budgetRange && (
            <p id="budgetRange-error" role="alert" className="text-xs text-red-600">
              {errors.budgetRange.message}
            </p>
          )}
        </div>

        {/* Timeline Urgency */}
        <div className="space-y-1.5">
          <label
            htmlFor="urgency"
            className="block text-sm font-medium text-gray-700"
          >
            Timeline <span aria-hidden="true" className="text-red-500">*</span>
          </label>
          <select
            id="urgency"
            aria-required="true"
            aria-describedby={errors.urgency ? "urgency-error" : undefined}
            aria-invalid={!!errors.urgency}
            className={`block w-full rounded-lg border px-3 py-2 text-sm text-gray-900 shadow-sm outline-none transition focus:ring-2 focus:ring-black/10 ${
              errors.urgency
                ? "border-red-400 bg-red-50 focus:border-red-400"
                : "border-gray-300 bg-white focus:border-gray-400"
            }`}
            defaultValue=""
            {...register("urgency")}
          >
            <option value="" disabled>
              Select timeline…
            </option>
            {URGENCY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {errors.urgency && (
            <p id="urgency-error" role="alert" className="text-xs text-red-600">
              {errors.urgency.message}
            </p>
          )}
        </div>
      </div>

      {/* Contact Name */}
      <div className="space-y-1.5">
        <label
          htmlFor="contactName"
          className="block text-sm font-medium text-gray-700"
        >
          Your Name <span aria-hidden="true" className="text-red-500">*</span>
        </label>
        <input
          id="contactName"
          type="text"
          autoComplete="name"
          aria-required="true"
          aria-describedby={errors.contactName ? "contactName-error" : undefined}
          aria-invalid={!!errors.contactName}
          className={`block w-full rounded-lg border px-3 py-2 text-sm text-gray-900 placeholder-gray-400 shadow-sm outline-none transition focus:ring-2 focus:ring-black/10 ${
            errors.contactName
              ? "border-red-400 bg-red-50 focus:border-red-400"
              : "border-gray-300 bg-white focus:border-gray-400"
          }`}
          placeholder="Jane Smith"
          {...register("contactName")}
        />
        {errors.contactName && (
          <p id="contactName-error" role="alert" className="text-xs text-red-600">
            {errors.contactName.message}
          </p>
        )}
      </div>

      {/* Contact Email */}
      <div className="space-y-1.5">
        <label
          htmlFor="contactEmail"
          className="block text-sm font-medium text-gray-700"
        >
          Your Email <span aria-hidden="true" className="text-red-500">*</span>
        </label>
        <input
          id="contactEmail"
          type="email"
          autoComplete="email"
          aria-required="true"
          aria-describedby={errors.contactEmail ? "contactEmail-error" : undefined}
          aria-invalid={!!errors.contactEmail}
          className={`block w-full rounded-lg border px-3 py-2 text-sm text-gray-900 placeholder-gray-400 shadow-sm outline-none transition focus:ring-2 focus:ring-black/10 ${
            errors.contactEmail
              ? "border-red-400 bg-red-50 focus:border-red-400"
              : "border-gray-300 bg-white focus:border-gray-400"
          }`}
          placeholder="jane@company.com"
          {...register("contactEmail")}
        />
        {errors.contactEmail && (
          <p id="contactEmail-error" role="alert" className="text-xs text-red-600">
            {errors.contactEmail.message}
          </p>
        )}
      </div>

      {/* Submit */}
      <button
        type="submit"
        disabled={status.type === "loading"}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-black px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:cursor-not-allowed disabled:opacity-60"
      >
        {status.type === "loading" ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Submitting…
          </>
        ) : (
          "Submit Brief"
        )}
      </button>
    </form>
  );
}
