import {
  Action,
  Status,
  StepApiResponse,
  TaskApiResponse,
} from "@/api/types";

export type VerificationStatus = "verified" | "partial" | "failed";

export type ExecutionVerificationResult = {
  status: VerificationStatus;
  requestedOutcome: string;
  observedOutcome: string;
  evidenceArtifactId: string | null;
  evidenceStepId: string | null;
  evidenceActionIndex: number | null;
  evidenceScreenshotUrl: string | null;
  failureReason: string | null;
};

function hasExtractedContent(value: TaskApiResponse["extracted_information"]): boolean {
  if (value === null || value === undefined) {
    return false;
  }
  if (typeof value === "string") {
    return value.trim().length > 0;
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (typeof value === "object") {
    return Object.keys(value).length > 0;
  }
  return true;
}

function summarizeExtractedInformation(
  value: TaskApiResponse["extracted_information"],
): string {
  if (typeof value === "string") {
    return value.length > 260 ? `${value.slice(0, 257)}...` : value;
  }
  const serialized = JSON.stringify(value);
  if (!serialized) {
    return "Structured output captured.";
  }
  return serialized.length > 260
    ? `${serialized.slice(0, 257)}...`
    : serialized;
}

export function verifyTaskExecution(
  task: TaskApiResponse,
  steps?: Array<StepApiResponse>,
  actions?: Array<Action | null>,
): ExecutionVerificationResult {
  const requestedOutcome =
    [
      task.request.navigation_goal,
      task.request.data_extraction_goal,
      task.request.title,
    ]
      .filter((v): v is string => Boolean(v && v.trim()))
      .join(" — ") || "Complete browser automation task";

  const nonNullActions = (actions ?? []).filter(
    (item): item is Action => item !== null,
  );
  const latestWithScreenshot = [...nonNullActions]
    .reverse()
    .find((item) => Boolean(item.screenshotArtifactId));
  const lastAction = nonNullActions[nonNullActions.length - 1] ?? null;

  const evidenceArtifactId =
    latestWithScreenshot?.screenshotArtifactId ?? null;
  const evidenceStepId =
    latestWithScreenshot?.stepId ??
    lastAction?.stepId ??
    steps?.[steps.length - 1]?.step_id ??
    null;
  const evidenceActionIndex =
    latestWithScreenshot?.index ?? lastAction?.index ?? null;
  const evidenceScreenshotUrl = task.screenshot_url ?? null;

  const expectsExtraction = Boolean(
    task.request.data_extraction_goal?.trim() ||
      task.request.extracted_information_schema,
  );
  const extractedPresent = hasExtractedContent(task.extracted_information);
  const hadFailedAction = nonNullActions.some((action) => !action.success);

  if (task.status !== Status.Completed) {
    const failureReason =
      task.failure_reason ??
      (task.status === Status.Canceled
        ? "Task was canceled before completion."
        : `Task ended with status "${task.status}".`);
    return {
      status: "failed",
      requestedOutcome,
      observedOutcome:
        lastAction?.summary?.outcome ??
        "The task did not reach a completed state.",
      evidenceArtifactId,
      evidenceStepId,
      evidenceActionIndex,
      evidenceScreenshotUrl,
      failureReason,
    };
  }

  if (expectsExtraction && !extractedPresent) {
    return {
      status: "partial",
      requestedOutcome,
      observedOutcome:
        lastAction?.summary?.outcome ??
        "Browser execution finished, but no extracted information was returned.",
      evidenceArtifactId,
      evidenceStepId,
      evidenceActionIndex,
      evidenceScreenshotUrl,
      failureReason:
        "An extraction goal or schema was requested, but extracted_information is empty.",
    };
  }

  const observedOutcome = extractedPresent
    ? `Captured requested output: ${summarizeExtractedInformation(task.extracted_information)}`
    : (lastAction?.summary?.outcome ??
      `Completed ${steps?.length ?? 0} step(s) and ${nonNullActions.length} browser action(s) without errors.`);

  if (hadFailedAction) {
    return {
      status: "partial",
      requestedOutcome,
      observedOutcome,
      evidenceArtifactId,
      evidenceStepId,
      evidenceActionIndex,
      evidenceScreenshotUrl,
      failureReason:
        "Task completed, though one or more intermediate actions failed and required recovery.",
    };
  }

  return {
    status: "verified",
    requestedOutcome,
    observedOutcome,
    evidenceArtifactId,
    evidenceStepId,
    evidenceActionIndex,
    evidenceScreenshotUrl,
    failureReason: null,
  };
}
