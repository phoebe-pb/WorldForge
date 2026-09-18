import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { World } from "../../src/types";
import { UserProfile } from "../../src/views/UserProfile";

const worldA: World = { id: "w1", name: "Elyria", description: "", visibility: "private", role: "owner", updated_at: "2026-01-01T00:00:00Z" };
const worldB: World = { id: "w2", name: "Duskmere", description: "", visibility: "private", role: "editor", updated_at: "2026-01-01T00:00:00Z" };

function renderProfile(overrides: Partial<Parameters<typeof UserProfile>[0]> = {}) {
  const callbacks = { onCreateWorld: vi.fn(), onOpenWorld: vi.fn(), onSetActiveView: vi.fn() };
  render(
    <UserProfile
      collaboratorCount={2}
      ownedWorldCount={1}
      unreadNotificationCount={0}
      worlds={[worldA, worldB]}
      {...callbacks}
      {...overrides}
    />,
  );
  return callbacks;
}

describe("UserProfile", () => {
  it("shows owned world and collaborator counts", () => {
    renderProfile();

    const worldsCount = screen.getByText("Worlds").previousElementSibling;
    expect(worldsCount).toHaveTextContent("1");
    const collaborationsCount = screen.getByText("Collaborations").previousElementSibling;
    expect(collaborationsCount).toHaveTextContent("2");
  });

  it("lists up to 3 worlds as cards", () => {
    renderProfile();

    expect(screen.getByRole("heading", { name: "Elyria" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Duskmere" })).toBeInTheDocument();
  });

  it("labels an owned world as Owner and a non-owned one as Collaborator", () => {
    renderProfile();

    const elyriaCard = screen.getByRole("heading", { name: "Elyria" }).closest("button");
    expect(elyriaCard).toHaveTextContent("Owner");
    const duskmereCard = screen.getByRole("heading", { name: "Duskmere" }).closest("button");
    expect(duskmereCard).toHaveTextContent("Collaborator");
  });

  it("opens a world when its card is clicked", async () => {
    const user = userEvent.setup();
    const { onOpenWorld } = renderProfile();

    await user.click(screen.getByRole("heading", { name: "Elyria" }));

    expect(onOpenWorld).toHaveBeenCalledWith(worldA);
  });

  it("triggers world creation from the create-world card", async () => {
    const user = userEvent.setup();
    const { onCreateWorld } = renderProfile();

    await user.click(screen.getByText("Create New World"));

    expect(onCreateWorld).toHaveBeenCalledTimes(1);
  });

  it("navigates back to the dashboard", async () => {
    const user = userEvent.setup();
    const { onSetActiveView } = renderProfile();

    await user.click(screen.getByText("← Back to Dashboard"));

    expect(onSetActiveView).toHaveBeenCalledWith("home");
  });

  it("navigates to World Management from 'View all'", async () => {
    const user = userEvent.setup();
    const { onSetActiveView } = renderProfile();

    const worldsHeader = screen.getByRole("heading", { name: "My Worlds" }).closest("header")!;
    await user.click(within(worldsHeader).getByText("View all"));

    expect(onSetActiveView).toHaveBeenCalledWith("worlds");
  });
});
