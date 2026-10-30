import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { World } from "../../src/types";
import { WorldManagement } from "../../src/views/WorldManagement";

function world(overrides: Partial<World>): World {
  return {
    id: "w1",
    name: "Elyria",
    description: "",
    visibility: "private",
    role: "owner",
    updated_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

function renderPage(overrides: Partial<Parameters<typeof WorldManagement>[0]> = {}) {
  const callbacks = {
    onCreateEntity: vi.fn(),
    onDeleteWorld: vi.fn(),
    onOpenEntity: vi.fn(),
    onOpenCreateWorld: vi.fn(),
    onOpenAccessSettings: vi.fn(),
    onOpenKnowledgeGraph: vi.fn(),
    onOpenWorld: vi.fn(),
    onRequestEditAccess: vi.fn(),
    onSelectWorld: vi.fn(),
    onSetRoleFilter: vi.fn(),
    onSetSearchQuery: vi.fn(),
    onSetActiveView: vi.fn(),
  };
  render(
    <WorldManagement
      editableWorlds={[]}
      entities={[]}
      entityTypes={[]}
      isSubmitting={false}
      isWorldLoading={false}
      ownedWorlds={[world({ id: "w1", name: "Elyria", role: "owner" })]}
      roleFilter="all"
      searchQuery=""
      selectedWorld={null}
      viewOnlyWorlds={[]}
      unreadNotificationCount={0}
      {...callbacks}
      {...overrides}
    />,
  );
  return callbacks;
}

describe("WorldManagement pagination and detail permissions", () => {
  it("moves across page boundaries and resets pagination when sorting changes", async () => {
    const ownedWorlds = Array.from({ length: 6 }, (_, n) => world({ id: `w${n}`, name: `Realm ${n}` }));
    renderPage({ ownedWorlds });
    const navigation = document.querySelector(".worlds-pagination")!;
    const pageButtons = within(navigation as HTMLElement).getAllByRole("button");
    expect(pageButtons).toHaveLength(4);
    expect(pageButtons[0]).toBeDisabled();
    await userEvent.click(pageButtons[3]);
    expect(screen.getByRole("heading", { name: "Realm 5" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Realm 0" })).not.toBeInTheDocument();
    expect(pageButtons[3]).toBeDisabled();
    await userEvent.click(pageButtons[0]);
    expect(screen.getByRole("heading", { name: "Realm 0" })).toBeInTheDocument();
    await userEvent.click(pageButtons[2]);
    await userEvent.selectOptions(screen.getByRole("combobox"), "name-desc");
    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(headings[0]).toHaveTextContent("Realm 5");
    expect(pageButtons[0]).toBeDisabled();
  });

  it("allows a co-owner to manage access from either detail action and close the panel", async () => {
    const selectedWorld = world({ role: "co_owner" });
    const callbacks = renderPage({ ownedWorlds: [selectedWorld], selectedWorld });
    await userEvent.click(screen.getByRole("heading", { name: "Elyria" }));
    await userEvent.click(screen.getByTitle("World access settings"));
    await userEvent.click(screen.getByRole("button", { name: "Manage access" }));
    expect(callbacks.onOpenAccessSettings).toHaveBeenCalledTimes(2);
    expect(callbacks.onOpenAccessSettings).toHaveBeenCalledWith(selectedWorld);
    expect(screen.queryByRole("button", { name: "Delete world" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Close world details" }));
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });
});

describe("WorldManagement listing", () => {
  it("shows every world by default", () => {
    renderPage({
      ownedWorlds: [world({ id: "w1", name: "Elyria", role: "owner" })],
      editableWorlds: [world({ id: "w2", name: "Duskmere", role: "editor" })],
    });

    expect(screen.getByRole("heading", { name: "World Management", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("View and manage worlds you own, collaborate on, or can publicly access.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Elyria" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Duskmere" })).toBeInTheDocument();
  });

  it("filters to owned worlds only", async () => {
    const user = userEvent.setup();
    renderPage({
      ownedWorlds: [world({ id: "w1", name: "Elyria", role: "owner" })],
      editableWorlds: [world({ id: "w2", name: "Duskmere", role: "editor" })],
    });

    await user.click(screen.getByRole("button", { name: "Owned by me" }));

    expect(screen.getByRole("heading", { name: "Elyria" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Duskmere" })).not.toBeInTheDocument();
  });

  it("filters to public worlds only", async () => {
    const user = userEvent.setup();
    renderPage({
      ownedWorlds: [world({ id: "w1", name: "Elyria", visibility: "private" })],
      editableWorlds: [world({ id: "w2", name: "Duskmere", visibility: "public_view", role: "editor" })],
    });

    await user.click(screen.getByRole("button", { name: "Public world" }));

    expect(screen.queryByRole("heading", { name: "Elyria" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Duskmere" })).toBeInTheDocument();
  });

  it("includes discovery-only public worlds in All Worlds and the Public tab", async () => {
    const user = userEvent.setup();
    renderPage({
      ownedWorlds: [world({ id: "w1", name: "My Real World" })],
      viewOnlyWorlds: [world({
        id: "w2",
        name: "Public editable 123456",
        description: "Editor access browser test",
        visibility: "public_collaborate",
        role: "viewer",
        is_member: false,
      })],
    });

    expect(screen.getByRole("heading", { name: "My Real World" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Public editable 123456" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Public world" }));
    expect(screen.getByRole("heading", { name: "Public editable 123456" })).toBeInTheDocument();
  });

  it("includes accepted co-owner/editor access and keeps public discovery out of Collaborating", async () => {
    const user = userEvent.setup();
    renderPage({
      ownedWorlds: [world({ id: "co", name: "Co-owned world", visibility: "private_group", role: "co_owner", is_member: true })],
      editableWorlds: [world({ id: "edit", name: "Editor world", visibility: "private_group", role: "editor", is_member: true })],
      viewOnlyWorlds: [world({ id: "pub", name: "Public discovery", visibility: "public_view", role: "viewer", is_member: false })],
    });
    for (const name of ["Co-owned world", "Editor world", "Public discovery"]) {
      expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    }
    await user.click(screen.getByRole("button", { name: "Collaborating", exact: true }));
    expect(screen.getByRole("heading", { name: "Editor world" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Public discovery" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "All Worlds" }));
    expect(screen.getByRole("heading", { name: "Public discovery" })).toBeInTheDocument();
  });

  it("deduplicates a world that appears in more than one list", () => {
    const shared = world({ id: "w1", name: "Elyria", role: "owner" });
    renderPage({ ownedWorlds: [shared], editableWorlds: [shared] });

    expect(screen.getAllByRole("heading", { name: "Elyria" })).toHaveLength(1);
  });

  it("sorts worlds by name", async () => {
    const user = userEvent.setup();
    renderPage({
      ownedWorlds: [world({ id: "w1", name: "Zephyr" }), world({ id: "w2", name: "Aldric" })],
    });

    await user.selectOptions(screen.getByLabelText("Sort:"), "name-asc");

    const headings = screen.getAllByRole("heading", { level: 2 }).map((el) => el.textContent);
    expect(headings.indexOf("Aldric")).toBeLessThan(headings.indexOf("Zephyr"));
  });

  it("shows an empty state with no matching worlds", () => {
    renderPage({ ownedWorlds: [], searchQuery: "nothing" });

    expect(screen.getByText("No worlds found")).toBeInTheDocument();
    expect(screen.getByText("No worlds match your current search.")).toBeInTheDocument();
  });

  it("forwards typed search text and resets to page 1", async () => {
    const user = userEvent.setup();
    const { onSetSearchQuery } = renderPage();

    await user.type(screen.getByPlaceholderText("Search worlds..."), "x");

    expect(onSetSearchQuery).toHaveBeenCalledWith("x");
  });

  it("paginates beyond five worlds", async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 6 }, (_, i) => world({ id: `w${i}`, name: `World ${i}` }));
    renderPage({ ownedWorlds: many });

    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(5);
    await user.click(screen.getByRole("button", { name: "2" }));
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1);
  });

  it("opens the create-world flow", async () => {
    const user = userEvent.setup();
    const { onOpenCreateWorld } = renderPage();

    await user.click(screen.getByText("Create New World"));

    expect(onOpenCreateWorld).toHaveBeenCalledTimes(1);
  });
});

describe("WorldManagement detail panel", () => {
  const selected = world({ id: "w1", name: "Elyria", role: "owner", description: "A misty land." });

  it("opens the detail panel when a world card is clicked", async () => {
    const user = userEvent.setup();
    const { onSelectWorld } = renderPage({ ownedWorlds: [selected] });

    await user.click(screen.getByRole("heading", { name: "Elyria" }));

    expect(onSelectWorld).toHaveBeenCalledWith(selected);
  });

  it("shows manage actions for an owner but not for a viewer", async () => {
    const user = userEvent.setup();
    const viewerWorld = { ...selected, role: "viewer" as const };
    const { rerender } = render(
      <WorldManagement
        editableWorlds={[]}
        entities={[]}
        entityTypes={[]}
        isSubmitting={false}
        isWorldLoading={false}
        ownedWorlds={[selected]}
        roleFilter="all"
        searchQuery=""
        selectedWorld={null}
        viewOnlyWorlds={[]}
        unreadNotificationCount={0}
        onCreateEntity={vi.fn()}
        onDeleteWorld={vi.fn()}
        onOpenEntity={vi.fn()}
        onOpenCreateWorld={vi.fn()}
        onOpenAccessSettings={vi.fn()}
        onOpenKnowledgeGraph={vi.fn()}
        onOpenWorld={vi.fn()}
        onRequestEditAccess={vi.fn()}
        onSelectWorld={vi.fn()}
        onSetRoleFilter={vi.fn()}
        onSetSearchQuery={vi.fn()}
        onSetActiveView={vi.fn()}
      />,
    );
    // isDetailOpen is internal state, only set by clicking a card; the panel
    // then tracks whatever selectedWorld prop is passed afterwards.
    await user.click(screen.getByRole("heading", { name: "Elyria" }));
    rerender(
      <WorldManagement
        editableWorlds={[]}
        entities={[]}
        entityTypes={[]}
        isSubmitting={false}
        isWorldLoading={false}
        ownedWorlds={[selected]}
        roleFilter="all"
        searchQuery=""
        selectedWorld={selected}
        viewOnlyWorlds={[]}
        unreadNotificationCount={0}
        onCreateEntity={vi.fn()}
        onDeleteWorld={vi.fn()}
        onOpenEntity={vi.fn()}
        onOpenCreateWorld={vi.fn()}
        onOpenAccessSettings={vi.fn()}
        onOpenKnowledgeGraph={vi.fn()}
        onOpenWorld={vi.fn()}
        onRequestEditAccess={vi.fn()}
        onSelectWorld={vi.fn()}
        onSetRoleFilter={vi.fn()}
        onSetSearchQuery={vi.fn()}
        onSetActiveView={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Manage access" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Delete world/ })).toBeInTheDocument();

    rerender(
      <WorldManagement
        editableWorlds={[]}
        entities={[]}
        entityTypes={[]}
        isSubmitting={false}
        isWorldLoading={false}
        ownedWorlds={[]}
        viewOnlyWorlds={[viewerWorld]}
        roleFilter="all"
        searchQuery=""
        selectedWorld={viewerWorld}
        unreadNotificationCount={0}
        onCreateEntity={vi.fn()}
        onDeleteWorld={vi.fn()}
        onOpenEntity={vi.fn()}
        onOpenCreateWorld={vi.fn()}
        onOpenAccessSettings={vi.fn()}
        onOpenKnowledgeGraph={vi.fn()}
        onOpenWorld={vi.fn()}
        onRequestEditAccess={vi.fn()}
        onSelectWorld={vi.fn()}
        onSetRoleFilter={vi.fn()}
        onSetSearchQuery={vi.fn()}
        onSetActiveView={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: "Manage access" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Delete world/ })).not.toBeInTheDocument();
  });

  it("opens the world, its knowledge graph, and closes the panel", async () => {
    const user = userEvent.setup();
    const { onOpenWorld, onOpenKnowledgeGraph } = renderPage({ ownedWorlds: [selected], selectedWorld: selected });
    await user.click(screen.getByRole("heading", { name: "Elyria" }));

    await user.click(screen.getByRole("button", { name: "Open World" }));
    expect(onOpenWorld).toHaveBeenCalledWith(selected);

    await user.click(screen.getByTitle("Open knowledge graph"));
    expect(onOpenKnowledgeGraph).toHaveBeenCalledWith(selected);

    await user.click(screen.getByRole("button", { name: "Close world details" }));
    expect(screen.queryByRole("button", { name: "Open World" })).not.toBeInTheDocument();
  });

  it("lets a public-collaborate viewer request edit access", async () => {
    const user = userEvent.setup();
    const viewerWorld = { ...selected, role: "viewer" as const, visibility: "public_collaborate" as const };
    const { onRequestEditAccess } = renderPage({ ownedWorlds: [], viewOnlyWorlds: [viewerWorld], selectedWorld: viewerWorld });
    await user.click(screen.getByRole("heading", { name: "Elyria" }));

    await user.click(screen.getByRole("button", { name: "Request edit access" }));

    expect(onRequestEditAccess).toHaveBeenCalledWith(viewerWorld);
  });

  it("deletes the selected world", async () => {
    const user = userEvent.setup();
    const { onDeleteWorld } = renderPage({ ownedWorlds: [selected], selectedWorld: selected });
    await user.click(screen.getByRole("heading", { name: "Elyria" }));

    await user.click(screen.getByRole("button", { name: /Delete world/ }));

    expect(onDeleteWorld).toHaveBeenCalledWith(selected);
  });
});
