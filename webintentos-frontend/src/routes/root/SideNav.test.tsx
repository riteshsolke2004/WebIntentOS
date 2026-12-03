import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SideNav } from "./SideNav";
import { useSidebarStore } from "@/store/SidebarStore";

const mutate = vi.fn();

function LocationProbe() {
  const location = useLocation();
  return (
    <div data-testid="location">
      {location.pathname}
      {location.search}
    </div>
  );
}

vi.mock("posthog-js/react", () => ({
  useFeatureFlagEnabled: () => false,
  usePostHog: () => ({
    capture: vi.fn(),
  }),
}));

vi.mock("@/routes/workflows/hooks/useCreateWorkflowMutation", () => ({
  useCreateWorkflowMutation: () => ({
    isPending: false,
    mutate,
  }),
}));

describe("SideNav", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    useSidebarStore.setState({ collapsed: false });
    mutate.mockClear();
  });

  it("renders the WebIntentOS top-level navigation links", () => {
    render(
      <MemoryRouter>
        <SideNav />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "Overview" }).getAttribute("href")).toBe(
      "/discover",
    );
    expect(screen.getByRole("link", { name: "Tasks" }).getAttribute("href")).toBe(
      "/tasks",
    );
    expect(
      screen.getByRole("button", { name: /Browser Sessions/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /Workflow Studio/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Task History" }).getAttribute("href"),
    ).toBe("/runs");
    // Settings is commented out in SideNav.tsx
    // expect(screen.getByRole("button", { name: /Settings/i })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Settings/i })).toBeNull();
  });

  it("creates a new workflow from Workflow Studio in the sidebar", () => {
    render(
      <MemoryRouter>
        <SideNav />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "New Workflow" }));

    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        _via: "sidebar",
        title: "New Agent",
        workflow_definition: expect.objectContaining({
          blocks: [],
          parameters: [],
        }),
      }),
    );
  });

  it("navigates to the parent route when clicking a collapsed group icon", () => {
    useSidebarStore.setState({ collapsed: true });

    render(
      <MemoryRouter initialEntries={["/discover"]}>
        <SideNav />
        <LocationProbe />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTitle("Workflow Studio"));

    expect(screen.getByTestId("location").textContent).toBe("/agents");
  });

  it("starts Browser Sessions and Settings collapsed by default", () => {
    window.localStorage.clear();

    render(
      <MemoryRouter>
        <SideNav />
      </MemoryRouter>,
    );

    expect(screen.queryByRole("link", { name: "Browser Profiles" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Credentials" })).toBeNull();
  });

  // Settings is commented out in SideNav.tsx
  // it("expands Settings children when stored in localStorage", () => {
  //   window.localStorage.setItem(
  //     "skyvern-sidebar-open-groups",
  //     JSON.stringify({ "/settings": true }),
  //   );
  //
  //   render(
  //     <MemoryRouter>
  //       <SideNav />
  //     </MemoryRouter>,
  //   );
  //
  //   expect(
  //     screen.getByRole("link", { name: "Credentials" }).getAttribute("href"),
  //   ).toBe("/credentials");
  //   expect(
  //     screen.getByRole("link", { name: "About & Credits" }).getAttribute("href"),
  //   ).toBe("/settings#about");
  // });

  it("renders expanded navigation when collapsed override is false despite store", () => {
    useSidebarStore.setState({ collapsed: true });

    render(
      <MemoryRouter>
        <SideNav collapsed={false} />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("button", { name: /Workflow Studio/i }),
    ).toBeTruthy();
    expect(screen.queryByTitle("Workflow Studio")).toBeNull();
  });

  it("shows clickable parent headers in collapsed popout menus", async () => {
    useSidebarStore.setState({ collapsed: true });

    render(
      <MemoryRouter>
        <SideNav />
      </MemoryRouter>,
    );

    fireEvent.pointerDown(screen.getByTitle("Workflow Studio"), {
      button: 0,
      ctrlKey: false,
    });

    expect(
      await screen.findByRole("menuitem", { name: "All Workflows" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("menuitem", { name: "Workflow Studio" }),
    ).toBeTruthy();
  });
});
