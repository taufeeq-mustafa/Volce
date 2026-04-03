import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { EventType } from "@prisma/client";
import { BriefSubmission } from "@/components/brief/BriefSubmission";
import { AIAnalysisPanel } from "@/components/brief/AIAnalysisPanel";
import { StageTimeline } from "@/components/brief/StageTimeline";
import { NotesThread } from "@/components/brief/NotesThread";
import type { BriefDetail } from "@/lib/types";

export const metadata: Metadata = {
  title: "Brief — Veloce",
};

// ---------------------------------------------------------------------------
// Data fetch (server-side, no HTTP round-trip)
// ---------------------------------------------------------------------------

async function getBriefDetail(id: string, userId: string, isAdmin: boolean) {
  const brief = await prisma.brief.findUnique({
    where: { id },
    include: {
      analysis: true,
      events: {
        include: { actor: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
      assignedTo: { select: { id: true, name: true, email: true } },
    },
  });

  if (!brief) return null;

  // REVIEWER access control
  if (!isAdmin && brief.assignedToId !== userId) return "forbidden" as const;

  return brief as BriefDetail;
}

// ---------------------------------------------------------------------------
// Skeleton fallback
// ---------------------------------------------------------------------------

function DetailSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-8 w-1/3 rounded-lg bg-gray-200" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-80 rounded-xl bg-gray-200" />
        <div className="h-80 rounded-xl bg-gray-200" />
      </div>
      <div className="h-40 rounded-xl bg-gray-200" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

interface PageProps {
  params: Promise<{ id: string }>;
}

async function BriefDetailContent({ id }: { id: string }) {
  const user = await requireSession();
  const isAdmin = user.role === "ADMIN";

  const result = await getBriefDetail(id, user.id, isAdmin);

  if (!result) notFound();
  if (result === "forbidden") {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        You do not have permission to view this brief.
      </div>
    );
  }

  const brief = result;
  const noteEvents = brief.events.filter((e) => e.type === EventType.NOTE);

  const lastFailedEvent = [...brief.events]
    .reverse()
    .find((e) => e.type === EventType.ANALYSIS_FAILED);
  const analysisError =
    lastFailedEvent && typeof lastFailedEvent.payload === "object" &&
    lastFailedEvent.payload !== null && "error" in lastFailedEvent.payload
      ? String((lastFailedEvent.payload as Record<string, unknown>).error)
      : undefined;

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-xl font-bold tracking-tight text-gray-900">
          {brief.title}
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Brief ID: <span className="font-mono text-xs">{brief.id}</span>
        </p>
      </div>

      {/* Two-column grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <BriefSubmission brief={brief} />
        <AIAnalysisPanel
          analysis={brief.analysis}
          briefId={brief.id}
          userRole={user.role}
          analysisError={analysisError}
        />
      </div>

      {/* Full-width below */}
      <div className="mt-6 space-y-6">
        <StageTimeline events={brief.events} />
        <NotesThread
          events={noteEvents}
          briefId={brief.id}
          currentUserId={user.id}
        />
      </div>
    </div>
  );
}

export default async function BriefDetailPage({ params }: PageProps) {
  const { id } = await params;

  return (
    <Suspense fallback={<DetailSkeleton />}>
      <BriefDetailContent id={id} />
    </Suspense>
  );
}
