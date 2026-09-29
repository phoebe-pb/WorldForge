import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { World } from "../../src/types";
import { Dashboard } from "../../src/views/Dashboard";

function world(overrides: Partial<World>): World {
  return {
    id: "w1",
    name: "Elyria",
    description: "A misty realm.",
    visibility: "private",
    role: "owner",
    updated_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

function renderDashboard(overrides: Partial<Parameters<typeof Dashboard>[0]> = {}) {
  const callbacks = { onSelectWorld: vi.fn(), onSetActiveView: vi.fn() };
  render(
    <Dashboard
      editableWorldCount={0}
      ownedWorldCount={1}
      collaboratorCount={2}
      totalWorldCount={1}
      unreadNotificationCount={0}
      viewOnlyWorldCount={0}
      isWorldLoading={false}
      worlds={[world({ id: "w1", name: "Elyria", role: "owner" })]}
      {...callbacks}
      {...overrides}
    />,
  );
  return callbacks;
}

describe("Dashboard worlds section", () => {
  it("shows a loading state while worlds have not loaded yet", () => {
    renderDashboard({ isWorldLoading: true, worlds: [] });

    expect(screen.getByRole("status")).toHaveTextContent("Loading My Worlds...");
  });

  it("shows an empty state with no owned or co-owned worlds", () => {
    renderDashboard({ worlds: [world({ id: "w1", role: "editor" })] });

    expect(screen.getByText("No worlds yet")).toBeInTheDocument();
  });

  it("lists only owned/co-owned worlds, capped at two", () => {
    renderDashboard({
      worlds: [
        world({ id: "w1", name: "Elyria", role: "owner" }),
        world({ id: "w2", name: "Duskmere", role: "co_owner" }),
        world({ id: "w3", name: "Ashvale", role: "owner" }),
        world({ id: "w4", name: "Rivergate", role: "editor" }),
      ],
    });

    expect(screen.getByRole("heading", { name: "Elyria" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Duskmere" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Ashvale" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Rivergate" })).not.toBeInTheDocument();
  });

  it("opens a world card", async () => {
    const user = userEvent.setup();
    const selected = world({ id: "w1", name: "Elyria", role: "owner" });
    const { onSelectWorld } = renderDashboard({ worlds: [selected] });

    await user.click(screen.getByRole("heading", { name: "Elyria" }));

    expect(onSelectWorld).toHaveBeenCalledWith(selected);
  });

  it("navigates to World Management from 'View all worlds'", async () => {
    const user = userEvent.setup();
    const { onSetActiveView } = renderDashboard();

    await user.click(screen.getByText("View all worlds"));

    expect(onSetActiveView).toHaveBeenCalledWith("worlds");
  });
});

describe("Dashboard quick actions", () => {
  it("navigates to the AI assistant, collaboration, and help sections", async () => {
    const user = userEvent.setup();
    const { onSetActiveView } = renderDashboard();

    await user.click(screen.getByRole("button", { name: /Try AI Assistant/ }));
    await user.click(screen.getByRole("button", { name: /Invite Collaborators/ }));
    await user.click(screen.getByRole("button", { name: /View Help Center/ }));

    expect(onSetActiveView).toHaveBeenNthCalledWith(1, "agent");
    expect(onSetActiveView).toHaveBeenNthCalledWith(2, "collaboration");
    expect(onSetActiveView).toHaveBeenNthCalledWith(3, "worlds");
  });
});

describe("Dashboard statistics and notifications", () => {
  it("shows world, collaborator, and owned counts", () => {
    renderDashboard({
      worlds: [world({ id: "w1" }), world({ id: "w2" })],
      collaboratorCount: 5,
      ownedWorldCount: 2,
    });

    expect(screen.getByText("Worlds").nextElementSibling).toHaveTextContent("2");
    expect(screen.getByText("Collaborators").nextElementSibling).toHaveTextContent("5");
    expect(screen.getByText("Owned Worlds").nextElementSibling).toHaveTextContent("2");
  });

  it("does not count discovery-only public worlds as the user's worlds", () => {
    renderDashboard({
      worlds: [
        world({ id: "w1", role: "owner" }),
        world({ id: "w2", role: "viewer", visibility: "public_view", is_member: false }),
      ],
    });

    expect(screen.getByText("Worlds").nextElementSibling).toHaveTextContent("1");
  });

  it("shows a singular unread notification message", () => {
    renderDashboard({ unreadNotificationCount: 1 });

    expect(screen.getByText("1 unread notification.")).toBeInTheDocument();
  });

  it("shows a plural unread notification message", () => {
    renderDashboard({ unreadNotificationCount: 3 });

    expect(screen.getByText("3 unread notifications.")).toBeInTheDocument();
  });

  it("shows a no-notifications message when there are none unread", () => {
    renderDashboard({ unreadNotificationCount: 0 });

    expect(screen.getByText("No unread notifications.")).toBeInTheDocument();
  });

  it("navigates to Notifications from 'View all'", async () => {
    const user = userEvent.setup();
    const { onSetActiveView } = renderDashboard();

    await user.click(screen.getByText("View all"));

    expect(onSetActiveView).toHaveBeenCalledWith("notifications");
  });
});
