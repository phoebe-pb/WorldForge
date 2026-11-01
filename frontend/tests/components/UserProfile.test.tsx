import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CurrentUserContext } from "../../src/components/AppTopBar";
import { CurrentUserAvatarContext } from "../../src/components/UserAvatar";
import { CurrentUser, UserProfileSummary, World } from "../../src/types";
import { UserProfile } from "../../src/views/UserProfile";

const resizedAvatar = new Blob(["cropped"], { type: "image/jpeg" });
vi.mock("../../src/utils/imageCrop", async original => ({
  ...await original<typeof import("../../src/utils/imageCrop")>(),
  renderSquareCrop: vi.fn(async () => resizedAvatar),
}));

beforeEach(() => {
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:crop") });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
});

function loadCropPreview() {
  const image = screen.getByAltText("Profile crop preview");
  Object.defineProperties(image, { naturalWidth: { configurable: true, value: 800 }, naturalHeight: { configurable: true, value: 600 } });
  fireEvent.load(image);
}

const worldA: World = { id: "w1", name: "Elyria", description: "", visibility: "private", role: "owner", updated_at: "2026-01-01T00:00:00Z" };
const worldB: World = { id: "w2", name: "Duskmere", description: "", visibility: "private", role: "editor", updated_at: "2026-01-01T00:00:00Z" };

const user: CurrentUser = {
  id: "u1",
  email: "ada@example.com",
  display_name: "Ada",
  bio: "Maps forgotten coastlines.",
  created_at: "2026-03-15T00:00:00Z",
};

const summary: UserProfileSummary = {
  user,
  stats: { owned_worlds: 1, collaborations: 2, contributions: 7, forum_posts: 3, proposals: 4 },
  recent_activity: [
    { kind: "entity", action: "create", title: "Rivendell", world_id: "w1", world_name: "Elyria", occurred_at: new Date().toISOString() },
    { kind: "forum_post", action: "create", title: "Lore questions", world_id: "w1", world_name: "Elyria", occurred_at: "2026-01-01T00:00:00Z" },
  ],
};

function makeApi(handlers: Partial<Record<string, (options?: RequestInit) => unknown>> = {}) {
  return vi.fn(async (path: string, options?: RequestInit) => {
    const key = `${options?.method ?? "GET"} ${path}`;
    const handler = handlers[key];
    if (handler) return handler(options);
    if (key === "GET /auth/me/profile") return summary;
    throw new Error(`Unexpected request ${key}`);
  });
}

function renderProfile(overrides: Partial<Parameters<typeof UserProfile>[0]> = {}, currentUser: CurrentUser | null = user, avatarUrl = "") {
  const callbacks = { onCreateWorld: vi.fn(), onOpenWorld: vi.fn(), onSetActiveView: vi.fn(), onUserUpdated: vi.fn() };
  const api = makeApi();
  render(
    <CurrentUserContext.Provider value={currentUser}>
      <CurrentUserAvatarContext.Provider value={avatarUrl}>
      <UserProfile
        api={api as never}
        unreadNotificationCount={0}
        worlds={[worldA, worldB]}
        {...callbacks}
        {...overrides}
      />
      </CurrentUserAvatarContext.Provider>
    </CurrentUserContext.Provider>,
  );
  return { ...callbacks, api };
}

describe("UserProfile validation and recovery", () => {
  it.each(["unsupported", "oversize"])("rejects an %s photo before creating a crop or upload", async kind => {
    const { api, onUserUpdated } = renderProfile();
    const file = new File(["photo"], kind === "unsupported" ? "notes.txt" : "photo.webp", { type: kind === "unsupported" ? "text/plain" : "image/webp" });
    if (kind === "oversize") Object.defineProperty(file, "size", { value: 20 * 1024 * 1024 + 1 });
    fireEvent.change(screen.getByTestId("avatar-input"), { target: { files: [file] } });
    expect(await screen.findByText(kind === "unsupported" ? "Choose a PNG, JPG or WebP image." : "Images must be 20 MB or smaller.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.mock.calls.some(([path]) => path === "/auth/me/avatar")).toBe(false);
    expect(onUserUpdated).not.toHaveBeenCalled();
  });

  it("opens the photo picker and handles cancelling the picker without uploading", async () => {
    const { onUserUpdated } = renderProfile();
    const input = screen.getByTestId("avatar-input") as HTMLInputElement;
    const pick = vi.spyOn(input, "click");
    await userEvent.click(screen.getByRole("button", { name: "Upload profile photo" }));
    expect(pick).toHaveBeenCalledOnce();
    fireEvent.change(input, { target: { files: [] } });
    expect(onUserUpdated).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each([new Error("Photo removal denied"), "unavailable"])("retains the profile photo after a failed removal: %s", async failure => {
    const api = makeApi({ "DELETE /auth/me/avatar": () => { throw failure; } });
    const { onUserUpdated } = renderProfile({ api: api as never }, { ...user, avatar_updated_at: "2026-10-01" }, "blob:avatar");
    await userEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    expect(await screen.findByText(failure instanceof Error ? failure.message : "Could not update your photo")).toBeInTheDocument();
    expect(onUserUpdated).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Change profile photo" }).querySelector("img")).toHaveAttribute("src", "blob:avatar");
    expect(screen.getByRole("button", { name: "Remove photo" })).toBeEnabled();
  });

  it.each([new Error("Profile save denied"), "unavailable"])("preserves an edited bio after a failed save: %s", async failure => {
    const api = makeApi({ "PATCH /auth/me": () => { throw failure; } });
    const { onUserUpdated } = renderProfile({ api: api as never });
    await userEvent.click(screen.getByRole("button", { name: "Edit Profile" }));
    const form = screen.getByRole("form", { name: "Edit profile" });
    fireEvent.change(within(form).getByLabelText("Bio"), { target: { value: "Unsaved biography" } });
    await userEvent.click(within(form).getByRole("button", { name: "Save", exact: true }));
    expect(await within(form).findByRole("alert")).toHaveTextContent(failure instanceof Error ? failure.message : "Could not save your profile");
    expect(within(form).getByLabelText("Bio")).toHaveValue("Unsaved biography");
    expect(onUserUpdated).not.toHaveBeenCalled();
    await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("form", { name: "Edit profile" })).not.toBeInTheDocument();
  });

  it("closes password changes without submitting either a password or success notice", async () => {
    const { api } = renderProfile();
    await userEvent.click(screen.getByRole("button", { name: "Change Password" }));
    await userEvent.click(screen.getByRole("button", { name: "Close change password" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.mock.calls.some(([path]) => path === "/auth/me/password")).toBe(false);
    expect(screen.queryByText("Password changed.")).not.toBeInTheDocument();
  });

  it.each([null, "invalid date"])("renders an absent/invalid member date safely: %s", async created_at => {
    const person = { ...user, created_at } as CurrentUser;
    const api = makeApi({ "GET /auth/me/profile": () => ({ ...summary, user: person }) });
    renderProfile({ api: api as never }, person);
    expect(await screen.findByRole("heading", { name: "Ada" })).toBeInTheDocument();
    expect(screen.queryByText(/Worldbuilder since/)).not.toBeInTheDocument();
  });

  it("describes relationship, rollback-proposal and discussion activity without exposing raw action codes", async () => {
    const recent_activity = [
      { kind: "relationship", action: "rollback", title: "Protects" },
      { kind: "proposal", action: "rollback", title: "Guard" },
      { kind: "proposal", action: "update", title: "Castle" },
      { kind: "forum_thread", action: "create", title: "Timeline" },
    ].map(item => ({ ...item, world_id: "w1", world_name: "Elyria", occurred_at: "2026-10-01T00:00:00Z" }));
    const api = makeApi({ "GET /auth/me/profile": () => ({ ...summary, recent_activity }) });
    renderProfile({ api: api as never });
    expect(await screen.findByText('You rolled back relationship "Protects" in Elyria')).toBeInTheDocument();
    expect(screen.getByText('You proposed to roll back "Guard" in Elyria')).toBeInTheDocument();
    expect(screen.getByText('You proposed to update "Castle" in Elyria')).toBeInTheDocument();
    expect(screen.getByText('You started the discussion "Timeline" in Elyria')).toBeInTheDocument();
  });
});

describe("UserProfile", () => {
  it("shows the signed-in user's name, email, bio and join date", () => {
    renderProfile();

    expect(screen.getByRole("heading", { name: "Ada" })).toBeInTheDocument();
    expect(screen.getByText("ada@example.com")).toBeInTheDocument();
    expect(screen.getByText("Maps forgotten coastlines.")).toBeInTheDocument();
    expect(screen.getByText(/Worldbuilder since .*2026/)).toBeInTheDocument();
  });

  it("does not link to a separate settings page", () => {
    renderProfile();

    expect(screen.queryByRole("button", { name: "Settings" })).not.toBeInTheDocument();
  });

  it("shows stats from the profile summary", async () => {
    renderProfile();

    const card = (label: string) => screen.getByRole("heading", { name: label }).previousElementSibling;
    await waitFor(() => expect(card("Collaborations")).toHaveTextContent("2"));
    expect(card("Contributions")).toHaveTextContent("7");
    expect(card("Forum Posts")).toHaveTextContent("3");
    expect(card("Proposals")).toHaveTextContent("4");
    expect(screen.getByText("Worlds").previousElementSibling).toHaveTextContent("1");
  });

  it("lists recent activity from the backend", async () => {
    renderProfile();

    expect(await screen.findByText('You created entity "Rivendell" in Elyria')).toBeInTheDocument();
    expect(screen.getByText('You replied to "Lore questions" in Elyria')).toBeInTheDocument();
    expect(screen.getByText("just now")).toBeInTheDocument();
  });

  it("shows an empty state when there is no activity", async () => {
    const api = makeApi({ "GET /auth/me/profile": () => ({ ...summary, recent_activity: [] }) });
    renderProfile({ api: api as never });

    expect(await screen.findByText(/No activity yet/)).toBeInTheDocument();
  });

  it("shows an error when the profile summary cannot be loaded", async () => {
    const api = makeApi({ "GET /auth/me/profile": () => { throw new Error("Backend down"); } });
    renderProfile({ api: api as never });

    expect(await screen.findByRole("alert")).toHaveTextContent("Backend down");
  });

  it("edits the display name and bio", async () => {
    const userEv = userEvent.setup();
    const updated = { ...user, display_name: "Ada L.", bio: "New bio" };
    const patch = vi.fn(() => updated);
    const api = makeApi({ "PATCH /auth/me": patch });
    const { onUserUpdated } = renderProfile({ api: api as never });

    await userEv.click(screen.getByRole("button", { name: "Edit Profile" }));
    const form = screen.getByRole("form", { name: "Edit profile" });
    const nameInput = within(form).getByLabelText("Display name");
    await userEv.clear(nameInput);
    await userEv.type(nameInput, "Ada L.");
    const bioInput = within(form).getByLabelText("Bio");
    await userEv.clear(bioInput);
    await userEv.type(bioInput, "New bio");
    await userEv.click(within(form).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onUserUpdated).toHaveBeenCalledWith(updated));
    expect(JSON.parse(String(patch.mock.calls[0][0]?.body))).toEqual({ display_name: "Ada L.", bio: "New bio" });
    expect(screen.getByRole("status")).toHaveTextContent("Profile updated.");
    expect(screen.queryByRole("form", { name: "Edit profile" })).not.toBeInTheDocument();
  });

  it("does not submit a blank display name", async () => {
    const userEv = userEvent.setup();
    const { api } = renderProfile();

    await userEv.click(screen.getByRole("button", { name: "Edit Profile" }));
    const form = screen.getByRole("form", { name: "Edit profile" });
    const nameInput = within(form).getByLabelText("Display name");
    await userEv.clear(nameInput);
    await userEv.type(nameInput, "   ");
    await userEv.click(within(form).getByRole("button", { name: "Save" }));

    expect(within(form).getByRole("alert")).toHaveTextContent("Display name cannot be empty.");
    expect(api).not.toHaveBeenCalledWith("/auth/me", expect.anything());
  });

  it("changes the password", async () => {
    const userEv = userEvent.setup();
    const post = vi.fn(() => null);
    const api = makeApi({ "POST /auth/me/password": post });
    renderProfile({ api: api as never });

    await userEv.click(screen.getByRole("button", { name: "Change Password" }));
    const dialog = screen.getByRole("dialog", { name: "Change password" });
    await userEv.type(within(dialog).getByLabelText("Current password"), "OldPassword1");
    await userEv.type(within(dialog).getByLabelText("New password"), "NewPassword2");
    await userEv.type(within(dialog).getByLabelText("Confirm new password"), "NewPassword2");
    await userEv.click(within(dialog).getByRole("button", { name: "Change password" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(JSON.parse(String(post.mock.calls[0][0]?.body))).toEqual({ current_password: "OldPassword1", new_password: "NewPassword2" });
    expect(screen.getByRole("status")).toHaveTextContent("Password changed.");
  });

  it("rejects mismatched new passwords without calling the backend", async () => {
    const userEv = userEvent.setup();
    const post = vi.fn(() => null);
    const api = makeApi({ "POST /auth/me/password": post });
    renderProfile({ api: api as never });

    await userEv.click(screen.getByRole("button", { name: "Change Password" }));
    const dialog = screen.getByRole("dialog", { name: "Change password" });
    await userEv.type(within(dialog).getByLabelText("Current password"), "OldPassword1");
    await userEv.type(within(dialog).getByLabelText("New password"), "NewPassword2");
    await userEv.type(within(dialog).getByLabelText("Confirm new password"), "Different3");
    await userEv.click(within(dialog).getByRole("button", { name: "Change password" }));

    expect(within(dialog).getByRole("alert")).toHaveTextContent("New passwords do not match.");
    expect(post).not.toHaveBeenCalled();
  });

  it("shows the backend error when the current password is wrong", async () => {
    const userEv = userEvent.setup();
    const api = makeApi({ "POST /auth/me/password": () => { throw new Error("Current password is incorrect"); } });
    renderProfile({ api: api as never });

    await userEv.click(screen.getByRole("button", { name: "Change Password" }));
    const dialog = screen.getByRole("dialog", { name: "Change password" });
    await userEv.type(within(dialog).getByLabelText("Current password"), "WrongPassword1");
    await userEv.type(within(dialog).getByLabelText("New password"), "NewPassword2");
    await userEv.type(within(dialog).getByLabelText("Confirm new password"), "NewPassword2");
    await userEv.click(within(dialog).getByRole("button", { name: "Change password" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Current password is incorrect");
  });

  it("shows the initial when the user has no avatar", () => {
    renderProfile();

    const avatarButton = screen.getByRole("button", { name: "Upload profile photo" });
    expect(avatarButton).toHaveTextContent("A");
    expect(avatarButton.querySelector("img")).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove photo" })).not.toBeInTheDocument();
  });

  it("shows the avatar image when the user has one", () => {
    renderProfile({}, { ...user, avatar_updated_at: "2026-09-29T00:00:00Z" }, "blob:avatar");

    const avatarButton = screen.getByRole("button", { name: "Change profile photo" });
    expect(avatarButton.querySelector("img")).toHaveAttribute("src", "blob:avatar");
    expect(screen.getByRole("button", { name: "Remove photo" })).toBeInTheDocument();
  });

  it("previews a chosen photo and uploads only after confirming its crop", async () => {
    const updated = { ...user, avatar_updated_at: "2026-09-29T00:00:00Z" };
    const put = vi.fn(() => updated);
    const api = makeApi({ "PUT /auth/me/avatar": put });
    const { onUserUpdated } = renderProfile({ api: api as never });

    const photo = new File(["original"], "me.png", { type: "image/png" });
    fireEvent.change(screen.getByTestId("avatar-input"), { target: { files: [photo] } });
    await screen.findByRole("dialog", { name: "Crop profile photo" });
    expect(put).not.toHaveBeenCalled();
    loadCropPreview();
    fireEvent.keyDown(screen.getByRole("button", { name: "Resize bottom right crop corner" }), { key: "ArrowUp", shiftKey: true });
    await userEvent.click(screen.getByRole("button", { name: "Save photo" }));

    await waitFor(() => expect(onUserUpdated).toHaveBeenCalledWith(updated));
    const body = put.mock.calls[0][0]?.body as FormData;
    expect(body.get("file")).toBeInstanceOf(Blob);
    expect(await (body.get("file") as Blob).text()).toBe("cropped");
    expect(screen.getByRole("status")).toHaveTextContent("Photo updated.");
  });

  it("shows an error when the photo upload fails", async () => {
    const api = makeApi({ "PUT /auth/me/avatar": () => { throw new Error("Avatars must be 1 MB or smaller"); } });
    renderProfile({ api: api as never });

    fireEvent.change(screen.getByTestId("avatar-input"), { target: { files: [new File(["x"], "me.png", { type: "image/png" })] } });
    await screen.findByRole("dialog", { name: "Crop profile photo" });
    loadCropPreview();
    await userEvent.click(screen.getByRole("button", { name: "Save photo" }));

    expect(await screen.findByText("Avatars must be 1 MB or smaller")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("cancels a photo crop without uploading", async () => {
    const put = vi.fn();
    renderProfile({ api: makeApi({ "PUT /auth/me/avatar": put }) as never });
    fireEvent.change(screen.getByTestId("avatar-input"), { target: { files: [new File(["x"], "me.png", { type: "image/png" })] } });
    await screen.findByRole("dialog");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(put).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the current photo for recropping", async () => {
    renderProfile({}, { ...user, avatar_updated_at: "2026-09-29T00:00:00Z" }, "blob:current-avatar");
    await userEvent.click(screen.getByRole("button", { name: "Adjust photo crop" }));
    expect(screen.getByRole("dialog", { name: "Crop profile photo" })).toBeInTheDocument();
    expect(screen.getByAltText("Profile crop preview")).toHaveAttribute("src", "blob:current-avatar");
  });

  it("removes the photo", async () => {
    const userEv = userEvent.setup();
    const updated = { ...user, avatar_updated_at: null };
    const del = vi.fn(() => updated);
    const api = makeApi({ "DELETE /auth/me/avatar": del });
    const { onUserUpdated } = renderProfile({ api: api as never }, { ...user, avatar_updated_at: "2026-09-29T00:00:00Z" }, "blob:avatar");

    await userEv.click(screen.getByRole("button", { name: "Remove photo" }));

    await waitFor(() => expect(onUserUpdated).toHaveBeenCalledWith(updated));
    expect(del).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent("Photo removed.");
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
    const userEv = userEvent.setup();
    const { onOpenWorld } = renderProfile();

    await userEv.click(screen.getByRole("heading", { name: "Elyria" }));

    expect(onOpenWorld).toHaveBeenCalledWith(worldA);
  });

  it("triggers world creation from the create-world card", async () => {
    const userEv = userEvent.setup();
    const { onCreateWorld } = renderProfile();

    await userEv.click(screen.getByText("Create New World"));

    expect(onCreateWorld).toHaveBeenCalledTimes(1);
  });

  it("navigates back to the dashboard", async () => {
    const userEv = userEvent.setup();
    const { onSetActiveView } = renderProfile();

    await userEv.click(screen.getByText("← Back to Dashboard"));

    expect(onSetActiveView).toHaveBeenCalledWith("home");
  });

  it("navigates to World Management from 'View all'", async () => {
    const userEv = userEvent.setup();
    const { onSetActiveView } = renderProfile();

    const worldsHeader = screen.getByRole("heading", { name: "My Worlds" }).closest("header")!;
    await userEv.click(within(worldsHeader).getByText("View all"));

    expect(onSetActiveView).toHaveBeenCalledWith("worlds");
  });
});
