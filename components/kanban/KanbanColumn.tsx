"use client";
// Client: Droppable from dnd requires browser drag events

import { Droppable } from "@hello-pangea/dnd";
import { KanbanCard } from "@/components/kanban/KanbanCard";
import type { BriefWithAnalysis } from "@/components/kanban/KanbanBoard";
import type { Stage } from "@prisma/client";

const STAGE_LABELS: Record<Stage, string> = {
  NEW: "New",
  UNDER_REVIEW: "Under Review",
  PROPOSAL_SENT: "Proposal Sent",
  WON: "Won",
  ARCHIVED: "Archived",
};

const STAGE_HEADER_COLORS: Record<Stage, string> = {
  NEW: "text-blue-600 bg-blue-50",
  UNDER_REVIEW: "text-yellow-700 bg-yellow-50",
  PROPOSAL_SENT: "text-purple-700 bg-purple-50",
  WON: "text-green-700 bg-green-50",
  ARCHIVED: "text-gray-500 bg-gray-50",
};

interface Props {
  stage: Stage;
  briefs: BriefWithAnalysis[];
  isDragDisabled: boolean;
}

export function KanbanColumn({ stage, briefs, isDragDisabled }: Props) {
  return (
    <div className="flex w-60 shrink-0 flex-col rounded-xl border border-gray-200 bg-gray-50">
      {/* Column header */}
      <div className="flex items-center justify-between rounded-t-xl px-3 py-2.5">
        <span className="text-xs font-semibold uppercase tracking-wide text-gray-600">
          {STAGE_LABELS[stage]}
        </span>
        <span
          className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold ${STAGE_HEADER_COLORS[stage]}`}
        >
          {briefs.length}
        </span>
      </div>

      {/* Droppable area */}
      <Droppable droppableId={stage}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`flex-1 space-y-2 rounded-b-xl p-2 transition-colors ${
              snapshot.isDraggingOver ? "bg-blue-50" : ""
            }`}
            // Min-height keeps empty columns droppable
            style={{ minHeight: 120 }}
          >
            {briefs.length === 0 && !snapshot.isDraggingOver && (
              <p className="pt-4 text-center text-xs text-gray-400">
                No briefs here
              </p>
            )}
            {briefs.map((brief, index) => (
              <KanbanCard
                key={brief.id}
                brief={brief}
                index={index}
                isDragDisabled={isDragDisabled}
              />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </div>
  );
}
