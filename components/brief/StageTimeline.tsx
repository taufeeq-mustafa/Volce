import type { EventWithActor } from "@/lib/types";
import { EventType } from "@prisma/client";

const STAGE_LABELS: Record<string, string> = {
  NEW: "New",
  UNDER_REVIEW: "Under Review",
  PROPOSAL_SENT: "Proposal Sent",
  WON: "Won",
  ARCHIVED: "Archived",
};

const STAGE_COLORS: Record<string, string> = {
  NEW: "bg-blue-100 text-blue-700",
  UNDER_REVIEW: "bg-yellow-100 text-yellow-700",
  PROPOSAL_SENT: "bg-purple-100 text-purple-700",
  WON: "bg-green-100 text-green-700",
  ARCHIVED: "bg-gray-100 text-gray-500",
};

function StageBadge({ stage }: { stage: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${STAGE_COLORS[stage] ?? "bg-gray-100 text-gray-600"}`}
    >
      {STAGE_LABELS[stage] ?? stage}
    </span>
  );
}

function formatDate(date: Date | string) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface Props {
  events: EventWithActor[];
}

export function StageTimeline({ events }: Props) {
  const timelineEvents = events.filter(
    (e) => e.type === EventType.STAGE_CHANGE || e.type === EventType.ASSIGNMENT
  );

  if (timelineEvents.length === 0) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 text-sm font-semibold text-gray-700">Timeline</h3>
        <p className="text-sm text-gray-400 italic">No timeline events yet.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <h3 className="mb-4 text-sm font-semibold text-gray-700">Timeline</h3>

      <ol className="relative border-l border-gray-200 pl-5 space-y-5">
        {timelineEvents.map((event) => {
          const payload = event.payload as Record<string, unknown>;

          return (
            <li key={event.id} className="relative">
              {/* Dot */}
              <span className="absolute -left-[1.4rem] flex h-4 w-4 items-center justify-center rounded-full bg-white ring-2 ring-gray-200">
                <span className="h-1.5 w-1.5 rounded-full bg-gray-400" />
              </span>

              {event.type === EventType.STAGE_CHANGE ? (
                <div className="flex flex-wrap items-center gap-2">
                  {payload.from ? (
                    <StageBadge stage={payload.from as string} />
                  ) : (
                    <span className="text-xs text-gray-400 italic">created</span>
                  )}
                  <span className="text-xs text-gray-400">→</span>
                  <StageBadge stage={payload.to as string} />
                </div>
              ) : (
                <p className="text-sm text-gray-700">
                  Assigned to{" "}
                  <span className="font-medium">
                    {(payload.assignedToId as string) ?? "someone"}
                  </span>
                </p>
              )}

              <p className="mt-0.5 text-xs text-gray-400">
                {event.actor?.name ?? "System"} · {formatDate(event.createdAt)}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
