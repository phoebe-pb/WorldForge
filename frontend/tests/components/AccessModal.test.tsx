import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { World, WorldMember, UserSearchResult } from "../../src/types";
import { AccessModal } from "../../src/components/AccessModal";

const world: World = {
  id: "w1",
  name: "Middle Earth",
  description: "",
  visibility: "private_group",
  role: "owner",
  updated_at: "2026-01-01T00:00:00Z",
};

function renderModal(overrides: Partial<Parameters<typeof AccessModal>[0]> = {}) {
  const callbacks = {
    onAddInviteEmail: vi.fn(),
    onClose: vi.fn(),
    onRemoveInviteEmail: vi.fn(),
    onSearchUsers: vi.fn().mockResolvedValue([]),
    onSetMemberRole: vi.fn(),
    onSetVisibility: vi.fn(),
    onSubmit: vi.fn((event: React.FormEvent<HTMLFormElement>) => event.preventDefault()),
  };
  render(
    <AccessModal
      coOwnerEmails={[]}
      currentUserEmail="owner@test.com"
      editorEmails={[]}
      viewerEmails={[]}
      isSubmitting={false}
      members={[{ email: "owner@test.com", role: "owner" }]}
      invitations={[]}
      visibility="private_group"
      world={world}
      {...callbacks}
      {...overrides}
    />,
  );
  return callbacks;
}

describe("AccessModal invite candidate filtering", () => {
  const editor: UserSearchResult = { id: "u1", email: "editor@test.com", display_name: "Editor" };
  const coOwner: UserSearchResult = { id: "u2", email: "co-owner@test.com", display_name: "CoOwner" };
  const outsider: UserSearchResult = { id: "u3", email: "outsider@test.com", display_name: "Outsider" };

  async function openResults(user: ReturnType<typeof userEvent.setup>, label: string) {
    await user.type(screen.getByRole("combobox", { name: label }), "test");
  }

  async function switchToCoOwnerResults(user: ReturnType<typeof userEvent.setup>) {
    await user.selectOptions(screen.getByLabelText(/Invitation role/i), "co_owner");
    await user.click(screen.getByRole("button", { name: "Show matching registered users" }));
    return screen.getByRole("listbox");
  }

  it("still offers an existing editor as a co-owner promotion candidate", async () => {
    const user = userEvent.setup();
    const onSearchUsers = vi.fn().mockResolvedValue([editor, outsider]);
    renderModal({
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: editor.email, role: "editor" },
      ],
      onSearchUsers,
    });

    // Regression guard: the picker used to exclude every existing member
    // from every role's candidate list, hiding a legitimate promotion.
    await openResults(user, "Invite editors");
    await screen.findByText(outsider.email);
    let results = screen.getByRole("listbox");
    expect(within(results).queryByText(editor.email)).not.toBeInTheDocument();
    expect(within(results).getByText(outsider.email)).toBeInTheDocument();

    results = await switchToCoOwnerResults(user);
    expect(within(results).getByText(editor.email)).toBeInTheDocument();
    expect(within(results).getByText(outsider.email)).toBeInTheDocument();
    const existingEditor = within(results).getByRole("option", { name: /editor@test.com/i });
    const autoApprovedBadge = within(existingEditor).getByText("Auto-approved");
    expect(autoApprovedBadge).toBeInTheDocument();
    await user.hover(autoApprovedBadge);
    expect(within(existingEditor).getByRole("tooltip")).toHaveTextContent("already has editor access");
  });

  it("never offers an existing co-owner to either picker", async () => {
    const user = userEvent.setup();
    const onSearchUsers = vi.fn().mockResolvedValue([coOwner, outsider]);
    renderModal({
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: coOwner.email, role: "co_owner" },
      ],
      onSearchUsers,
    });

    await openResults(user, "Invite editors");
    await screen.findByText(outsider.email);
    let results = screen.getByRole("listbox");
    expect(within(results).queryByText(coOwner.email)).not.toBeInTheDocument();

    results = await switchToCoOwnerResults(user);
    expect(within(results).queryByText(coOwner.email)).not.toBeInTheDocument();
  });

  it("excludes a candidate already queued in this form for an equal-or-higher role", async () => {
    const user = userEvent.setup();
    const onSearchUsers = vi.fn().mockResolvedValue([outsider]);
    renderModal({
      coOwnerEmails: [outsider.email],
      onSearchUsers,
    });

    await openResults(user, "Invite editors");
    await waitFor(() => expect(onSearchUsers).toHaveBeenCalledWith("test"));
    let results = screen.getByRole("listbox");
    expect(within(results).queryByRole("option")).not.toBeInTheDocument();

    results = await switchToCoOwnerResults(user);
    expect(within(results).queryByRole("option")).not.toBeInTheDocument();
  });

  it("offers a viewer-only member for both invitation roles", async () => {
    const user = userEvent.setup();
    const onSearchUsers = vi.fn().mockResolvedValue([outsider]);
    renderModal({
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: outsider.email, role: "viewer" },
      ],
      onSearchUsers,
    });

    await openResults(user, "Invite editors");
    let results = screen.getByRole("listbox");
    await waitFor(() => expect(within(results).getByText(outsider.email)).toBeInTheDocument());
    expect(within(results).getByText(outsider.email)).toBeInTheDocument();

    results = await switchToCoOwnerResults(user);
    expect(within(results).getByText(outsider.email)).toBeInTheDocument();
  });
});

describe("AccessModal interactions", () => {
  it("combines the independent visibility and collaboration settings for the API", async () => {
    const user = userEvent.setup();
    const { onSetVisibility } = renderModal();

    await user.selectOptions(screen.getByLabelText(/World Visibility/i), "public");

    expect(onSetVisibility).toHaveBeenCalledWith("public_collaborate");
  });

  it("prevents a co-owner from turning a private collaborative world into owner-only access", () => {
    renderModal({ world: { ...world, role: "co_owner" } });

    expect(screen.getByLabelText(/World Visibility/i)).toBeDisabled();
    const collaborationSelect = screen.getByLabelText(/Collaboration/i);
    expect(collaborationSelect).toBeDisabled();
  });

  it("limits co-owner management to editor invitations and editor/viewer transitions", async () => {
    const user = userEvent.setup();
    renderModal({
      currentUserEmail: "manager@test.com",
      world: { ...world, role: "co_owner" },
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: "manager@test.com", role: "co_owner" },
        { email: "peer@test.com", role: "co_owner" },
        { email: "editor@test.com", role: "editor" },
        { email: "viewer@test.com", role: "viewer" },
      ],
      editorEmails: ["editor@test.com"],
      viewerEmails: ["viewer@test.com"],
      coOwnerEmails: ["manager@test.com", "peer@test.com"],
    });

    expect(screen.getByLabelText(/Invitation role/i)).not.toHaveTextContent("Invite Co-owner");
    expect(screen.queryByRole("button", { name: "Manage access for peer@test.com" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Manage access for editor@test.com" }));
    let menu = screen.getByRole("menu", { name: "Access actions for editor@test.com" });
    expect(within(menu).getByRole("menuitem", { name: "Downgrade to viewer" })).toBeInTheDocument();
    expect(within(menu).queryByRole("menuitem", { name: "Upgrade to co-owner" })).not.toBeInTheDocument();
    expect(within(menu).queryByRole("menuitem", { name: "Remove access" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Manage access for viewer@test.com" }));
    menu = screen.getByRole("menu", { name: "Access actions for viewer@test.com" });
    expect(within(menu).getByRole("menuitem", { name: "Upgrade to editor" })).toBeInTheDocument();
    expect(within(menu).queryByRole("menuitem", { name: "Upgrade to co-owner" })).not.toBeInTheDocument();
  });

  it("submits the form", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderModal();

    await user.click(screen.getByRole("button", { name: "Save access" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("calls onClose from the close button", async () => {
    const user = userEvent.setup();
    const { onClose } = renderModal();

    await user.click(screen.getByRole("button", { name: "Close access settings" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("lets public collaborative worlds choose either invitation role", async () => {
    const user = userEvent.setup();
    renderModal({ visibility: "public_collaborate", world: { ...world, visibility: "public_collaborate" } });

    expect(screen.getByText("Invite editors")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/Invitation role/i), "co_owner");
    expect(screen.getByText("Invite co-owners")).toBeInTheDocument();
  });

  it("searches and selects a collaborator from the same combobox", async () => {
    const user = userEvent.setup();
    const candidate: UserSearchResult = { id: "u3", email: "outsider@test.com", display_name: "Outsider" };
    const onSearchUsers = vi.fn().mockResolvedValue([candidate]);
    const { onAddInviteEmail } = renderModal({ onSearchUsers });

    const inviteBox = screen.getByRole("combobox", { name: "Invite editors" });
    await user.type(inviteBox, "outside");
    await user.click(await screen.findByRole("option", { name: /outsider@test.com/i }));

    expect(onSearchUsers).toHaveBeenCalledWith("outside");
    expect(onAddInviteEmail).toHaveBeenCalledWith("editor", candidate.email);
    expect(inviteBox).toHaveValue("");
  });

  it("shows no invitation controls when collaboration is disabled", () => {
    renderModal({ visibility: "public_view", world: { ...world, visibility: "public_view" } });

    expect(screen.queryByLabelText(/Invitation role/i)).not.toBeInTheDocument();
    expect(screen.getByText("Collaboration disabled")).toBeInTheDocument();
  });

  it("shows pending and rejected invitation activity with sent times", () => {
    renderModal({
      invitations: [
        { id: "i1", email: "pending@test.com", role: "editor", status: "pending", created_at: "2026-09-27T01:30:00Z" },
        { id: "i2", email: "rejected@test.com", role: "co_owner", status: "rejected", created_at: "2026-09-26T02:15:00Z" },
      ],
    });

    expect(screen.getByText("Invitation activity")).toBeInTheDocument();
    expect(screen.getByText("pending@test.com")).toBeInTheDocument();
    expect(screen.getByText("rejected@test.com")).toBeInTheDocument();
    expect(screen.getByText("pending")).toBeInTheDocument();
    expect(screen.getByText("rejected")).toBeInTheDocument();
    expect(screen.getAllByText(/^Sent /)).toHaveLength(2);
  });

  it("shows roles as status badges and opens collaborator actions on demand", async () => {
    const user = userEvent.setup();
    const { onSetMemberRole } = renderModal({
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: "co-owner@test.com", role: "co_owner" },
      ],
      coOwnerEmails: ["co-owner@test.com"],
    });

    expect(screen.queryByRole("combobox", { name: "Role for co-owner@test.com" })).not.toBeInTheDocument();
    expect(screen.getByText("co-owner")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Manage access for co-owner@test.com" }));
    const menu = screen.getByRole("menu", { name: "Access actions for co-owner@test.com" });
    expect(within(menu).getByRole("menuitem", { name: "Downgrade to editor" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Downgrade to viewer" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Remove access" })).toBeInTheDocument();

    await user.click(within(menu).getByRole("menuitem", { name: "Downgrade to editor" }));

    expect(onSetMemberRole).toHaveBeenCalledWith("co-owner@test.com", "editor");
    expect(screen.queryByRole("menu", { name: "Access actions for co-owner@test.com" })).not.toBeInTheDocument();
  });

  it("lets the owner explicitly downgrade a co-owner to viewer in a public world", async () => {
    const user = userEvent.setup();
    renderModal({
      visibility: "public_collaborate",
      world: { ...world, visibility: "public_collaborate" },
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: "co-owner@test.com", role: "co_owner" },
      ],
    });

    await user.click(screen.getByRole("button", { name: "Manage access for co-owner@test.com" }));
    const menu = screen.getByRole("menu", { name: "Access actions for co-owner@test.com" });
    expect(within(menu).getByRole("menuitem", { name: "Downgrade to viewer" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Downgrade to editor" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Remove access" })).toBeInTheDocument();
  });

  it("offers direct upgrades for editors and viewers in Current access", async () => {
    const user = userEvent.setup();
    const { onSetMemberRole } = renderModal({
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: "editor@test.com", role: "editor" },
        { email: "viewer@test.com", role: "viewer" },
      ],
      viewerEmails: ["viewer@test.com"],
      editorEmails: ["editor@test.com"],
    });

    await user.click(screen.getByRole("button", { name: "Manage access for editor@test.com" }));
    let menu = screen.getByRole("menu", { name: "Access actions for editor@test.com" });
    expect(within(menu).getByRole("menuitem", { name: "Upgrade to co-owner" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Downgrade to viewer" })).toBeInTheDocument();

    await user.click(within(menu).getByRole("menuitem", { name: "Upgrade to co-owner" }));
    expect(onSetMemberRole).toHaveBeenCalledWith("editor@test.com", "co_owner");

    await user.click(screen.getByRole("button", { name: "Manage access for viewer@test.com" }));
    menu = screen.getByRole("menu", { name: "Access actions for viewer@test.com" });
    expect(within(menu).getByRole("menuitem", { name: "Upgrade to editor" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Upgrade to co-owner" })).toBeInTheDocument();

    await user.click(within(menu).getByRole("menuitem", { name: "Upgrade to editor" }));
    expect(onSetMemberRole).toHaveBeenCalledWith("viewer@test.com", "editor");
  });

  it("hides direct upgrade actions while collaboration is disabled", async () => {
    const user = userEvent.setup();
    renderModal({
      visibility: "public_view",
      world: { ...world, visibility: "public_view" },
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: "viewer@test.com", role: "viewer" },
      ],
      viewerEmails: ["viewer@test.com"],
    });

    await user.click(screen.getByRole("button", { name: "Manage access for viewer@test.com" }));
    const menu = screen.getByRole("menu", { name: "Access actions for viewer@test.com" });
    expect(within(menu).queryByRole("menuitem", { name: "Upgrade to editor" })).not.toBeInTheDocument();
    expect(within(menu).queryByRole("menuitem", { name: "Upgrade to co-owner" })).not.toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Remove access" })).toBeInTheDocument();
  });

  it("does not let a co-owner change their own access", () => {
    renderModal({
      currentUserEmail: "co-owner@test.com",
      world: { ...world, role: "co_owner" },
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: "co-owner@test.com", role: "co_owner" },
      ],
    });

    expect(screen.getByText("co-owner")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Manage access for co-owner@test.com" })).not.toBeInTheDocument();
  });
});
