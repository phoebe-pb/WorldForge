import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "./App";
import * as apiClient from "./api/client";
import { CurrentUser, Notification as AppNotification, World } from "./types";

vi.mock("./api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof apiClient>();
  return { ...actual, requestApi: vi.fn(), requestApiBlob: vi.fn() };
});

vi.mock("./views/Dashboard", () => ({
  Dashboard: (props: any) => (
    <div data-testid="dashboard">
      <span data-testid="dashboard-loading">{String(props.isWorldLoading)}</span>
      <button onClick={() => props.onSetActiveView("profile")}>Open Profile</button>
      {props.worlds.map((world: World) => (
        <button key={world.id} onClick={() => props.onSelectWorld(world)}>
          Open {world.name}
        </button>
      ))}
    </div>
  ),
}));

vi.mock("./views/WorldManagement", () => ({
  WorldManagement: (props: any) => (
    <div data-testid="world-management">
      {[...props.ownedWorlds, ...props.editableWorlds, ...props.viewOnlyWorlds].map((world: World) => (
        <div key={world.id}>
          <button onClick={() => props.onOpenWorld(world)}>Manage-Open {world.name}</button>
          <button onClick={() => props.onDeleteWorld(world)}>Manage-Delete {world.name}</button>
          <button onClick={() => props.onOpenAccessSettings(world)}>Manage-Access {world.name}</button>
        </div>
      ))}
    </div>
  ),
}));

vi.mock("./views/Notifications", () => ({
  Notifications: (props: any) => (
    <div data-testid="notifications">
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

vi.mock("./views/UserProfile", () => ({
  UserProfile: (props: any) => (
    <div data-testid="user-profile">
      {props.worlds[0] && <button onClick={() => props.onOpenWorld(props.worlds[0])}>Profile-Open {props.worlds[0].name}</button>}
    </div>
  ),
}));

vi.mock("./views/WorldWorkspace", () => ({
  WorldWorkspace: (props: any) => (
    <div data-testid="world-workspace">
      <span>Workspace for {props.world.name}</span>
      <button onClick={props.onBackToWorlds}>Workspace-Back</button>
      <button onClick={() => props.onDeleteWorld(props.world)}>Workspace-Delete</button>
      <button onClick={() => props.onOpenAccessSettings(props.world)}>Workspace-Access</button>
      <button onClick={() => props.onCreateEntityType({ name: "Artifact", color: "#336699", display_size: 24 })}>
        Workspace-CreateType
      </button>
    </div>
  ),
}));

vi.mock("./views/KnowledgeGraph", () => ({
  KnowledgeGraph: (props: any) => (
    <div data-testid="knowledge-graph">
      <button onClick={props.onBack}>Graph-Back</button>
    </div>
  ),
}));

vi.mock("./components/AccessModal", () => ({
  AccessModal: (props: any) => (
    <div data-testid="access-modal">
      <span>Access for {props.world.name}</span>
      <button onClick={props.onClose}>Access-Close</button>
      <button onClick={(event: any) => props.onSubmit(event)}>Access-Save</button>
    </div>
  ),
}));

vi.mock("./components/EntityEditModal", () => ({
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

beforeEach(() => {
  localStorage.clear();
  vi.mocked(apiClient.requestApi).mockReset();
  vi.mocked(apiClient.requestApiBlob).mockReset();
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
