// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AboutAttributionCard } from "./AboutAttributionCard";

afterEach(() => {
  cleanup();
});

describe("AboutAttributionCard", () => {
  it("displays WebIntentOS identity, Skyvern fork credit, and AGPL-3.0 links", () => {
    render(<AboutAttributionCard />);

    expect(
      screen.getByText(/About WebIntentOS & Open-Source Attribution/i),
    ).toBeTruthy();
    expect(screen.getByText(/Your intent\. Executed by AI\./i)).toBeTruthy();
    expect(screen.getByText(/modified fork of/i)).toBeTruthy();

    const repoLinks = screen.getAllByRole("link", {
      name: /Skyvern/i,
    }) as HTMLAnchorElement[];
    expect(repoLinks.length).toBeGreaterThanOrEqual(2);
    expect(repoLinks[0]?.href).toContain("github.com/skyvern-ai/skyvern");

    const licenseLink = screen.getByRole("link", {
      name: /View AGPL-3\.0 License Text/i,
    }) as HTMLAnchorElement;
    expect(licenseLink.href).toContain("agpl-3.0");
  });
});
