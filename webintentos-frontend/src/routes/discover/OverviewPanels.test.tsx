// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Status, TaskRunType } from "@/api/types";
import { OverviewPanels } from "./OverviewPanels";

vi.mock("@/hooks/useRunsQuery", () => ({
  useRunsQuery: () => ({
    isLoading: false,
    data: [
      {
        task_run_id: "tr_1",
        task_run_type: TaskRunType.TaskV1,
        run_id: "tsk_1001",
        title: "Extract Q4 pricing",
        status: Status.Completed,
        started_at: "2026-12-01T10:00:00Z",
        finished_at: "2026-12-01T10:01:15Z",
        created_at: "2026-12-01T10:00:00Z",
        workflow_permanent_id: null,
        workflow_deleted: false,
        script_run: false,
        searchable_text: null,
        attempt: 1,
        retry_pending: false,
        next_attempt_at: null,
      },
      {
        task_run_id: "tr_2",
        task_run_type: TaskRunType.WorkflowRun,
        run_id: "wr_2002",
        title: "Sync CRM contacts",
        status: Status.Failed,
        started_at: "2026-12-01T09:00:00Z",
        finished_at: "2026-12-01T09:00:30Z",
        created_at: "2026-12-01T09:00:00Z",
        workflow_permanent_id: "wpid_1",
        workflow_deleted: false,
        script_run: false,
        searchable_text: null,
        attempt: 1,
        retry_pending: false,
        next_attempt_at: null,
      },
    ],
  }),
}));

vi.mock("@/routes/browserSessions/hooks/useBrowserSessionsQuery", () => ({
  useBrowserSessionsQuery: () => ({
    isLoading: false,
    data: [
      {
        browser_session_id: "pbs_active_1",
        browser_address: null,
        completed_at: null,
        downloaded_files: null,
        recordings: null,
        runnable_id: "tsk_1001",
        runnable_type: "task",
        started_at: "2026-12-01T10:00:00Z",
        status: "active",
        timeout: 60,
        browser_type: "chrome",
        vnc_streaming_supported: true,
        source: "managed",
      },
    ],
  }),
}));

vi.mock("@/api/AxiosClient", () => ({
  getClient: async () => ({
    get: async () => ({
      data: [
        {
          workflow_permanent_id: "wpid_1",
          title: "Daily Competitor Check",
          workflow_definition: {
            blocks: [{ label: "step_1" }],
            parameters: [],
          },
        },
      ],
    }),
  }),
}));

vi.mock("@/hooks/useCredentialGetter", () => ({
  useCredentialGetter: () => undefined,
}));

vi.mock("@/hooks/useWorkflowStudioEnabled", () => ({
  useWorkflowStudioEnabled: () => true,
}));

afterEach(() => {
  cleanup();
});

describe("OverviewPanels", () => {
  it("renders real task statistics, recent tasks, browser sessions, and workflow shortcuts", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <OverviewPanels />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText("50% pass")).toBeTruthy();
    expect(screen.getByText("50%")).toBeTruthy();
    expect(screen.getByText("Execution Activity Trend")).toBeTruthy();
    expect(screen.getByText("Outcome & Mode Mix")).toBeTruthy();
    expect(
      screen.getByLabelText("7-day task execution bar chart"),
    ).toBeTruthy();
    expect(
      screen.getByLabelText("Execution outcome breakdown chart"),
    ).toBeTruthy();
    expect(screen.getByText("Workflows (1)")).toBeTruthy();
    expect(screen.getByText("Tasks (1)")).toBeTruthy();
    expect(screen.getAllByText("Extract Q4 pricing").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Sync CRM contacts").length).toBeGreaterThan(0);
    const sessionsSection = screen.getByLabelText("Recent browser sessions");
    expect(within(sessionsSection).getByText("pbs_active_1")).toBeTruthy();
    expect(within(sessionsSection).getByText("Active")).toBeTruthy();
    expect(await screen.findByText("Daily Competitor Check")).toBeTruthy();
  });
});
