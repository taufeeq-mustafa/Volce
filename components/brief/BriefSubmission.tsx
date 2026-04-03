import type { BriefDetail } from "@/lib/types";

const BUDGET_LABELS: Record<string, string> = {
  UNDER_5K: "Under $5K",
  BETWEEN_5K_15K: "$5K – $15K",
  BETWEEN_15K_50K: "$15K – $50K",
  ABOVE_50K: "$50K+",
};

const URGENCY_LABELS: Record<string, string> = {
  ASAP: "ASAP",
  WITHIN_1_MONTH: "Within 1 month",
  WITHIN_3_MONTHS: "Within 3 months",
  FLEXIBLE: "Flexible",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-gray-400">
        {label}
      </dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

interface Props {
  brief: BriefDetail;
}

export function BriefSubmission({ brief }: Props) {
  const submittedAt = new Date(brief.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-lg font-bold tracking-tight text-gray-900">
        {brief.title}
      </h2>

      {/* Description */}
      <div className="mb-5 max-h-60 overflow-y-auto rounded-lg bg-gray-50 p-3 text-sm leading-relaxed text-gray-700">
        {brief.description}
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm text-gray-900">
        <Field label="Contact">
          <p className="font-medium">{brief.contactName}</p>
          <p className="text-gray-500">{brief.contactEmail}</p>
        </Field>

        <Field label="Submitted">
          <p className="text-gray-600">{submittedAt}</p>
        </Field>

        <Field label="Budget">
          <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
            {BUDGET_LABELS[brief.budgetRange] ?? brief.budgetRange}
          </span>
        </Field>

        <Field label="Timeline">
          <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
            {URGENCY_LABELS[brief.urgency] ?? brief.urgency}
          </span>
        </Field>

        <Field label="Source">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              brief.source === "WEBHOOK"
                ? "bg-blue-100 text-blue-700"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            {brief.source}
          </span>
        </Field>

        <Field label="Assigned to">
          {brief.assignedTo ? (
            <p className="text-gray-700">{brief.assignedTo.name ?? brief.assignedTo.email}</p>
          ) : (
            <p className="text-gray-400 italic">Unassigned</p>
          )}
        </Field>
      </dl>
    </div>
  );
}
