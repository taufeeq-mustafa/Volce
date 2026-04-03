export default function BriefDetailLoading() {
  return (
    <div className="animate-pulse space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="h-7 w-2/3 rounded-lg bg-gray-200" />
        <div className="h-4 w-40 rounded-full bg-gray-100" />
      </div>

      {/* Two-column grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Brief submission card */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
          <div className="h-5 w-1/2 rounded-full bg-gray-200" />
          <div className="h-36 rounded-lg bg-gray-100" />
          <div className="grid grid-cols-2 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                <div className="h-3 w-16 rounded-full bg-gray-200" />
                <div className="h-4 w-24 rounded-full bg-gray-100" />
              </div>
            ))}
          </div>
        </div>

        {/* AI analysis card */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
          <div className="h-5 w-32 rounded-full bg-gray-200" />
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-full bg-gray-200" />
            <div className="space-y-2">
              <div className="h-3 w-20 rounded-full bg-gray-100" />
              <div className="h-5 w-24 rounded-full bg-gray-200" />
            </div>
          </div>
          <div className="space-y-2">
            {[80, 60, 70, 50].map((w, i) => (
              <div key={i} className="h-3 rounded-full bg-gray-100" style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className="h-40 rounded-xl border border-gray-200 bg-white shadow-sm" />

      {/* Notes */}
      <div className="h-48 rounded-xl border border-gray-200 bg-white shadow-sm" />
    </div>
  );
}
