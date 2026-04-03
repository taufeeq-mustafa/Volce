import { Suspense } from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { KanbanBoard } from "@/components/kanban/KanbanBoard";
import { KanbanSkeleton } from "@/components/kanban/KanbanSkeleton";
import { NewBriefModal } from "@/components/brief/NewBriefModal";

export const metadata: Metadata = {
  title: "Pipeline — Veloce",
};

async function BoardLoader({ userId, userRole }: { userId: string; userRole: string }) {
  // N+1 safe: uses include — analysis and assignedTo fetched in one query
  const briefs = await prisma.brief.findMany({
    include: {
      analysis: true,
      assignedTo: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <KanbanBoard
      initialBriefs={briefs}
      currentUserId={userId}
      userRole={userRole as "ADMIN" | "REVIEWER"}
    />
  );
}

export default async function PipelinePage() {
  const user = await requireSession();

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900">Pipeline</h1>
          <p className="mt-1 text-sm text-gray-500">
            {user.role === "ADMIN" ? "Drag cards to move them through stages." : "Your assigned briefs."}
          </p>
        </div>
        {user.role === "ADMIN" && <NewBriefModal />}
      </div>

      <Suspense fallback={<KanbanSkeleton />}>
        <BoardLoader userId={user.id} userRole={user.role} />
      </Suspense>
    </div>
  );
}
