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

describe("Dashboard onboarding", () => {
  it("walks through all seven topics and finishes without navigating", async () => {
    const user = userEvent.setup();
    const { onSetActiveView } = renderDashboard();
    await user.click(screen.getByRole("button", { name: /Learn WorldForge/ }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 7")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back", exact: true })).toBeDisabled();
    for (let step = 2; step <= 7; step++) {
      await user.click(screen.getByRole("button", { name: "Next", exact: true }));
      expect(screen.getByText(`Step ${step} of 7`)).toBeInTheDocument();
    }
    await user.click(screen.getByRole("button", { name: "Back", exact: true }));
    expect(screen.getByText("Step 6 of 7")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next", exact: true }));
    await user.click(screen.getByRole("button", { name: "Finish", exact: true }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onSetActiveView).not.toHaveBeenCalled();
  });

  it("opens the relevant topic and routes Try it now through the feature callback", async () => {
    const user = userEvent.setup();
    const onTryGuide = vi.fn();
    renderDashboard({ onTryGuide });
    await user.click(screen.getByRole("button", { name: /Explore AI Assistant/ }));
    expect(screen.getByText("Step 3 of 7")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Open AI Assistant/ }));
    expect(onTryGuide).toHaveBeenCalledWith("assistant");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Collaborate with Others/ }));
    expect(screen.getByText("Step 4 of 7")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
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

  it("shows the three newest notifications without changing the full list", () => {
    const notifications = [1, 4, 2, 3].map(number => ({ id: `n${number}`, type: "world_invitation", title: `Notice ${number}`, body: `Message ${number}`, is_read: number === 4, created_at: `2026-01-0${number}T00:00:00Z` }));
    renderDashboard({ notifications });
    const titles = Array.from(document.querySelectorAll(".dashboard-notification-preview strong")).map(element => element.textContent);
    expect(titles).toEqual(["Notice 4", "Notice 3", "Notice 2"]);
    expect(screen.queryByText("Notice 1")).not.toBeInTheDocument();
    expect(screen.getByText("Read")).toBeInTheDocument();
    expect(screen.getAllByText("Unread")).toHaveLength(2);
    expect(notifications.map(item => item.id)).toEqual(["n1", "n4", "n2", "n3"]);
  });

  it("shows only the available notifications when there are fewer than three", () => {
    renderDashboard({ notifications: [{ id: "n1", type: "editor_access_request", title: "Request from Bob", body: "Please invite me", requester_name: "Bob", is_read: false, created_at: "2026-01-01T00:00:00Z" }] });
    expect(screen.getByText("Request from Bob")).toBeInTheDocument();
    expect(screen.getByText("Please invite me")).toBeInTheDocument();
    expect(document.querySelectorAll(".dashboard-notification-preview li")).toHaveLength(1);
    expect(document.querySelector(".dashboard-notification-preview .user-avatar")).toHaveTextContent("B");
  });

  it("shows the empty notification state", () => {
    renderDashboard();
    expect(screen.getByText("No notifications")).toBeInTheDocument();
  });

  it("opens a preview notification using the supplied navigation handler", async () => {
    const user = userEvent.setup();
    const notification = { id: "n1", type: "world_invitation", title: "Invitation to Elyria", body: "Join this world", is_read: false, created_at: "2026-01-01T00:00:00Z" };
    const onOpenNotification = vi.fn();
    renderDashboard({ notifications: [notification], onOpenNotification });
    await user.click(screen.getByRole("button", { name: /Invitation to Elyria/ }));
    expect(onOpenNotification).toHaveBeenCalledWith(notification);
  });

  it("navigates to Notifications from 'View all'", async () => {
    const user = userEvent.setup();
    const { onSetActiveView } = renderDashboard();

    await user.click(screen.getByRole("button", { name: "View all notifications" }));

    expect(onSetActiveView).toHaveBeenCalledWith("notifications");
  });
});
