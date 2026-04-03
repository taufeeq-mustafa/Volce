export function KanbanSkeleton() {
  return (
    <div className="flex gap-3 overflow-x-auto pb-4">
      {Array.from({ length: 5 }).map((_, col) => (
        <div
          key={col}
          className="w-60 shrink-0 rounded-xl border border-gray-200 bg-gray-50"
        >
          <div className="flex items-center justify-between px-3 py-2.5">
            <div className="h-3 w-20 animate-pulse rounded-full bg-gray-200" />
            <div className="h-5 w-5 animate-pulse rounded-full bg-gray-200" />
          </div>
          <div className="space-y-2 p-2">
            {Array.from({ length: 3 }).map((_, row) => (
              <div
                key={row}
                className="h-20 animate-pulse rounded-lg bg-gray-200"
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
