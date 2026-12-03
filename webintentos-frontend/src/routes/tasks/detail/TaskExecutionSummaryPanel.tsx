import { Link } from "react-router-dom";
import {
  CheckCircledIcon,
  ClockIcon,
  CrossCircledIcon,
  DesktopIcon,
  ExternalLinkIcon,
  GlobeIcon,
  InfoCircledIcon,
  ReloadIcon,
} from "@radix-ui/react-icons";

import {
  Action,
  ActionTypes,
  Status,
  StepApiResponse,
  TaskApiResponse,
} from "@/api/types";
import { FailureCategoryBadge } from "@/components/FailureCategoryBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { cn } from "@/util/utils";
import { basicLocalTimeFormat, formatExecutionTime } from "@/util/timeFormat";

type Props = {
  task: TaskApiResponse;
  steps?: Array<StepApiResponse>;
  actions?: Array<Action | null>;
  runBasePath: string;
};

function resolveCurrentUrl(
  task: TaskApiResponse,
  actions?: Array<Action | null>,
): string {
  if (actions && actions.length > 0) {
    for (let i = actions.length - 1; i >= 0; i -= 1) {
      const action = actions[i];
      if (!action) continue;
      if (
        action.type === ActionTypes.GotoUrl &&
        action.input &&
        /^https?:\/\//i.test(action.input)
      ) {
        return action.input;
      }
    }
  }
  return task.request.url;
}

function resolveBrowserActivity(
  task: TaskApiResponse,
  steps?: Array<StepApiResponse>,
  actions?: Array<Action | null>,
): { headline: string; detail: string; active: boolean } {
  const stepCount = steps?.length ?? 0;
  const nonNullActions = (actions ?? []).filter(
    (item): item is Action => item !== null,
  );
  const latestAction = nonNullActions[nonNullActions.length - 1];

  switch (task.status) {
    case Status.Running:
      return {
        headline:
          latestAction?.summary?.body?.text ??
          `Executing step ${Math.max(stepCount, 1)} in browser`,
        detail:
          latestAction?.summary?.outcome ??
          "WebIntentOS is observing the page and planning the next browser action.",
        active: true,
      };
    case Status.Queued:
    case Status.Created:
      return {
        headline: "Waiting for browser runtime allocation",
        detail:
          "Task is queued and will begin navigating once a browser worker attaches.",
        active: true,
      };
    case Status.Paused:
      return {
        headline: "Execution paused for user input",
        detail:
          "A verification step or manual input is required before continuing.",
        active: true,
      };
    case Status.Completed:
      return {
        headline: `Completed across ${stepCount} ${stepCount === 1 ? "step" : "steps"} and ${nonNullActions.length} ${nonNullActions.length === 1 ? "action" : "actions"}`,
        detail:
          latestAction?.summary?.outcome ??
          "All planned browser interactions finished and outputs were recorded.",
        active: false,
      };
    case Status.Canceled:
      return {
        headline: "Task canceled by operator",
        detail: `Stopped after ${stepCount} ${stepCount === 1 ? "step" : "steps"}.`,
        active: false,
      };
    default:
      return {
        headline: `Execution stopped (${task.status.replace("_", " ")})`,
        detail:
          latestAction?.summary?.outcome ??
          "Review the execution explanation and step logs below for details.",
        active: false,
      };
  }
}

function TaskExecutionSummaryPanel({
  task,
  steps,
  actions,
  runBasePath,
}: Props) {
  const currentUrl = resolveCurrentUrl(task, actions);
  const activity = resolveBrowserActivity(task, steps, actions);
  const durationLabel = formatExecutionTime(task.created_at, task.modified_at);

  const instruction =
    task.request.navigation_goal ??
    task.request.data_extraction_goal ??
    task.request.title ??
    "Execute browser task";

  const isFailure =
    task.status === Status.Failed ||
    task.status === Status.Terminated ||
    task.status === Status.TimedOut;

  return (
    <section
      aria-label="Task execution overview"
      className="wios-surface space-y-4 p-5"
    >
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Original Instruction */}
        <div className="rounded-lg border border-border/70 bg-slate-elevation1 p-4 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-brand">
              Original Intent
            </span>
            <span className="text-[11px] text-muted-foreground">
              Started {basicLocalTimeFormat(task.created_at)}
            </span>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
            {instruction}
          </p>
          {task.request.data_extraction_goal &&
          task.request.navigation_goal &&
          task.request.data_extraction_goal !== task.request.navigation_goal ? (
            <div className="mt-3 border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">
                Extraction target:{" "}
              </span>
              {task.request.data_extraction_goal}
            </div>
          ) : null}
        </div>

        {/* Browser Activity & Current URL */}
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-border/70 bg-slate-elevation1 p-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <GlobeIcon className="size-3.5 text-brand" />
                Current URL
              </span>
              {durationLabel ? (
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <ClockIcon className="size-3" />
                  {durationLabel}
                </span>
              ) : null}
            </div>
            <a
              href={currentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 truncate font-mono text-xs text-foreground hover:text-brand"
              title={currentUrl}
            >
              <span className="truncate">{currentUrl}</span>
              <ExternalLinkIcon className="size-3 shrink-0" />
            </a>
          </div>

          <div className="space-y-1 border-t border-border/60 pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {activity.active ? (
                  <ReloadIcon className="size-3 animate-spin text-amber-400" />
                ) : (
                  <DesktopIcon className="size-3.5 text-brand" />
                )}
                Browser Activity
              </span>
              {task.browser_session_id ? (
                <Link
                  to={`/browser-session/${task.browser_session_id}`}
                  className="font-mono text-[11px] text-brand hover:underline"
                >
                  Session
                </Link>
              ) : null}
            </div>
            <p className="text-xs font-medium text-foreground">
              {activity.headline}
            </p>
            <p className="line-clamp-2 text-[11px] text-muted-foreground">
              {activity.detail}
            </p>
          </div>
        </div>
      </div>

      {/* Execution Steps Progress Strip */}
      {steps && steps.length > 0 ? (
        <div className="space-y-2 border-t border-border/60 pt-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Execution Steps ({steps.length})
            </span>
            <Link
              to={`${runBasePath}/diagnostics`}
              className="text-xs text-brand hover:underline"
            >
              Open step diagnostics &amp; logs
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {steps.map((step, index) => (
              <Link
                key={step.step_id}
                to={`${runBasePath}/diagnostics?step=${index}`}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg border border-border/70 bg-slate-elevation1 px-2.5 py-1.5 text-xs transition-colors hover:border-border hover:bg-slate-elevation2",
                )}
              >
                {step.status === Status.Completed ? (
                  <CheckCircledIcon className="size-3.5 text-emerald-400" />
                ) : step.status === Status.Failed ? (
                  <CrossCircledIcon className="size-3.5 text-rose-400" />
                ) : (
                  <InfoCircledIcon className="size-3.5 text-amber-400" />
                )}
                <span className="font-medium text-foreground">
                  Step {step.order + 1}
                  {step.retry_index > 0 ? ` (Retry ${step.retry_index})` : ""}
                </span>
                <StatusBadge
                  status={step.status}
                  alwaysShowLabel
                  className="h-5 px-1.5 text-[10px]"
                />
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {/* Completion or Failure Explanation */}
      {task.status === Status.Completed || isFailure ? (
        <div
          className={cn(
            "flex items-start justify-between gap-4 rounded-lg border p-3.5 text-xs",
            task.status === Status.Completed
              ? "border-emerald-500/30 bg-emerald-500/5 text-foreground"
              : "border-rose-500/30 bg-rose-500/5 text-foreground",
          )}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-semibold">
              {task.status === Status.Completed ? (
                <>
                  <CheckCircledIcon className="size-4 text-emerald-400" />
                  <span>Execution Completed</span>
                </>
              ) : (
                <>
                  <CrossCircledIcon className="size-4 text-rose-400" />
                  <span>Execution Explanation</span>
                  <FailureCategoryBadge
                    failureCategory={task.failure_category ?? null}
                  />
                </>
              )}
            </div>
            <p className="text-muted-foreground">
              {task.status === Status.Completed
                ? task.extracted_information !== null
                  ? "Task completed and extracted the structured output below."
                  : "Task completed all required browser actions successfully."
                : (task.failure_reason ??
                  "The task did not complete successfully. Review the action timeline and step logs for failure details.")}
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export { TaskExecutionSummaryPanel };
