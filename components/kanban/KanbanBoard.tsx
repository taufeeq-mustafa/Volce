"use client";
// Client: @hello-pangea/dnd DragDropContext, useState, useEffect SSE

import { useState, useEffect, useCallback } from "react";
import { DragDropContext, type DropResult } from "@hello-pangea/dnd";
import { KanbanColumn } from "@/components/kanban/KanbanColumn";
import type { Brief, Analysis, Stage, Role } from "@prisma/client";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type BriefWithAnalysis = Brief & {
  analysis: Analysis | null;
  assignedTo: { id: string; name: string | null } | null;
};

type ColumnMap = Record<Stage, BriefWithAnalysis[]>;

const ALL_STAGES: Stage[] = [
  "NEW",
  "UNDER_REVIEW",
  "PROPOSAL_SENT",
  "WON",
  "ARCHIVED",
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function groupByStage(briefs: BriefWithAnalysis[]): ColumnMap {
  const map = Object.fromEntries(
    ALL_STAGES.map((s) => [s, [] as BriefWithAnalysis[]])
  ) as ColumnMap;
  for (const brief of briefs) {
    map[brief.stage].push(brief);
  }
  return map;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface Props {
  initialBriefs: BriefWithAnalysis[];
  currentUserId: string;
  userRole: Role;
}

export function KanbanBoard({ initialBriefs, currentUserId, userRole }: Props) {
  const [columns, setColumns] = useState<ColumnMap>(() =>
    groupByStage(initialBriefs)
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isAdmin = userRole === "ADMIN";

  // ---------------------------------------------------------------------------
  // SSE connection
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const es = new EventSource("/api/sse");

    es.onmessage = (e: MessageEvent<string>) => {
      let event: Record<string, unknown>;
      try {
        event = JSON.parse(e.data) as Record<string, unknown>;
      } catch {
        return;
      }

      if (event.type === "STAGE_CHANGE") {
        const briefId = event.briefId as string;
        const newStage = event.newStage as Stage;

        setColumns((prev) => {
          const next = { ...prev } as ColumnMap;
          // Find and move the brief
          let moved: BriefWithAnalysis | undefined;
          for (const stage of ALL_STAGES) {
            const idx = next[stage].findIndex((b) => b.id === briefId);
            if (idx !== -1) {
              [moved] = next[stage].splice(idx, 1);
              next[stage] = [...next[stage]];
              break;
            }
          }
          if (moved) {
            next[newStage] = [{ ...moved, stage: newStage }, ...next[newStage]];
          }
          return next;
        });
      }

      if (event.type === "ANALYSIS_COMPLETE") {
        const briefId = event.briefId as string;
        // Re-fetch analysis for this brief from the server
        // For now mark as COMPLETE optimistically — full data arrives on next page load
        setColumns((prev) => {
          const next = { ...prev } as ColumnMap;
          for (const stage of ALL_STAGES) {
            next[stage] = next[stage].map((b) =>
              b.id === briefId && b.analysis
                ? { ...b, analysis: { ...b.analysis, status: "COMPLETE" } }
                : b
            );
          }
          return next;
        });
      }
    };

    es.onerror = () => {
      // Browser will auto-reconnect; nothing to do here
    };

    return () => es.close();
  }, []);

  // ---------------------------------------------------------------------------
  // Toast helper
  // ---------------------------------------------------------------------------
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  }, []);

  // ---------------------------------------------------------------------------
  // Drag end handler
  // ---------------------------------------------------------------------------
  const onDragEnd = useCallback(
    async (result: DropResult) => {
      if (!isAdmin) return; // REVIEWERs cannot move cards

      const { destination, source, draggableId } = result;
      if (!destination) return;
      if (
        destination.droppableId === source.droppableId &&
        destination.index === source.index
      )
        return;

      const fromStage = source.droppableId as Stage;
      const toStage = destination.droppableId as Stage;

      // --- Optimistic update ---
      const prevColumns = columns;

      setColumns((prev) => {
        const next = { ...prev } as ColumnMap;
        const fromList = [...prev[fromStage]];
        const [moved] = fromList.splice(source.index, 1);
        const toList =
          fromStage === toStage ? fromList : [...prev[toStage]];
        toList.splice(destination.index, 0, { ...moved, stage: toStage });
        next[fromStage] = fromStage === toStage ? toList : fromList;
        if (fromStage !== toStage) next[toStage] = toList;
        return next;
      });

      // --- API call ---
      try {
        const res = await fetch(`/api/briefs/${draggableId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stage: toStage }),
        });

        if (!res.ok) throw new Error("Server error");
      } catch {
        // Revert on failure
        setColumns(prevColumns);
        showToast("Failed to move card. Please try again.");
      }
    },
    [isAdmin, columns, showToast]
  );

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  const totalBriefs = ALL_STAGES.reduce((n, s) => n + columns[s].length, 0);

  return (
    <div className="relative">
      {/* Toast */}
      {toastMessage && (
        <div
          role="alert"
          aria-live="assertive"
          className="absolute -top-12 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 shadow-md"
        >
          {toastMessage}
        </div>
      )}

      {!isAdmin && (
        <p className="mb-3 text-xs text-gray-400">
          You are in read-only mode. Only Admins can move cards.
        </p>
      )}

      {totalBriefs === 0 && (
        <div className="mb-6 rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-gray-700">No briefs yet</p>
          <p className="mt-1 text-xs text-gray-400">
            Use the{" "}
            <a
              href="/intake"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 underline underline-offset-2 hover:text-blue-800"
            >
              Submit Brief ↗
            </a>{" "}
            form to add your first project brief.
          </p>
        </div>
      )}

      {/* Board — horizontal scroll on small screens */}
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-4">
          {ALL_STAGES.map((stage) => (
            <KanbanColumn
              key={stage}
              stage={stage}
              briefs={columns[stage]}
              isDragDisabled={!isAdmin}
            />
          ))}
        </div>
      </DragDropContext>
    </div>
  );
}
