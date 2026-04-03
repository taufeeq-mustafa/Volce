export function AnalyticsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
          >
            <div className="mb-2 h-3 w-20 rounded-full bg-gray-200" />
            <div className="h-7 w-16 rounded-lg bg-gray-200" />
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-72 rounded-xl border border-gray-200 bg-white shadow-sm" />
        <div className="h-72 rounded-xl border border-gray-200 bg-white shadow-sm" />
      </div>

      {/* Top categories + table */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-48 rounded-xl border border-gray-200 bg-white shadow-sm" />
        <div className="h-48 rounded-xl border border-gray-200 bg-white shadow-sm" />
      </div>
    </div>
  );
}
