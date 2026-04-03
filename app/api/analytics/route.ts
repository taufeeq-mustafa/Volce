/**
 * Analytics API — GET /api/analytics
 *
 * Cache key : "analytics:v1"
 * TTL       : 300 seconds (5 minutes)
 *
 * Cache is invalidated (redis.del "analytics:v1") by:
 *   • POST   /api/briefs                  — new brief created via form
 *   • POST   /api/webhooks/intake         — new brief created via webhook
 *   • PATCH  /api/briefs/[id]             — stage change (Sprint 5)
 *   • PATCH  /api/briefs/[id]/override    — complexity / effort override
 */

export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import { requireSession } from "@/lib/session";

// ---------------------------------------------------------------------------
// Budget range → estimated midpoint value (USD)
// Assumption: open-ended "ABOVE_50K" is represented conservatively as $75,000.
// These are midpoints used solely for pipeline revenue estimation, not billing.
// ---------------------------------------------------------------------------
const BUDGET_MIDPOINTS: Record<string, number> = {
  UNDER_5K: 2_500,
  BETWEEN_5K_15K: 10_000,
  BETWEEN_15K_50K: 32_500,
  ABOVE_50K: 75_000,
};

const ACTIVE_STAGES = ["NEW", "UNDER_REVIEW", "PROPOSAL_SENT"] as const;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface StageCount {
  stage: string;
  count: number;
}

export interface CategoryCount {
  category: string;
  count: number;
}

export interface MonthlyComplexity {
  month: string; // ISO date string truncated to month
  avgComplexity: number;
}

export interface AnalyticsData {
  briefsByStage: StageCount[];
  briefsByCategory: CategoryCount[];
  avgComplexityByMonth: MonthlyComplexity[];
  conversionRate: number; // 0–100 percentage
  revenuePipeline: number; // estimated USD
  totalBriefs: number;
  activeBriefs: number;
  avgComplexity: number;
  topCategories: CategoryCount[];
}

const CACHE_KEY = "analytics:v1";
const CACHE_TTL = 300; // seconds

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

export async function GET() {
  // 1. ADMIN only
  try {
    await requireSession("ADMIN");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // 2. Cache check — before any DB work
  const cached = await redis.get<string>(CACHE_KEY);
  if (cached) {
    const data: AnalyticsData =
      typeof cached === "string" ? JSON.parse(cached) : cached;
    return NextResponse.json({ data, cached: true });
  }

  // 3. Run all queries in parallel — no sequential awaits
  const [
    stageGroups,
    categoryGroups,
    complexityRows,
    activeBriefRows,
    wonCount,
    nonArchivedCount,
  ] = await Promise.all([
    // Briefs grouped by stage
    prisma.brief.groupBy({ by: ["stage"], _count: { _all: true } }),

    // Analyses grouped by category
    prisma.analysis.groupBy({ by: ["category"], _count: { _all: true } }),

    // Average complexity by month (raw SQL — Prisma groupBy doesn't support DATE_TRUNC)
    prisma.$queryRaw<{ month: Date; avg_complexity: number }[]>`
      SELECT DATE_TRUNC('month', "createdAt") AS month,
             ROUND(AVG(complexity)::numeric, 2)  AS avg_complexity
      FROM   "Analysis"
      WHERE  status = 'COMPLETE'
      GROUP  BY month
      ORDER  BY month DESC
      LIMIT  12
    `,

    // Active brief rows (need budgetRange for revenue pipeline)
    prisma.brief.findMany({
      where: { stage: { in: [...ACTIVE_STAGES] } },
      select: { budgetRange: true },
    }),

    // Won count
    prisma.brief.count({ where: { stage: "WON" } }),

    // Non-archived count (denominator for conversion rate)
    prisma.brief.count({ where: { stage: { not: "ARCHIVED" } } }),
  ]);

  // 4. Derive metrics

  const briefsByStage: StageCount[] = stageGroups.map((r) => ({
    stage: r.stage,
    count: r._count._all,
  }));

  const briefsByCategory: CategoryCount[] = categoryGroups
    .filter((r) => r.category !== null)
    .map((r) => ({ category: r.category, count: r._count._all }))
    .sort((a, b) => b.count - a.count);

  const avgComplexityByMonth: MonthlyComplexity[] = complexityRows.map((r) => ({
    month: new Date(r.month).toISOString(),
    avgComplexity: Number(r.avg_complexity),
  }));

  // Conversion rate: Won / non-archived (avoid div-by-zero)
  const conversionRate =
    nonArchivedCount > 0
      ? Math.round((wonCount / nonArchivedCount) * 100 * 10) / 10
      : 0;

  // Revenue pipeline: sum midpoints of active brief budget ranges
  const revenuePipeline = activeBriefRows.reduce(
    (sum, b) => sum + (BUDGET_MIDPOINTS[b.budgetRange] ?? 0),
    0
  );

  const totalBriefs = briefsByStage.reduce((s, r) => s + r.count, 0);
  const activeBriefs = activeBriefRows.length;

  // Overall avg complexity from monthly data
  const avgComplexity =
    avgComplexityByMonth.length > 0
      ? Math.round(
          (avgComplexityByMonth.reduce((s, r) => s + r.avgComplexity, 0) /
            avgComplexityByMonth.length) *
            10
        ) / 10
      : 0;

  const topCategories = briefsByCategory.slice(0, 5);

  const data: AnalyticsData = {
    briefsByStage,
    briefsByCategory,
    avgComplexityByMonth,
    conversionRate,
    revenuePipeline,
    totalBriefs,
    activeBriefs,
    avgComplexity,
    topCategories,
  };

  // 5. Store in Redis with TTL
  await redis.set(CACHE_KEY, JSON.stringify(data), { ex: CACHE_TTL });

  return NextResponse.json({ data, cached: false });
}
