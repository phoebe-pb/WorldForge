import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ComingSoon } from "../../src/components/ComingSoon";

describe("ComingSoon", () => {
  it("renders the title, body text, and icon inside the shared top bar", () => {
    render(
      <ComingSoon
        icon={<span data-testid="icon">*</span>}
        title="Agent"
        text="This feature is on its way."
        unreadNotificationCount={2}
        onSetActiveView={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Agent" })).toBeInTheDocument();
    expect(screen.getByText("This feature is on its way.")).toBeInTheDocument();
    expect(screen.getByTestId("icon")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open user profile" })).toBeInTheDocument();
  });
});
