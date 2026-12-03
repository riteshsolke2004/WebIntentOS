// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildLocalIntentPreview } from "./intentPreview";
import { IntentPreviewDialog } from "./IntentPreviewDialog";

afterEach(() => {
  cleanup();
});

describe("IntentPreview", () => {
  it("extracts websites, planned actions, and sensitive warnings from prompt", () => {
    const preview = buildLocalIntentPreview(
      "Log in to https://portal.example.com, search for orders, and submit the payment form.",
    );

    expect(preview.websites_involved).toEqual(["https://portal.example.com"]);
    expect(preview.planned_actions.length).toBeGreaterThanOrEqual(3);
    expect(preview.requires_confirmation).toBe(true);
    expect(preview.sensitive_actions.map((w) => w.category)).toContain(
      "financial_transaction",
    );
    expect(preview.sensitive_actions.map((w) => w.category)).toContain(
      "authentication",
    );
  });

  it("renders structured preview and fires onConfirm when user confirms", () => {
    const onConfirm = vi.fn();
    const preview = buildLocalIntentPreview(
      "Open https://docs.example.com, search for API limits, and prepare a summary.",
    );

    render(
      <IntentPreviewDialog
        open
        onOpenChange={vi.fn()}
        preview={preview}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText("WebIntentOS Intent Preview")).toBeTruthy();
    expect(screen.getByText("https://docs.example.com")).toBeTruthy();
    expect(screen.getByText(preview.objective)).toBeTruthy();
    expect(
      screen.getByText(/No high-risk transactions, deletions/i),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Confirm & Execute/i }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
