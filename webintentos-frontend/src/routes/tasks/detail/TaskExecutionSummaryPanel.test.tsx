// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { ActionTypes, Status, TaskApiResponse } from "@/api/types";
import { TaskExecutionSummaryPanel } from "./TaskExecutionSummaryPanel";

afterEach(() => {
  cleanup();
});

const baseTask: TaskApiResponse = {
  task_id: "tsk_123",
  status: Status.Running,
  created_at: "2026-12-01T10:00:00Z",
  modified_at: "2026-12-01T10:01:00Z",
  extracted_information: null,
  screenshot_url: null,
  recording_url: null,
  failure_reason: null,
  failure_category: null,
  webhook_failure_reason: null,
  errors: [],
  max_steps_per_run: 50,
  task_v2: null,
  workflow_run_id: null,
  browser_session_id: "pbs_999",
  request: {
    url: "https://example.com",
    navigation_goal: "Search for pricing tiers and summarize the Enterprise plan.",
    data_extraction_goal: "Extract Enterprise plan details.",
  },
};

describe("TaskExecutionSummaryPanel", () => {
  it("renders original intent, resolved current URL from goto_url action, steps, and live activity", () => {
    render(
      <MemoryRouter>
        <TaskExecutionSummaryPanel
          task={baseTask}
          runBasePath="/tasks/tsk_123"
          steps={[
            {
              step_id: "stp_1",
              task_id: "tsk_123",
              created_at: "2026-12-01T10:00:00Z",
              modified_at: "2026-12-01T10:00:20Z",
              input_token_count: 100,
              is_last: false,
              order: 0,
              organization_id: "org_1",
              retry_index: 0,
              status: Status.Completed,
              step_cost: 0.01,
            },
          ]}
          actions={[
            {
              type: ActionTypes.GotoUrl,
              input: "https://example.com/pricing",
              success: true,
              stepId: "stp_1",
              index: 0,
              created_by: "ai",
              summary: {
                body: { text: "Navigate to pricing page", isProse: false },
                outcome: "Loaded pricing tiers",
              },
            },
          ]}
        />
      </MemoryRouter>,
    );

    expect(
      screen.getByText(
        "Search for pricing tiers and summarize the Enterprise plan.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("https://example.com/pricing")).toBeTruthy();
    expect(screen.getByText("Navigate to pricing page")).toBeTruthy();
    expect(screen.getByText("Step 1")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Session" }).getAttribute("href")).toBe(
      "/browser-session/pbs_999",
    );
  });

  it("renders failure explanation when task fails", () => {
    render(
      <MemoryRouter>
        <TaskExecutionSummaryPanel
          task={{
            ...baseTask,
            status: Status.Failed,
            failure_reason: "Login credentials were rejected by the portal.",
          }}
          runBasePath="/tasks/tsk_123"
        />
      </MemoryRouter>,
    );

    expect(screen.getByText("Execution Explanation")).toBeTruthy();
    expect(
      screen.getByText("Login credentials were rejected by the portal."),
    ).toBeTruthy();
  });
});
