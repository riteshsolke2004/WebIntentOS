import { useMemo, useState } from "react";
import { BarChartIcon, PieChartIcon } from "@radix-ui/react-icons";

import { Status, TaskRunListItem, TaskRunType } from "@/api/types";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatDurationSeconds,
  normalizeUtcTimestamp,
} from "@/util/timeFormat";
import { cn } from "@/util/utils";

type DayBucket = {
  key: string;
  label: string;
  fullLabel: string;
  completed: number;
  failed: number;
  active: number;
  total: number;
};

type ExecutionAnalyticsChartsProps = {
  runs: Array<TaskRunListItem>;
  isLoading: boolean;
  stats: {
    total: number;
    completed: number;
    failed: number;
    active: number;
    successRate: number | null;
  };
};

const FAILED_STATUSES = new Set<string>([
  Status.Failed,
  Status.Terminated,
  Status.TimedOut,
]);

const ACTIVE_STATUSES = new Set<string>([
  Status.Running,
  Status.Queued,
  Status.Created,
  Status.Paused,
]);

const shortDayFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

const weekdayDateFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});

function toLocalDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseRunDate(value: string): Date | null {
  const date = new Date(normalizeUtcTimestamp(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

function buildDailyBuckets(runs: Array<TaskRunListItem>): Array<DayBucket> {
  const parsedDates = runs
    .map((run) => parseRunDate(run.created_at))
    .filter((date): date is Date => date !== null);

  // Anchor the 7-day window to today when recent runs fall within the last 7 days;
  // otherwise anchor to the latest recorded run so historical activity stays visible.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 6);

  let anchor = today;
  if (parsedDates.length > 0) {
    const latestMs = Math.max(...parsedDates.map((d) => d.getTime()));
    if (latestMs < sevenDaysAgo.getTime()) {
      const latest = new Date(latestMs);
      latest.setHours(0, 0, 0, 0);
      anchor = latest;
    }
  }

  const buckets: Array<DayBucket> = [];
  const bucketMap = new Map<string, DayBucket>();

  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date(anchor);
    day.setDate(anchor.getDate() - offset);
    const key = toLocalDayKey(day);
    const bucket: DayBucket = {
      key,
      label: shortDayFormatter.format(day),
      fullLabel: weekdayDateFormatter.format(day),
      completed: 0,
      failed: 0,
      active: 0,
      total: 0,
    };
    buckets.push(bucket);
    bucketMap.set(key, bucket);
  }

  for (const run of runs) {
    const created = parseRunDate(run.created_at);
    if (!created) continue;
    const bucket = bucketMap.get(toLocalDayKey(created));
    if (!bucket) continue;

    if (run.status === Status.Completed) {
      bucket.completed += 1;
    } else if (FAILED_STATUSES.has(run.status)) {
      bucket.failed += 1;
    } else if (ACTIVE_STATUSES.has(run.status)) {
      bucket.active += 1;
    }
    bucket.total += 1;
  }

  return buckets;
}

function ExecutionAnalyticsCharts({
  runs,
  isLoading,
  stats,
}: ExecutionAnalyticsChartsProps) {
  const [hoveredDayKey, setHoveredDayKey] = useState<string | null>(null);

  const dailyBuckets = useMemo(() => buildDailyBuckets(runs), [runs]);

  const maxDailyTotal = useMemo(() => {
    const peak = Math.max(...dailyBuckets.map((b) => b.total), 0);
    return Math.max(peak, 4);
  }, [dailyBuckets]);

  const { workflowCount, taskCount, autonomousCount, avgDurationLabel } =
    useMemo(() => {
      let workflow = 0;
      let task = 0;
      let autonomous = 0;
      let durationTotalSeconds = 0;
      let durationSamples = 0;

      for (const run of runs) {
        if (run.task_run_type === TaskRunType.WorkflowRun) {
          workflow += 1;
        } else if (run.task_run_type === TaskRunType.TaskV1) {
          task += 1;
        } else {
          autonomous += 1;
        }

        if (run.started_at && run.finished_at) {
          const start = parseRunDate(run.started_at);
          const end = parseRunDate(run.finished_at);
          if (start && end && end.getTime() >= start.getTime()) {
            durationTotalSeconds += (end.getTime() - start.getTime()) / 1000;
            durationSamples += 1;
          }
        }
      }

      return {
        workflowCount: workflow,
        taskCount: task,
        autonomousCount: autonomous,
        avgDurationLabel:
          durationSamples > 0
            ? formatDurationSeconds(durationTotalSeconds / durationSamples)
            : "—",
      };
    }, [runs]);

  const selectedDay = useMemo(
    () => dailyBuckets.find((b) => b.key === hoveredDayKey) ?? null,
    [dailyBuckets, hoveredDayKey],
  );

  // Donut geometry (r = 42, circumference ≈ 263.89)
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const totalCount = stats.total;
  const completedLen =
    totalCount > 0 ? (stats.completed / totalCount) * circumference : 0;
  const activeLen =
    totalCount > 0 ? (stats.active / totalCount) * circumference : 0;
  const failedLen =
    totalCount > 0 ? (stats.failed / totalCount) * circumference : 0;

  // Bar chart SVG coordinate space
  const chartWidth = 520;
  const chartHeight = 168;
  const padLeft = 28;
  const padRight = 10;
  const padTop = 10;
  const padBottom = 24;
  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;
  const stepWidth = plotWidth / dailyBuckets.length;
  const barWidth = Math.min(28, stepWidth * 0.46);
  const yTicks = [0, Math.ceil(maxDailyTotal / 2), maxDailyTotal];

  const modeMixTotal = workflowCount + taskCount + autonomousCount;
  const workflowPct =
    modeMixTotal > 0 ? (workflowCount / modeMixTotal) * 100 : 0;
  const taskPct = modeMixTotal > 0 ? (taskCount / modeMixTotal) * 100 : 0;
  const autonomousPct =
    modeMixTotal > 0 ? (autonomousCount / modeMixTotal) * 100 : 0;

  return (
    <section
      aria-label="Execution analytics charts"
      className="grid gap-4 lg:grid-cols-5"
    >
      {/* 7-Day Execution Trend Bar Chart */}
      <div className="wios-surface flex flex-col p-5 lg:col-span-3">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <BarChartIcon className="size-4 text-brand" />
              <h2 className="text-sm font-semibold text-foreground">
                Execution Activity Trend
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {selectedDay
                ? `${selectedDay.fullLabel}: ${selectedDay.total} total (${selectedDay.completed} completed, ${selectedDay.failed} failed, ${selectedDay.active} active)`
                : "Daily run volume and outcome breakdown across the 7-day window"}
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-emerald-400" />
              Completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-amber-400" />
              Active
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-rose-400" />
              Failed
            </span>
          </div>
        </div>

        {isLoading ? (
          <Skeleton className="h-[176px] w-full rounded-lg" />
        ) : (
          <div className="relative flex-1">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              role="img"
              aria-label="7-day task execution bar chart"
              className="h-[176px] w-full overflow-visible text-muted-foreground"
            >
              {/* Horizontal gridlines & Y-axis labels */}
              {yTicks.map((tick) => {
                const y =
                  padTop + plotHeight - (tick / maxDailyTotal) * plotHeight;
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartWidth - padRight}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity={tick === 0 ? 0.25 : 0.12}
                      strokeDasharray={tick === 0 ? undefined : "3 3"}
                    />
                    <text
                      x={padLeft - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-muted-foreground text-[10px] tabular-nums"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Daily stacked bars */}
              {dailyBuckets.map((bucket, idx) => {
                const centerX = padLeft + stepWidth * idx + stepWidth / 2;
                const barX = centerX - barWidth / 2;
                const isSelected = hoveredDayKey === bucket.key;

                const completedH =
                  (bucket.completed / maxDailyTotal) * plotHeight;
                const activeH = (bucket.active / maxDailyTotal) * plotHeight;
                const failedH = (bucket.failed / maxDailyTotal) * plotHeight;

                const baseBottom = padTop + plotHeight;
                const completedY = baseBottom - completedH;
                const activeY = completedY - activeH;
                const failedY = activeY - failedH;

                return (
                  <g
                    key={bucket.key}
                    tabIndex={0}
                    role="button"
                    aria-label={`${bucket.fullLabel}: ${bucket.total} runs (${bucket.completed} completed, ${bucket.failed} failed, ${bucket.active} active)`}
                    className="cursor-pointer focus:outline-none"
                    onMouseEnter={() => setHoveredDayKey(bucket.key)}
                    onMouseLeave={() => setHoveredDayKey(null)}
                    onFocus={() => setHoveredDayKey(bucket.key)}
                    onBlur={() => setHoveredDayKey(null)}
                  >
                    {/* Hover highlight band */}
                    <rect
                      x={padLeft + stepWidth * idx + 2}
                      y={padTop}
                      width={Math.max(stepWidth - 4, 0)}
                      height={plotHeight}
                      rx={6}
                      className={cn(
                        "transition-opacity duration-150",
                        isSelected
                          ? "fill-foreground/[0.05] opacity-100"
                          : "fill-transparent opacity-0",
                      )}
                    />

                    {/* Baseline track stub when empty */}
                    {bucket.total === 0 ? (
                      <rect
                        x={barX}
                        y={baseBottom - 3}
                        width={barWidth}
                        height={3}
                        rx={1.5}
                        className="fill-border/70"
                      />
                    ) : null}

                    {bucket.completed > 0 ? (
                      <rect
                        x={barX}
                        y={completedY}
                        width={barWidth}
                        height={Math.max(completedH, 2)}
                        rx={bucket.active === 0 && bucket.failed === 0 ? 4 : 1}
                        fill="#34d399"
                        fillOpacity={isSelected ? 1 : 0.88}
                      />
                    ) : null}

                    {bucket.active > 0 ? (
                      <rect
                        x={barX}
                        y={activeY}
                        width={barWidth}
                        height={Math.max(activeH, 2)}
                        rx={bucket.failed === 0 ? 4 : 1}
                        fill="#fbbf24"
                        fillOpacity={isSelected ? 1 : 0.88}
                      />
                    ) : null}

                    {bucket.failed > 0 ? (
                      <rect
                        x={barX}
                        y={failedY}
                        width={barWidth}
                        height={Math.max(failedH, 2)}
                        rx={4}
                        fill="#fb7185"
                        fillOpacity={isSelected ? 1 : 0.88}
                      />
                    ) : null}

                    <text
                      x={centerX}
                      y={chartHeight - 6}
                      textAnchor="middle"
                      className={cn(
                        "text-[10px] transition-colors",
                        isSelected
                          ? "fill-foreground font-medium"
                          : "fill-muted-foreground",
                      )}
                    >
                      {bucket.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {runs.length === 0 ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-4">
                <span className="rounded-full border border-border/80 bg-background/85 px-3 py-1 text-xs text-muted-foreground backdrop-blur-sm">
                  Run trends will appear here once tasks execute
                </span>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Outcome Distribution Donut + Execution Mode Mix */}
      <div className="wios-surface flex flex-col justify-between p-5 lg:col-span-2">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PieChartIcon className="size-4 text-brand" />
            <h2 className="text-sm font-semibold text-foreground">
              Outcome & Mode Mix
            </h2>
          </div>
          <span className="text-[11px] text-muted-foreground">
            Avg duration:{" "}
            <strong className="font-medium text-foreground">
              {avgDurationLabel}
            </strong>
          </span>
        </div>

        {isLoading ? (
          <Skeleton className="h-[176px] w-full rounded-lg" />
        ) : (
          <div className="flex flex-1 flex-col justify-between gap-4">
            <div className="flex items-center gap-5">
              {/* SVG Donut */}
              <div className="relative size-28 shrink-0">
                <svg
                  viewBox="0 0 112 112"
                  role="img"
                  aria-label="Execution outcome breakdown chart"
                  className="size-full -rotate-90"
                >
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity={0.14}
                    strokeWidth="12"
                    className="text-muted-foreground"
                  />
                  {completedLen > 0 ? (
                    <circle
                      cx="56"
                      cy="56"
                      r={radius}
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="12"
                      strokeDasharray={`${completedLen} ${circumference}`}
                      strokeDashoffset={0}
                      strokeLinecap="butt"
                    />
                  ) : null}
                  {activeLen > 0 ? (
                    <circle
                      cx="56"
                      cy="56"
                      r={radius}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="12"
                      strokeDasharray={`${activeLen} ${circumference}`}
                      strokeDashoffset={-completedLen}
                      strokeLinecap="butt"
                    />
                  ) : null}
                  {failedLen > 0 ? (
                    <circle
                      cx="56"
                      cy="56"
                      r={radius}
                      fill="none"
                      stroke="#fb7185"
                      strokeWidth="12"
                      strokeDasharray={`${failedLen} ${circumference}`}
                      strokeDashoffset={-(completedLen + activeLen)}
                      strokeLinecap="butt"
                    />
                  ) : null}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-lg font-semibold tabular-nums leading-none tracking-tight text-foreground">
                    {stats.successRate !== null ? `${stats.successRate}%` : "—"}
                  </span>
                  <span className="mt-1 text-[10px] font-medium text-muted-foreground">
                    Pass rate
                  </span>
                </div>
              </div>

              {/* Outcome Legend */}
              <div className="min-w-0 flex-1 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span className="size-2 rounded-full bg-emerald-400" />
                    Completed
                  </span>
                  <span className="font-medium tabular-nums text-foreground">
                    {stats.completed}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span className="size-2 rounded-full bg-rose-400" />
                    Failed / Stopped
                  </span>
                  <span className="font-medium tabular-nums text-foreground">
                    {stats.failed}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span className="size-2 rounded-full bg-amber-400" />
                    Active / Queued
                  </span>
                  <span className="font-medium tabular-nums text-foreground">
                    {stats.active}
                  </span>
                </div>
              </div>
            </div>

            {/* Execution Mode Stacked Bar */}
            <div className="space-y-1.5 border-t border-border/60 pt-3">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Run Mode Distribution</span>
                <span className="tabular-nums">{modeMixTotal} runs</span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-elevation2">
                {workflowPct > 0 ? (
                  <div
                    style={{ width: `${workflowPct}%` }}
                    className="bg-indigo-400 transition-all"
                    title={`Workflows: ${workflowCount}`}
                  />
                ) : null}
                {taskPct > 0 ? (
                  <div
                    style={{ width: `${taskPct}%` }}
                    className="bg-cyan-400 transition-all"
                    title={`Tasks: ${taskCount}`}
                  />
                ) : null}
                {autonomousPct > 0 ? (
                  <div
                    style={{ width: `${autonomousPct}%` }}
                    className="bg-violet-400 transition-all"
                    title={`Autonomous / Agent: ${autonomousCount}`}
                  />
                ) : null}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-indigo-400" />
                  Workflows ({workflowCount})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-cyan-400" />
                  Tasks ({taskCount})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-violet-400" />
                  Autonomous ({autonomousCount})
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export { ExecutionAnalyticsCharts };
