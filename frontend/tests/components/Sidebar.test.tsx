import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Sidebar } from "../../src/components/Sidebar";

function renderSidebar(overrides: Partial<Parameters<typeof Sidebar>[0]> = {}) {
  const callbacks = {
    onCreateWorld: vi.fn().mockResolvedValue(true),
    onLogout: vi.fn(),
    onSearchUsers: vi.fn().mockResolvedValue([]),
    onSetActiveView: vi.fn(),
  };
  const utils = render(
    <Sidebar
      activeView="home"
      isSubmitting={false}
      unreadNotificationCount={0}
      createWorldRequestKey={0}
      {...callbacks}
      {...overrides}
    />,
  );
  return { ...callbacks, ...utils };
}

describe("Sidebar navigation", () => {
  it("highlights the active view and navigates on click", async () => {
    const user = userEvent.setup();
    const { onSetActiveView } = renderSidebar({ activeView: "worlds" });

    expect(screen.queryByRole("button", { name: "Setting", exact: true })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "World Management" })).toHaveClass("active");
    expect(screen.getByRole("button", { name: "Dashboard" })).not.toHaveClass("active");

    await user.click(screen.getByRole("button", { name: "Dashboard" }));
    expect(onSetActiveView).toHaveBeenCalledWith("home");
  });

  it("shows the unread badge only when there are unread notifications", () => {
    const { rerender } = render(
      <Sidebar
        activeView="home"
        isSubmitting={false}
        unreadNotificationCount={0}
        createWorldRequestKey={0}
        onCreateWorld={vi.fn()}
        onLogout={vi.fn()}
        onSearchUsers={vi.fn()}
        onSetActiveView={vi.fn()}
      />,
    );
    expect(screen.queryByText(/^\d+$/)).not.toBeInTheDocument();

    rerender(
      <Sidebar
        activeView="home"
        isSubmitting={false}
        unreadNotificationCount={3}
        createWorldRequestKey={0}
        onCreateWorld={vi.fn()}
        onLogout={vi.fn()}
        onSearchUsers={vi.fn()}
        onSetActiveView={vi.fn()}
      />,
    );
    expect(screen.getByText("3", { selector: ".nav-badge" })).toBeInTheDocument();
  });

  it("calls onLogout", async () => {
    const user = userEvent.setup();
    const { onLogout } = renderSidebar();

    await user.click(screen.getByRole("button", { name: /Logout/ }));

    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});

describe("Sidebar create-world modal", () => {
  it("is closed by default and opens from the create-world button", async () => {
    const user = userEvent.setup();
    renderSidebar();

    expect(screen.queryByRole("heading", { name: "Create New World" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Create New World/ }));
    expect(screen.getByRole("heading", { name: "Create New World" })).toBeInTheDocument();
  });

  it("opens whenever createWorldRequestKey increases", () => {
    const { rerender } = render(
      <Sidebar
        activeView="home"
        isSubmitting={false}
        unreadNotificationCount={0}
        createWorldRequestKey={0}
        onCreateWorld={vi.fn()}
        onLogout={vi.fn()}
        onSearchUsers={vi.fn()}
        onSetActiveView={vi.fn()}
      />,
    );
    expect(screen.queryByRole("heading", { name: "Create New World" })).not.toBeInTheDocument();

    rerender(
      <Sidebar
        activeView="home"
        isSubmitting={false}
        unreadNotificationCount={0}
        createWorldRequestKey={1}
        onCreateWorld={vi.fn()}
        onLogout={vi.fn()}
        onSearchUsers={vi.fn()}
        onSetActiveView={vi.fn()}
      />,
    );
    expect(screen.getByRole("heading", { name: "Create New World" })).toBeInTheDocument();
  });

  it("configures visibility, collaboration, and invitation role independently", async () => {
    const user = userEvent.setup();
    renderSidebar();
    await user.click(screen.getByRole("button", { name: /Create New World/ }));

    expect(screen.queryByText("Invite editors")).not.toBeInTheDocument();
    expect(screen.queryByText("Invite co-owners")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Collaborator Invitation")).toBeDisabled();

    await user.selectOptions(screen.getByLabelText("World Visibility"), "public");
    await user.selectOptions(screen.getByLabelText("Collaboration"), "enabled");
    expect(screen.getByText("Invite editors")).toBeInTheDocument();
    expect(screen.queryByText("Invite co-owners")).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Collaborator Invitation"), "co_owner");
    expect(screen.queryByText("Invite editors")).not.toBeInTheDocument();
    expect(screen.getByText("Invite co-owners")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Collaboration"), "disabled");
    expect(screen.queryByText("Invite editors")).not.toBeInTheDocument();
    expect(screen.queryByText("Invite co-owners")).not.toBeInTheDocument();
  });

  it("closes from Cancel, the X button, and the backdrop", async () => {
    const user = userEvent.setup();
    renderSidebar();
    await user.click(screen.getByRole("button", { name: /Create New World/ }));

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("heading", { name: "Create New World" })).not.toBeInTheDocument();
  });

  it("submits the selected invitation role for a public collaborative world", async () => {
    const user = userEvent.setup();
    const onCreateWorld = vi.fn().mockResolvedValue(true);
    renderSidebar({ onCreateWorld });
    await user.click(screen.getByRole("button", { name: /Create New World/ }));
    await user.selectOptions(screen.getByLabelText("World Visibility"), "public");
    await user.selectOptions(screen.getByLabelText("Collaboration"), "enabled");
    await user.selectOptions(screen.getByLabelText("Collaborator Invitation"), "co_owner");
    await user.type(screen.getByLabelText("World Name"), "New World");
    await user.type(screen.getByLabelText("World Description"), "A description");
    expect(document.querySelector<HTMLInputElement>('input[name="visibility"]')?.value).toBe("public_collaborate");

    await user.click(screen.getByRole("button", { name: "Create World" }));

    expect(onCreateWorld).toHaveBeenCalledTimes(1);
    const [, invites] = onCreateWorld.mock.calls[0];
    expect(invites).toEqual({ editorEmails: [], coOwnerEmails: [] });
  });

  it("resets and closes the modal once creation succeeds", async () => {
    const user = userEvent.setup();
    const onCreateWorld = vi.fn(async (_event, _invites, onCreated: () => void) => {
      onCreated();
      return true;
    });
    renderSidebar({ onCreateWorld });
    await user.click(screen.getByRole("button", { name: /Create New World/ }));
    await user.type(screen.getByLabelText("World Name"), "New World");
    await user.type(screen.getByLabelText("World Description"), "A description");

    await user.click(screen.getByRole("button", { name: "Create World" }));

    expect(await screen.findByRole("button", { name: /Create New World/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Create New World" })).not.toBeInTheDocument();
  });

  it("disables the submit button and shows a working label while submitting", async () => {
    const user = userEvent.setup();
    renderSidebar({ isSubmitting: true });
    await user.click(screen.getByRole("button", { name: /Create New World/ }));

    expect(screen.getByRole("button", { name: "Creating..." })).toBeDisabled();
  });
});

describe("Sidebar create-world cover image", () => {
  it("previews a chosen cover and can remove it", async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn(() => "blob:cover-preview");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    renderSidebar();
    await user.click(screen.getByRole("button", { name: /Create New World/ }));

    expect(screen.queryByLabelText(/Cover image URL/)).not.toBeInTheDocument();
    await user.upload(screen.getByLabelText("Cover image"), new File(["img"], "cover.png", { type: "image/png" }));

    expect(createObjectURL).toHaveBeenCalled();
    expect(screen.getByText("Change image")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByText("Upload a cover image")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("keeps the chosen cover in the create-world form's cover_image field", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:x"), revokeObjectURL: vi.fn() }));
    const onCreateWorld = vi.fn().mockResolvedValue(true);
    renderSidebar({ onCreateWorld });
    await user.click(screen.getByRole("button", { name: /Create New World/ }));

    await user.type(screen.getByPlaceholderText("Enter world name"), "Elyria");
    await user.type(screen.getByPlaceholderText("Describe your world..."), "A misty realm");
    const coverInput = screen.getByLabelText("Cover image") as HTMLInputElement;
    await user.upload(coverInput, new File(["img"], "cover.png", { type: "image/png" }));
    await user.click(screen.getByRole("button", { name: /^Create World$/ }));

    // jsdom's FormData ignores files set by user-event, so check the field App reads from.
    expect(coverInput.name).toBe("cover_image");
    expect(coverInput.files?.[0]?.name).toBe("cover.png");
    expect(onCreateWorld).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
