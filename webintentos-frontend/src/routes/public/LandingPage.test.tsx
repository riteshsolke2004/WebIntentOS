// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { LandingPage } from "@/routes/public/LandingPage";

describe("WebIntentOS Public Landing Page", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders landing sections, hero backdrop carousel, and workspace CTAs without login buttons", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/discover" element={<div>Main Interface</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", {
        name: /Tell the Web What You Want/i,
      }),
    ).toBeTruthy();

    expect(screen.queryByRole("link", { name: /^Login$/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /^Sign Up$/i })).toBeNull();

    const workspaceLinks = screen.getAllByRole("link", {
      name: /Open Workspace|Get Started|Launch WebIntentOS/i,
    });
    expect(workspaceLinks.length).toBeGreaterThanOrEqual(3);
    for (const link of workspaceLinks) {
      expect(link.getAttribute("href")).toBe("/discover");
    }

    expect(screen.getByText("Intent-Based Navigation")).toBeTruthy();
    expect(screen.getByText("Pre-Execution Intent Preview")).toBeTruthy();
    expect(screen.getByText("Intelligent Result Verification")).toBeTruthy();
    expect(screen.getByText("Execution History and Artifacts")).toBeTruthy();
    expect(screen.getByText("Enter Your Intent")).toBeTruthy();
    expect(screen.getByText("Verify and View Results")).toBeTruthy();

    expect(screen.getByTestId("hero-backdrop-carousel")).toBeTruthy();
    expect(screen.getByText("01 / 03")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Next background slide" }),
    );
    expect(screen.getByText("02 / 03")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: /Show background slide 3/i }),
    );
    expect(screen.getByText("03 / 03")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Previous background slide" }),
    );
    expect(screen.getByText("02 / 03")).toBeTruthy();
  });

  it("navigates directly to /discover when clicking Get Started", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/discover" element={<div>Main Interface</div>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("link", { name: /Get Started/i }));
    expect(screen.getByText("Main Interface")).toBeTruthy();
  });
});
