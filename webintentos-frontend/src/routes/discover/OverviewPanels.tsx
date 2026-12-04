import { useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import { QueryClientContext, useQuery } from "@tanstack/react-query";
import {
  ActivityLogIcon,
  ArrowRightIcon,
  CheckCircledIcon,
  ClockIcon,
  CrossCircledIcon,
  DesktopIcon,
  LightningBoltIcon,
  PlayIcon,
  ReloadIcon,
  RocketIcon,
} from "@radix-ui/react-icons";

import { getClient } from "@/api/AxiosClient";
import { Status, TaskRunListItem, TaskRunType } from "@/api/types";
import { Pill, StatusBadge } from "@/components/StatusBadge";
import { ExecutionAnalyticsCharts } from "./ExecutionAnalyticsCharts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCredentialGetter } from "@/hooks/useCredentialGetter";
import { useRunsQuery } from "@/hooks/useRunsQuery";
import { useWorkflowStudioEnabled } from "@/hooks/useWorkflowStudioEnabled";
import { useBrowserSessionsQuery } from "@/routes/browserSessions/hooks/useBrowserSessionsQuery";
import { workflowEditorPath } from "@/routes/workflows/studioNavigation";
import type { WorkflowApiResponse } from "@/routes/workflows/types/workflowTypes";
import { basicLocalTimeFormat, formatExecutionTime } from "@/util/timeFormat";
import { cn } from "@/util/utils";

function getRunPath(run: TaskRunListItem): string {
  switch (run.task_run_type) {
    case TaskRunType.TaskV1:
    case TaskRunType.OpenaiCua:
    case TaskRunType.AnthropicCua:
    case TaskRunType.UiTars:
      return `/tasks/${run.run_id}/actions`;
    default:
      return `/runs/${run.run_id}`;
  }
}

function getRunDurationLabel(run: TaskRunListItem): string | null {
  if (!run.started_at || !run.finished_at) {
    return null;
  }
  return formatExecutionTime(run.started_at, run.finished_at);
}

function getRunTypeLabel(runType: TaskRunType): string {
  switch (runType) {
    case TaskRunType.WorkflowRun:
      return "Workflow";
    case TaskRunType.TaskV2:
      return "Autonomous";
    case TaskRunType.TaskV1:
      return "Task";
    default:
      return "Agent";
  }
}

function timelineDotClass(status: string): string {
  switch (status) {
    case Status.Completed:
      return "bg-emerald-400 ring-emerald-400/20";
    case Status.Failed:
    case Status.Terminated:
    case Status.TimedOut:
      return "bg-rose-400 ring-rose-400/20";
    case Status.Running:
    case Status.Queued:
    case Status.Created:
      return "bg-amber-400 ring-amber-400/20";
    default:
      return "bg-slate-400 ring-slate-400/20";
  }
}

function OverviewPanelsContent() {
  const credentialGetter = useCredentialGetter();
  const studioEnabled = useWorkflowStudioEnabled();

  const { data: runs = [], isLoading: runsLoading } = useRunsQuery({
    page: 1,
    pageSize: 50,
  });

  const { data: browserSessions = [], isLoading: sessionsLoading } =
    useBrowserSessionsQuery(1, 5);

  const { data: workflows = [], isLoading: workflowsLoading } = useQuery<
    Array<WorkflowApiResponse>
  >({
    queryKey: ["overview-workflow-shortcuts"],
    queryFn: async () => {
      const client = await getClient(credentialGetter);
      const params = new URLSearchParams({
        page: "1",
        page_size: "4",
        only_workflows: "true",
      });
      return client.get("/workflows", { params }).then((res) => res.data);
    },
  });

  const stats = useMemo(() => {
    let completed = 0;
    let failed = 0;
    let active = 0;

    for (const run of runs) {
      if (run.status === Status.Completed) {
        completed += 1;
      } else if (
        run.status === Status.Failed ||
        run.status === Status.Terminated ||
        run.status === Status.TimedOut
      ) {
        failed += 1;
      } else if (
        run.status === Status.Running ||
        run.status === Status.Queued ||
        run.status === Status.Created ||
        run.status === Status.Paused
      ) {
        active += 1;
      }
    }

    const finished = completed + failed;
    const successRate =
      finished > 0 ? Math.round((completed / finished) * 100) : null;

    return {
      total: runs.length,
      completed,
      failed,
      active,
      successRate,
    };
  }, [runs]);

  const recentTasks = useMemo(() => runs.slice(0, 6), [runs]);
  const timelineRuns = useMemo(() => runs.slice(0, 6), [runs]);

  return (
    <div className="w-full space-y-6">
      {/* Task Statistics */}
      <section aria-label="Execution statistics">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="wios-surface p-4">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Recent Tasks</span>
              <RocketIcon className="size-3.5 text-brand" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              {runsLoading ? (
                <Skeleton className="h-7 w-12" />
              ) : (
                <span className="text-2xl font-semibold tracking-tight text-foreground">
                  {stats.total}
                </span>
              )}
              <span className="text-[11px] text-muted-foreground">
                latest window
              </span>
            </div>
          </div>

          <div className="wios-surface p-4">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Completed</span>
              <CheckCircledIcon className="size-3.5 text-emerald-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              {runsLoading ? (
                <Skeleton className="h-7 w-12" />
              ) : (
                <span className="text-2xl font-semibold tracking-tight text-foreground">
                  {stats.completed}
                </span>
              )}
              {stats.successRate !== null ? (
                <span className="text-[11px] text-emerald-400">
                  {stats.successRate}% pass
                </span>
              ) : null}
            </div>
          </div>

          <div className="wios-surface p-4">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Failed / Stopped</span>
              <CrossCircledIcon className="size-3.5 text-rose-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              {runsLoading ? (
                <Skeleton className="h-7 w-12" />
              ) : (
                <span className="text-2xl font-semibold tracking-tight text-foreground">
                  {stats.failed}
                </span>
              )}
              <span className="text-[11px] text-muted-foreground">
                needs review
              </span>
            </div>
          </div>

          <div className="wios-surface p-4">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Active / Queued</span>
              <ReloadIcon
                className={cn("size-3.5 text-amber-400", {
                  "animate-spin": stats.active > 0,
                })}
              />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              {runsLoading ? (
                <Skeleton className="h-7 w-12" />
              ) : (
                <span className="text-2xl font-semibold tracking-tight text-foreground">
                  {stats.active}
                </span>
              )}
              <span className="text-[11px] text-muted-foreground">
                in flight
              </span>
            </div>
          </div>
        </div>
      </section>

      <ExecutionAnalyticsCharts
        runs={runs}
        isLoading={runsLoading}
        stats={stats}
      />

      {/* Recent Tasks + Execution Activity Timeline */}
      <div className="grid gap-4 lg:grid-cols-5">
        <section
          aria-label="Recent tasks"
          className="wios-surface flex flex-col p-5 lg:col-span-3"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Recent Tasks
              </h2>
              <p className="text-xs text-muted-foreground">
                Latest browser automations and run outcomes
              </p>
            </div>
            <Button asChild variant="ghost" size="sm" className="h-7 text-xs">
              <Link to="/runs">
                View all
                <ArrowRightIcon className="ml-1 size-3" />
              </Link>
            </Button>
          </div>

          {runsLoading ? (
            <div className="space-y-2.5">
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
            </div>
          ) : recentTasks.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border/80 bg-slate-elevation1/60 p-6 text-center">
              <p className="text-sm font-medium text-foreground">
                No tasks executed yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Describe an automation goal above to launch your first browser
                task.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentTasks.map((run) => (
                <Link
                  key={run.run_id}
                  to={getRunPath(run)}
                  className="group flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-slate-elevation1/80 px-3.5 py-2.5 transition-colors hover:border-border hover:bg-slate-elevation2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-foreground group-hover:text-brand">
                        {run.title || run.run_id}
                      </span>
                      <Pill tone="neutral" className="text-[10px]">
                        {getRunTypeLabel(run.task_run_type)}
                      </Pill>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                      {run.run_id} · {basicLocalTimeFormat(run.created_at)}
                    </p>
                  </div>
                  <StatusBadge
                    status={run.status as Status}
                    alwaysShowLabel
                    className="shrink-0"
                  />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section
          aria-label="Execution activity timeline"
          className="wios-surface flex flex-col p-5 lg:col-span-2"
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ActivityLogIcon className="size-4 text-brand" />
              <h2 className="text-sm font-semibold text-foreground">
                Activity Timeline
              </h2>
            </div>
            <span className="text-[11px] text-muted-foreground">Live feed</span>
          </div>

          {runsLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : timelineRuns.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border/80 bg-slate-elevation1/60 p-6 text-center text-xs text-muted-foreground">
              Execution events will appear here as tasks run.
            </div>
          ) : (
            <ol className="relative ml-2 space-y-4 border-l border-border/80 pl-4">
              {timelineRuns.map((run) => {
                const duration = getRunDurationLabel(run);
                return (
                  <li key={run.run_id} className="relative">
                    <span
                      className={cn(
                        "absolute -left-[21px] top-1.5 size-2.5 rounded-full ring-4",
                        timelineDotClass(run.status),
                      )}
                    />
                    <Link to={getRunPath(run)} className="group block min-w-0">
                      <p className="truncate text-xs font-medium text-foreground group-hover:text-brand">
                        {run.title || run.run_id}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="capitalize">
                          {run.status.replace("_", " ")}
                        </span>
                        {duration ? (
                          <span className="inline-flex items-center gap-1">
                            <ClockIcon className="size-3" />
                            {duration}
                          </span>
                        ) : null}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      {/* Browser Sessions + Workflow Shortcuts */}
      <div className="grid gap-4 md:grid-cols-2">
        <section
          aria-label="Recent browser sessions"
          className="wios-surface flex flex-col p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DesktopIcon className="size-4 text-brand" />
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Recent Browser Sessions
                </h2>
                <p className="text-xs text-muted-foreground">
                  Managed and external browser runtimes
                </p>
              </div>
            </div>
            <Button asChild variant="ghost" size="sm" className="h-7 text-xs">
              <Link to="/browser-sessions">
                Manage
                <ArrowRightIcon className="ml-1 size-3" />
              </Link>
            </Button>
          </div>

          {sessionsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-11 w-full rounded-lg" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
          ) : browserSessions.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border/80 bg-slate-elevation1/60 p-5 text-center text-xs text-muted-foreground">
              No recent browser sessions recorded.
            </div>
          ) : (
            <div className="space-y-2">
              {browserSessions.map((session) => {
                const isOpen =
                  session.completed_at === null && session.started_at !== null;
                return (
                  <Link
                    key={session.browser_session_id}
                    to={`/browser-session/${session.browser_session_id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-slate-elevation1/80 px-3.5 py-2.5 transition-colors hover:border-border hover:bg-slate-elevation2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-medium text-foreground">
                        {session.browser_session_id}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {session.browser_type ?? "chromium"} · {session.source}
                      </p>
                    </div>
                    <Pill tone={isOpen ? "success" : "neutral"}>
                      {isOpen ? "Active" : "Closed"}
                    </Pill>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section
          aria-label="Workflow shortcuts"
          className="wios-surface flex flex-col p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LightningBoltIcon className="size-4 text-brand" />
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Workflow Shortcuts
                </h2>
                <p className="text-xs text-muted-foreground">
                  Jump into saved multi-step workflows
                </p>
              </div>
            </div>
            <Button asChild variant="ghost" size="sm" className="h-7 text-xs">
              <Link to="/agents">
                Studio
                <ArrowRightIcon className="ml-1 size-3" />
              </Link>
            </Button>
          </div>

          {workflowsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-11 w-full rounded-lg" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
          ) : workflows.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/80 bg-slate-elevation1/60 p-5 text-center">
              <p className="text-xs text-muted-foreground">
                No saved workflows yet. Create one in Workflow Studio or pick a
                template below.
              </p>
              <Button asChild size="sm" variant="secondary">
                <Link to="/agents">Open Workflow Studio</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {workflows.map((workflow) => (
                <div
                  key={workflow.workflow_permanent_id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-slate-elevation1/80 px-3.5 py-2.5"
                >
                  <Link
                    to={workflowEditorPath(
                      workflow.workflow_permanent_id,
                      studioEnabled,
                    )}
                    className="min-w-0 flex-1 text-sm font-medium text-foreground hover:text-brand"
                  >
                    <p className="truncate">{workflow.title}</p>
                    <p className="truncate text-[11px] font-normal text-muted-foreground">
                      {workflow.workflow_definition.blocks.length} blocks
                    </p>
                  </Link>
                  <Button
                    asChild
                    size="sm"
                    variant="secondary"
                    className="h-7 px-2.5 text-xs"
                  >
                    <Link to={`/agents/${workflow.workflow_permanent_id}/run`}>
                      <PlayIcon className="mr-1 size-3" />
                      Run
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function OverviewPanels() {
  const queryClient = useContext(QueryClientContext);
  if (!queryClient) {
    return null;
  }
  return <OverviewPanelsContent />;
}

export { OverviewPanels, OverviewPanelsContent };
