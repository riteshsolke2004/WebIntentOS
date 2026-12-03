import {
  CheckCircledIcon,
  ExclamationTriangleIcon,
  GlobeIcon,
  LightningBoltIcon,
  PlayIcon,
  ReloadIcon,
} from "@radix-ui/react-icons";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/util/utils";
import type { IntentPreviewData } from "./intentPreview";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preview: IntentPreviewData | null;
  isLoading?: boolean;
  isSubmitting?: boolean;
  onConfirm: () => void;
};

function formatCategoryLabel(category: string): string {
  return category
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function IntentPreviewDialog({
  open,
  onOpenChange,
  preview,
  isLoading = false,
  isSubmitting = false,
  onConfirm,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl border-border bg-card">
        <DialogHeader>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand">
            <LightningBoltIcon className="size-3.5" />
            <span>WebIntentOS Intent Preview</span>
          </div>
          <DialogTitle className="text-lg">
            Review execution plan before running
          </DialogTitle>
          <DialogDescription>
            Confirm the objective, planned browser actions, target websites, and
            any sensitive operations before launching the browser worker.
          </DialogDescription>
        </DialogHeader>

        {isLoading || !preview ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <ReloadIcon className="size-4 animate-spin" />
            <span>Analyzing automation intent...</span>
          </div>
        ) : (
          <div className="space-y-4 py-1 text-sm">
            {/* Objective */}
            <div className="rounded-lg border border-border/80 bg-slate-elevation1 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Objective
              </p>
              <p className="mt-1 font-medium text-foreground">
                {preview.objective}
              </p>
            </div>

            {/* Websites involved */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Websites Involved
              </p>
              {preview.websites_involved.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {preview.websites_involved.map((site) => (
                    <span
                      key={site}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-slate-elevation2 px-2.5 py-1 font-mono text-xs text-foreground"
                    >
                      <GlobeIcon className="size-3 text-brand" />
                      {site}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Target website will be resolved dynamically during planning.
                </p>
              )}
            </div>

            {/* Planned actions */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Planned Actions
              </p>
              <ol className="space-y-1.5 rounded-lg border border-border/70 bg-slate-elevation1 p-3.5">
                {preview.planned_actions.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-xs text-foreground"
                  >
                    <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-brand/20 font-mono text-[10px] font-semibold text-brand">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Expected result */}
            <div className="rounded-lg border border-border/80 bg-slate-elevation1 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Expected Result
              </p>
              <p className="mt-1 text-xs leading-relaxed text-foreground">
                {preview.expected_result}
              </p>
            </div>

            {/* Potentially sensitive actions */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Potentially Sensitive Actions
              </p>
              {preview.sensitive_actions.length > 0 ? (
                <div className="space-y-2">
                  {preview.sensitive_actions.map((warning) => (
                    <div
                      key={`${warning.category}-${warning.matched_phrase}`}
                      className={cn(
                        "flex items-start gap-2.5 rounded-lg border p-3 text-xs",
                        warning.severity === "high"
                          ? "border-rose-500/40 bg-rose-500/10 text-foreground"
                          : "border-amber-500/40 bg-amber-500/10 text-foreground",
                      )}
                    >
                      <ExclamationTriangleIcon
                        className={cn(
                          "mt-0.5 size-4 shrink-0",
                          warning.severity === "high"
                            ? "text-rose-400"
                            : "text-amber-400",
                        )}
                      />
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 font-semibold">
                          <span>{formatCategoryLabel(warning.category)}</span>
                          <span className="rounded bg-background/60 px-1.5 py-0.5 font-mono text-[10px] uppercase">
                            {warning.severity}
                          </span>
                        </div>
                        <p className="text-muted-foreground">{warning.reason}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          Detected signal: &ldquo;{warning.matched_phrase}&rdquo;
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2.5 text-xs text-foreground">
                  <CheckCircledIcon className="size-4 shrink-0 text-emerald-400" />
                  <span>
                    No high-risk transactions, deletions, or form submissions
                    detected in this instruction.
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="secondary"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
          >
            Edit Intent
          </Button>
          <Button
            type="button"
            disabled={isLoading || isSubmitting || !preview}
            onClick={onConfirm}
          >
            {isSubmitting ? (
              <ReloadIcon className="mr-2 size-3.5 animate-spin" />
            ) : (
              <PlayIcon className="mr-2 size-3.5" />
            )}
            Confirm &amp; Execute
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { IntentPreviewDialog };
