import { AnalyticsSkeleton } from "@/components/analytics/AnalyticsSkeleton";

export default function AnalyticsLoading() {
  return (
    <div>
      <div className="mb-6">
        <div className="h-7 w-24 animate-pulse rounded-lg bg-gray-200" />
        <div className="mt-2 h-4 w-40 animate-pulse rounded-full bg-gray-100" />
      </div>
      <AnalyticsSkeleton />
    </div>
  );
}
