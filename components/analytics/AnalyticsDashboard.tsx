"use client";
// Client: Recharts requires browser APIs (SVG, ResizeObserver via ResponsiveContainer)

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";
import type { AnalyticsData } from "@/app/api/analytics/route";

// ---------------------------------------------------------------------------
// Stage colours — consistent with Kanban
// ---------------------------------------------------------------------------
const STAGE_COLORS: Record<string, string> = {
  NEW: "#3b82f6",
  UNDER_REVIEW: "#eab308",
  PROPOSAL_SENT: "#f97316",
  WON: "#22c55e",
  ARCHIVED: "#9ca3af",
};

const STAGE_LABELS: Record<string, string> = {
  NEW: "New",
  UNDER_REVIEW: "Under Review",
  PROPOSAL_SENT: "Proposal",
  WON: "Won",
  ARCHIVED: "Archived",
};

// ---------------------------------------------------------------------------
// Stat card
// ---------------------------------------------------------------------------
function StatCard({
  label,
  value,
  sub,
  valueClass,
}: {
  label: string;
  value: string;
  sub?: string;
  valueClass?: string;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-400">
        {label}
      </p>
      <p className={`text-2xl font-bold text-gray-900 ${valueClass ?? ""}`}>
        {value}
      </p>
      {sub && <p className="mt-0.5 text-xs text-gray-500">{sub}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Revenue formatter
// ---------------------------------------------------------------------------
function formatCurrency(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n}`;
}

// ---------------------------------------------------------------------------
// Conversion rate colour
// ---------------------------------------------------------------------------
function conversionClass(rate: number) {
  if (rate >= 30) return "text-green-600";
  if (rate >= 15) return "text-yellow-600";
  return "text-red-600";
}

// ---------------------------------------------------------------------------
// Month formatter for line chart
// ---------------------------------------------------------------------------
function shortMonth(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    year: "2-digit",
  });
}

// ---------------------------------------------------------------------------
// Main dashboard
// ---------------------------------------------------------------------------
interface Props {
  data: AnalyticsData;
}

export function AnalyticsDashboard({ data }: Props) {
  const {
    briefsByStage,
    avgComplexityByMonth,
    conversionRate,
    revenuePipeline,
    totalBriefs,
    activeBriefs,
    avgComplexity,
    topCategories,
  } = data;

  // Reverse chronological → chronological for line chart
  const complexityChartData = [...avgComplexityByMonth].reverse();

  // Stage chart data with readable labels
  const stageChartData = briefsByStage.map((s) => ({
    ...s,
    label: STAGE_LABELS[s.stage] ?? s.stage,
    fill: STAGE_COLORS[s.stage] ?? "#6b7280",
  }));

  // Category percentages
  const totalCategories = topCategories.reduce((s, c) => s + c.count, 0);

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------------------ */}
      {/* Stat cards                                                          */}
      {/* ------------------------------------------------------------------ */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Total briefs" value={String(totalBriefs)} />
        <StatCard
          label="Active briefs"
          value={String(activeBriefs)}
          sub="New + Review + Proposal"
        />
        <StatCard
          label="Conversion rate"
          value={`${conversionRate}%`}
          valueClass={conversionClass(conversionRate)}
          sub="Won ÷ non-archived"
        />
        <StatCard
          label="Revenue pipeline"
          value={formatCurrency(revenuePipeline)}
          sub="Estimated midpoints"
        />
        <StatCard
          label="Avg complexity"
          value={avgComplexity > 0 ? `${avgComplexity} / 5` : "—"}
          sub="From completed analyses"
        />
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Charts row                                                          */}
      {/* ------------------------------------------------------------------ */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Bar chart — briefs by stage */}
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold text-gray-700">
            Briefs by stage
          </h3>
          {briefsByStage.length === 0 ? (
            <p className="text-sm text-gray-400 italic">No data yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={stageChartData}
                layout="vertical"
                margin={{ left: 8, right: 16, top: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                <YAxis
                  dataKey="label"
                  type="category"
                  tick={{ fontSize: 11 }}
                  width={90}
                />
                <Tooltip
                  formatter={(v) => [v ?? 0, "Briefs"]}
                  contentStyle={{ fontSize: 12 }}
                />
                <Bar
                  dataKey="count"
                  shape={(props: {
                    x?: number;
                    y?: number;
                    width?: number;
                    height?: number;
                    payload?: { fill?: string };
                  }) => (
                    <rect
                      x={props.x ?? 0}
                      y={props.y ?? 0}
                      width={Math.max(props.width ?? 0, 0)}
                      height={props.height ?? 0}
                      fill={props.payload?.fill ?? "#6b7280"}
                      rx={4}
                    />
                  )}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Line chart — avg complexity over time */}
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold text-gray-700">
            Avg complexity / month
          </h3>
          {complexityChartData.length === 0 ? (
            <p className="text-sm text-gray-400 italic">
              No analysis data yet.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart
                data={complexityChartData}
                margin={{ left: 0, right: 8, top: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="month"
                  tickFormatter={shortMonth}
                  tick={{ fontSize: 11 }}
                />
                <YAxis domain={[0, 5]} tick={{ fontSize: 11 }} />
                <Tooltip
                  labelFormatter={(label) =>
                    typeof label === "string" ? shortMonth(label) : String(label)
                  }
                  formatter={(value) => [
                    typeof value === "number" ? value.toFixed(1) : value,
                    "Avg complexity",
                  ]}
                  contentStyle={{ fontSize: 12 }}
                />
                <Line
                  type="monotone"
                  dataKey="avgComplexity"
                  stroke="#6366f1"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Top categories + full stage table                                   */}
      {/* ------------------------------------------------------------------ */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Top categories */}
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold text-gray-700">
            Top categories
          </h3>
          {topCategories.length === 0 ? (
            <p className="text-sm text-gray-400 italic">No data yet.</p>
          ) : (
            <ol className="space-y-3">
              {topCategories.map((cat) => {
                const pct =
                  totalCategories > 0
                    ? Math.round((cat.count / totalCategories) * 100)
                    : 0;
                return (
                  <li key={cat.category}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-gray-700">
                        {cat.category}
                      </span>
                      <span className="text-gray-500">
                        {cat.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-indigo-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Stage breakdown table */}
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold text-gray-700">
            Stage breakdown
          </h3>
          {briefsByStage.length === 0 ? (
            <p className="text-sm text-gray-400 italic">No data yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left text-xs font-medium uppercase tracking-wide text-gray-400">
                  <th className="pb-2 pr-3">Stage</th>
                  <th className="pb-2 pr-3 text-right">Count</th>
                  <th className="pb-2 text-right">% of total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {briefsByStage.map((row) => {
                  const pct =
                    totalBriefs > 0
                      ? Math.round((row.count / totalBriefs) * 100)
                      : 0;
                  const color = STAGE_COLORS[row.stage] ?? "#6b7280";
                  return (
                    <tr key={row.stage}>
                      <td className="py-2 pr-3">
                        <span className="flex items-center gap-1.5">
                          <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ background: color }}
                          />
                          {STAGE_LABELS[row.stage] ?? row.stage}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-right font-medium text-gray-900">
                        {row.count}
                      </td>
                      <td className="py-2 text-right text-gray-500">{pct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
