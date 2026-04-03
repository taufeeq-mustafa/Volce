import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireSession } from "@/lib/session";
import { redis } from "@/lib/redis";
import { prisma } from "@/lib/prisma";
import { AnalyticsDashboard } from "@/components/analytics/AnalyticsDashboard";
import { AnalyticsSkeleton } from "@/components/analytics/AnalyticsSkeleton";
import type { AnalyticsData } from "@/app/api/analytics/route";

export const metadata: Metadata = {
  title: "Analytics — Veloce",
};

// ---------------------------------------------------------------------------
// Budget midpoints (mirrored from the API route — single source of truth lives
// in the API but we call the logic directly server-side to avoid a self-fetch)
// ---------------------------------------------------------------------------
const BUDGET_MIDPOINTS: Record<string, number> = {
  UNDER_5K: 2_500,
  BETWEEN_5K_15K: 10_000,
  BETWEEN_15K_50K: 32_500,
  ABOVE_50K: 75_000,
};

const ACTIVE_STAGES = ["NEW", "UNDER_REVIEW", "PROPOSAL_SENT"] as const;
const CACHE_KEY = "analytics:v1";
const CACHE_TTL = 300;

// ---------------------------------------------------------------------------
// Data loader (same logic as the API route, but called directly from RSC)
// ---------------------------------------------------------------------------
async function loadAnalytics(): Promise<AnalyticsData> {
  const cached = await redis.get<string>(CACHE_KEY);
  if (cached) {
    return typeof cached === "string"
      ? (JSON.parse(cached) as AnalyticsData)
      : (cached as unknown as AnalyticsData);
  }

  const [
    stageGroups,
    categoryGroups,
    complexityRows,
    activeBriefRows,
    wonCount,
    nonArchivedCount,
  ] = await Promise.all([
    prisma.brief.groupBy({ by: ["stage"], _count: { _all: true } }),
    prisma.analysis.groupBy({ by: ["category"], _count: { _all: true } }),
    prisma.$queryRaw<{ month: Date; avg_complexity: number }[]>`
      SELECT DATE_TRUNC('month', "createdAt") AS month,
             ROUND(AVG(complexity)::numeric, 2)  AS avg_complexity
      FROM   "Analysis"
      WHERE  status = 'COMPLETE'
      GROUP  BY month
      ORDER  BY month DESC
      LIMIT  12
    `,
    prisma.brief.findMany({
      where: { stage: { in: [...ACTIVE_STAGES] } },
      select: { budgetRange: true },
    }),
    prisma.brief.count({ where: { stage: "WON" } }),
    prisma.brief.count({ where: { stage: { not: "ARCHIVED" } } }),
  ]);

  const briefsByStage = stageGroups.map((r) => ({
    stage: r.stage,
    count: r._count._all,
  }));

  const briefsByCategory = categoryGroups
    .filter((r) => r.category !== null)
    .map((r) => ({ category: r.category, count: r._count._all }))
    .sort((a, b) => b.count - a.count);

  const avgComplexityByMonth = complexityRows.map((r) => ({
    month: new Date(r.month).toISOString(),
    avgComplexity: Number(r.avg_complexity),
  }));

  const conversionRate =
    nonArchivedCount > 0
      ? Math.round((wonCount / nonArchivedCount) * 100 * 10) / 10
      : 0;

  const revenuePipeline = activeBriefRows.reduce(
    (sum, b) => sum + (BUDGET_MIDPOINTS[b.budgetRange] ?? 0),
    0
  );

  const totalBriefs = briefsByStage.reduce((s, r) => s + r.count, 0);
  const activeBriefs = activeBriefRows.length;

  const avgComplexity =
    avgComplexityByMonth.length > 0
      ? Math.round(
          (avgComplexityByMonth.reduce((s, r) => s + r.avgComplexity, 0) /
            avgComplexityByMonth.length) *
            10
        ) / 10
      : 0;

  const data: AnalyticsData = {
    briefsByStage,
    briefsByCategory,
    avgComplexityByMonth,
    conversionRate,
    revenuePipeline,
    totalBriefs,
    activeBriefs,
    avgComplexity,
    topCategories: briefsByCategory.slice(0, 5),
  };

  await redis.set(CACHE_KEY, JSON.stringify(data), { ex: CACHE_TTL });
  return data;
}

// ---------------------------------------------------------------------------
// Inner async component (inside Suspense)
// ---------------------------------------------------------------------------
async function AnalyticsContent() {
  const data = await loadAnalytics();
  return <AnalyticsDashboard data={data} />;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default async function AnalyticsPage() {
  const user = await requireSession();
  if (user.role !== "ADMIN") redirect("/dashboard/pipeline");

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold tracking-tight text-gray-900">
          Analytics
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Cached for 5 minutes · ADMIN only
        </p>
      </div>

      <Suspense fallback={<AnalyticsSkeleton />}>
        <AnalyticsContent />
      </Suspense>
    </div>
  );
}
