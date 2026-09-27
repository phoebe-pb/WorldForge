import { render, screen, within } from "@testing-library/react";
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
    onSetInviteSearchQuery: vi.fn(),
    onSetVisibility: vi.fn(),
    onSubmit: vi.fn((event: React.FormEvent<HTMLFormElement>) => event.preventDefault()),
  };
  render(
    <AccessModal
      coOwnerEmails={[]}
      editorEmails={[]}
      inviteCandidates={[]}
      inviteSearchQuery=""
      isSubmitting={false}
      members={[{ email: "owner@test.com", role: "owner" }]}
      pendingInvitations={[]}
      visibility="private_group"
      world={world}
      {...callbacks}
      {...overrides}
    />,
  );
  return callbacks;
}

function optionTexts(select: HTMLElement) {
  return within(select)
    .getAllByRole("option")
    .map((option) => option.textContent);
}

describe("AccessModal invite candidate filtering", () => {
  const editor: UserSearchResult = { id: "u1", email: "editor@test.com", display_name: "Editor" };
  const coOwner: UserSearchResult = { id: "u2", email: "co-owner@test.com", display_name: "CoOwner" };
  const outsider: UserSearchResult = { id: "u3", email: "outsider@test.com", display_name: "Outsider" };

  it("still offers an existing editor as a co-owner promotion candidate", async () => {
    const user = userEvent.setup();
    renderModal({
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: editor.email, role: "editor" },
      ],
      inviteCandidates: [editor, outsider],
    });

    const editorSelect = screen.getByRole("combobox", { name: /Invite editors/i });

    // Regression guard: the picker used to exclude every existing member
    // from every role's candidate list, hiding a legitimate promotion.
    expect(optionTexts(editorSelect)).not.toContain(editor.email);
    expect(optionTexts(editorSelect)).toContain(outsider.email);
    await user.selectOptions(screen.getByLabelText(/Invitation role/i), "co_owner");
    const coOwnerSelect = screen.getByRole("combobox", { name: /Invite co-owners/i });
    expect(optionTexts(coOwnerSelect)).toContain(editor.email);
    expect(optionTexts(coOwnerSelect)).toContain(outsider.email);
  });

  it("never offers an existing co-owner to either picker", async () => {
    const user = userEvent.setup();
    renderModal({
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: coOwner.email, role: "co_owner" },
      ],
      inviteCandidates: [coOwner, outsider],
    });

    const editorSelect = screen.getByRole("combobox", { name: /Invite editors/i });

    expect(optionTexts(editorSelect)).not.toContain(coOwner.email);
    await user.selectOptions(screen.getByLabelText(/Invitation role/i), "co_owner");
    const coOwnerSelect = screen.getByRole("combobox", { name: /Invite co-owners/i });
    expect(optionTexts(coOwnerSelect)).not.toContain(coOwner.email);
  });

  it("excludes a candidate already queued in this form for an equal-or-higher role", async () => {
    const user = userEvent.setup();
    renderModal({
      inviteCandidates: [outsider],
      coOwnerEmails: [outsider.email],
    });

    const editorSelect = screen.getByRole("combobox", { name: /Invite editors/i });

    expect(optionTexts(editorSelect)).not.toContain(outsider.email);
    await user.selectOptions(screen.getByLabelText(/Invitation role/i), "co_owner");
    const coOwnerSelect = screen.getByRole("combobox", { name: /Invite co-owners/i });
    expect(optionTexts(coOwnerSelect)).not.toContain(outsider.email);
  });

  it("offers a viewer-only member for both invitation roles", async () => {
    const user = userEvent.setup();
    renderModal({
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: outsider.email, role: "viewer" },
      ],
      inviteCandidates: [outsider],
    });

    const editorSelect = screen.getByRole("combobox", { name: /Invite editors/i });

    expect(optionTexts(editorSelect)).toContain(outsider.email);
    await user.selectOptions(screen.getByLabelText(/Invitation role/i), "co_owner");
    const coOwnerSelect = screen.getByRole("combobox", { name: /Invite co-owners/i });
    expect(optionTexts(coOwnerSelect)).toContain(outsider.email);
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

    const collaborationSelect = screen.getByLabelText(/Collaboration/i);
    expect(within(collaborationSelect).getByRole("option", { name: "Disabled" })).toBeDisabled();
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

  it("shows no invitation controls when collaboration is disabled", () => {
    renderModal({ visibility: "public_view", world: { ...world, visibility: "public_view" } });

    expect(screen.queryByLabelText(/Invitation role/i)).not.toBeInTheDocument();
    expect(screen.getByText("Collaboration disabled")).toBeInTheDocument();
  });
});
