"use client";
// Client: Draggable from dnd, useRouter for navigation on click

import { useRouter } from "next/navigation";
import { Draggable } from "@hello-pangea/dnd";
import { Loader2, CheckCircle2, XCircle, GripVertical } from "lucide-react";
import type { BriefWithAnalysis } from "@/components/kanban/KanbanBoard";

const BUDGET_LABELS: Record<string, string> = {
  UNDER_5K: "< $5K",
  BETWEEN_5K_15K: "$5K–$15K",
  BETWEEN_15K_50K: "$15K–$50K",
  ABOVE_50K: "$50K+",
};

const CATEGORY_LABELS: Record<string, string> = {
  WEB_APP: "Web App",
  MOBILE: "Mobile",
  AI_ML: "AI/ML",
  AUTOMATION: "Automation",
  INTEGRATION: "Integration",
};

const COMPLEXITY_COLORS: Record<number, string> = {
  1: "bg-green-100 text-green-700",
  2: "bg-lime-100 text-lime-700",
  3: "bg-yellow-100 text-yellow-700",
  4: "bg-orange-100 text-orange-700",
  5: "bg-red-100 text-red-700",
};

function AnalysisIndicator({ status }: { status: string | undefined }) {
  if (!status || status === "PENDING")
    return (
      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-gray-100 text-gray-400" title="Pending analysis">
        <span className="h-1.5 w-1.5 rounded-full bg-gray-400" />
      </span>
    );
  if (status === "PROCESSING")
    return <Loader2 className="h-4 w-4 animate-spin text-blue-500" aria-label="Analysing…" />;
  if (status === "COMPLETE")
    return <CheckCircle2 className="h-4 w-4 text-green-500" aria-label="Analysis complete" />;
  return <XCircle className="h-4 w-4 text-red-400" aria-label="Analysis failed" />;
}

interface Props {
  brief: BriefWithAnalysis;
  index: number;
  isDragDisabled: boolean;
}

export function KanbanCard({ brief, index, isDragDisabled }: Props) {
  const router = useRouter();
  const complexity = brief.analysis?.complexity;

  return (
    <Draggable
      draggableId={brief.id}
      index={index}
      isDragDisabled={isDragDisabled}
    >
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          className={`group rounded-lg border bg-white p-3 shadow-sm transition-shadow ${
            snapshot.isDragging
              ? "rotate-1 shadow-lg ring-2 ring-black/10"
              : "hover:shadow-md"
          } ${isDragDisabled ? "cursor-default" : "cursor-grab active:cursor-grabbing"}`}
        >
          {/* Drag handle + analysis indicator */}
          <div className="mb-2 flex items-start justify-between gap-2">
            <div
              {...provided.dragHandleProps}
              className={`mt-0.5 shrink-0 text-gray-300 ${
                isDragDisabled ? "opacity-0" : "group-hover:text-gray-500"
              }`}
              aria-label="Drag handle"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </div>

            <button
              onClick={() => router.push(`/dashboard/briefs/${brief.id}`)}
              className="flex-1 text-left text-sm font-medium leading-snug text-gray-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/30"
            >
              {brief.title}
            </button>

            <AnalysisIndicator status={brief.analysis?.status} />
          </div>

          {/* Contact */}
          <p className="mb-2 truncate text-xs text-gray-500">
            {brief.contactName}
          </p>

          {/* Badges */}
          <div className="flex flex-wrap gap-1">
            <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
              {BUDGET_LABELS[brief.budgetRange] ?? brief.budgetRange}
            </span>

            {brief.analysis?.category && (
              <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-xs text-indigo-700">
                {CATEGORY_LABELS[brief.analysis.category] ?? brief.analysis.category}
              </span>
            )}

            {complexity != null && (
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                  COMPLEXITY_COLORS[complexity] ?? "bg-gray-100 text-gray-600"
                }`}
                title={`Complexity ${complexity}/5`}
              >
                C{complexity}
              </span>
            )}
          </div>
        </div>
      )}
    </Draggable>
  );
}
