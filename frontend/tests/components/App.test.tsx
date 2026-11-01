import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../../src/App";
import * as apiClient from "../../src/api/client";
import { WorldWorkspace } from "../../src/views/WorldWorkspace";
import { CurrentUser, Notification as AppNotification, World } from "../../src/types";
import { WorldCoverImage } from "../../src/components/WorldCover";
import { CurrentUserAvatarContext } from "../../src/components/UserAvatar";

vi.mock("../../src/utils/imageResize", async original => ({
  ...await original<typeof import("../../src/utils/imageResize")>(),
  resizeCoverImage: vi.fn(async () => new Blob(["resized cover"], { type: "image/webp" })),
}));
vi.mock("../../src/utils/imageCrop", async original => ({
  ...await original<typeof import("../../src/utils/imageCrop")>(),
  renderRectCrop: vi.fn(async () => new Blob(["cropped cover"], { type: "image/jpeg" })),
}));

vi.mock("../../src/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof apiClient>();
  return { ...actual, requestApi: vi.fn(), requestApiBlob: vi.fn() };
});

vi.mock("../../src/views/Dashboard", () => ({
  Dashboard: (props: any) => (
    <div data-testid="dashboard">
      <span data-testid="dashboard-loading">{String(props.isWorldLoading)}</span>
      <CurrentUserAvatarContext.Consumer>{url => <span data-testid="session-avatar">{url}</span>}</CurrentUserAvatarContext.Consumer>
      <button onClick={() => props.onSetActiveView("profile")}>Open Profile</button>
      {["create", "overview", "entities", "relationships", "assistant", "proposals", "collaboration"].map(topic =>
        <button key={topic} onClick={() => props.onTryGuide(topic)}>Guide-{topic}</button>)}
      {props.notifications?.map((item: AppNotification) => <button key={item.id} onClick={() => props.onOpenNotification(item)}>Inbox-{item.id}</button>)}
      {props.worlds.map((world: World) => (
        <div key={world.id}><WorldCoverImage world={world} className={`cover-${world.id}`} />
        <button onClick={() => props.onSelectWorld(world)}>
          Open {world.name}
        </button></div>
      ))}
    </div>
  ),
}));

vi.mock("../../src/views/WorldManagement", () => ({
  WorldManagement: (props: any) => (
    <div data-testid="world-management">
      <input aria-label="Controller world search" value={props.searchQuery} onChange={event => props.onSetSearchQuery(event.target.value)}/>
      <select aria-label="Controller role filter" value={props.roleFilter} onChange={event => props.onSetRoleFilter(event.target.value)}>
        <option value="all">All</option><option value="editor">Editor</option><option value="co_owner">Co-owner</option>
      </select>
      {[...props.ownedWorlds, ...props.editableWorlds, ...props.viewOnlyWorlds].map((world: World) => (
        <div key={world.id}>
          <button onClick={() => props.onOpenWorld(world)}>Manage-Open {world.name}</button>
          <button onClick={() => props.onDeleteWorld(world)}>Manage-Delete {world.name}</button>
          <button onClick={() => props.onOpenAccessSettings(world)}>Manage-Access {world.name}</button>
          <button onClick={() => props.onRequestEditAccess(world)}>Manage-Request {world.name}</button>
          <button onClick={() => props.onOpenKnowledgeGraph(world)}>Manage-Graph {world.name}</button>
        </div>
      ))}
    </div>
  ),
}));

vi.mock("../../src/views/Notifications", () => ({
  Notifications: (props: any) => (
    <div data-testid="notifications">
      <span data-testid="linked-notification">{props.initialNotification?.id}</span>
      {props.notifications.map((notification: AppNotification) => (
        <div key={notification.id}>
          <span>{notification.title}</span>
          <button onClick={() => props.onMarkRead(notification)}>Mark-{notification.id}</button>
          <button onClick={() => props.onOpenPullRequests(notification)}>OpenPR-{notification.id}</button>
          <button onClick={() => props.onRespondInvitation(notification, "accepted")}>Accept-{notification.id}</button>
          <button onClick={() => props.onReviewEditorRequest(notification, "approved")}>Approve-{notification.id}</button>
        </div>
      ))}
    </div>
  ),
}));

vi.mock("../../src/views/UserProfile", () => ({
  UserProfile: (props: any) => (
    <div data-testid="user-profile">
      {props.worlds[0] && <button onClick={() => props.onOpenWorld(props.worlds[0])}>Profile-Open {props.worlds[0].name}</button>}
    </div>
  ),
}));

vi.mock("../../src/views/WorldWorkspace", () => ({
  WorldWorkspace: vi.fn((props: any) => (
    <div data-testid="world-workspace">
      <span>Workspace for {props.world.name}</span>
      <span data-testid="workspace-role">{props.world.role}</span>
      <span data-testid="workspace-submitting">{String(props.isSubmitting)}</span>
      <span data-testid="workspace-types">{props.entityTypes.map((type: any) => type.name).join(",")}</span>
      <span data-testid="workspace-entities">{props.entities.map((entity: any) => entity.name).join(",")}</span>
      <span data-testid="workspace-loading">{String(props.isLoading)}</span>
      <span data-testid="workspace-tab">{props.initialTab}</span>
      <span data-testid="workspace-proposal">{props.initialProposalId}</span>
      <form aria-label="Create entity" onSubmit={(event) => props.onCreateEntity(event,
        (event.currentTarget.elements.namedItem("image") as HTMLInputElement).files?.[0])}>
        <input aria-label="Entity name" name="name" defaultValue="New artifact" />
        <input name="entity_type_id" value={props.entityTypes[0]?.id ?? ""} readOnly />
        <input aria-label="Entity image" name="image" type="file" />
        {props.entityTypes[0]?.field_schema?.rank && <input aria-label="Entity rank" name="attribute.rank" defaultValue="0" />}
        <button type="submit">Workspace-CreateEntity</button>
      </form>
      {props.entities[0] && <form aria-label="Update entity" onSubmit={(event) => props.onUpdateEntity(event, props.entities[0],
        (event.currentTarget.elements.namedItem("image") as HTMLInputElement).files?.[0])}>
        <input name="name" defaultValue="Updated artifact" />
        <input name="entity_type_id" value={props.entityTypes[0]?.id ?? ""} readOnly />
        <input aria-label="Updated image" name="image" type="file" />
        <button type="submit">Workspace-UpdateEntity</button>
      </form>}
      <button onClick={props.onBackToWorlds}>Workspace-Back</button>
      <button onClick={() => props.onOpenFullGraph(true)}>Workspace-Graph</button>
      <button onClick={props.onRefresh}>Workspace-Refresh</button>
      <button onClick={() => props.onWorldUpdated({ ...props.world, description: "Updated cover description" })}>Workspace-WorldUpdated</button>
      {props.entities[0] && <button onClick={() => props.onDuplicateEntity(props.entities[0])}>Workspace-Duplicate</button>}
      {props.entities[0] && <button onClick={() => props.onDuplicateEntity(props.entities[0])}>Workspace-DuplicateEntity</button>}
      {props.entities[0] && <button onClick={() => props.onDeleteEntity(props.entities[0])}>Workspace-DeleteEntity</button>}
      <button onClick={() => props.onDeleteWorld(props.world)}>Workspace-Delete</button>
      <button onClick={() => props.onOpenAccessSettings(props.world)}>Workspace-Access</button>
      <button onClick={() => props.onCreateEntityType({ name: "Artifact", color: "#336699", display_size: 24 })}>
        Workspace-CreateType
      </button>
    </div>
  )),
}));

vi.mock("../../src/views/KnowledgeGraph", () => ({
  KnowledgeGraph: (props: any) => (
    <div data-testid="knowledge-graph">
      <button onClick={props.onBack}>Graph-Back</button>
    </div>
  ),
}));

vi.mock("../../src/components/AccessModal", async () => {
  const { useRef, useState } = await import("react");
  return {
    AccessModal: (props: any) => {
      const [query, setQuery] = useState("");
      const [candidates, setCandidates] = useState<any[]>([]);
      const requestRef = useRef(0);
      const collaborationEnabled = ["private_group", "public_collaborate"].includes(props.visibility);
      async function search(value: string) {
        setQuery(value);
        const requestId = requestRef.current + 1;
        requestRef.current = requestId;
        try {
          const results = await props.onSearchUsers(value);
          if (requestId === requestRef.current) setCandidates(results);
        } catch {
          if (requestId === requestRef.current) setCandidates([]);
        }
      }
      return (
        <div data-testid="access-modal">
          <span>Access for {props.world.name}</span>
          {collaborationEnabled && <input aria-label="Invite search" value={query} onChange={(event) => void search(event.target.value)} />}
          <select aria-label="Access visibility" value={props.visibility} onChange={(event) => props.onSetVisibility(event.target.value)}>
            <option value="private">Private</option>
            <option value="private_group">Private group</option>
            <option value="public_collaborate">Public collaborate</option>
          </select>
          <span data-testid="invite-candidates">{candidates.map((candidate: any) => candidate.email).join(",")}</span>
          <button onClick={() => props.onAddInviteEmail("editor", "new-editor@test.com")}>Queue editor invitation</button>
          <button onClick={() => props.onAddInviteEmail("co_owner", "viewer@test.com")}>Promote existing viewer</button>
          <button onClick={() => props.onSetMemberRole("editor@test.com", "viewer")}>Demote editor</button>
          <button onClick={() => props.onSetMemberRole("co-owner@test.com", "editor")}>Demote co-owner</button>
          <button onClick={() => props.onSetMemberRole("remove@test.com", "remove")}>Remove collaborator</button>
          <button onClick={props.onClose}>Access-Close</button>
          <button onClick={(event: any) => props.onSubmit(event)}>Access-Save</button>
        </div>
      );
    },
  };
});

vi.mock("../../src/components/EntityEditModal", () => ({
  EntityEditModal: (props: any) => (
    <div data-testid="entity-edit-modal">
      <span>Editing {props.entity.name}</span>
      <button onClick={props.onClose}>Entity-Close</button>
    </div>
  ),
}));

function makeUser(): CurrentUser {
  return { id: "u1", email: "alice@test.com", display_name: "Alice" };
}

function makeWorld(overrides: Partial<World> = {}): World {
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

type Handler = unknown | Error | ((options: RequestInit) => unknown);

function setupApi(handlers: Record<string, Handler>) {
  vi.mocked(apiClient.requestApi).mockImplementation(async (path: string, _token: string, options: RequestInit = {}) => {
    const method = options.method ?? "GET";
    const key = `${method} ${path}`;
    if (!(key in handlers)) {
      throw new Error(`Unhandled request in test: ${key}`);
    }
    const value = handlers[key];
    if (value instanceof Error) throw value;
    if (typeof value === "function") return (value as (options: RequestInit) => unknown)(options);
    return value;
  });
}

function defaultHandlers(overrides: Record<string, Handler> = {}): Record<string, Handler> {
  const world = makeWorld();
  return {
    "GET /auth/me": makeUser(),
    "GET /worlds": { worlds: [world], total_world_count: 1, owned_world_count: 1, collaborator_count: 0 },
    "GET /notifications": [] as AppNotification[],
    "GET /worlds/w1/workspace": { entity_types: [], entities: [] },
    ...overrides,
  };
}

async function renderLoggedIn(overrides: Record<string, Handler> = {}) {
  localStorage.setItem("access_token", "tok-1");
  setupApi(defaultHandlers(overrides));
  render(<App />);
  await screen.findByTestId("dashboard");
  await waitFor(() => expect(screen.getByTestId("dashboard-loading")).toHaveTextContent("false"));
}

describe("App complete workflow outcomes", () => {
  const type = { id: "t1", name: "Character", type_kind: "predefined", field_schema: { rank: { data_type: "text" } } };
  const original = { id: "e1", world_id: "w1", entity_type_id: "t1", name: "Guard", summary: "Gate watcher", body: "Biography", attributes: { rank: "0" }, current_version: 1 };
  async function open(overrides: Record<string, Handler> = {}) {
    await renderLoggedIn({ "GET /worlds/w1/workspace": { entity_types: [type], entities: [original] }, ...overrides });
    await userEvent.click(screen.getByText("Open Elyria"));
    await screen.findByTestId("world-workspace");
  }
  beforeEach(() => {
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:cover") });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
  });

  it.each(["owner", "co_owner", "editor", "viewer"] as const)("%s duplicates through canonical/proposal rules and keeps the original intact", async role => {
    const copy = { ...original, id: "copy", name: "Guard copy" };
    let submitted: any;
    await open({
      "GET /worlds": { worlds: [makeWorld({ role })], total_world_count: 1, owned_world_count: 1, collaborator_count: 0 },
      "POST /entities": options => { submitted = JSON.parse(String(options.body)); return copy; },
      "POST /proposals/entities": options => { submitted = JSON.parse(String(options.body)); return { id: "p1", status: "pending" }; },
    });
    await userEvent.click(screen.getByText("Workspace-Duplicate"));
    if (role === "viewer") {
      expect(apiClient.requestApi.mock.calls.some(([path, , options]) => path === "/entities" && options?.method === "POST")).toBe(false);
      expect(submitted).toBeUndefined();
    } else {
      expect(await screen.findByRole("status")).toHaveTextContent(role === "editor" ? "Submitted duplicate entity" : "Duplicated entity");
      expect(submitted).toMatchObject({ world_id: "w1", entity_type_id: "t1", name: "Guard copy", summary: "Gate watcher", attributes: { rank: "0" } });
      expect(submitted.entity_id).toBe(role === "editor" ? null : undefined);
      expect(screen.getByTestId("workspace-entities").textContent).toBe(role === "editor" ? "Guard" : "Guard copy,Guard");
    }
  });

  it.each([new Error("Duplicate denied"), "offline"])("retains entity state after duplication fails: %s", async failure => {
    await open({ "POST /entities": () => { throw failure; } });
    await userEvent.click(screen.getByText("Workspace-Duplicate"));
    expect(await screen.findByRole("status")).toHaveTextContent(failure instanceof Error ? failure.message : "Could not duplicate entity");
    expect(screen.getByTestId("workspace-entities")).toHaveTextContent(/^Guard$/);
    expect(screen.getByTestId("workspace-submitting")).toHaveTextContent("false");
  });

  it("serializes predefined form attributes, preserving a zero value", async () => {
    let submitted: any;
    await open({ "POST /entities": options => { submitted = JSON.parse(String(options.body)); return { ...original, id: "created", name: "New artifact" }; } });
    await userEvent.click(screen.getByText("Workspace-CreateEntity"));
    await waitFor(() => expect(submitted).toBeDefined());
    expect(submitted.attributes).toEqual({ rank: "0" });
    expect(submitted).toMatchObject({ name: "New artifact", entity_type_id: "t1", world_id: "w1" });
  });

  it.each(["owner", undefined])("creates and selects a world using the explicit/default owner role: %s", async role => {
    let submitted: any;
    const created = { ...makeWorld({ id: "new", name: "New realm" }), role };
    await renderLoggedIn({ "POST /worlds": options => { submitted = JSON.parse(String(options.body)); return created; }, "GET /worlds/new/workspace": { entity_types: [], entities: [] } });
    await userEvent.click(screen.getByRole("button", { name: "Create New World", exact: true }));
    fireEvent.change(await screen.findByPlaceholderText("Enter world name"), { target: { value: "New realm" } });
    fireEvent.change(screen.getByPlaceholderText("Describe your world..."), { target: { value: "New lore" } });
    await userEvent.click(screen.getByRole("button", { name: "Create World", exact: true }));
    expect(await screen.findByRole("status")).toHaveTextContent('Created world "New realm".');
    expect(submitted).toMatchObject({ name: "New realm", description: "New lore", viewer_emails: [], editor_emails: [], co_owner_emails: [] });
    await userEvent.click(screen.getByText("Open New realm"));
    expect(await screen.findByTestId("workspace-role")).toHaveTextContent("owner");
  });

  it.each([new Error("World name already exists"), "offline"])("keeps world creation inputs on failure: %s", async failure => {
    await renderLoggedIn({ "POST /worlds": () => { throw failure; } });
    await userEvent.click(screen.getByRole("button", { name: "Create New World", exact: true }));
    fireEvent.change(await screen.findByPlaceholderText("Enter world name"), { target: { value: "Keep this world" } });
    fireEvent.change(screen.getByPlaceholderText("Describe your world..."), { target: { value: "Unsaved lore" } });
    await userEvent.click(screen.getByRole("button", { name: "Create World", exact: true }));
    expect(await screen.findByRole("status")).toHaveTextContent(failure instanceof Error ? failure.message : "Could not create world");
    expect(screen.getByPlaceholderText("Enter world name")).toHaveValue("Keep this world");
    expect(screen.getByRole("button", { name: "Create World", exact: true })).toBeEnabled();
  });

  it("refreshes the active workspace, applies updated world data and returns from the full graph", async () => {
    await open();
    const oldCount = apiClient.requestApi.mock.calls.filter(([path]) => path === "/worlds/w1/workspace").length;
    await userEvent.click(screen.getByText("Workspace-Refresh"));
    await waitFor(() => expect(apiClient.requestApi.mock.calls.filter(([path]) => path === "/worlds/w1/workspace").length).toBeGreaterThan(oldCount));
    await userEvent.click(screen.getByText("Workspace-WorldUpdated"));
    await userEvent.click(screen.getByText("Workspace-Graph"));
    await screen.findByTestId("knowledge-graph");
    await userEvent.click(screen.getByText("Graph-Back"));
    expect(await screen.findByTestId("world-workspace")).toHaveTextContent("Workspace for Elyria");
    await userEvent.click(screen.getByText("Workspace-Back"));
    expect(await screen.findByTestId("dashboard")).toBeInTheDocument();
  });

  it("opens the graph from world management and returns to its origin", async () => {
    await renderLoggedIn();
    await userEvent.click(screen.getByRole("button", { name: "World Management" }));
    await userEvent.click(screen.getByText("Manage-Graph Elyria"));
    await screen.findByTestId("knowledge-graph");
    await userEvent.click(screen.getByText("Graph-Back"));
    expect(await screen.findByTestId("world-management")).toBeInTheDocument();
  });

  it.each(["overview", "entities", "relationships", "assistant", "proposals"])("guide %s enters the appropriate workspace tab", async topic => {
    await renderLoggedIn();
    await userEvent.click(screen.getByText(`Guide-${topic}`));
    expect(await screen.findByTestId("workspace-tab")).toHaveTextContent(topic === "proposals" ? "requests" : topic);
    await userEvent.click(screen.getByText("Workspace-Back"));
    expect(await screen.findByTestId("dashboard")).toBeInTheDocument();
  });

  it("the create guide opens world creation without making a write", async () => {
    await renderLoggedIn();
    await userEvent.click(screen.getByText("Guide-create"));
    expect(await screen.findByPlaceholderText("Enter world name")).toBeInTheDocument();
    expect(apiClient.requestApi.mock.calls.some(([path, , options]) => path === "/worlds" && options?.method === "POST")).toBe(false);
  });

  it("the collaboration guide opens access only for an eligible world", async () => {
    const collaborative = makeWorld({ visibility: "public_collaborate" });
    await renderLoggedIn({ "GET /worlds": { worlds: [collaborative], total_world_count: 1, owned_world_count: 1, collaborator_count: 0 }, "GET /worlds/w1/access": { visibility: "public_collaborate", members: [], pending_invitations: [] } });
    await userEvent.click(screen.getByText("Guide-collaboration"));
    expect(await screen.findByTestId("access-modal")).toHaveTextContent("Access for Elyria");
  });

  it.each(["assistant", "collaboration"])("the %s guide explains missing permissions without opening a restricted feature", async topic => {
    await renderLoggedIn({ "GET /worlds": { worlds: [makeWorld({ role: "viewer" })], total_world_count: 1, owned_world_count: 0, collaborator_count: 1 } });
    await userEvent.click(screen.getByText(`Guide-${topic}`));
    expect(await screen.findByTestId("world-management")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(topic === "collaboration" ? "collaboration enabled" : "access to this feature");
    expect(screen.queryByTestId("world-workspace")).not.toBeInTheDocument();
  });

  it.each(["proposal", "invitation", "access", "world", "orphan"])("opens a %s notification at the correct destination", async kind => {
    const item: AppNotification = { id: "linked", type: "world_access_changed", title: "Linked event", body: "", is_read: false, created_at: "2026-01-01T00:00:00Z", world_id: kind === "orphan" ? "removed" : "w1",
      ...(kind === "proposal" ? { entity_proposal_id: "p1" } : {}), ...(kind === "invitation" ? { invitation_id: "wi1" } : {}), ...(kind === "access" ? { editor_request_id: "req1" } : {}) };
    await renderLoggedIn({ "GET /notifications": [item], "POST /notifications/linked/read": null });
    await userEvent.click(screen.getByText("Inbox-linked"));
    if (kind === "world" || kind === "proposal") {
      await screen.findByTestId("world-workspace");
      if (kind === "proposal") expect(screen.getByTestId("workspace-proposal")).toHaveTextContent("p1");
      await waitFor(() => expect(apiClient.requestApi).toHaveBeenCalledWith("/notifications/linked/read", "tok-1", { method: "POST" }, expect.any(Function)));
    } else {
      expect(await screen.findByTestId("linked-notification")).toHaveTextContent("linked");
      if (kind === "orphan") expect(screen.getByRole("status")).toHaveTextContent("linked content may no longer be available");
    }
  });

  it("caches a cover across workspace navigation and revokes cached image URLs on logout", async () => {
    vi.mocked(apiClient.requestApiBlob).mockResolvedValue(new Blob(["cover"], { type: "image/png" }));
    const covered = makeWorld({ cover_image_updated_at: "2026-10-30T00:00:00Z" });
    await renderLoggedIn({ "GET /worlds": { worlds: [covered], total_world_count: 1, owned_world_count: 1, collaborator_count: 0 } });
    await waitFor(() => expect((document.querySelector(".cover-w1") as HTMLElement).style.backgroundImage).toContain("blob:cover"));
    await userEvent.click(screen.getByText("Open Elyria"));
    await screen.findByTestId("world-workspace");
    await userEvent.click(screen.getByText("Workspace-Back"));
    await screen.findByTestId("dashboard");
    expect(apiClient.requestApiBlob).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Logout" }));
    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:cover"));
    expect(localStorage.getItem("access_token")).toBeNull();
  });

  it.each([false, true])("handles avatar load success/failure without breaking the session: %s", async fail => {
    if (fail) vi.mocked(apiClient.requestApiBlob).mockRejectedValue(new Error("Avatar unavailable"));
    else vi.mocked(apiClient.requestApiBlob).mockResolvedValue(new Blob(["avatar"]));
    await renderLoggedIn({ "GET /auth/me": { ...makeUser(), avatar_updated_at: "2026-10-30T00:00:00Z" } });
    await waitFor(() => expect(apiClient.requestApiBlob).toHaveBeenCalled());
    if (!fail) await waitFor(() => expect(screen.getByTestId("session-avatar")).toHaveTextContent("blob:cover"));
    else expect(screen.getByTestId("session-avatar")).toBeEmptyDOMElement();
    await userEvent.click(screen.getByRole("button", { name: "Logout" }));
    expect(localStorage.getItem("access_token")).toBeNull();
  });

  it("resets a local password and starts the returned authenticated session", async () => {
    let payload: any;
    setupApi(defaultHandlers({ "POST /auth/local-reset-password": options => { payload = JSON.parse(String(options.body)); return { access_token: "reset-token" }; } }));
    render(<App />);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "alice@test.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "NewPassword9" } });
    await userEvent.click(screen.getByRole("button", { name: "Reset local password" }));
    await screen.findByTestId("dashboard");
    expect(localStorage.getItem("access_token")).toBe("reset-token");
    expect(payload).toEqual({ email: "alice@test.com", password: "NewPassword9" });
  });

  it("keeps authentication open when local password reset fails", async () => {
    setupApi(defaultHandlers({ "POST /auth/local-reset-password": new Error("Local reset disabled") }));
    render(<App />);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "alice@test.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "NewPassword9" } });
    await userEvent.click(screen.getByRole("button", { name: "Reset local password" }));
    expect(await screen.findByText("Local reset disabled")).toBeInTheDocument();
    expect(localStorage.getItem("access_token")).toBeNull();
  });
});

describe("App authentication and request recovery", () => {
  beforeEach(() => {
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:auth-cover") });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
  });
  async function registerForm(password: string, confirm: string) {
    render(<App/>);
    await userEvent.click(screen.getByRole("tab", { name: "Register" }));
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Ashley" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "ashley@test.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: confirm } });
    fireEvent.submit(document.querySelector("#auth-form")!);
  }

  it.each([["weak", "weak"], ["ValidPassword9", "DifferentPassword9"]])("rejects invalid registration before any authentication write: %s", async (password, confirm) => {
    setupApi(defaultHandlers());
    await registerForm(password, confirm);
    expect(screen.getByRole("alert")).toHaveTextContent(password === "weak" ? /8 characters/ : "Passwords do not match.");
    expect(apiClient.requestApi.mock.calls.some(([path]) => path === "/auth/register" || path === "/auth/login")).toBe(false);
    expect(localStorage.getItem("access_token")).toBeNull();
  });

  it("registers before logging in and starts the returned session", async () => {
    setupApi(defaultHandlers({ "POST /auth/register": {}, "POST /auth/login": { access_token: "registered" } }));
    await registerForm("ValidPassword9", "ValidPassword9");
    await screen.findByTestId("dashboard");
    const calls = apiClient.requestApi.mock.calls.filter(([path]) => ["/auth/register", "/auth/login"].includes(path));
    expect(calls.map(([path]) => path)).toEqual(["/auth/register", "/auth/login"]);
    expect(JSON.parse(String(calls[0][2]?.body))).toMatchObject({ display_name: "Ashley", email: "ashley@test.com" });
    expect(localStorage.getItem("access_token")).toBe("registered");
  });

  it("keeps the registration form after an unstructured authentication failure", async () => {
    setupApi(defaultHandlers({ "POST /auth/register": () => { throw "offline"; } }));
    await registerForm("ValidPassword9", "ValidPassword9");
    expect(await screen.findByRole("alert")).toHaveTextContent("Authentication failed");
    expect(screen.getByLabelText("Display name")).toHaveValue("Ashley");
    expect(localStorage.getItem("access_token")).toBeNull();
  });

  it("validates a local reset before sending it and preserves the account on unknown failure", async () => {
    setupApi(defaultHandlers({ "POST /auth/local-reset-password": () => { throw "offline"; } }));
    render(<App/>);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "a@test.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "weak" } });
    await userEvent.click(screen.getByRole("button", { name: "Reset local password" }));
    expect(apiClient.requestApi).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "ValidPassword9" } });
    await userEvent.click(screen.getByRole("button", { name: "Reset local password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not reset local password");
  });

  it.each(["/auth/me", "/notifications"])("continues displaying worlds when %s metadata cannot load", async path => {
    let fail: (reason: unknown) => void = () => {};
    await renderLoggedIn({ [`GET ${path}`]: () => new Promise((_resolve, reject) => { fail = reject; }) });
    await act(async () => fail("offline"));
    expect(screen.getByText("Open Elyria")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(path === "/auth/me" ? "Could not load the current user" : "Could not load notifications");
  });

  it("accepts a legacy world array and combines description search with role filtering", async () => {
    await renderLoggedIn({ "GET /worlds": [makeWorld(), makeWorld({ id: "w2", name: "Harbour", description: "Ocean coast", role: "editor" }), makeWorld({ id: "w3", name: "Forest", role: "co_owner" }), makeWorld({ id: "w4", name: "Public", role: "viewer" })] });
    await userEvent.click(screen.getByRole("button", { name: "World Management" }));
    fireEvent.change(screen.getByLabelText("Controller world search"), { target: { value: " OCEAN " } });
    expect(screen.getByText("Manage-Open Harbour")).toBeInTheDocument();
    expect(screen.queryByText("Manage-Open Elyria")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Controller role filter"), { target: { value: "co_owner" } });
    expect(screen.queryByText("Manage-Open Harbour")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Controller world search"), { target: { value: "Forest" } });
    expect(screen.getByText("Manage-Open Forest")).toBeInTheDocument();
  });

  it.each(["read", "invitation", "review"])("reports failed %s notification writes and retains the list", async action => {
    const item = { id: "n1", type: "world_invitation", title: "Retained notification", is_read: false, invitation_id: "i1", editor_request_id: "r1", created_at: "2026-01-01" } as AppNotification;
    const paths = { read: "/notifications/n1/read", invitation: "/notifications/invitations/i1/respond", review: "/worlds/editor-requests/r1/review" };
    await renderLoggedIn({ "GET /notifications": [item], [`POST ${paths[action as keyof typeof paths]}`]: () => { throw "offline"; } });
    await userEvent.click(screen.getByRole("button", { name: /^Notification/ }));
    await userEvent.click(screen.getByText(action === "read" ? "Mark-n1" : action === "invitation" ? "Accept-n1" : "Approve-n1"));
    expect(await screen.findByRole("status")).toHaveTextContent(action === "read" ? "Could not update notification" : action === "invitation" ? "Could not respond to invitation" : "Could not review editor request");
    expect(screen.getByText("Retained notification")).toBeInTheDocument();
  });

  it("ignores missing invitation, request and world identifiers without writes or navigation", async () => {
    const item = { id: "n1", type: "change_proposal", title: "Legacy notice", is_read: true, created_at: "2026-01-01" } as AppNotification;
    await renderLoggedIn({ "GET /notifications": [item] });
    await userEvent.click(screen.getByRole("button", { name: /^Notification/ }));
    const count = apiClient.requestApi.mock.calls.length;
    for (const label of ["Accept-n1", "Approve-n1", "OpenPR-n1"]) await userEvent.click(screen.getByText(label));
    expect(screen.getByTestId("notifications")).toBeInTheDocument();
    expect(apiClient.requestApi.mock.calls.slice(count).some(([, , opts]) => opts?.method === "POST")).toBe(false);
  });

  it.each([new Error("Storage offline"), "offline"])("retains a successfully created world after its cover upload fails: %s", async failure => {
    const created = makeWorld({ id: "new", name: "Cover world" });
    await renderLoggedIn({ "POST /worlds": created, "PUT /worlds/new/cover": () => { throw failure; }, "GET /worlds/new/workspace": { entities: [], entity_types: [] } });
    await userEvent.click(screen.getByRole("button", { name: "Create New World", exact: true }));
    fireEvent.change(screen.getByLabelText("World Name"), { target: { value: "Cover world" } });
    fireEvent.change(screen.getByLabelText("World Description"), { target: { value: "A world" } });
    fireEvent.change(screen.getByLabelText("Cover image"), { target: { files: [new File(["cover"], "cover.png", { type: "image/png" })] } });
    const image = screen.getByAltText("Cover crop preview");
    Object.defineProperties(image, { naturalWidth: { value: 1600 }, naturalHeight: { value: 900 } }); fireEvent.load(image);
    await userEvent.click(screen.getByRole("button", { name: "Use this crop" }));
    await userEvent.click(screen.getByRole("button", { name: "Create World", exact: true }));
    expect(await screen.findByRole("status")).toHaveTextContent('Created world "Cover world", but its cover image was not saved');
    expect(screen.getByText("Open Cover world")).toBeInTheDocument();
  });
});

beforeEach(() => {
  localStorage.clear();
  vi.mocked(apiClient.requestApi).mockReset();
  vi.mocked(apiClient.requestApiBlob).mockReset();
});

describe("Entity duplication", () => {
  it.each(["owner", "editor"] as const)("copies all entity fields as %s", async role => {
    const entity = { id: "e1", world_id: "w1", entity_type_id: "t1", name: "Guard",
      summary: "Summary", body: "Details", attributes: { age: "26" }, current_version: 1 };
    const path = role === "editor" ? "/proposals/entities" : "/entities";
    let submitted: Record<string, unknown> | undefined;
    await renderLoggedIn({
      "GET /worlds": { worlds: [makeWorld({ role })], total_world_count: 1 },
      "GET /worlds/w1/workspace": { entity_types: [], entities: [entity] },
      [`POST ${path}`]: (options: RequestInit) => {
        submitted = JSON.parse(options.body as string);
        return { ...entity, id: "copy", name: "Copy of Guard" };
      },
    });
    await userEvent.click(screen.getByRole("button", { name: "Open Elyria" }));
    await userEvent.click(await screen.findByRole("button", { name: "Workspace-DuplicateEntity" }));
    await waitFor(() => expect(submitted).toEqual(expect.objectContaining({
      world_id: entity.world_id, entity_type_id: entity.entity_type_id, name: "Copy of Guard",
      summary: entity.summary, body: entity.body, attributes: entity.attributes,
      copy_source_entity_id: entity.id,
    })));
  });
});

describe("App guest exploration", () => {
  it("loads public worlds without a token and sends protected actions to registration", async () => {
    const world = makeWorld({ visibility: "public_collaborate", role: "viewer", is_member: false });
    setupApi({
      "GET /worlds": { worlds: [world], total_world_count: 1, owned_world_count: 0, collaborator_count: 0 },
    });
    render(<App />);

    await userEvent.click(screen.getByRole("button", { name: "Explore Worlds" }));
    await screen.findByTestId("world-management");
    expect(apiClient.requestApi).toHaveBeenCalledWith("/worlds", "", {}, expect.any(Function));

    await userEvent.click(screen.getByRole("button", { name: `Manage-Request ${world.name}` }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Register an account to continue");
    expect(screen.getByText(/request editor access/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Go to Register" }));
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeInTheDocument();
  });
});

describe("App entity mutation outcomes", () => {
  const type = { id: "t1", name: "Artifact", type_kind: "custom" };
  const entity = { id: "e1", world_id: "w1", entity_type_id: "t1", name: "Old artifact", attributes: {} };

  async function openWorkspace(overrides: Record<string, Handler> = {}) {
    await renderLoggedIn({
      "GET /worlds/w1/workspace": { entity_types: [type], entities: [entity] },
      ...overrides,
    });
    await userEvent.click(screen.getByText("Open Elyria"));
    await screen.findByTestId("world-workspace");
  }

  async function confirmEntityDelete() {
    await userEvent.click(screen.getByText("Workspace-DeleteEntity"));
    await userEvent.click(screen.getByRole("button", { name: "Delete entity", exact: true }));
  }

  it("keeps image and graph clients stable when background notifications refresh", async () => {
    await openWorkspace();
    const before = vi.mocked(WorldWorkspace).mock.calls.at(-1)![0];
    const callsBefore = vi.mocked(apiClient.requestApi).mock.calls.filter(([path]) => path === "/notifications").length;
    fireEvent.focus(window);
    await waitFor(() => expect(vi.mocked(apiClient.requestApi).mock.calls.filter(([path]) => path === "/notifications").length).toBeGreaterThan(callsBefore));
    await act(async () => {});
    const after = vi.mocked(WorldWorkspace).mock.calls.at(-1)![0];
    expect(after.api).toBe(before.api);
    expect(after.binaryApi).toBe(before.binaryApi);
  });

  it("keeps an entity removed while deletion is pending and reports success after confirmation", async () => {
    let resolveDelete!: (value: unknown) => void;
    await openWorkspace({ "DELETE /entities/e1": () => new Promise(resolve => { resolveDelete = resolve; }) });
    await confirmEntityDelete();
    expect(screen.getByTestId("workspace-entities")).toBeEmptyDOMElement();
    expect(screen.getByTestId("workspace-submitting")).toHaveTextContent("true");
    await act(async () => resolveDelete(null));
    expect(screen.getByRole("status")).toHaveTextContent('Deleted entity "Old artifact".');
    expect(screen.getByTestId("workspace-submitting")).toHaveTextContent("false");
  });

  it.each([
    ["404", new apiClient.ApiRequestError("Entity not found", 404)],
    ["deleted state", { ...entity, is_deleted: true }],
  ])("confirms deletion after a lost response using %s instead of restoring the entity", async (_label, verification) => {
    await openWorkspace({
      "DELETE /entities/e1": new apiClient.ApiRequestError("The delete response timed out"),
      "GET /entities/e1": verification,
    });
    await confirmEntityDelete();
    expect(await screen.findByRole("status")).toHaveTextContent('Deleted entity "Old artifact".');
    expect(screen.getByRole("status")).toHaveClass("success");
    expect(screen.getByTestId("workspace-entities")).toBeEmptyDOMElement();
    expect(vi.mocked(apiClient.requestApi).mock.calls.filter(([path, , options]) => path === "/entities/e1" && options?.method === "DELETE")).toHaveLength(1);
  });

  it.each([
    ["entity still exists", { ...entity, is_deleted: false }],
    ["verification is unavailable", new apiClient.ApiRequestError("Connection unavailable")],
    ["verification is forbidden", new apiClient.ApiRequestError("Forbidden", 403)],
  ])("does not report deletion as successful when %s", async (_label, verification) => {
    await openWorkspace({
      "DELETE /entities/e1": new apiClient.ApiRequestError("The delete response timed out"),
      "GET /entities/e1": verification,
    });
    await confirmEntityDelete();
    expect(await screen.findByRole("status")).toHaveTextContent("The delete response timed out");
    expect(screen.getByRole("status")).toHaveClass("error");
    expect(screen.getByTestId("workspace-entities")).toHaveTextContent(/^Old artifact$/);
    expect(screen.getByTestId("workspace-submitting")).toHaveTextContent("false");
  });

  it("restores the entity on a rejected deletion without mistaking it for a lost response", async () => {
    await openWorkspace({ "DELETE /entities/e1": new apiClient.ApiRequestError("Insufficient world permissions", 403) });
    await confirmEntityDelete();
    expect(await screen.findByRole("status")).toHaveTextContent("Insufficient world permissions");
    expect(screen.getByTestId("workspace-entities")).toHaveTextContent(/^Old artifact$/);
    expect(vi.mocked(apiClient.requestApi).mock.calls.some(([path, , options]) => path === "/entities/e1" && !options?.method)).toBe(false);
  });

  it("keeps form input and existing entities when creation fails, then allows retry", async () => {
    let attempts = 0;
    await openWorkspace({ "POST /entities": () => {
      if (++attempts === 1) throw new Error("Creation unavailable");
      return { ...entity, id: "e2", name: "New artifact" };
    } });
    fireEvent.submit(screen.getByRole("form", { name: "Create entity" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Creation unavailable");
    expect(screen.getByLabelText("Entity name")).toHaveValue("New artifact");
    expect(screen.getByTestId("workspace-entities")).toHaveTextContent(/^Old artifact$/);
    expect(screen.getByTestId("workspace-submitting")).toHaveTextContent("false");
    fireEvent.submit(screen.getByRole("form", { name: "Create entity" }));
    await waitFor(() => expect(screen.getByTestId("workspace-entities")).toHaveTextContent("New artifact,Old artifact"));
  });

  it.each(["create", "update"] as const)("retains the successful %s when the subsequent image upload fails", async (operation) => {
    await openWorkspace({
      "POST /entities": { ...entity, id: "e2", name: "New artifact" },
      "PATCH /entities/e1": { ...entity, name: "Updated artifact" },
      "POST /entities/e2/resources": new Error("Image storage unavailable"),
      "POST /entities/e1/resources": new Error("Image storage unavailable"),
    });
    fireEvent.change(screen.getByLabelText(operation === "create" ? "Entity image" : "Updated image"), {
      target: { files: [new File(["image bytes"], "portrait.png", { type: "image/png" })] },
    });
    fireEvent.submit(screen.getByRole("form", { name: operation === "create" ? "Create entity" : "Update entity" }));
    expect(await screen.findByRole("status")).toHaveTextContent("but Image storage unavailable");
    expect(screen.getByTestId("workspace-entities")).toHaveTextContent(operation === "create" ? "New artifact" : "Updated artifact");
    expect(screen.getByTestId("workspace-submitting")).toHaveTextContent("false");
  });

  it("uploads an entity image and reports a successful creation", async () => {
    await openWorkspace({ "POST /entities": { ...entity, id: "e2", name: "New artifact" }, "POST /entities/e2/resources": {},
      "GET /entities/e2": { ...entity, id: "e2", name: "New artifact", display_image: "/entities/e2/images/image/content" } });
    fireEvent.change(screen.getByLabelText("Entity image"), {
      target: { files: [new File(["bytes"], "portrait.png", { type: "image/png" })] },
    });
    fireEvent.submit(screen.getByRole("form", { name: "Create entity" }));
    expect(await screen.findByRole("status")).toHaveTextContent('Added entity "New artifact" and its image.');
    const upload = vi.mocked(apiClient.requestApi).mock.calls.find(([path]) => path === "/entities/e2/resources")?.[2]?.body as FormData;
    expect(upload.get("title")).toBe("portrait.png");
    expect(upload.get("is_profile_image")).toBe("true");
  });

  it("shows a created entity without waiting for its image upload", async () => {
    let resolveUpload!: (value: unknown) => void;
    const pendingUpload = new Promise(resolve => { resolveUpload = resolve; });
    await openWorkspace({
      "POST /entities": { ...entity, id: "e2", name: "New artifact" },
      "POST /entities/e2/resources": () => pendingUpload,
      "GET /entities/e2": { ...entity, id: "e2", name: "New artifact", display_image: "/entities/e2/images/image/content" },
    });
    fireEvent.change(screen.getByLabelText("Entity image"), {
      target: { files: [new File(["bytes"], "portrait.png", { type: "image/png" })] },
    });

    fireEvent.submit(screen.getByRole("form", { name: "Create entity" }));

    await waitFor(() => expect(screen.getByTestId("workspace-entities")).toHaveTextContent("New artifact,Old artifact"));
    expect(screen.getByTestId("workspace-submitting")).toHaveTextContent("false");
    expect(screen.getByRole("status")).toHaveTextContent("Uploading its image");

    await act(async () => resolveUpload({}));
    expect(await screen.findByRole("status")).toHaveTextContent("and its image");
  });

  it("keeps the original entity after update fails", async () => {
    await openWorkspace({ "PATCH /entities/e1": new Error("Update rejected") });
    fireEvent.submit(screen.getByRole("form", { name: "Update entity" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Update rejected");
    expect(screen.getByTestId("workspace-entities")).toHaveTextContent(/^Old artifact$/);
    expect(screen.getByTestId("workspace-submitting")).toHaveTextContent("false");
  });

  it.each(["create", "update"] as const)("submits an editor's %s for review without modifying local entities", async (operation) => {
    await openWorkspace({
      "GET /worlds": { worlds: [makeWorld({ role: "editor" })], total_world_count: 1, owned_world_count: 0, collaborator_count: 1 },
      "POST /proposals/entities": {},
    });
    fireEvent.submit(screen.getByRole("form", { name: operation === "create" ? "Create entity" : "Update entity" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Entity proposal submitted successfully.");
    expect(screen.getByRole("status")).toHaveClass("toast", "success");
    expect(screen.getByTestId("workspace-entities")).toHaveTextContent(/^Old artifact$/);
    const calls = vi.mocked(apiClient.requestApi).mock.calls;
    const proposal = calls.find(([path]) => path === "/proposals/entities");
    expect(JSON.parse(proposal?.[2]?.body as string)).toMatchObject({ action_type: operation, world_id: "w1", attributes: {} });
    expect(calls.some(([path, , options]) => path.startsWith("/entities") && ["POST", "PATCH"].includes(options?.method ?? ""))).toBe(false);
  });

  it("shows an error toast when an editor entity proposal fails", async () => {
    await openWorkspace({
      "GET /worlds": { worlds: [makeWorld({ role: "editor" })], total_world_count: 1, owned_world_count: 0, collaborator_count: 1 },
      "POST /proposals/entities": new Error("Failed to submit proposal. Please try again."),
    });
    fireEvent.submit(screen.getByRole("form", { name: "Create entity" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Failed to submit proposal. Please try again.");
    expect(screen.getByRole("status")).toHaveClass("toast", "error");
    expect(screen.getByTestId("workspace-entities")).toHaveTextContent(/^Old artifact$/);
  });

  it("blocks a viewer's update even when the callback is invoked", async () => {
    await openWorkspace({ "GET /worlds": { worlds: [makeWorld({ role: "viewer" })], total_world_count: 1, owned_world_count: 0, collaborator_count: 0 } });
    fireEvent.submit(screen.getByRole("form", { name: "Update entity" }));
    expect(vi.mocked(apiClient.requestApi).mock.calls.some(([path, , options]) => path === "/entities/e1" && options?.method === "PATCH")).toBe(false);
    expect(screen.getByTestId("workspace-entities")).toHaveTextContent(/^Old artifact$/);
  });
});

describe("App invitation search isolation", () => {
  async function openAccess(overrides: Record<string, Handler> = {}, visibility = "private_group") {
    await renderLoggedIn({ "GET /worlds/w1/access": { visibility, members: [], pending_invitations: [] }, ...overrides });
    await userEvent.click(screen.getByRole("button", { name: "World Management" }));
    await userEvent.click(screen.getByText("Manage-Access Elyria"));
    await screen.findByTestId("access-modal");
  }

  it("filters search results by normalized email or display name and clears them for blank input", async () => {
    await openAccess({ "GET /auth/users/search?q=Alice": [
      { email: "alice@example.com", display_name: "A" },
      { email: "other@example.com", display_name: "ALICE" },
      { email: "bob@example.com", display_name: "Bob" },
    ] });
    fireEvent.change(screen.getByLabelText("Invite search"), { target: { value: "Alice" } });
    await waitFor(() => expect(screen.getByTestId("invite-candidates")).toHaveTextContent("alice@example.com,other@example.com"));
    expect(screen.getByTestId("invite-candidates")).not.toHaveTextContent("bob@example.com");
    fireEvent.change(screen.getByLabelText("Invite search"), { target: { value: "   " } });
    await waitFor(() => expect(screen.getByTestId("invite-candidates")).toBeEmptyDOMElement());
    expect(vi.mocked(apiClient.requestApi).mock.calls.some(([path]) => path.includes("q=%20"))).toBe(false);
  });

  it.each(["resolve", "reject"] as const)("ignores an older search that later %ss after a newer search succeeds", async (outcome) => {
    let resolveOld!: (value: unknown) => void;
    let rejectOld!: (reason: Error) => void;
    await openAccess({
      "GET /auth/users/search?q=old": () => new Promise((resolve, reject) => { resolveOld = resolve; rejectOld = reject; }),
      "GET /auth/users/search?q=new": [{ email: "new@example.com", display_name: "New" }],
    });
    fireEvent.change(screen.getByLabelText("Invite search"), { target: { value: "old" } });
    await waitFor(() => expect(resolveOld).toBeDefined());
    fireEvent.change(screen.getByLabelText("Invite search"), { target: { value: "new" } });
    await waitFor(() => expect(screen.getByTestId("invite-candidates")).toHaveTextContent("new@example.com"));
    await act(async () => {
      if (outcome === "resolve") resolveOld([{ email: "old@example.com", display_name: "Old" }]);
      else rejectOld(new Error("Obsolete search failed"));
    });
    expect(screen.getByTestId("invite-candidates")).toHaveTextContent(/^new@example.com$/);
    expect(screen.queryByText("Obsolete search failed")).not.toBeInTheDocument();
  });

  it("shows no matches for a failed search and recovers on a new query", async () => {
    await openAccess({ "GET /auth/users/search?q=bad": new Error("Search unavailable"),
      "GET /auth/users/search?q=good": [{ email: "good@example.com", display_name: "Good" }] });
    fireEvent.change(screen.getByLabelText("Invite search"), { target: { value: "bad" } });
    await waitFor(() => expect(screen.getByTestId("invite-candidates")).toBeEmptyDOMElement());
    expect(screen.queryByText("Search unavailable")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Invite search"), { target: { value: "good" } });
    await waitFor(() => expect(screen.getByTestId("invite-candidates")).toHaveTextContent("good@example.com"));
  });

  it("does not search users for private visibility and searches when collaboration is enabled", async () => {
    await openAccess({ "GET /auth/users/search?q=alice": [{ email: "alice@example.com", display_name: "Alice" }] }, "private");
    expect(screen.queryByLabelText("Invite search")).not.toBeInTheDocument();
    expect(screen.getByTestId("invite-candidates")).toBeEmptyDOMElement();
    expect(vi.mocked(apiClient.requestApi).mock.calls.some(([path]) => path.startsWith("/auth/users/search"))).toBe(false);

    await userEvent.selectOptions(screen.getByLabelText("Access visibility"), "public_collaborate");
    fireEvent.change(screen.getByLabelText("Invite search"), { target: { value: "alice" } });
    await waitFor(() => expect(screen.getByTestId("invite-candidates")).toHaveTextContent("alice@example.com"));
    expect(vi.mocked(apiClient.requestApi).mock.calls.filter(([path]) => path.startsWith("/auth/users/search"))).toHaveLength(1);
  });
});

describe("App world deletion failure and permissions", () => {
  it.each(["editor", "viewer"] as const)("denies world deletion to a %s without opening confirmation or sending a request", async (role) => {
    await renderLoggedIn({ "GET /worlds": { worlds: [makeWorld({ role })], total_world_count: 1, owned_world_count: 0, collaborator_count: 0 } });
    await userEvent.click(screen.getByRole("button", { name: "World Management" }));
    await userEvent.click(screen.getByText("Manage-Delete Elyria"));
    expect(await screen.findByRole("status")).toHaveTextContent("Only owners can delete a world.");
    expect(screen.queryByRole("heading", { name: /Delete "Elyria"/ })).not.toBeInTheDocument();
    expect(vi.mocked(apiClient.requestApi).mock.calls.some(([path, , options]) => path === "/worlds/w1" && options?.method === "DELETE")).toBe(false);
  });

  it("retains a world after deletion fails and allows a confirmed retry", async () => {
    let attempts = 0;
    await renderLoggedIn({ "DELETE /worlds/w1": () => {
      if (++attempts === 1) throw new Error("Deletion unavailable");
      return null;
    } });
    await userEvent.click(screen.getByRole("button", { name: "World Management" }));
    await userEvent.click(screen.getByText("Manage-Delete Elyria"));
    await userEvent.click(screen.getByRole("button", { name: "Delete world" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Deletion unavailable");
    expect(screen.getByText("Manage-Open Elyria")).toBeInTheDocument();
    await userEvent.click(screen.getByText("Manage-Delete Elyria"));
    await userEvent.click(screen.getByRole("button", { name: "Delete world" }));
    await waitFor(() => expect(screen.queryByText("Manage-Open Elyria")).not.toBeInTheDocument());
    expect(screen.getByRole("status")).toHaveTextContent('Deleted world "Elyria".');
  });
});

describe("App world isolation during delayed loads", () => {
  it.each(["resolve", "reject"] as const)("does not let an older world request that %ss overwrite the current world", async (outcome) => {
    let resolveOld!: (value: unknown) => void;
    let rejectOld!: (reason: Error) => void;
    await renderLoggedIn({
      "GET /worlds": { worlds: [makeWorld(), makeWorld({ id: "w2", name: "Second world" })], total_world_count: 2, owned_world_count: 2, collaborator_count: 0 },
      "GET /worlds/w1/workspace": () => new Promise((resolve, reject) => { resolveOld = resolve; rejectOld = reject; }),
      "GET /worlds/w2/workspace": { entity_types: [], entities: [{ id: "e2", name: "Second-world entity" }] },
    });
    await userEvent.click(screen.getByText("Open Elyria"));
    await waitFor(() => expect(resolveOld).toBeDefined());
    await userEvent.click(screen.getByText("Workspace-Back"));
    await userEvent.click(screen.getByText("Open Second world"));
    await waitFor(() => expect(screen.getByTestId("workspace-entities")).toHaveTextContent("Second-world entity"));
    await act(async () => {
      if (outcome === "resolve") resolveOld({ entity_types: [], entities: [{ id: "e1", name: "Wrong-world entity" }] });
      else rejectOld(new Error("Old world failed"));
    });
    expect(screen.getByTestId("world-workspace")).toHaveTextContent("Workspace for Second world");
    expect(screen.getByTestId("workspace-entities")).toHaveTextContent(/^Second-world entity$/);
    expect(screen.getByTestId("workspace-loading")).toHaveTextContent("false");
    expect(screen.queryByText("Old world failed")).not.toBeInTheDocument();
  });
});

describe("App authentication gate", () => {
  it("shows the login form when there is no token", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: /Sign in|Log in|Welcome/i })).toBeInTheDocument();
    expect(screen.queryByTestId("dashboard")).not.toBeInTheDocument();
  });

  it("logs in and loads the dashboard", async () => {
    setupApi({
      "POST /auth/login": { access_token: "tok-1" },
      ...defaultHandlers(),
    });
    render(<App />);

    await userEvent.type(screen.getByLabelText("Email address"), "alice@test.com");
    await userEvent.type(screen.getByLabelText("Password"), "Password1!");
    await userEvent.click(screen.getByRole("button", { name: "Login" }));

    await screen.findByTestId("dashboard");
    expect(localStorage.getItem("access_token")).toBe("tok-1");
    expect(screen.getByText("Open Elyria")).toBeInTheDocument();
  });

  it("shows an error message when login fails", async () => {
    setupApi({ "POST /auth/login": new Error("Invalid credentials") });
    render(<App />);

    await userEvent.type(screen.getByLabelText("Email address"), "alice@test.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: "Login" }));

    expect(await screen.findByText("Invalid credentials")).toBeInTheDocument();
    expect(localStorage.getItem("access_token")).toBeFalsy();
  });
});

describe("App view switching", () => {
  it("shows a loading state on first mount before the dashboard resolves", async () => {
    localStorage.setItem("access_token", "tok-1");
    let resolveWorlds!: (value: unknown) => void;
    setupApi({
      "GET /auth/me": makeUser(),
      "GET /notifications": [],
      "GET /worlds": () => new Promise((resolve) => { resolveWorlds = resolve; }),
    });
    render(<App />);

    expect(await screen.findByTestId("dashboard-loading")).toHaveTextContent("true");
    resolveWorlds({ worlds: [], total_world_count: 0, owned_world_count: 0, collaborator_count: 0 });
    await waitFor(() => expect(screen.getByTestId("dashboard-loading")).toHaveTextContent("false"));
  });

  it("navigates between views via the sidebar", async () => {
    const user = userEvent.setup();
    await renderLoggedIn();

    await user.click(screen.getByRole("button", { name: "World Management" }));
    expect(screen.getByTestId("world-management")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Notification/ }));
    expect(screen.getByTestId("notifications")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Dashboard" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();

    await user.click(screen.getByText("Open Profile"));
    expect(screen.getByTestId("user-profile")).toBeInTheDocument();
  });

  it("opens a world workspace and returns to the originating view", async () => {
    const user = userEvent.setup();
    await renderLoggedIn();

    await user.click(screen.getByText("Open Elyria"));
    expect(await screen.findByTestId("world-workspace")).toHaveTextContent("Workspace for Elyria");

    await user.click(screen.getByText("Workspace-Back"));
    expect(await screen.findByTestId("dashboard")).toBeInTheDocument();
  });

  it("applies a role change to the open world when an access notification arrives", async () => {
    vi.useFakeTimers({ toFake: ["setInterval"] });
    try {
      let role: World["role"] = "editor";
      let notifications: AppNotification[] = [];
      await renderLoggedIn({
        "GET /worlds": () => ({ worlds: [makeWorld({ role })], total_world_count: 1, owned_world_count: 0, collaborator_count: 1 }),
        "GET /notifications": () => notifications,
      });
      await userEvent.click(screen.getByText("Open Elyria"));
      expect(await screen.findByTestId("workspace-role")).toHaveTextContent("editor");

      role = "owner";
      notifications = [{
        id: "n-access", type: "world_access_changed", title: "You've been promoted to owner access", body: "",
        is_read: false, world_id: "w1", created_at: "2026-01-02T00:00:00Z",
      }];
      act(() => { vi.advanceTimersByTime(5000); });

      await waitFor(() => expect(screen.getByTestId("workspace-role")).toHaveTextContent("owner"));
      expect(screen.getByRole("status")).toHaveTextContent("Your access to Elyria is now owner.");
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns to the dashboard when access to the open world is removed", async () => {
    let worlds = [makeWorld({ role: "editor" })];
    await renderLoggedIn({
      "GET /worlds": () => ({ worlds, total_world_count: worlds.length, owned_world_count: 0, collaborator_count: worlds.length }),
    });
    await userEvent.click(screen.getByText("Open Elyria"));
    await screen.findByTestId("world-workspace");

    worlds = [];
    fireEvent.focus(window);

    expect(await screen.findByTestId("dashboard")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("You no longer have access to Elyria.");
  });

  it("recovers from a world-load failure with a toast and clears the loading state", async () => {
    localStorage.setItem("access_token", "tok-1");
    setupApi({
      "GET /auth/me": makeUser(),
      "GET /notifications": [],
      "GET /worlds": new Error("Could not reach the server"),
    });
    render(<App />);

    expect(await screen.findByRole("status", {}, { timeout: 5000 })).toHaveTextContent("Could not reach the server");
    expect(screen.getByTestId("dashboard-loading")).toHaveTextContent("false");
  }, 10000);
});

describe("App world management actions", () => {
  it("deletes a world after confirming", async () => {
    const user = userEvent.setup();
    await renderLoggedIn({ "DELETE /worlds/w1": null });
    await user.click(screen.getByRole("button", { name: "World Management" }));

    await user.click(screen.getByText("Manage-Delete Elyria"));
    expect(screen.getByRole("heading", { name: /Delete "Elyria"/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete world" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent('Deleted world "Elyria".'));
    await user.click(screen.getByRole("button", { name: "World Management" }));
    expect(screen.queryByText("Manage-Delete Elyria")).not.toBeInTheDocument();
  });

  it("cancels a world deletion without calling the API", async () => {
    const user = userEvent.setup();
    await renderLoggedIn();
    await user.click(screen.getByRole("button", { name: "World Management" }));

    await user.click(screen.getByText("Manage-Delete Elyria"));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("heading", { name: /Delete "Elyria"/ })).not.toBeInTheDocument();
    expect(vi.mocked(apiClient.requestApi)).not.toHaveBeenCalledWith("/worlds/w1", "tok-1", expect.objectContaining({ method: "DELETE" }), expect.anything());
  });

  it("opens and closes access settings", async () => {
    const user = userEvent.setup();
    await renderLoggedIn({
      "GET /worlds/w1/access": {
        visibility: "private",
        members: [],
        viewer_emails: [],
        editor_emails: [],
        co_owner_emails: [],
        pending_invitations: [],
      },
    });
    await user.click(screen.getByRole("button", { name: "World Management" }));

    await user.click(screen.getByText("Manage-Access Elyria"));
    expect(await screen.findByTestId("access-modal")).toHaveTextContent("Access for Elyria");

    await user.click(screen.getByText("Access-Close"));
    expect(screen.queryByTestId("access-modal")).not.toBeInTheDocument();
  });

  it("submits collaborator downgrades and removals as the desired member roles", async () => {
    await renderLoggedIn({
      "GET /worlds/w1/access": {
        visibility: "private_group",
        members: [
          { email: "alice@test.com", role: "owner" },
          { email: "editor@test.com", role: "editor" },
          { email: "co-owner@test.com", role: "co_owner" },
          { email: "remove@test.com", role: "editor" },
        ],
        viewer_emails: [],
        editor_emails: ["editor@test.com", "remove@test.com"],
        co_owner_emails: ["co-owner@test.com"],
        pending_invitations: [],
        invitations: [],
      },
      "PUT /worlds/w1/access": makeWorld({ visibility: "private_group" }),
    });
    await userEvent.click(screen.getByRole("button", { name: "World Management" }));
    await userEvent.click(screen.getByText("Manage-Access Elyria"));
    await userEvent.click(screen.getByText("Demote editor"));
    await userEvent.click(screen.getByText("Demote co-owner"));
    await userEvent.click(screen.getByText("Remove collaborator"));
    await userEvent.click(screen.getByText("Access-Save"));

    const updateCall = vi.mocked(apiClient.requestApi).mock.calls.find(([path, , options]) =>
      path === "/worlds/w1/access" && options?.method === "PUT"
    );
    expect(JSON.parse(updateCall?.[2]?.body as string)).toEqual({
      visibility: "private_group",
      viewer_emails: ["editor@test.com"],
      editor_emails: ["co-owner@test.com"],
      co_owner_emails: [],
    });
    expect(screen.getByRole("status")).toHaveTextContent('Updated access for "Elyria".');
    expect(screen.getByRole("status")).not.toHaveTextContent("invitation");
  });

  it("only mentions invitations when the save actually queues a new collaborator", async () => {
    await renderLoggedIn({
      "GET /worlds/w1/access": {
        visibility: "private_group",
        members: [{ email: "alice@test.com", role: "owner" }],
        viewer_emails: [],
        editor_emails: [],
        co_owner_emails: [],
        pending_invitations: [],
        invitations: [],
      },
      "PUT /worlds/w1/access": makeWorld({ visibility: "private_group" }),
    });
    await userEvent.click(screen.getByRole("button", { name: "World Management" }));
    await userEvent.click(screen.getByText("Manage-Access Elyria"));
    await userEvent.click(screen.getByText("Queue editor invitation"));
    await userEvent.click(screen.getByText("Access-Save"));

    expect(screen.getByRole("status")).toHaveTextContent('Updated access for "Elyria" and sent 1 invitation.');
  });

  it("auto-approves an existing member promotion without reporting an invitation", async () => {
    await renderLoggedIn({
      "GET /worlds/w1/access": {
        visibility: "private_group",
        members: [
          { email: "alice@test.com", role: "owner" },
          { email: "viewer@test.com", role: "viewer" },
        ],
        viewer_emails: ["viewer@test.com"],
        editor_emails: [],
        co_owner_emails: [],
        pending_invitations: [],
        invitations: [],
      },
      "PUT /worlds/w1/access": makeWorld({ visibility: "private_group" }),
    });
    await userEvent.click(screen.getByRole("button", { name: "World Management" }));
    await userEvent.click(screen.getByText("Manage-Access Elyria"));
    await userEvent.click(screen.getByText("Promote existing viewer"));
    await userEvent.click(screen.getByText("Access-Save"));

    const updateCall = vi.mocked(apiClient.requestApi).mock.calls.find(([path, , options]) =>
      path === "/worlds/w1/access" && options?.method === "PUT"
    );
    expect(JSON.parse(updateCall?.[2]?.body as string)).toEqual({
      visibility: "private_group",
      viewer_emails: [],
      editor_emails: [],
      co_owner_emails: ["viewer@test.com"],
    });
    expect(screen.getByRole("status")).toHaveTextContent('Updated access for "Elyria".');
    expect(screen.getByRole("status")).not.toHaveTextContent("invitation");
  });
});

describe("App role-corresponding entity type creation", () => {
  it("creates a custom entity type from the world workspace", async () => {
    const user = userEvent.setup();
    await renderLoggedIn({
      "POST /worlds/w1/entity-types": { id: "type-2", world_id: "w1", name: "Artifact", type_kind: "custom", description: "", field_schema: {}, color: "#336699", display_size: 24 },
    });

    await user.click(screen.getByText("Open Elyria"));
    await screen.findByTestId("world-workspace");
    await user.click(screen.getByText("Workspace-CreateType"));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent('Created entity type "Artifact".'));
  });
});

describe("App notifications actions", () => {
  function invitationNotification(): AppNotification {
    return {
      id: "n1",
      type: "world_invitation",
      title: "Invitation",
      body: "Join us",
      is_read: false,
      invitation_id: "wi-1",
      created_at: "2026-01-01T00:00:00Z",
    };
  }

  it("polls notifications every 5 seconds and still refreshes on focus", async () => {
    const intervalSpy = vi.spyOn(window, "setInterval");
    let notificationRequests = 0;
    try {
      await renderLoggedIn({
        "GET /notifications": () => {
          notificationRequests += 1;
          return [];
        },
      });
      await waitFor(() => expect(notificationRequests).toBe(1));
      expect(intervalSpy).toHaveBeenCalledWith(expect.any(Function), 5000);

      fireEvent.focus(window);
      await waitFor(() => expect(notificationRequests).toBe(2));
    } finally {
      intervalSpy.mockRestore();
    }
  });

  it("marks a notification read and responds to an invitation", async () => {
    const user = userEvent.setup();
    await renderLoggedIn({
      "GET /notifications": [invitationNotification()],
      "POST /notifications/n1/read": null,
      "POST /notifications/invitations/wi-1/respond": null,
    });
    await user.click(screen.getByRole("button", { name: /Notification/ }));

    await user.click(screen.getByText("Mark-n1"));
    await user.click(screen.getByText("Accept-n1"));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Invitation accepted."));
  });

  it("reviews an editor access request and opens a pull request notification in its world", async () => {
    const user = userEvent.setup();
    const requestNotification: AppNotification = {
      id: "n2",
      type: "editor_access_request",
      title: "Access request",
      body: "",
      is_read: false,
      editor_request_id: "er-1",
      created_at: "2026-01-01T00:00:00Z",
    };
    const prNotification: AppNotification = {
      id: "n3",
      type: "change_proposal",
      title: "Change proposal",
      body: "",
      is_read: false,
      world_id: "w1",
      created_at: "2026-01-01T00:00:00Z",
    };
    await renderLoggedIn({
      "GET /notifications": [requestNotification, prNotification],
      "POST /worlds/editor-requests/er-1/review": null,
      "POST /notifications/n2/read": null,
      "POST /notifications/n3/read": null,
    });
    await user.click(screen.getByRole("button", { name: /Notification/ }));

    await user.click(screen.getByText("Approve-n2"));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Editor request approved."));

    await user.click(screen.getByText("OpenPR-n3"));
    expect(await screen.findByTestId("world-workspace")).toBeInTheDocument();
  });
});

describe("App session expiry", () => {
  it("returns to the login screen when a request is unauthorized", async () => {
    localStorage.setItem("access_token", "tok-1");
    vi.mocked(apiClient.requestApi).mockImplementation(async (path: string, _token: string, _options: RequestInit = {}, onUnauthorized?: (message: string) => void) => {
      if (path === "/auth/me") return makeUser();
      if (path === "/notifications") return [];
      if (path === "/worlds") {
        onUnauthorized?.("Your session has expired. Please log in again.");
        throw new Error("Your session has expired. Please log in again.");
      }
      throw new Error(`Unhandled request: ${path}`);
    });
    render(<App />);

    expect(await screen.findByRole("heading", { name: /Sign in|Log in|Welcome/i })).toBeInTheDocument();
    expect(localStorage.getItem("access_token")).toBeFalsy();
  });
});

describe("App permission boundaries and failure recovery", () => {
  it.each(["editor", "viewer"] as const)("does not create an entity type for a %s even when the action is invoked", async (role) => {
    await renderLoggedIn({
      "GET /worlds": { worlds: [makeWorld({ role })], total_world_count: 1, owned_world_count: 0, collaborator_count: 1 },
    });
    await userEvent.click(screen.getByText("Open Elyria"));
    await screen.findByTestId("world-workspace");
    await userEvent.click(screen.getByText("Workspace-CreateType"));

    expect(vi.mocked(apiClient.requestApi).mock.calls.some(([path, , options]) =>
      path === "/worlds/w1/entity-types" && options?.method === "POST")).toBe(false);
    expect(screen.getByTestId("workspace-types")).toBeEmptyDOMElement();
  });

  it("allows a co-owner to create an entity type and updates the workspace", async () => {
    await renderLoggedIn({
      "GET /worlds": { worlds: [makeWorld({ role: "co_owner" })], total_world_count: 1, owned_world_count: 0, collaborator_count: 1 },
      "POST /worlds/w1/entity-types": { id: "t1", name: "Artifact" },
    });
    await userEvent.click(screen.getByText("Open Elyria"));
    await screen.findByTestId("world-workspace");
    await userEvent.click(screen.getByText("Workspace-CreateType"));

    await waitFor(() => expect(screen.getByTestId("workspace-types")).toHaveTextContent("Artifact"));
  });

  it("preserves existing types after creation fails and permits a successful retry", async () => {
    let attempts = 0;
    await renderLoggedIn({
      "GET /worlds/w1/workspace": { entity_types: [{ id: "t0", name: "Character" }], entities: [] },
      "POST /worlds/w1/entity-types": () => {
        if (++attempts === 1) throw new Error("Type creation failed");
        return { id: "t1", name: "Artifact" };
      },
    });
    await userEvent.click(screen.getByText("Open Elyria"));
    await screen.findByTestId("world-workspace");
    await userEvent.click(screen.getByText("Workspace-CreateType"));

    expect(await screen.findByRole("status")).toHaveTextContent("Type creation failed");
    expect(screen.getByTestId("workspace-types")).toHaveTextContent("Character");
    expect(screen.getByTestId("workspace-types")).not.toHaveTextContent("Artifact");
    expect(screen.getByTestId("workspace-submitting")).toHaveTextContent("false");

    await userEvent.click(screen.getByText("Workspace-CreateType"));
    await waitFor(() => expect(screen.getByTestId("workspace-types")).toHaveTextContent("Character,Artifact"));
  });

  it("reports a workspace loading failure and can reopen the world successfully", async () => {
    let attempts = 0;
    await renderLoggedIn({
      "GET /worlds/w1/workspace": () => {
        if (++attempts === 1) throw new Error("Workspace unavailable");
        return { entity_types: [{ id: "t1", name: "Character" }], entities: [] };
      },
    });
    expect(attempts).toBe(0);
    await userEvent.click(screen.getByText("Open Elyria"));
    expect(await screen.findByRole("status")).toHaveTextContent("Workspace unavailable");
    await screen.findByTestId("world-workspace");
    await userEvent.click(screen.getByText("Workspace-Back"));
    await userEvent.click(screen.getByText("Open Elyria"));
    await waitFor(() => expect(screen.getByTestId("workspace-types")).toHaveTextContent("Character"));
    expect(screen.queryByText("Workspace unavailable")).not.toBeInTheDocument();
  });

  it("does not open an access modal when access settings cannot be loaded", async () => {
    await renderLoggedIn({ "GET /worlds/w1/access": new Error("Access denied") });
    await userEvent.click(screen.getByRole("button", { name: "World Management" }));
    await userEvent.click(screen.getByText("Manage-Access Elyria"));

    expect(await screen.findByRole("status")).toHaveTextContent("Access denied");
    expect(screen.queryByTestId("access-modal")).not.toBeInTheDocument();
  });

  it("keeps access settings open after a failed save and closes them after a successful retry", async () => {
    let attempts = 0;
    await renderLoggedIn({
      "GET /worlds/w1/access": { visibility: "private", members: [], pending_invitations: [] },
      "PUT /worlds/w1/access": () => {
        if (++attempts === 1) throw new Error("Access save failed");
        return makeWorld();
      },
    });
    await userEvent.click(screen.getByRole("button", { name: "World Management" }));
    await userEvent.click(screen.getByText("Manage-Access Elyria"));
    await screen.findByTestId("access-modal");
    await userEvent.click(screen.getByText("Access-Save"));

    expect(await screen.findByRole("status")).toHaveTextContent("Access save failed");
    expect(screen.getByTestId("access-modal")).toBeInTheDocument();
    await userEvent.click(screen.getByText("Access-Save"));
    await waitFor(() => expect(screen.queryByTestId("access-modal")).not.toBeInTheDocument());
    expect(screen.getByRole("status")).toHaveTextContent('Updated access for "Elyria"');
  });

  it.each([
    ["Mark", "/notifications/n1/read"],
    ["Accept", "/notifications/invitations/wi-1/respond"],
    ["Approve", "/worlds/editor-requests/er-1/review"],
  ])("reports a failed %s notification operation without displaying success", async (action, path) => {
    await renderLoggedIn({
      "GET /notifications": [{ id: "n1", type: "world_invitation", title: "Pending action", body: "", is_read: false,
        invitation_id: "wi-1", editor_request_id: "er-1", created_at: "2026-01-01T00:00:00Z" }],
      [`POST ${path}`]: new Error("Notification operation failed"),
    });
    await userEvent.click(screen.getByRole("button", { name: /Notification/ }));
    await userEvent.click(screen.getByText(`${action}-n1`));

    expect(await screen.findByRole("status")).toHaveTextContent("Notification operation failed");
    expect(screen.getByText("Pending action")).toBeInTheDocument();
    expect(screen.queryByText("Invitation accepted.")).not.toBeInTheDocument();
    expect(screen.queryByText("Editor request approved.")).not.toBeInTheDocument();
  });
});
