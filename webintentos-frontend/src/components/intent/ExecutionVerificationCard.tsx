import {
  CheckCircledIcon,
  CrossCircledIcon,
  ExclamationTriangleIcon,
  EyeOpenIcon,
} from "@radix-ui/react-icons";

import { Action, StepApiResponse, TaskApiResponse } from "@/api/types";
import { ActionScreenshot } from "@/routes/tasks/detail/ActionScreenshot";
import { ZoomableImage } from "@/components/ZoomableImage";
import { cn } from "@/util/utils";
import { verifyTaskExecution } from "./executionVerification";

type Props = {
  task: TaskApiResponse;
  steps?: Array<StepApiResponse>;
  actions?: Array<Action | null>;
};

function ShieldBadge({ status }: { status: "verified" | "partial" | "failed" }) {
  if (status === "verified") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
        <CheckCircledIcon className="size-3.5" />
        Outcome Verified
      </span>
    );
  }
  if (status === "partial") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-300">
        <ExclamationTriangleIcon className="size-3.5" />
        Partial / Needs Review
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-rose-300">
      <CrossCircledIcon className="size-3.5" />
      Verification Failed
    </span>
  );
}

function ExecutionVerificationCard({ task, steps, actions }: Props) {
  const result = verifyTaskExecution(task, steps, actions);

  return (
    <section
      aria-label="Execution verification"
      className={cn(
        "wios-surface space-y-4 p-5",
        result.status === "verified" && "border-emerald-500/30",
        result.status === "partial" && "border-amber-500/30",
        result.status === "failed" && "border-rose-500/30",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <EyeOpenIcon className="size-4 text-brand" />
          <h2 className="text-sm font-semibold text-foreground">
            Execution Verification
          </h2>
        </div>
        <ShieldBadge status={result.status} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="rounded-lg border border-border/70 bg-slate-elevation1 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Requested Outcome
            </p>
            <p className="mt-1 text-xs leading-relaxed text-foreground">
              {result.requestedOutcome}
            </p>
          </div>

          <div className="rounded-lg border border-border/70 bg-slate-elevation1 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Observed Outcome
            </p>
            <p className="mt-1 break-words text-xs leading-relaxed text-foreground">
              {result.observedOutcome}
            </p>
          </div>

          {result.failureReason ? (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-400">
                Verification Failure Reason
              </p>
              <p className="mt-1 text-xs leading-relaxed text-foreground">
                {result.failureReason}
              </p>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col rounded-lg border border-border/70 bg-slate-elevation1 p-3.5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Evidence Screenshot
          </p>
          {result.evidenceArtifactId && result.evidenceStepId ? (
            <div className="overflow-hidden rounded border border-border/60 bg-background">
              <ActionScreenshot
                artifactId={result.evidenceArtifactId}
                stepId={result.evidenceStepId}
                index={result.evidenceActionIndex ?? 0}
                taskStatus={task.status}
              />
            </div>
          ) : result.evidenceScreenshotUrl ? (
            <div className="overflow-hidden rounded border border-border/60 bg-background">
              <ZoomableImage
                src={result.evidenceScreenshotUrl}
                alt="Final execution evidence screenshot"
              />
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center rounded border border-dashed border-border/70 p-4 text-center text-xs text-muted-foreground">
              No final screenshot artifact recorded for this run.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export { ExecutionVerificationCard };
