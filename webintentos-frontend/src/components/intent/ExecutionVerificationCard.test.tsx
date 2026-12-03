// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ActionTypes, Status, TaskApiResponse } from "@/api/types";
import { ExecutionVerificationCard } from "./ExecutionVerificationCard";

afterEach(() => {
  cleanup();
});

const completedTask: TaskApiResponse = {
  task_id: "tsk_verify_1",
  status: Status.Completed,
  created_at: "2026-12-01T10:00:00Z",
  modified_at: "2026-12-01T10:01:00Z",
  extracted_information: { plan: "Enterprise", price: "$99/mo" },
  screenshot_url: "https://example.com/final.png",
  recording_url: null,
  failure_reason: null,
  failure_category: null,
  webhook_failure_reason: null,
  errors: [],
  max_steps_per_run: 50,
  task_v2: null,
  workflow_run_id: null,
  browser_session_id: null,
  request: {
    url: "https://example.com/pricing",
    navigation_goal: "Find Enterprise pricing",
    data_extraction_goal: "Extract Enterprise plan price",
  },
};

describe("ExecutionVerificationCard", () => {
  it("marks completed task with extracted output as Outcome Verified", () => {
    render(
      <ExecutionVerificationCard
        task={completedTask}
        actions={[
          {
            type: ActionTypes.extract,
            input: "",
            success: true,
            stepId: "stp_1",
            index: 0,
            created_by: "ai",
            summary: {
              body: { text: "Extract pricing", isProse: false },
              outcome: "Extracted Enterprise pricing",
            },
          },
        ]}
      />,
    );

    expect(screen.getByText("Execution Verification")).toBeTruthy();
    expect(screen.getByText("Outcome Verified")).toBeTruthy();
    expect(screen.getByText(/Captured requested output/i)).toBeTruthy();
  });

  it("marks completed task missing requested extraction as Partial / Needs Review", () => {
    render(
      <ExecutionVerificationCard
        task={{
          ...completedTask,
          extracted_information: null,
        }}
      />,
    );

    expect(screen.getByText("Partial / Needs Review")).toBeTruthy();
    expect(screen.getByText("Verification Failure Reason")).toBeTruthy();
  });

  it("marks failed task as Verification Failed with failure reason", () => {
    render(
      <ExecutionVerificationCard
        task={{
          ...completedTask,
          status: Status.Failed,
          extracted_information: null,
          failure_reason: "Target selector timed out.",
        }}
      />,
    );

    expect(screen.getByText("Verification Failed")).toBeTruthy();
    expect(screen.getByText("Target selector timed out.")).toBeTruthy();
  });
});
