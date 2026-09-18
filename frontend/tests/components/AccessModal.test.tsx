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

  it("still offers an existing editor as a co-owner promotion candidate", () => {
    renderModal({
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: editor.email, role: "editor" },
      ],
      inviteCandidates: [editor, outsider],
    });

    const [editorSelect, coOwnerSelect] = screen.getAllByRole("combobox");

    // Regression guard: the picker used to exclude every existing member
    // from every role's candidate list, hiding a legitimate promotion.
    expect(optionTexts(coOwnerSelect)).toContain(editor.email);
    expect(optionTexts(editorSelect)).not.toContain(editor.email);
    expect(optionTexts(editorSelect)).toContain(outsider.email);
    expect(optionTexts(coOwnerSelect)).toContain(outsider.email);
  });

  it("never offers an existing co-owner to either picker", () => {
    renderModal({
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: coOwner.email, role: "co_owner" },
      ],
      inviteCandidates: [coOwner, outsider],
    });

    const [editorSelect, coOwnerSelect] = screen.getAllByRole("combobox");

    expect(optionTexts(editorSelect)).not.toContain(coOwner.email);
    expect(optionTexts(coOwnerSelect)).not.toContain(coOwner.email);
  });

  it("excludes a candidate already queued in this form for an equal-or-higher role", () => {
    renderModal({
      inviteCandidates: [outsider],
      coOwnerEmails: [outsider.email],
    });

    const [editorSelect, coOwnerSelect] = screen.getAllByRole("combobox");

    expect(optionTexts(editorSelect)).not.toContain(outsider.email);
    expect(optionTexts(coOwnerSelect)).not.toContain(outsider.email);
  });

  it("offers a viewer-only member to both editor and co-owner pickers", () => {
    renderModal({
      members: [
        { email: "owner@test.com", role: "owner" },
        { email: outsider.email, role: "viewer" },
      ],
      inviteCandidates: [outsider],
    });

    const [editorSelect, coOwnerSelect] = screen.getAllByRole("combobox");

    expect(optionTexts(editorSelect)).toContain(outsider.email);
    expect(optionTexts(coOwnerSelect)).toContain(outsider.email);
  });
});

describe("AccessModal interactions", () => {
  it("calls onSetVisibility when a visibility option is chosen", async () => {
    const user = userEvent.setup();
    const { onSetVisibility } = renderModal();

    await user.click(screen.getByRole("button", { name: /Public View/i }));

    expect(onSetVisibility).toHaveBeenCalledWith("public_view");
  });

  it("disables making the world private for a non-owner", () => {
    renderModal({ world: { ...world, role: "co_owner" } });

    const privateOption = screen.getByText("Private", { selector: "strong" }).closest("button");
    expect(privateOption).toBeDisabled();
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

  it("only shows the co-owner picker for a public collaborate world", () => {
    renderModal({ visibility: "public_collaborate", world: { ...world, visibility: "public_collaborate" } });

    expect(screen.getAllByRole("combobox")).toHaveLength(1);
    expect(screen.getByText("Invite co-owners")).toBeInTheDocument();
    expect(screen.queryByText("Invite editors")).not.toBeInTheDocument();
  });

  it("shows no invite section for a private or public-view world", () => {
    renderModal({ visibility: "public_view", world: { ...world, visibility: "public_view" } });

    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
});
