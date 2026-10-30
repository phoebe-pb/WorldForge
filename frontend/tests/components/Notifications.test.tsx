import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Notification } from "../../src/types";
import { Notifications } from "../../src/views/Notifications";

const now = new Date().toISOString();

function invitation(overrides: Partial<Notification> = {}): Notification {
  return {
    id: "inv-1",
    type: "world_invitation",
    title: "Invitation",
    body: "Join us",
    is_read: false,
    invitation_id: "wi-1",
    invitation_status: "pending",
    invitation_role: "editor",
    inviter_name: "Alice",
    world_name: "Elyria",
    created_at: now,
    ...overrides,
  };
}

function accessRequest(overrides: Partial<Notification> = {}): Notification {
  return {
    id: "req-1",
    type: "editor_access_request",
    title: "Access request",
    body: "",
    is_read: false,
    editor_request_id: "er-1",
    request_status: "pending",
    requester_name: "Bob",
    requester_email: "bob@test.com",
    requester_joined_at: now,
    requester_world_count: 2,
    requester_collaboration_count: 1,
    request_message: "Please let me edit.",
    world_name: "Elyria",
    created_at: now,
    ...overrides,
  };
}

function pullRequest(overrides: Partial<Notification> = {}): Notification {
  return {
    id: "pr-1",
    type: "change_proposal",
    title: "Guard updated",
    body: "Changed summary",
    is_read: false,
    entity_proposal_id: "ep-1",
    proposal_status: "pending",
    proposal_action: "update",
    proposal_target_type: "entity",
    proposal_target_name: "Guard",
    world_name: "Elyria",
    created_at: now,
    ...overrides,
  };
}

function accessUpdate(overrides: Partial<Notification> = {}): Notification {
  return {
    id: "access-1",
    type: "world_access_changed",
    title: "You've been downgraded to viewer access",
    body: "Alice downgraded your access to viewer for Elyria.",
    is_read: false,
    world_id: "w1",
    world_name: "Elyria",
    created_at: now,
    ...overrides,
  };
}

function renderPage(overrides: Partial<Parameters<typeof Notifications>[0]> = {}) {
  const callbacks = {
    onMarkRead: vi.fn(),
    onOpenPullRequests: vi.fn(),
    onRespondInvitation: vi.fn(),
    onReviewEditorRequest: vi.fn(),
    onSetActiveView: vi.fn(),
  };
  render(<Notifications isSubmitting={false} notifications={[]} {...callbacks} {...overrides} />);
  return callbacks;
}

describe("Notifications deep links and direct review", () => {
  it.each(["approved", "rejected", undefined] as const)("renders legacy access request metadata and %s decisions safely", async status => {
    const item = accessRequest({ request_status: status, requester_name: "", requester_joined_at: undefined,
      requester_world_count: undefined, requester_collaboration_count: undefined, request_message: "", world_name: "", is_read: status === "approved" });
    renderPage({ notifications: [item], initialNotification: item });
    expect(screen.getAllByText("Unknown user").length).toBeGreaterThan(0);
    expect(screen.getByText("No message provided.", { selector: ".request-message-box" })).toBeInTheDocument();
    expect(screen.getByText("Created 0 worlds")).toBeInTheDocument();
    expect(screen.getByText("Contributes to 0 worlds")).toBeInTheDocument();
    if (status === "rejected") expect(screen.getAllByText("Declined").length).toBeGreaterThan(0);
  });

  it.each(["approved", "rejected", undefined] as const)("renders %s proposal fallbacks without fabricating target metadata", status => {
    const item = pullRequest({ proposal_status: status, proposal_target_type: undefined, proposal_target_name: "", proposal_action: undefined, world_name: "", body: "" });
    renderPage({ notifications: [item], initialNotification: item });
    expect(screen.getByRole("heading", { name: "Guard updated", level: 3 })).toBeInTheDocument();
    expect(screen.getByText("Proposal request")).toBeInTheDocument();
    expect(screen.getByText("Open the world pull request tab to review the field changes.")).toBeInTheDocument();
    if (status) expect(screen.getAllByText(status === "approved" ? "Approved" : "Declined").length).toBeGreaterThan(0);
  });

  it.each(["accepted", "declined", undefined] as const)("renders %s invitations with absent optional names", async status => {
    const item = invitation({ invitation_status: status, world_name: "", inviter_name: "", invitation_role: undefined });
    renderPage({ notifications: [item], initialNotification: item });
    expect(screen.getByRole("heading", { name: "A world" })).toBeInTheDocument();
    expect(screen.getByText("You were invited")).toBeInTheDocument();
    expect(screen.getByText("Join as an editor")).toBeInTheDocument();
    if (status) expect(screen.getByText(status === "accepted" ? "Accepted" : "Declined")).toBeInTheDocument();
  });
  it.each([
    ["Invitations", invitation()],
    ["Access Requests", accessRequest()],
    ["Pull Requests", pullRequest({ is_read: true })],
  ])("opens a linked %s notification without changing its read state", async (channel, notification) => {
    const callbacks = renderPage({ notifications: [notification], initialNotification: notification });
    expect(await screen.findByRole("button", { name: new RegExp(channel) })).toHaveClass("active");
    expect(callbacks.onMarkRead).not.toHaveBeenCalled();
    expect(callbacks.onRespondInvitation).not.toHaveBeenCalled();
    expect(callbacks.onReviewEditorRequest).not.toHaveBeenCalled();
  });

  it.each([["Accept", "approved"], ["Decline", "rejected"]])("%s reviews an access request from the row without opening the detail panel", async (button, decision) => {
    const item = accessRequest();
    const callbacks = renderPage({ notifications: [item] });
    await userEvent.click(screen.getByRole("button", { name: /Access Requests/ }));
    await userEvent.click(screen.getByRole("button", { name: button, exact: true }));
    expect(callbacks.onReviewEditorRequest).toHaveBeenCalledWith(item, decision);
    expect(screen.queryByRole("button", { name: /Close.*details/ })).not.toBeInTheDocument();
  });

  it("rejects an access request in its linked detail panel and closes it", async () => {
    const item = accessRequest();
    const callbacks = renderPage({ notifications: [item], initialNotification: item });
    const decline = await screen.findAllByRole("button", { name: "Decline", exact: true });
    expect(decline).toHaveLength(2);
    await userEvent.click(decline[1]);
    expect(callbacks.onReviewEditorRequest).toHaveBeenCalledWith(item, "rejected");
    expect(screen.queryByRole("button", { name: /Close.*details/ })).not.toBeInTheDocument();
  });

  it("closes linked pull-request details without opening a world or changing read state", async () => {
    const item = pullRequest();
    const callbacks = renderPage({ notifications: [item], initialNotification: item });
    await userEvent.click(await screen.findByRole("button", { name: "Close pull request details" }));
    expect(screen.queryByRole("button", { name: "Close pull request details" })).not.toBeInTheDocument();
    expect(callbacks.onOpenPullRequests).not.toHaveBeenCalled();
    expect(callbacks.onMarkRead).not.toHaveBeenCalled();
  });
});

describe("Notifications channel switching", () => {
  it("defaults to the Pull Requests channel", () => {
    renderPage({ notifications: [pullRequest()] });

    expect(screen.getByRole("button", { name: /Pull Requests/ })).toHaveClass("active");
    expect(screen.getByRole("heading", { name: "Guard" })).toBeInTheDocument();
  });

  it("switches to Invitations and Access Requests, resetting the detail selection", async () => {
    const user = userEvent.setup();
    renderPage({ notifications: [accessRequest(), invitation()] });

    await user.click(screen.getByRole("button", { name: /Access Requests/ }));
    expect(screen.getByRole("heading", { name: "Bob" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Invitations/ }));
    expect(screen.getByRole("heading", { name: "Elyria" })).toBeInTheDocument();
  });

  it("shows unread counts as channel badges", () => {
    renderPage({ notifications: [invitation(), accessRequest(), pullRequest({ is_read: true })] });

    expect(within(screen.getByRole("button", { name: /Invitations/ })).getByText("1")).toBeInTheDocument();
    expect(within(screen.getByRole("button", { name: /Access Requests/ })).getByText("1")).toBeInTheDocument();
    expect(within(screen.getByRole("button", { name: /Pull Requests/ })).queryByText("1")).not.toBeInTheDocument();
  });
});

describe("Notifications invitations", () => {
  it("shows an empty state with no invitations", async () => {
    const user = userEvent.setup();
    renderPage({});

    await user.click(screen.getByRole("button", { name: /Invitations/ }));

    expect(screen.getByText("No invitations")).toBeInTheDocument();
  });

  it("accepts, declines, and marks an invitation read", async () => {
    const user = userEvent.setup();
    const { onRespondInvitation, onMarkRead } = renderPage({ notifications: [invitation()] });
    await user.click(screen.getByRole("button", { name: /Invitations/ }));

    await user.click(screen.getByRole("button", { name: /Accept/ }));
    expect(onRespondInvitation).toHaveBeenCalledWith(expect.objectContaining({ id: "inv-1" }), "accepted");

    await user.click(screen.getByRole("button", { name: /Decline/ }));
    expect(onRespondInvitation).toHaveBeenCalledWith(expect.objectContaining({ id: "inv-1" }), "rejected");

    await user.click(screen.getByRole("button", { name: "Mark Read" }));
    expect(onMarkRead).toHaveBeenCalledWith(expect.objectContaining({ id: "inv-1" }));
  });

  it("shows a settled invitation's status instead of actions", async () => {
    const user = userEvent.setup();
    renderPage({ notifications: [invitation({ invitation_status: "accepted", is_read: true })] });
    await user.click(screen.getByRole("button", { name: /Invitations/ }));

    expect(screen.getByText("Accepted")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Accept/ })).not.toBeInTheDocument();
  });

  it("lists replies to invitations the user sent, with their own mark-read", async () => {
    const user = userEvent.setup();
    const update: Notification = {
      id: "upd-1",
      type: "world_invitation_response",
      title: "Bob accepted",
      body: "Bob joined Elyria",
      is_read: false,
      created_at: now,
    };
    const { onMarkRead } = renderPage({ notifications: [update] });
    await user.click(screen.getByRole("button", { name: /Invitations/ }));

    expect(screen.getByText("Replies to invitations you sent")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mark read" }));
    expect(onMarkRead).toHaveBeenCalledWith(expect.objectContaining({ id: "upd-1" }));
  });

  it("shows viewer downgrade notices with who, when, and only a mark-read action", async () => {
    const user = userEvent.setup();
    const { onMarkRead, onRespondInvitation } = renderPage({ notifications: [accessUpdate()] });

    await user.click(screen.getByRole("button", { name: /Invitations/ }));

    const section = screen.getByRole("heading", { name: "Access updates" }).nextElementSibling;
    expect(section).not.toBeNull();
    expect(within(section as HTMLElement).getByText("You've been downgraded to viewer access")).toBeInTheDocument();
    expect(within(section as HTMLElement).getByText("Alice downgraded your access to viewer for Elyria.")).toBeInTheDocument();
    expect(within(section as HTMLElement).getByText(/just now|ago/)).toBeInTheDocument();
    expect(within(section as HTMLElement).queryByRole("button", { name: /Accept|Decline/ })).not.toBeInTheDocument();

    await user.click(within(section as HTMLElement).getByRole("button", { name: "Mark read" }));
    expect(onMarkRead).toHaveBeenCalledWith(expect.objectContaining({ id: "access-1" }));
    expect(onRespondInvitation).not.toHaveBeenCalled();
  });
});

describe("Notifications access requests", () => {
  it("filters by tab using unread counts per status", async () => {
    const user = userEvent.setup();
    renderPage({
      notifications: [
        accessRequest({ id: "r1", request_status: "pending" }),
        accessRequest({ id: "r2", request_status: "approved" }),
      ],
    });
    await user.click(screen.getByRole("button", { name: /Access Requests/ }));

    expect(screen.getAllByRole("heading", { name: "Bob" })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: /Approved/ }));
    expect(screen.getAllByRole("heading", { name: "Bob" })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: /^Declined$/ }));
    expect(screen.queryByRole("heading", { name: "Bob" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /All Requests/ }));
    expect(screen.getAllByRole("heading", { name: "Bob" })).toHaveLength(2);
  });

  it("sorts requests by date", async () => {
    const user = userEvent.setup();
    const older = accessRequest({ id: "r1", requester_name: "Older", created_at: "2020-01-01T00:00:00Z" });
    const newer = accessRequest({ id: "r2", requester_name: "Newer", created_at: "2026-01-01T00:00:00Z" });
    renderPage({ notifications: [older, newer] });
    await user.click(screen.getByRole("button", { name: /Access Requests/ }));

    let headings = screen.getAllByRole("heading", { level: 2 }).map((el) => el.textContent);
    expect(headings).toEqual(["Newer", "Older"]);

    await user.selectOptions(screen.getByLabelText("Sort:"), "oldest");
    headings = screen.getAllByRole("heading", { level: 2 }).map((el) => el.textContent);
    expect(headings).toEqual(["Older", "Newer"]);
  });

  it("opens the detail panel and approves/declines from it", async () => {
    const user = userEvent.setup();
    const { onReviewEditorRequest } = renderPage({ notifications: [accessRequest()] });
    await user.click(screen.getByRole("button", { name: /Access Requests/ }));

    await user.click(screen.getByRole("heading", { name: "Bob" }));
    const detailPanel = screen.getByRole("heading", { name: "Request Details" }).closest("aside")!;
    expect(within(detailPanel).getByText("Please let me edit.")).toBeInTheDocument();

    await user.click(within(detailPanel).getByRole("button", { name: /Accept/ }));
    expect(onReviewEditorRequest).toHaveBeenCalledWith(expect.objectContaining({ id: "req-1" }), "approved");
    // Reviewing closes the detail panel again.
    expect(screen.queryByRole("heading", { name: "Request Details" })).not.toBeInTheDocument();
  });

  it("closes the detail panel from its close button", async () => {
    const user = userEvent.setup();
    renderPage({ notifications: [accessRequest()] });
    await user.click(screen.getByRole("button", { name: /Access Requests/ }));
    await user.click(screen.getByRole("heading", { name: "Bob" }));

    await user.click(screen.getByRole("button", { name: "Close request details" }));

    expect(screen.queryByRole("heading", { name: "Request Details" })).not.toBeInTheDocument();
  });

  it("shows an empty state naming the active tab", async () => {
    const user = userEvent.setup();
    renderPage({});
    await user.click(screen.getByRole("button", { name: /Access Requests/ }));

    expect(screen.getByText("No pending access requests")).toBeInTheDocument();
  });
});

describe("Notifications pull requests", () => {
  it("groups conflict/resolved proposals under the pending tab", async () => {
    const user = userEvent.setup();
    renderPage({
      notifications: [
        pullRequest({ id: "p1", proposal_status: "conflict" }),
        pullRequest({ id: "p2", proposal_status: "resolved", proposal_target_name: "Gate" }),
        pullRequest({ id: "p3", proposal_status: "approved", proposal_target_name: "Sword" }),
      ],
    });

    expect(screen.getByRole("heading", { name: "Guard" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Gate" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Sword" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Approved/ }));
    expect(screen.getByRole("heading", { name: "Sword" })).toBeInTheDocument();
  });

  it("opens the pull request detail panel and forwards open/mark-read", async () => {
    const user = userEvent.setup();
    const { onOpenPullRequests, onMarkRead } = renderPage({ notifications: [pullRequest()] });

    await user.click(screen.getByRole("heading", { name: "Guard" }));
    expect(screen.getByRole("heading", { name: "Pull Request" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Open Pull Request/ }));
    expect(onOpenPullRequests).toHaveBeenCalledWith(expect.objectContaining({ id: "pr-1" }));

    await user.click(screen.getByRole("button", { name: "Mark read" }));
    expect(onMarkRead).toHaveBeenCalledWith(expect.objectContaining({ id: "pr-1" }));
  });

  it("hides mark-read in the detail panel once already read", async () => {
    const user = userEvent.setup();
    renderPage({ notifications: [pullRequest({ is_read: true })] });

    await user.click(screen.getByRole("heading", { name: "Guard" }));

    expect(screen.queryByRole("button", { name: "Mark read" })).not.toBeInTheDocument();
  });

  it("disables actions while submitting", async () => {
    const user = userEvent.setup();
    renderPage({ notifications: [pullRequest()], isSubmitting: true });
    await user.click(screen.getByRole("heading", { name: "Guard" }));

    expect(screen.getByRole("button", { name: /Open Pull Request/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Mark read" })).toBeDisabled();
  });
});
