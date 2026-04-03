import { KanbanSkeleton } from "@/components/kanban/KanbanSkeleton";

export default function PipelineLoading() {
  return (
    <div>
      <div className="mb-6">
        <div className="h-7 w-24 animate-pulse rounded-lg bg-gray-200" />
        <div className="mt-2 h-4 w-48 animate-pulse rounded-full bg-gray-100" />
      </div>
      <KanbanSkeleton />
    </div>
  );
}
