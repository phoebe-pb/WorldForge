import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CurrentUser } from "../../src/types";
import { AppTopBar, CurrentUserContext } from "../../src/components/AppTopBar";

function renderWithUser(user: CurrentUser | null, onSetActiveView = vi.fn()) {
  render(
    <CurrentUserContext.Provider value={user}>
      <AppTopBar unreadNotificationCount={0} onSetActiveView={onSetActiveView} />
    </CurrentUserContext.Provider>,
  );
  return onSetActiveView;
}

describe("AppTopBar", () => {
  it("shows the current user's name and initial", () => {
    renderWithUser({ id: "1", email: "alice@test.com", display_name: "Alice" });

    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open user profile" })).toHaveTextContent("A");
  });

  it("falls back to 'User' when there is no current user", () => {
    renderWithUser(null);

    expect(screen.getByText("User")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open user profile" })).toHaveTextContent("U");
  });

  it("falls back to 'User' when the display name is blank", () => {
    renderWithUser({ id: "1", email: "a@test.com", display_name: "   " });

    expect(screen.getByText("User")).toBeInTheDocument();
  });

  it("navigates to the profile view when the avatar is clicked", async () => {
    const user = userEvent.setup();
    const onSetActiveView = renderWithUser({ id: "1", email: "a@test.com", display_name: "Alice" });

    await user.click(screen.getByRole("button", { name: "Open user profile" }));

    expect(onSetActiveView).toHaveBeenCalledWith("profile");
  });
});
