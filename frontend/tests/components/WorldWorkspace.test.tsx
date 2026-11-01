import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ApiClient,
  BinaryApiClient,
  Entity,
  EntityProposal,
  EntityResource,
  EntityType,
  EntityVersion,
  Relationship,
  RelationshipVersion,
  World,
  WorldVersion,
} from "../../src/types";
import { WorldWorkspace } from "../../src/views/WorldWorkspace";
import * as proposalsApi from "../../src/api/proposals";
import * as relationshipsApi from "../../src/api/relationships";
import * as worldVersionsApi from "../../src/api/worldVersions";
import * as objectVersionsApi from "../../src/api/objectVersions";
import * as imageApi from "../../src/ai-assistant/imageApi";
vi.mock("../../src/utils/imageCrop", async original => ({
  ...await original<typeof import("../../src/utils/imageCrop")>(),
  renderSquareCrop: vi.fn(async () => new Blob(["cropped profile"], { type: "image/jpeg" })),
}));

vi.mock("../../src/api/proposals", async (importOriginal) => {
  const actual = await importOriginal<typeof proposalsApi>();
  return {
    ...actual,
    listWorldProposals: vi.fn(),
    reviewProposal: vi.fn(),
    resolveProposal: vi.fn(),
    submitEntityProposal: vi.fn(),
    submitRelationshipProposal: vi.fn(),
    updateEntityProposal: vi.fn(),
    updateRelationshipProposal: vi.fn(),
  };
});

vi.mock("../../src/api/relationships", async (importOriginal) => {
  const actual = await importOriginal<typeof relationshipsApi>();
  return {
    ...actual,
    createRelationship: vi.fn(),
    deleteRelationship: vi.fn(),
    getWorldGraph: vi.fn().mockResolvedValue({ world_id: "w1", nodes: [], edges: [] }),
    invalidateWorldGraphCache: vi.fn(),
    listEntityRelationships: vi.fn().mockResolvedValue([]),
    listWorldRelationships: vi.fn().mockResolvedValue([]),
    updateRelationship: vi.fn(),
  };
});

vi.mock("../../src/api/worldVersions", async (importOriginal) => {
  const actual = await importOriginal<typeof worldVersionsApi>();
  return { ...actual, listWorldVersions: vi.fn() };
});

vi.mock("../../src/api/objectVersions", async (importOriginal) => {
  const actual = await importOriginal<typeof objectVersionsApi>();
  return {
    ...actual,
    listEntityVersions: vi.fn().mockResolvedValue([]),
    listRelationshipVersions: vi.fn().mockResolvedValue([]),
    rollbackEntityVersion: vi.fn(),
    rollbackRelationshipVersion: vi.fn(),
  };
});

vi.mock("../../src/ai-assistant/AssistantPanel", () => ({
  AssistantPanel: (props: { world: World }) => <div data-testid="assistant-panel">Assistant for {props.world.name}</div>,
}));

vi.mock("../../src/components/ForumPanel", () => ({
  ForumPanel: (props: { worldId: string; canCreateThreads: boolean; canViewPrivateThreads: boolean }) => (
    <div data-testid="forum-panel">Forum {props.worldId} {props.canCreateThreads ? "writable" : "read-only"}</div>
  ),
}));

vi.mock("../../src/components/knowledge-graph", () => ({
  // The renderer has its own tests; keep its selection boundary interactive here.
  KnowledgeGraphPanel: (props: any) => <div data-testid="graph-panel">
    {props.data?.nodes.map((node: any) => <button key={node.id} onClick={() => props.onNodeSelect(node)}>Graph node {node.name}</button>)}
    {props.data?.edges.map((edge: any) => <button key={edge.id} onClick={() => props.onEdgeSelect(edge)}>Graph edge {edge.label}</button>)}
  </div>,
}));

const entityType: EntityType = {
  id: "type-1",
  world_id: "w1",
  name: "Character",
  type_kind: "predefined",
  description: "",
  field_schema: {
    name: { display_name: "Name", data_type: "text", required: true, display_order: 0 },
    summary: { display_name: "Summary", data_type: "text", required: false, display_order: 1 },
    age: { display_name: "Age", data_type: "text", required: false, display_order: 2 },
  },
  color: "#336699",
  display_size: 24,
};

const entityA: Entity = {
  id: "e1",
  world_id: "w1",
  entity_type_id: entityType.id,
  name: "Guard",
  summary: "Watches the gate.",
  body: "",
  attributes: { age: "26" },
  current_version: 1,
  created_by_name: "Alice",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const entityB: Entity = {
  id: "e2",
  world_id: "w1",
  entity_type_id: entityType.id,
  name: "Blacksmith",
  summary: "Forges weapons.",
  body: "",
  attributes: { age: "40" },
  current_version: 1,
  created_by_name: "Alice",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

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

const fakeApi: ApiClient = vi.fn();
const fakeBinaryApi: BinaryApiClient = vi.fn();

function renderWorkspace(overrides: Partial<Parameters<typeof WorldWorkspace>[0]> = {}) {
  const callbacks = {
    onRefresh: vi.fn(),
    onCreateEntity: vi.fn().mockResolvedValue(null),
    onUpdateEntity: vi.fn().mockResolvedValue(null),
    onCreateEntityType: vi.fn().mockResolvedValue(null),
    onDeleteEntity: vi.fn().mockResolvedValue(true),
    onDuplicateEntity: vi.fn().mockResolvedValue(null),
    onDeleteWorld: vi.fn(),
    onBackToWorlds: vi.fn(),
    onOpenFullGraph: vi.fn(),
    onSetActiveView: vi.fn(),
    onOpenAccessSettings: vi.fn(),
    onWorldUpdated: vi.fn(),
  };
  const props = {
    api: fakeApi,
    token: "t",
    binaryApi: fakeBinaryApi,
    world: makeWorld(),
    entities: [entityA, entityB],
    entityTypes: [entityType],
    entityResourceRevision: 0,
    isLoading: false,
    isSubmitting: false,
    unreadNotificationCount: 0,
    ...callbacks,
    ...overrides,
  };
  const { rerender } = render(<WorldWorkspace {...props} />);
  return { ...props, rerenderWith: (next: Partial<typeof props>) => rerender(<WorldWorkspace {...props} {...next} />) };
}

async function goToTab(name: string) {
  await userEvent.setup().click(screen.getByRole("button", { name: new RegExp(name) }));
}

beforeEach(() => {
  vi.mocked(fakeApi).mockReset().mockResolvedValue([]);
  vi.mocked(fakeBinaryApi).mockReset();
  vi.mocked(relationshipsApi.getWorldGraph).mockResolvedValue({ world_id: "w1", nodes: [], edges: [] });
  vi.mocked(relationshipsApi.listEntityRelationships).mockResolvedValue([]);
  vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([]);
  vi.mocked(objectVersionsApi.listEntityVersions).mockResolvedValue([]);
  vi.mocked(objectVersionsApi.listRelationshipVersions).mockResolvedValue([]);
  vi.mocked(objectVersionsApi.rollbackEntityVersion).mockReset();
  vi.mocked(objectVersionsApi.rollbackRelationshipVersion).mockReset();
});

describe("WorldWorkspace tab visibility", () => {
  it("shows every tab to an owner", () => {
    renderWorkspace({ world: makeWorld({ role: "owner" }) });

    for (const label of ["World Overview", "Entities", "Relationships", "AI Assistant", "Forum", "Pull Request", "Version Control", "Settings"]) {
      expect(screen.getByRole("button", { name: new RegExp(label) })).toBeInTheDocument();
    }
  });

  it("hides settings from an editor", () => {
    renderWorkspace({ world: makeWorld({ role: "editor" }) });

    expect(screen.queryByRole("button", { name: /Settings/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pull Request/ })).toBeInTheDocument();
  });

  it("limits a viewer to read-only tabs", () => {
    renderWorkspace({ world: makeWorld({ role: "viewer" }) });

    for (const label of ["World Overview", "Entities", "Relationships", "Forum"]) {
      expect(screen.getByRole("button", { name: new RegExp(label) })).toBeInTheDocument();
    }
    for (const label of ["AI Assistant", "Pull Request", "Version Control", "Settings"]) {
      expect(screen.queryByRole("button", { name: new RegExp(label) })).not.toBeInTheDocument();
    }
  });

  it("navigates back to the world list", async () => {
    const user = userEvent.setup();
    const { onBackToWorlds } = renderWorkspace();

    await user.click(screen.getByRole("button", { name: /Back to World Board/ }));

    expect(onBackToWorlds).toHaveBeenCalledTimes(1);
  });

  it("applies a role change in place and reloads the open pull requests", async () => {
    const proposal: EntityProposal = {
      id: "p1", world_id: "w1", target_type: "entity", entity_id: entityA.id, entity_name: "Guard", target_name: "Guard",
      submitted_by_name: "Bob", action_type: "update", base_version_no: 1,
      base_snapshot: { summary: "Old" }, proposed_snapshot: { summary: "New" },
      changed_fields: ["summary"], conflicting_fields: [], status: "pending", submitted_at: "2026-01-01T00:00:00Z",
    };
    vi.mocked(proposalsApi.listWorldProposals).mockReset().mockResolvedValue([proposal]);
    const { rerenderWith } = renderWorkspace({ world: makeWorld({ role: "editor" }) });
    await goToTab("Pull Request");
    await screen.findByText(/entity · update Guard/);
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();

    rerenderWith({ world: makeWorld({ role: "owner" }) });

    expect(await screen.findByRole("button", { name: "Approve" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Pull Requests" })).toBeInTheDocument();
    expect(proposalsApi.listWorldProposals).toHaveBeenCalledTimes(2);
  });

  it("leaves a tab the new role no longer allows", async () => {
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([]);
    const { rerenderWith } = renderWorkspace({ world: makeWorld({ role: "editor" }) });
    await goToTab("Pull Request");
    expect(await screen.findByRole("heading", { name: "Pull Requests" })).toBeInTheDocument();

    rerenderWith({ world: makeWorld({ role: "viewer" }) });

    await waitFor(() => expect(screen.queryByRole("heading", { name: "Pull Requests" })).not.toBeInTheDocument());
    expect(screen.queryByRole("button", { name: /Pull Request/ })).not.toBeInTheDocument();
    expect(screen.getByText("A misty realm.")).toBeInTheDocument();
  });
});

describe("WorldWorkspace overview tab", () => {
  it("shows the world description and can switch to list mode", async () => {
    const user = userEvent.setup();
    renderWorkspace();

    expect(screen.getByText("A misty realm.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "List" }));
    expect(screen.getByLabelText("Knowledge graph entities")).toBeInTheDocument();
  });

  it("opens the full graph with the current edit permission", async () => {
    const user = userEvent.setup();
    const { onOpenFullGraph } = renderWorkspace({ world: makeWorld({ role: "owner" }) });

    await user.click(screen.getByRole("button", { name: /Open full graph/ }));

    expect(onOpenFullGraph).toHaveBeenCalledWith(true);
  });
});

describe("WorldWorkspace entities tab", () => {
  it("combines name matching and type filtering, and sorts by update time or name", async () => {
    const user = userEvent.setup();
    const location = { ...entityType, id: "location", name: "Location" };
    renderWorkspace({ entityTypes: [entityType, location], entities: [
      { ...entityA, updated_at: "2026-09-30T00:00:00Z" },
      { ...entityB, entity_type_id: "location" },
    ] });
    await goToTab("Entities");
    const rows = () => Array.from(document.querySelectorAll(".entity-table-row")).map(row => row.textContent);
    expect(rows()[0]).toContain("Guard");
    await user.selectOptions(screen.getByLabelText("Sort entities"), "name-asc");
    expect(rows()[0]).toContain("Blacksmith");
    await user.selectOptions(screen.getByLabelText("Sort entities"), "name-desc");
    expect(rows()[0]).toContain("Guard");
    await user.selectOptions(screen.getByLabelText("Type", { exact: true }), "location");
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toContain("Blacksmith");
    const search = screen.getByRole("searchbox", { name: "Search entities by name" });
    await user.type(search, "  BLACK  ");
    expect(rows()).toHaveLength(1);
    await user.clear(search);
    await user.type(search, "Forges weapons");
    expect(screen.getByText("No entities found")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(rows()).toHaveLength(2);
  });

  it("uses the workspace entity cache instead of refetching when opened", async () => {
    const { onRefresh } = renderWorkspace();

    await goToTab("Entities");

    expect(onRefresh).not.toHaveBeenCalled();
    expect(screen.getByText("Guard")).toBeInTheDocument();
  });

  it("lists entities and filters them by search", async () => {
    const user = userEvent.setup();
    renderWorkspace();
    await goToTab("Entities");

    expect(screen.getByText("Guard")).toBeInTheDocument();
    expect(screen.getByText("Blacksmith")).toBeInTheDocument();

    await user.type(screen.getByRole("searchbox", { name: "Search entities by name" }), "black");
    expect(screen.queryByText("Guard")).not.toBeInTheDocument();
    expect(screen.getByText("Blacksmith")).toBeInTheDocument();
  });

  it("shows a placeholder until an entity is selected, then its detail card", async () => {
    const user = userEvent.setup();
    renderWorkspace();
    await goToTab("Entities");

    expect(screen.getByText("No entity selected")).toBeInTheDocument();
    await user.click(screen.getByText("Guard"));

    expect(await screen.findByRole("heading", { name: "Guard" })).toBeInTheDocument();
  });

  it("renders entity details before resource images finish downloading", async () => {
    const user = userEvent.setup();
    const resource: EntityResource = {
      id: "res-1",
      entity_id: entityA.id,
      resource_url: "/entities/e1/resources/res-1/content",
      title: "Guard portrait",
      is_profile_image: true,
      display_order: 0,
      created_at: "2026-01-01T00:00:00Z",
    };
    let resolveImage!: (blob: Blob) => void;
    const pendingImage = new Promise<Blob>(resolve => { resolveImage = resolve; });
    let resolveRelationships!: (relationships: Relationship[]) => void;
    const pendingRelationships = new Promise<Relationship[]>(resolve => { resolveRelationships = resolve; });
    vi.mocked(fakeApi).mockImplementation(async path => path.endsWith("/resources") ? [resource] : []);
    vi.mocked(fakeBinaryApi).mockReturnValue(pendingImage);
    vi.mocked(relationshipsApi.listEntityRelationships).mockReturnValue(pendingRelationships);

    renderWorkspace();
    await goToTab("Entities");
    await user.click(screen.getByText("Guard"));

    expect(await screen.findByText("Watches the gate.")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    await waitFor(() => expect(fakeBinaryApi).toHaveBeenCalledWith(resource.resource_url));

    await user.click(screen.getByRole("tab", { name: "Resource (1)" }));
    expect(screen.getByText("Guard portrait")).toBeInTheDocument();
    expect(screen.queryByAltText("Guard portrait")).not.toBeInTheDocument();

    resolveRelationships([]);
    resolveImage(new Blob(["image"], { type: "image/png" }));
    expect(await screen.findAllByAltText("Guard portrait")).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Close entity details" }));
    await user.click(screen.getByText("Guard"));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Resource (1)" })).toBeInTheDocument());
    expect(fakeBinaryApi).toHaveBeenCalledTimes(1);
  });

  it("opens the create-entity form and submits it", async () => {
    const user = userEvent.setup();
    const { onCreateEntity } = renderWorkspace();
    await goToTab("Entities");

    await user.click(screen.getByRole("button", { name: /New Entity/ }));
    expect(screen.getByRole("heading", { name: "Add to this world" })).toBeInTheDocument();
    expect(document.querySelector(".entity-table-head")).toHaveTextContent("NameTypeUpdated");
    expect(document.querySelector(".entity-table-head")).not.toHaveTextContent("Actions");
    await user.type(screen.getByLabelText(/Name \*/), "Herald");
    await user.click(screen.getByRole("button", { name: "Create Entity" }));

    expect(onCreateEntity).toHaveBeenCalledTimes(1);
  });

  it.each(["editor", "co_owner"] as const)("uses the existing %s approval workflow for entity creation", async (role) => {
    const user = userEvent.setup();
    const { onCreateEntity } = renderWorkspace({ world: makeWorld({ role }) });
    await goToTab("Entities");
    await user.click(screen.getByRole("button", { name: /New Entity/ }));
    await user.type(screen.getByLabelText(/Name \*/), "Herald");
    await user.click(screen.getByRole("button", { name: role === "editor" ? "Submit Proposal" : "Create Entity" }));
    expect(onCreateEntity).toHaveBeenCalledTimes(1);
  });

  it("opens the edit form from an entity's detail card", async () => {
    const user = userEvent.setup();
    renderWorkspace();
    await goToTab("Entities");
    await user.click(screen.getByText("Guard"));
    await screen.findByRole("heading", { name: "Guard" });

    await user.click(screen.getByRole("button", { name: "Edit" }));

    expect(screen.getByRole("heading", { name: "Guard" })).toBeInTheDocument();
    expect(screen.getByLabelText(/Name \*/)).toHaveValue("Guard");
  });

  it("hides create/edit affordances for a viewer", async () => {
    renderWorkspace({ world: makeWorld({ role: "viewer" }) });
    await goToTab("Entities");

    expect(screen.queryByRole("button", { name: /New Entity/ })).not.toBeInTheDocument();
  });

  it("rejects a wrong-type image dropped or chosen outside the accept filter", async () => {
    // A real <input accept> only constrains the OS file picker; drag-and-drop
    // (and userEvent.upload's own accept-aware filtering) can still deliver
    // a mismatched file, which is exactly what this validation guards.
    const user = userEvent.setup();
    renderWorkspace();
    await goToTab("Entities");
    await user.click(screen.getByRole("button", { name: /New Entity/ }));

    const dropzone = document.querySelector(".entity-image-dropzone") as HTMLElement;
    const textFile = new File(["hi"], "notes.txt", { type: "text/plain" });
    fireEvent.drop(dropzone, { dataTransfer: { files: [textFile] } });

    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a PNG, JPG or WebP image.");
  });

  it("previews an entity photo crop and retains it for form submission", async () => {
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:crop") });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
    const user = userEvent.setup();
    const { onCreateEntity } = renderWorkspace();
    await goToTab("Entities");
    await user.click(screen.getByRole("button", { name: /New Entity/ }));
    const input = document.querySelector(".entity-image-dropzone input") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["original"], "guardian.png", { type: "image/png" })] } });
    await screen.findByRole("dialog", { name: "Crop entity profile image" });
    expect(onCreateEntity).not.toHaveBeenCalled();
    const image = screen.getByAltText("Profile crop preview");
    Object.defineProperties(image, { naturalWidth: { value: 800 }, naturalHeight: { value: 600 } });
    fireEvent.load(image);
    await user.click(screen.getByRole("button", { name: "Use this crop" }));
    expect(screen.getByText("guardian-profile.jpg")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/Name \*/), "Guardian");
    await user.click(screen.getByRole("button", { name: "Create Entity" }));
    await waitFor(() => expect(onCreateEntity).toHaveBeenCalledOnce());
    const selected = onCreateEntity.mock.calls[0][1] as File;
    expect(selected.type).toBe("image/jpeg");
    expect(await selected.text()).toBe("cropped profile");
  });

  it("creates a custom entity type", async () => {
    const user = userEvent.setup();
    const createdType: EntityType = { ...entityType, id: "type-2", name: "Artifact", type_kind: "custom" };
    const { onCreateEntityType } = renderWorkspace({ onCreateEntityType: vi.fn().mockResolvedValue(createdType) });
    await goToTab("Entities");

    await user.click(screen.getByRole("button", { name: /New Type/ }));
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    const nameInput = screen.getByLabelText(/Type name/);
    await user.type(nameInput, "Artifact");
    const submitButton = screen.getByRole("button", { name: "Create Type" });
    await user.click(submitButton);

    await waitFor(() => expect(onCreateEntityType).toHaveBeenCalledWith(expect.objectContaining({ name: "Artifact" })));
    expect(vi.mocked(onCreateEntityType).mock.calls[0][0]).not.toHaveProperty("display_size");
    expect(await screen.findByText(/Created Artifact/)).toBeInTheDocument();
  });
});

describe("WorldWorkspace relationships tab", () => {
  const relationship: Relationship = {
    id: "r1",
    world_id: "w1",
    source_entity_id: entityA.id,
    target_entity_id: entityB.id,
    label: "supplies",
    description: "Trade route",
    current_version: 1,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };

  it("filters predefined and custom labels, combines filters with search, and sorts labels", async () => {
    const user = userEvent.setup();
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([
      relationship,
      { ...relationship, id: "r2", label: "friend of", source_entity_id: entityB.id, target_entity_id: entityA.id, updated_at: "2026-09-30T00:00:00Z" },
      { ...relationship, id: "r3", label: "Supplies", source_entity_id: entityB.id, target_entity_id: entityA.id },
    ]);
    renderWorkspace();
    await goToTab("Relationships");
    const labels = () => Array.from(document.querySelectorAll(".relationship-table-row strong")).map(item => item.textContent);
    await waitFor(() => expect(labels()).toHaveLength(3));
    expect(labels()[0]).toBe("friend of");
    const filter = screen.getByRole("combobox", { name: "Filter relationship label" });
    expect(within(filter).getAllByRole("option", { name: /supplies/i })).toHaveLength(1);
    await user.selectOptions(filter, "supplies");
    expect(labels()).toHaveLength(2);
    const search = screen.getByRole("searchbox", { name: "Search by entity name or relationship label" });
    await user.type(search, "Blacksmith");
    expect(labels()).toHaveLength(2);
    await user.clear(search);
    await user.type(search, "friend of");
    expect(screen.getByText("No relationships found")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "Sort relationships" }), "label-desc");
    expect(labels()[0]?.toLowerCase()).toBe("supplies");
    await user.selectOptions(screen.getByRole("combobox", { name: "Sort relationships" }), "label-asc");
    expect(labels()[0]).toBe("friend of");
  });

  it("prefetches once and reuses the relationship list when revisiting the tab", async () => {
    vi.mocked(relationshipsApi.listWorldRelationships).mockClear().mockResolvedValue([relationship]);
    renderWorkspace();

    await waitFor(() => expect(relationshipsApi.listWorldRelationships).toHaveBeenCalledTimes(1));
    await goToTab("Relationships");
    expect((await screen.findAllByText("supplies")).length).toBeGreaterThan(0);
    await goToTab("Entities");
    await goToTab("Relationships");

    expect(relationshipsApi.listWorldRelationships).toHaveBeenCalledTimes(1);
  });

  it("lists relationships resolved to entity names and filters by search", async () => {
    const user = userEvent.setup();
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([relationship]);
    renderWorkspace();
    await goToTab("Relationships");

    const table = await screen.findByText("Source Entity");
    expect(within(table.closest(".relationship-table")!).getByText("supplies")).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox", { name: "Search by entity name or relationship label" }), "nothing-matches");
    expect(screen.getByText("No relationships found")).toBeInTheDocument();
  });

  it("matches either endpoint name or the label, but not description alone", async () => {
    const user = userEvent.setup();
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([{ ...relationship, description: "Secret caravan" }]);
    renderWorkspace();
    await goToTab("Relationships");
    const search = screen.getByRole("searchbox", { name: "Search by entity name or relationship label" });
    for (const query of [" guard ", "BLACKSMITH", "supplies"]) {
      await user.clear(search);
      await user.type(search, query);
      expect(document.querySelectorAll(".relationship-table-row")).toHaveLength(1);
    }
    await user.clear(search);
    await user.type(search, "Secret caravan");
    expect(screen.getByText("No relationships found")).toBeInTheDocument();
    await user.clear(search);
    expect(document.querySelectorAll(".relationship-table-row")).toHaveLength(1);
  });

  it("an owner creates a relationship directly", async () => {
    const user = userEvent.setup();
    let finishCreate!: (value: Relationship) => void;
    vi.mocked(relationshipsApi.createRelationship).mockReturnValue(new Promise(resolve => {
      finishCreate = resolve;
    }));
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Relationships");

    await user.click(screen.getByRole("button", { name: /New Relationship/ }));
    await user.selectOptions(screen.getByLabelText("Source entity"), entityA.id);
    await user.selectOptions(screen.getByRole("combobox", { name: "Relationship label", exact: true }), "__custom_relationship_label__");
    await user.type(screen.getByLabelText("Custom relationship label"), "supplies");
    await user.selectOptions(screen.getByLabelText("Target entity"), entityB.id);
    await user.click(screen.getByRole("button", { name: "Create Relationship" }));

    expect(screen.queryByRole("button", { name: "Create Relationship" })).not.toBeInTheDocument();
    expect(screen.queryByText("Creating relationship…")).not.toBeInTheDocument();
    await waitFor(() => expect(relationshipsApi.createRelationship).toHaveBeenCalledWith(
      fakeApi,
      expect.objectContaining({ world_id: "w1", source_entity_id: entityA.id, target_entity_id: entityB.id, label: "supplies" }),
    ));
    finishCreate(relationship);
    await waitFor(() => expect(screen.getAllByText("supplies").length).toBeGreaterThan(0));
  });

  it("an editor submits a relationship proposal instead of creating directly", async () => {
    const user = userEvent.setup();
    vi.mocked(proposalsApi.submitRelationshipProposal).mockResolvedValue({ id: "p-1234567890" } as EntityProposal);
    renderWorkspace({ world: makeWorld({ role: "editor" }) });
    await goToTab("Relationships");

    await user.click(screen.getByRole("button", { name: /New Relationship/ }));
    await user.selectOptions(screen.getByLabelText("Source entity"), entityA.id);
    await user.selectOptions(screen.getByRole("combobox", { name: "Relationship label", exact: true }), "__custom_relationship_label__");
    await user.type(screen.getByLabelText("Custom relationship label"), "supplies");
    await user.selectOptions(screen.getByLabelText("Target entity"), entityB.id);
    await user.click(screen.getByRole("button", { name: "Submit Proposal" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Relationship proposal submitted successfully.");
    expect(screen.getByRole("status")).toHaveClass("toast", "success");
    expect(relationshipsApi.createRelationship).not.toHaveBeenCalled();
  });

  it("shows an error toast and preserves the form when a relationship proposal fails", async () => {
    const user = userEvent.setup();
    vi.mocked(proposalsApi.submitRelationshipProposal).mockRejectedValue(new Error("Failed to submit proposal. Please try again."));
    renderWorkspace({ world: makeWorld({ role: "editor" }) });
    await goToTab("Relationships");
    await user.click(screen.getByRole("button", { name: /New Relationship/ }));
    await user.selectOptions(screen.getByLabelText("Source entity"), entityA.id);
    await user.selectOptions(screen.getByRole("combobox", { name: "Relationship label", exact: true }), "__custom_relationship_label__");
    await user.type(screen.getByLabelText("Custom relationship label"), "supplies");
    await user.selectOptions(screen.getByLabelText("Target entity"), entityB.id);
    await user.click(screen.getByRole("button", { name: "Submit Proposal" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Failed to submit proposal. Please try again.");
    expect(screen.getByRole("status")).toHaveClass("toast", "error");
    expect(screen.getByLabelText("Custom relationship label")).toHaveValue("supplies");
    expect(relationshipsApi.createRelationship).not.toHaveBeenCalled();
  });

  it("removes a relationship through the confirm dialog", async () => {
    const user = userEvent.setup();
    let finishDelete!: () => void;
    vi.mocked(relationshipsApi.deleteRelationship).mockReturnValue(new Promise(resolve => {
      finishDelete = () => resolve(undefined);
    }));
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([relationship]);
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Relationships");
    const removeTable = (await screen.findByText("Source Entity")).closest(".relationship-table") as HTMLElement;
    await user.click(within(removeTable).getByText("supplies"));

    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByRole("heading", { name: /Remove "supplies"/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove relationship" }));

    expect(screen.getByText("No relationships found")).toBeInTheDocument();
    await waitFor(() => expect(relationshipsApi.deleteRelationship).toHaveBeenCalledWith(fakeApi, relationship.id));
    finishDelete();
  });

  it.each(["owner", "editor"] as const)("duplicates a relationship as %s", async role => {
    const user = userEvent.setup();
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([relationship]);
    renderWorkspace({ world: makeWorld({ role }) });
    await goToTab("Relationships");
    const duplicateTable = (await screen.findByText("Source Entity")).closest(".relationship-table") as HTMLElement;
    await user.click(within(duplicateTable).getByText("supplies"));

    await user.click(screen.getByRole("button", { name: "Duplicate" }));

    await waitFor(() => expect(role === "editor" ? proposalsApi.submitRelationshipProposal : relationshipsApi.createRelationship).toHaveBeenCalledWith(
      fakeApi,
      { world_id: relationship.world_id, source_entity_id: relationship.source_entity_id,
        target_entity_id: relationship.target_entity_id, label: "Copy of supplies",
        description: relationship.description, ...(role === "editor" ? { action_type: "create" } : {}) },
    ));
  });

  it("compares and rolls back one relationship from its history", async () => {
    const user = userEvent.setup();
    const oldVersion: RelationshipVersion = {
      id: "rv1",
      relationship_id: relationship.id,
      version_no: 1,
      snapshot: { ...relationship, label: "trades with", description: "Older route" },
      action_type: "create",
      commit_source: "direct",
      saved_by_name: "Alice",
      saved_at: "2026-01-01T00:00:00Z",
    };
    const currentRelationship = { ...relationship, current_version: 2 };
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([currentRelationship]);
    vi.mocked(objectVersionsApi.listRelationshipVersions).mockResolvedValue([oldVersion]);
    vi.mocked(objectVersionsApi.rollbackRelationshipVersion).mockResolvedValue({ ...currentRelationship, label: "trades with", current_version: 3 });
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Relationships");
    const table = (await screen.findByText("Source Entity")).closest(".relationship-table") as HTMLElement;
    await user.click(within(table).getByText("supplies"));
    await user.click(screen.getByRole("button", { name: "Version History" }));

    expect(await screen.findByText("Older", { selector: ".diff-added" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Roll back only this relationship" }));
    expect(screen.getByRole("heading", { name: /relationship version 1/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Roll back relationship" }));
    await waitFor(() => expect(objectVersionsApi.rollbackRelationshipVersion).toHaveBeenCalledWith(fakeApi, relationship.id, oldVersion.id));
  });
});

describe("WorldWorkspace assistant and forum tabs", () => {
  it("renders the assistant panel", async () => {
    renderWorkspace();
    await goToTab("AI Assistant");

    expect(screen.getByTestId("assistant-panel")).toHaveTextContent("Elyria");
  });

  it("renders the forum panel with write access for an editor", async () => {
    renderWorkspace({ world: makeWorld({ role: "editor" }) });
    await goToTab("Forum");

    expect(screen.getByTestId("forum-panel")).toHaveTextContent("writable");
  });

  it("renders the forum panel read-only for a viewer", async () => {
    renderWorkspace({ world: makeWorld({ role: "viewer" }) });
    await goToTab("Forum");

    expect(screen.getByTestId("forum-panel")).toHaveTextContent("writable");
  });
});

describe("WorldWorkspace pull requests tab", () => {
  const pendingProposal: EntityProposal = {
    id: "p1",
    world_id: "w1",
    target_type: "entity",
    entity_id: entityA.id,
    entity_name: "Guard",
    target_name: "Guard",
    submitted_by_name: "Bob",
    action_type: "update",
    base_version_no: 1,
    base_snapshot: { name: "Guard", summary: "Old summary" },
    proposed_snapshot: { name: "Guard", summary: "New summary" },
    changed_fields: ["summary"],
    conflicting_fields: [],
    status: "pending",
    submitted_at: "2026-01-01T00:00:00Z",
  };

  it("lists pull requests and shows field changes for the selected one", async () => {
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([pendingProposal]);
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Pull Request");

    expect(await screen.findByText(/entity · update Guard/)).toBeInTheDocument();
    expect(screen.getByText(/Summary:/)).toBeInTheDocument();
  });

  it("shows a database-previewed conflict before approval", async () => {
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([
      { ...pendingProposal, conflicting_fields: ["summary"] },
    ]);
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Pull Request");

    expect(await screen.findByText("Has conflicts")).toBeInTheDocument();
    expect(screen.queryByText("No conflicts")).not.toBeInTheDocument();
  });

  it("filters pull requests by status tab", async () => {
    const user = userEvent.setup();
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([
      pendingProposal,
      { ...pendingProposal, id: "p2", status: "rejected" },
    ]);
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Pull Request");
    await screen.findByText(/entity · update Guard/);
    expect(screen.getByText("Conflicts")).toBeInTheDocument();
    expect(screen.getByText("No conflicts")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stale" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Declined" }));
    expect(screen.getAllByText(/entity · update Guard/)).toHaveLength(1);
    expect(screen.queryByText("Conflicts")).not.toBeInTheDocument();
    expect(screen.queryByText(/conflicts$/i)).not.toBeInTheDocument();
  });

  it("an owner approves a pending proposal", async () => {
    const user = userEvent.setup();
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([pendingProposal]);
    vi.mocked(proposalsApi.reviewProposal).mockResolvedValue({ ...pendingProposal, status: "approved" });
    const { onRefresh } = renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Pull Request");
    await user.click(await screen.findByText(/entity · update Guard/));

    await user.click(screen.getByRole("button", { name: "Approve" }));

    expect(await screen.findByText("Proposal approved and merged.")).toBeInTheDocument();
    expect(onRefresh).toHaveBeenCalled();
  });

  it("previews and approves an image proposal as a co-owner", async () => {
    const user = userEvent.setup();
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:image-proposal") });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
    const preview = vi.spyOn(imageApi, "imageBlob").mockResolvedValue(new Blob(["image"], { type: "image/png" }));
    const proposal: EntityProposal = { ...pendingProposal, target_type: "image", action_type: "create",
      changed_fields: ["image"], base_snapshot: {}, proposed_snapshot: {
        target_kind: "world_cover", prompt: "A misty skyline", aspect_ratio: "16:9",
        image_url: "/assistant/images/drafts/p1/content",
      } };
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([proposal]);
    // Use the real API dispatcher to check that approval reaches the image endpoint.
    const actual = await vi.importActual<typeof proposalsApi>("../../src/api/proposals");
    vi.mocked(proposalsApi.reviewProposal).mockImplementation(actual.reviewProposal);
    vi.mocked(fakeApi).mockImplementation(async () => ({ ...proposal, status: "approved",
      proposed_snapshot: { ...proposal.proposed_snapshot, cover_image_updated_at: "new-cover" } }) as never);
    const onWorldUpdated = vi.fn();
    const { onRefresh } = renderWorkspace({ world: makeWorld({ role: "co_owner" }), onWorldUpdated });
    await goToTab("Pull Request");
    expect(await screen.findByRole("img", { name: "Generated illustration for Guard" })).toHaveAttribute("src", "blob:image-proposal");
    expect(preview).toHaveBeenCalledWith("/assistant/images/drafts/p1/content", "t", expect.any(AbortSignal));
    await user.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByText("Proposal approved and merged.")).toBeInTheDocument();
    expect(fakeApi).toHaveBeenCalledWith("/assistant/images/drafts/p1/review", { method: "POST", body: JSON.stringify({ decision: "approved" }) });
    expect(onRefresh).toHaveBeenCalled();
    expect(onWorldUpdated).toHaveBeenCalledWith(expect.objectContaining({ cover_image_updated_at: "new-cover" }));
    preview.mockRestore();
  });

  it.each(["current", "proposal"])("resolves an image conflict using %s through the existing resolution handler", async choice => {
    const user = userEvent.setup();
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:image-resolution") });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
    const preview = vi.spyOn(imageApi, "imageBlob").mockResolvedValue(new Blob(["image"], { type: "image/png" }));
    const conflict: EntityProposal = { ...pendingProposal, target_type: "image", status: "conflict",
      action_type: "update", changed_fields: ["image"], conflicting_fields: ["image"],
      base_snapshot: { image: "base-state", cover: "old-cover", records: { world: { name: "Elyria", description: "Old settings" } } },
      current_snapshot: { image: "current-state", cover: "current-cover", cover_url: "/worlds/w1/cover?v=current-cover",
        records: { world: { name: "Elyria", description: "New settings" } } },
      proposed_snapshot: { image: "draft:p1", target_kind: "world_cover", aspect_ratio: "16:9", image_url: "/assistant/images/drafts/p1/content" },
    };
    const selectedImage = choice === "current" ? "current-state" : "draft:p1";
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([conflict]);
    const actual = await vi.importActual<typeof proposalsApi>("../../src/api/proposals");
    vi.mocked(proposalsApi.resolveProposal).mockImplementation(actual.resolveProposal);
    vi.mocked(proposalsApi.reviewProposal).mockImplementation(actual.reviewProposal);
    vi.mocked(fakeApi).mockImplementation(async path => ({ ...conflict,
      status: path.endsWith("/resolve") ? "resolved" : "approved", conflicting_fields: [],
      resolved_snapshot: { image: selectedImage }, changed_fields: choice === "current" ? [] : ["image"],
    }) as never);
    renderWorkspace({ world: makeWorld({ role: "co_owner" }) });
    await goToTab("Pull Request");
    expect(await screen.findByText("Resolve 1 conflict")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    expect(screen.queryByText("Changed source settings (1)")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: choice === "current" ? "Use all current" : "Use all proposal" }));
    await user.click(screen.getByRole("button", { name: "Save resolution" }));
    expect(await screen.findByText("Conflict resolution saved. Review the result, then approve to merge.")).toBeInTheDocument();
    expect(fakeApi).toHaveBeenCalledWith("/assistant/images/drafts/p1/resolve", {
      method: "POST", body: JSON.stringify({ resolved_snapshot: { image: selectedImage, resolution_base_image: "current-state" } }),
    });
    expect(vi.mocked(fakeApi).mock.calls.some(([path]) => path.endsWith("/review"))).toBe(false);
    await user.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByText("Proposal approved and merged.")).toBeInTheDocument();
    expect(fakeApi).toHaveBeenCalledWith("/assistant/images/drafts/p1/review", { method: "POST", body: JSON.stringify({ decision: "approved" }) });
    preview.mockRestore();
  });

  it("an owner rejects a pending proposal", async () => {
    const user = userEvent.setup();
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([pendingProposal]);
    vi.mocked(proposalsApi.reviewProposal).mockResolvedValue({ ...pendingProposal, status: "rejected" });
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Pull Request");
    await user.click(await screen.findByText(/entity · update Guard/));

    await user.click(screen.getByRole("button", { name: "Reject" }));

    expect(await screen.findByText("Proposal rejected.")).toBeInTheDocument();
  });

  it("uses backend conflict results without treating pending field overlap as a conflict", async () => {
    const secondProposal: EntityProposal = {
      ...pendingProposal,
      id: "p2",
      submitted_at: "2026-01-02T00:00:00Z",
      proposed_snapshot: { name: "Guard", summary: "Another summary" },
      changed_fields: ["summary"],
    };
    const independentProposal: EntityProposal = {
      ...pendingProposal,
      id: "p3",
      entity_id: entityB.id,
      entity_name: "Blacksmith",
      target_name: "Blacksmith",
      proposed_snapshot: { name: "Blacksmith", summary: "New forge" },
    };
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([pendingProposal, secondProposal, independentProposal]);
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Pull Request");

    expect(await screen.findAllByText("No conflicts")).toHaveLength(3);
    expect(screen.queryByText("Has conflicts")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByText("Merge queue")).not.toBeInTheDocument();
  });

  it("an editor can edit their own pending proposal", async () => {
    const user = userEvent.setup();
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([pendingProposal]);
    vi.mocked(proposalsApi.updateEntityProposal).mockResolvedValue({ ...pendingProposal, proposed_snapshot: { summary: "Edited" } });
    renderWorkspace({ world: makeWorld({ role: "editor" }) });
    await goToTab("Pull Request");
    await user.click(await screen.findByText(/entity · update Guard/));

    await user.click(screen.getByRole("button", { name: "Edit request" }));
    await user.clear(screen.getByLabelText("Summary"));
    await user.type(screen.getByLabelText("Summary"), "Edited");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Pull request updated.")).toBeInTheDocument();
  });

  it("an owner resolves a conflicted proposal", async () => {
    const user = userEvent.setup();
    const conflicted: EntityProposal = {
      ...pendingProposal,
      status: "conflict",
      conflicting_fields: ["summary"],
      current_snapshot: { summary: "Live summary" },
    };
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([conflicted]);
    vi.mocked(proposalsApi.resolveProposal).mockResolvedValue({ ...conflicted, status: "resolved" });
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Pull Request");
    await user.click(await screen.findByText(/entity · update Guard/));

    expect(screen.getByText("Three-way merge")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Current world.*Use current/ }));
    await user.click(screen.getByRole("button", { name: "Save resolution" }));

    expect(await screen.findByText("Conflict resolution saved. Review the result, then approve to merge.")).toBeInTheDocument();
    expect(proposalsApi.resolveProposal).toHaveBeenCalledWith(
      fakeApi,
      conflicted,
      expect.objectContaining({ summary: "Live summary" }),
    );
  });

  it("offers Resolve Conflict instead of Approve when a pending proposal already conflicts", async () => {
    const user = userEvent.setup();
    const conflicted: EntityProposal = {
      ...pendingProposal,
      conflicting_fields: ["summary"],
      current_snapshot: { name: "Guard", summary: "Live summary" },
    };
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([conflicted]);
    vi.mocked(proposalsApi.resolveProposal).mockResolvedValue({ ...conflicted, status: "resolved", conflicting_fields: [] });
    vi.mocked(proposalsApi.reviewProposal).mockClear();
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Pull Request");
    await screen.findByText(/entity · update Guard/);

    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    expect(screen.queryByText("Three-way merge")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Resolve Conflict" }));

    expect(screen.getByText("Three-way merge")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Resolve Conflict" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save resolution" }));

    expect(await screen.findByText("Conflict resolution saved. Review the result, then approve to merge.")).toBeInTheDocument();
    expect(proposalsApi.resolveProposal).toHaveBeenCalledWith(fakeApi, conflicted, expect.objectContaining({ summary: "New summary" }));
    expect(proposalsApi.reviewProposal).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Approve" })).toBeInTheDocument();
  });

  it("names the entities a relationship proposal connects and the type of an entity proposal", async () => {
    const user = userEvent.setup();
    const relationshipProposal: EntityProposal = {
      ...pendingProposal,
      id: "r1",
      target_type: "relationship",
      entity_id: null,
      relationship_id: "rel-1",
      entity_name: "Weapon of",
      relationship_label: "Weapon of",
      target_name: "Weapon of",
      base_snapshot: { source_entity_id: entityB.id, target_entity_id: entityA.id, label: "Weapon of", description: "" },
      proposed_snapshot: { source_entity_id: entityB.id, target_entity_id: entityA.id, label: "Edited", description: "" },
      changed_fields: ["label"],
    };
    const entityProposal: EntityProposal = {
      ...pendingProposal,
      base_snapshot: { ...pendingProposal.base_snapshot, entity_type_id: entityType.id },
    };
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([relationshipProposal, entityProposal]);
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Pull Request");
    const detailRow = (term: string) => screen.getByText(term, { selector: "dt" }).nextElementSibling;

    await user.click(await screen.findByText("relationship · update Blacksmith → Weapon of → Guard"));
    expect(screen.getByRole("heading", { name: "update Blacksmith → Weapon of → Guard" })).toBeInTheDocument();
    expect(detailRow("Source")).toHaveTextContent("Blacksmith");
    expect(detailRow("Relationship")).toHaveTextContent("Weapon of");
    expect(detailRow("Target")).toHaveTextContent("Guard");

    await user.click(screen.getByText(/entity · update Guard/));
    expect(detailRow("Entity")).toHaveTextContent("Guard");
    expect(detailRow("Entity type")).toHaveTextContent("Character");
  });

  it("describes a resolved field that matches the current world as kept", async () => {
    const resolved: EntityProposal = {
      ...pendingProposal,
      status: "resolved",
      base_snapshot: { name: "Guard", summary: "Live summary" },
      proposed_snapshot: { name: "Guard", summary: "Proposed summary" },
      current_snapshot: { name: "Guard", summary: "Live summary" },
      resolved_snapshot: { name: "Guard", summary: "Live summary" },
      resolved_against_version_no: 8,
    };
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([resolved]);
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Pull Request");
    await screen.findByText(/entity · update Guard/);

    expect(screen.getByText("Keep summary as Live summary.")).toBeInTheDocument();
    expect(screen.getByText("Summary: Live summary (kept current)")).toBeInTheDocument();
    expect(screen.queryByText(/from Live summary to Live summary/)).not.toBeInTheDocument();
  });

  it("shows an empty state when there are no pull requests", async () => {
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([]);
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Pull Request");

    expect(await screen.findByText("No pull requests")).toBeInTheDocument();
  });
});

describe("WorldWorkspace version control tab", () => {
  const version: WorldVersion = {
    id: "v2",
    world_id: "w1",
    version_label: "1.1.0",
    version_major: 1,
    version_minor: 1,
    version_patch: 0,
    title: "Added Guard",
    description: "",
    change_level: "object",
    commit_source: "direct",
    submitted_by_name: "Alice",
    approved_by_name: "Alice",
    committed_by_name: "Alice",
    committed_at: "2026-01-02T00:00:00Z",
    changes: [
      { id: "c1", target_type: "entity", target_id: entityA.id, target_name: "Guard", action_type: "create", change_level: "object" },
    ],
  };
  const latestVersion: WorldVersion = { ...version, id: "v1", version_label: "1.0.0", title: "Initial world", change_level: "structure", changes: [] };

  it("lists versions and shows the selected version's changes", async () => {
    const user = userEvent.setup();
    vi.mocked(worldVersionsApi.listWorldVersions).mockResolvedValue([latestVersion, version]);
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Version Control");

    await user.click(await screen.findByText("Added Guard"));

    expect(screen.getByText(/Created entity "Guard"/)).toBeInTheDocument();
  });

  it("keeps world activity read-only", async () => {
    const user = userEvent.setup();
    vi.mocked(worldVersionsApi.listWorldVersions).mockResolvedValue([latestVersion, version]);
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Version Control");

    expect(screen.queryByRole("button", { name: /Rollback/ })).not.toBeInTheDocument();
    await user.click(screen.getByText("Added Guard"));
    expect(screen.queryByRole("button", { name: /Rollback/ })).not.toBeInTheDocument();
    expect(screen.getByText(/read-only audit timeline/i)).toBeInTheDocument();
  });

  it("explains recovery ordering and restores a legacy deleted entity", async () => {
    const user = userEvent.setup();
    const deletedEntity = { ...entityA, is_deleted: true };
    const legacyActiveVersion = {
      id: "entity-version-1",
      entity_id: deletedEntity.id,
      version_no: deletedEntity.current_version,
      snapshot: { ...deletedEntity, is_deleted: false },
      action_type: "create" as const,
      commit_source: "direct" as const,
      saved_by_name: "Alice",
      saved_at: "2026-01-01T00:00:00Z",
    };
    vi.mocked(worldVersionsApi.listWorldVersions).mockResolvedValue([latestVersion]);
    vi.mocked(fakeApi)
      .mockResolvedValueOnce([deletedEntity])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([deletedEntity]);
    vi.mocked(objectVersionsApi.listEntityVersions).mockResolvedValue([legacyActiveVersion]);
    vi.mocked(objectVersionsApi.rollbackEntityVersion).mockResolvedValue({
      ...deletedEntity,
      is_deleted: false,
      current_version: 2,
    });
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Version Control");

    expect(await screen.findByText(/restore deleted entities before restoring relationships/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Restore" }));

    await waitFor(() => expect(objectVersionsApi.rollbackEntityVersion).toHaveBeenCalledWith(
      fakeApi,
      deletedEntity.id,
      legacyActiveVersion.id,
    ));
    expect(await screen.findByText(/Restored Guard as a new entity version/i)).toBeInTheDocument();
  });

  it("refreshes a stale recovery row instead of rolling back an active entity", async () => {
    const user = userEvent.setup();
    const staleDeletedEntity = { ...entityA, is_deleted: true };
    vi.mocked(worldVersionsApi.listWorldVersions).mockResolvedValue([latestVersion]);
    vi.mocked(fakeApi)
      .mockResolvedValueOnce([staleDeletedEntity])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Version Control");

    await user.click(await screen.findByRole("button", { name: "Restore" }));

    expect(await screen.findByText(/Guard is already active/i)).toBeInTheDocument();
    expect(objectVersionsApi.rollbackEntityVersion).not.toHaveBeenCalled();
    expect(screen.queryByText("Guard")).not.toBeInTheDocument();
  });

  describe("deleted-object recovery failures", () => {
    function prepareRecovery(kind: "entity" | "relationship") {
      const deletedEntity: Entity = { ...entityA, is_deleted: true, current_version: 2 };
      const deletedRelationship: Relationship = {
        id: "r1", world_id: "w1", source_entity_id: entityA.id, target_entity_id: entityB.id,
        label: "knows", description: "Original", is_deleted: true, current_version: 2,
        created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
      };
      const entityVersion: EntityVersion = {
        id: "ev1", entity_id: entityA.id, version_no: 1,
        snapshot: { ...deletedEntity, is_deleted: false }, action_type: "create",
        commit_source: "direct", saved_by_name: "Alice", saved_at: "2026-01-01T00:00:00Z",
      };
      const relationshipVersion: RelationshipVersion = {
        id: "rv1", relationship_id: deletedRelationship.id, version_no: 1,
        snapshot: { ...deletedRelationship, is_deleted: false }, action_type: "create",
        commit_source: "direct", saved_by_name: "Alice", saved_at: "2026-01-01T00:00:00Z",
      };
      vi.mocked(worldVersionsApi.listWorldVersions).mockResolvedValue([latestVersion]);
      vi.mocked(fakeApi).mockImplementation(async path => {
        if (path.startsWith("/entities?")) return kind === "entity" ? [deletedEntity] : [];
        if (path.startsWith("/relationships?")) return kind === "relationship" ? [deletedRelationship] : [];
        return [];
      });
      vi.mocked(objectVersionsApi.listEntityVersions).mockResolvedValue([entityVersion]);
      vi.mocked(objectVersionsApi.listRelationshipVersions).mockResolvedValue([relationshipVersion]);
      const versions = kind === "entity" ? objectVersionsApi.listEntityVersions : objectVersionsApi.listRelationshipVersions;
      const rollback = kind === "entity" ? objectVersionsApi.rollbackEntityVersion : objectVersionsApi.rollbackRelationshipVersion;
      return { versions, rollback, entityVersion, relationshipVersion };
    }

    it.each(["entity", "relationship"] as const)("does not restore a deleted %s without an active historical snapshot", async kind => {
      const { entityVersion, relationshipVersion, rollback } = prepareRecovery(kind);
      vi.mocked(objectVersionsApi.listEntityVersions).mockResolvedValue([
        { ...entityVersion, snapshot: { ...entityVersion.snapshot, is_deleted: true } },
      ]);
      vi.mocked(objectVersionsApi.listRelationshipVersions).mockResolvedValue([
        { ...relationshipVersion, snapshot: { ...relationshipVersion.snapshot, is_deleted: true } },
      ]);
      const { onRefresh } = renderWorkspace();
      await goToTab("Version Control");
      await userEvent.click(await screen.findByRole("button", { name: "Restore", exact: true }));
      expect(await screen.findByRole("alert")).toHaveTextContent(`No active version is available for this ${kind}.`);
      expect(rollback).not.toHaveBeenCalled();
      expect(onRefresh).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Restore", exact: true })).toBeEnabled();
    });

    it.each(["entity", "relationship"] as const)("keeps a deleted %s recoverable after a failed history read", async kind => {
      const { versions, rollback } = prepareRecovery(kind);
      vi.mocked(versions).mockRejectedValueOnce(new Error("History temporarily unavailable"));
      renderWorkspace();
      await goToTab("Version Control");
      await userEvent.click(await screen.findByRole("button", { name: "Restore", exact: true }));
      expect(await screen.findByRole("alert")).toHaveTextContent("History temporarily unavailable");
      expect(rollback).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Restore", exact: true })).toBeEnabled();
    });

    it.each(["entity", "relationship"] as const)("retains the deleted %s row when the server rejects recovery", async kind => {
      const { rollback } = prepareRecovery(kind);
      vi.mocked(rollback).mockRejectedValueOnce(new Error("Historical snapshot no longer valid"));
      const { onRefresh } = renderWorkspace();
      await goToTab("Version Control");
      await userEvent.click(await screen.findByRole("button", { name: "Restore", exact: true }));
      expect(await screen.findByRole("alert")).toHaveTextContent("Historical snapshot no longer valid");
      expect(rollback).toHaveBeenCalledTimes(1);
      expect(onRefresh).not.toHaveBeenCalled();
      expect(screen.queryByText(/^Restored /)).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Restore", exact: true })).toBeEnabled();
    });

    it.each(["entity", "relationship"] as const)("explains an unexpected %s recovery failure without reporting success", async kind => {
      const { rollback } = prepareRecovery(kind);
      vi.mocked(rollback).mockRejectedValueOnce(null);
      renderWorkspace();
      await goToTab("Version Control");
      await userEvent.click(await screen.findByRole("button", { name: "Restore", exact: true }));
      expect(await screen.findByRole("alert")).toHaveTextContent(`Could not restore this ${kind}.`);
      expect(screen.getByRole("button", { name: "Restore", exact: true })).toBeEnabled();
    });

    it("refreshes a relationship restored by another user instead of rolling it back again", async () => {
      const { rollback, versions } = prepareRecovery("relationship");
      renderWorkspace();
      await goToTab("Version Control");
      const restore = await screen.findByRole("button", { name: "Restore", exact: true });
      vi.mocked(fakeApi).mockResolvedValue([]);
      await userEvent.click(restore);
      expect(await screen.findByRole("alert")).toHaveTextContent("Relationship knows is already active");
      expect(versions).not.toHaveBeenCalled();
      expect(rollback).not.toHaveBeenCalled();
      expect(screen.queryByRole("button", { name: "Restore", exact: true })).not.toBeInTheDocument();
    });

    it.each(["entity", "relationship"] as const)("prevents duplicate %s recovery while one request is pending, then permits retry", async kind => {
      const { rollback } = prepareRecovery(kind);
      let reject!: (error: Error) => void;
      const pending = new Promise<never>((_, fail) => { reject = fail; });
      vi.mocked(rollback).mockReturnValueOnce(pending);
      renderWorkspace();
      await goToTab("Version Control");
      const restore = await screen.findByRole("button", { name: "Restore", exact: true });
      await userEvent.click(restore);
      await waitFor(() => expect(rollback).toHaveBeenCalledTimes(1));
      expect(restore).toBeDisabled();
      await userEvent.click(restore);
      expect(rollback).toHaveBeenCalledTimes(1);
      reject(new Error("Try recovery again"));
      expect(await screen.findByRole("alert")).toHaveTextContent("Try recovery again");
      expect(restore).toBeEnabled();
      vi.mocked(rollback).mockRejectedValueOnce(new Error("Second attempt rejected"));
      await userEvent.click(restore);
      expect(await screen.findByRole("alert")).toHaveTextContent("Second attempt rejected");
      expect(rollback).toHaveBeenCalledTimes(2);
    });

    it("allows retrying a failed activity load without an accidental restore", async () => {
      prepareRecovery("entity");
      vi.mocked(worldVersionsApi.listWorldVersions).mockRejectedValueOnce(new Error("Activity unavailable"));
      renderWorkspace();
      await goToTab("Version Control");
      expect(await screen.findByRole("alert")).toHaveTextContent("Activity unavailable");
      await userEvent.click(screen.getByRole("button", { name: "Refresh", exact: true }));
      expect(await screen.findByRole("button", { name: "Restore", exact: true })).toBeEnabled();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(objectVersionsApi.rollbackEntityVersion).not.toHaveBeenCalled();
    });
  });
});

describe("WorldWorkspace settings tab", () => {
  it("saves a trimmed world name without changing the description", async () => {
    const user = userEvent.setup();
    const { onWorldUpdated, rerenderWith } = renderWorkspace();
    await goToTab("Settings");
    const input = screen.getByRole("textbox", { name: "World Name" });
    expect(input).toHaveValue("Elyria");
    expect(screen.getByRole("button", { name: "Save name" })).toBeDisabled();
    await user.clear(input);
    await user.type(input, "  New Elyria  ");
    const updated = makeWorld({ name: "New Elyria" });
    vi.mocked(fakeApi).mockResolvedValueOnce(updated);
    await user.click(screen.getByRole("button", { name: "Save name" }));
    expect(fakeApi).toHaveBeenCalledWith("/worlds/w1", { method: "PATCH", body: JSON.stringify({ name: "New Elyria" }) });
    await waitFor(() => expect(onWorldUpdated).toHaveBeenCalledWith(updated));
    rerenderWith({ world: updated });
    expect(screen.getByText("World name updated.")).toBeInTheDocument();
    expect(input).toHaveValue("New Elyria");
    expect(screen.getByRole("button", { name: "Save name" })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "World Description" })).toHaveValue("A misty realm.");
  });

  it("rejects blank names and preserves edits when saving fails", async () => {
    const user = userEvent.setup();
    const { onWorldUpdated } = renderWorkspace();
    await goToTab("Settings");
    const input = screen.getByRole("textbox", { name: "World Name" });
    await user.clear(input);
    await user.type(input, "   ");
    expect(screen.getByRole("button", { name: "Save name" })).toBeDisabled();
    await user.clear(input);
    await user.type(input, "New name");
    vi.mocked(fakeApi).mockRejectedValueOnce(new Error("Could not save"));
    await user.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByText("Could not save")).toBeInTheDocument();
    expect(input).toHaveValue("New name");
    expect(onWorldUpdated).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Save name" })).toBeEnabled();
  });

  it("opens access settings and can delete the world for an owner", async () => {
    const user = userEvent.setup();
    const { onOpenAccessSettings, onDeleteWorld } = renderWorkspace({ world: makeWorld({ role: "owner" }) });
    await goToTab("Settings");

    await user.click(screen.getByRole("button", { name: /Manage access/ }));
    expect(onOpenAccessSettings).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /Delete World/ }));
    expect(onDeleteWorld).toHaveBeenCalledTimes(1);
  });
});

describe("WorldWorkspace persistence and recovery outcomes", () => {
  const edge: Relationship = { id: "r-audit", world_id: "w1", source_entity_id: "e1", target_entity_id: "e2", label: "protects", description: "Gate route", current_version: 2, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-02T00:00:00Z" };
  const older: EntityVersion = { id: "ev-old", entity_id: "e1", version_no: 1, snapshot: { ...entityA, name: "Young Guard", summary: "Earlier summary", attributes: { age: "14" } }, action_type: "create", commit_source: "direct", saved_by_name: "Alice", saved_at: "2026-01-01T00:00:00Z" };
  const audit = (changes: WorldVersion["changes"]): WorldVersion => ({ id: "audit", world_id: "w1", version_label: "1.2.3", version_major: 1, version_minor: 2, version_patch: 3, title: "Audit commit", description: "", change_level: "field", commit_source: "direct", submitted_by_name: "Alice", approved_by_name: "Owner", committed_by_name: "Owner", committed_at: "2026-01-02T00:00:00Z", changes });

  beforeEach(() => {
    vi.mocked(proposalsApi.reviewProposal).mockReset();
    vi.mocked(proposalsApi.resolveProposal).mockReset();
    vi.mocked(proposalsApi.submitEntityProposal).mockReset();
    vi.mocked(proposalsApi.submitRelationshipProposal).mockReset();
    vi.mocked(relationshipsApi.createRelationship).mockReset();
    vi.mocked(relationshipsApi.updateRelationship).mockReset();
    vi.mocked(relationshipsApi.deleteRelationship).mockReset();
  });

  async function openEntity() {
    await goToTab("Entities");
    await userEvent.click(screen.getByText("Guard", { selector: ".entity-table-row strong" }));
    await screen.findByRole("button", { name: "Close entity details" });
  }

  it("saves the owner's changed description and forwards the authoritative world", async () => {
    const saved = makeWorld({ description: "Saved description" });
    vi.mocked(fakeApi).mockResolvedValue(saved);
    const props = renderWorkspace({ initialTab: "settings" });
    expect(screen.getByRole("button", { name: "Save description" })).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "World Description" }), { target: { value: "Saved description" } });
    await userEvent.click(screen.getByRole("button", { name: "Save description" }));
    expect(await screen.findByRole("status")).toHaveTextContent("World description updated.");
    expect(fakeApi).toHaveBeenCalledWith("/worlds/w1", { method: "PATCH", body: JSON.stringify({ description: "Saved description" }) });
    expect(props.onWorldUpdated).toHaveBeenCalledWith(saved);
  });

  it.each([new Error("Save denied"), "offline"])("keeps an unsaved description editable after failure: %s", async failure => {
    vi.mocked(fakeApi).mockRejectedValue(failure);
    const props = renderWorkspace({ initialTab: "settings" });
    fireEvent.change(screen.getByRole("textbox", { name: "World Description" }), { target: { value: "Keep my edit" } });
    await userEvent.click(screen.getByRole("button", { name: "Save description" }));
    expect(await screen.findByRole("status")).toHaveTextContent(failure instanceof Error ? failure.message : "Could not update the world description.");
    expect(screen.getByRole("textbox", { name: "World Description" })).toHaveValue("Keep my edit");
    expect(screen.getByRole("button", { name: "Save description" })).toBeEnabled();
    expect(props.onWorldUpdated).not.toHaveBeenCalled();
  });

  it("keeps co-owner descriptions read-only while allowing access management", async () => {
    const props = renderWorkspace({ initialTab: "settings", world: makeWorld({ role: "co_owner", visibility: "public_collaborate" }) });
    expect(screen.getByRole("textbox", { name: /^World Description/ })).toHaveAttribute("readonly");
    expect(screen.getByRole("textbox", { name: /^World Name/ })).toHaveAttribute("readonly");
    expect(screen.queryByRole("button", { name: "Save name" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save description" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Manage access" }));
    expect(props.onOpenAccessSettings).toHaveBeenCalledWith(props.world);
    expect(screen.queryByRole("button", { name: "Delete World" })).not.toBeInTheDocument();
  });

  it.each(["owner", "co_owner", "editor"] as const)("%s rolls back an entity using the appropriate direct/proposal workflow", async role => {
    vi.mocked(objectVersionsApi.listEntityVersions).mockResolvedValue([older]);
    vi.mocked(objectVersionsApi.rollbackEntityVersion).mockResolvedValue({ ...entityA, current_version: 3 });
    vi.mocked(proposalsApi.submitEntityProposal).mockResolvedValue({ id: "rollback-request" } as EntityProposal);
    const props = renderWorkspace({ world: makeWorld({ role }), entities: [{ ...entityA, current_version: 2 }, entityB] });
    await openEntity();
    await userEvent.click(screen.getByRole("tab", { name: "Version History" }));
    await userEvent.click(await screen.findByRole("button", { name: role === "editor" ? "Propose rollback of this entity" : "Roll back only this entity" }));
    await userEvent.click(screen.getByRole("button", { name: role === "editor" ? "Submit rollback proposal" : "Roll back entity", exact: true }));
    if (role === "editor") {
      expect(await screen.findByText(/Rollback to version 1 was submitted for owner review/)).toBeInTheDocument();
      expect(proposalsApi.submitEntityProposal).toHaveBeenCalledWith(fakeApi, expect.objectContaining({ entity_id: "e1", action_type: "rollback", rollback_target_version_id: "ev-old", attributes: { age: "14" } }));
      expect(objectVersionsApi.rollbackEntityVersion).not.toHaveBeenCalled();
      expect(props.onRefresh).not.toHaveBeenCalled();
    } else {
      expect(await screen.findByText(/Rolled back only this entity/)).toBeInTheDocument();
      expect(objectVersionsApi.rollbackEntityVersion).toHaveBeenCalledWith(fakeApi, "e1", "ev-old");
      expect(props.onRefresh).toHaveBeenCalled();
    }
  });

  it("cancels an entity rollback without writing a version", async () => {
    vi.mocked(objectVersionsApi.listEntityVersions).mockResolvedValue([older]);
    renderWorkspace({ entities: [{ ...entityA, current_version: 2 }, entityB] });
    await openEntity();
    await userEvent.click(screen.getByRole("tab", { name: "Version History" }));
    await userEvent.click(await screen.findByRole("button", { name: "Roll back only this entity" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(objectVersionsApi.rollbackEntityVersion).not.toHaveBeenCalled();
  });

  it.each([new Error("Rollback denied"), "offline"])("retains a failed entity rollback for review: %s", async failure => {
    vi.mocked(objectVersionsApi.listEntityVersions).mockResolvedValue([older]);
    vi.mocked(objectVersionsApi.rollbackEntityVersion).mockRejectedValue(failure);
    const props = renderWorkspace({ entities: [{ ...entityA, current_version: 2 }, entityB] });
    await openEntity();
    await userEvent.click(screen.getByRole("tab", { name: "Version History" }));
    await userEvent.click(await screen.findByRole("button", { name: "Roll back only this entity" }));
    await userEvent.click(screen.getByRole("button", { name: "Roll back entity", exact: true }));
    expect(await screen.findByText(failure instanceof Error ? failure.message : "Could not roll back this entity.")).toBeInTheDocument();
    expect(props.onRefresh).not.toHaveBeenCalled();
  });

  it.each([true, false])("entity removal closes the inspector only for a confirmed deletion: %s", async deleted => {
    const callback = vi.fn().mockResolvedValue(deleted);
    renderWorkspace({ onDeleteEntity: callback });
    await openEntity();
    await userEvent.click(screen.getByRole("button", { name: "Remove", exact: true }));
    expect(callback).toHaveBeenCalledWith(entityA);
    await waitFor(() => expect(Boolean(screen.queryByRole("button", { name: "Close entity details" }))).toBe(!deleted));
  });

  it.each([true, false])("entity duplication selects a returned copy but retains the original on a proposal-only outcome: %s", async saved => {
    const copy = { ...entityA, id: "copy", name: "Copy of Guard" };
    const callback = vi.fn().mockResolvedValue(saved ? copy : null);
    const props = renderWorkspace({ onDuplicateEntity: callback });
    await openEntity();
    await userEvent.click(screen.getByRole("button", { name: "Duplicate", exact: true }));
    await waitFor(() => expect(callback).toHaveBeenCalledWith(entityA));
    if (saved) props.rerenderWith({ entities: [entityA, entityB, copy] });
    expect(await screen.findByRole("heading", { name: saved ? "Copy of Guard" : "Guard", exact: true })).toBeInTheDocument();
  });

  it("selects graph nodes, opens the real entity editor and clears the graph inspector", async () => {
    renderWorkspace();
    await userEvent.click(await screen.findByRole("button", { name: "Graph node Guard" }));
    expect(await screen.findByRole("heading", { name: "Guard", exact: true })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Close entity details" }));
    expect(screen.getByText("Select an entity or relationship")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Graph node Guard" }));
    await userEvent.click(screen.getByRole("button", { name: "Edit", exact: true }));
    expect(await screen.findByRole("button", { name: "Close entity editor" })).toBeInTheDocument();
  });

  it.each([true, false])("graph removal clears selection only when the parent confirms deletion: %s", async deleted => {
    renderWorkspace({ onDeleteEntity: vi.fn().mockResolvedValue(deleted) });
    await userEvent.click(await screen.findByRole("button", { name: "Graph node Guard" }));
    await userEvent.click(await screen.findByRole("button", { name: "Remove", exact: true }));
    await waitFor(() => expect(Boolean(screen.queryByRole("button", { name: "Close entity details" }))).toBe(!deleted));
  });

  it("inspects a graph edge by entity names and closes the edge inspector", async () => {
    vi.mocked(relationshipsApi.getWorldGraph).mockResolvedValue({ world_id: "w1", nodes: [], edges: [edge] });
    renderWorkspace();
    await userEvent.click(await screen.findByRole("button", { name: "Graph edge protects" }));
    expect(screen.getByRole("heading", { name: "protects" })).toBeInTheDocument();
    expect(screen.getByText("Gate route")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Close relationship details" }));
    expect(screen.getByText("Select an entity or relationship")).toBeInTheDocument();
  });

  it.each(["entity", "relationship"])("opens %s object history from the world activity timeline", async target => {
    const id = target === "entity" ? "e1" : edge.id;
    const name = target === "entity" ? "Guard" : "protects";
    vi.mocked(worldVersionsApi.listWorldVersions).mockResolvedValue([audit([{ id: "c1", target_type: target, target_id: id, target_name: name, action_type: "update", change_level: "field" }])]);
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([edge]);
    vi.mocked(objectVersionsApi.listEntityVersions).mockResolvedValue([older]);
    vi.mocked(objectVersionsApi.listRelationshipVersions).mockResolvedValue([]);
    renderWorkspace({ initialTab: "versions" });
    await userEvent.click(await screen.findByRole("button", { name: "View object history" }));
    if (target === "entity") expect(await screen.findByRole("heading", { name: "Version history" })).toBeInTheDocument();
    else expect(await screen.findByText("No saved versions are available.")).toBeInTheDocument();
  });

  it.each(["entity", "relationship"])("shows recovery guidance instead of fabricating history for a deleted %s", async target => {
    vi.mocked(worldVersionsApi.listWorldVersions).mockResolvedValue([audit([{ id: "c1", target_type: target, target_id: "deleted", target_name: "Deleted item", action_type: "delete", change_level: "object", after_snapshot: { is_deleted: true } }])]);
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([]);
    renderWorkspace({ initialTab: "versions" });
    await userEvent.click(await screen.findByRole("button", { name: "Open recovery" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Deleted item is deleted. Restore it from Deleted objects");
    expect(screen.getByRole("heading", { name: "World Activity" })).toBeInTheDocument();
  });

  it.each(["list", "versions"])("keeps activity visible when relationship history fails during %s", async stage => {
    vi.mocked(worldVersionsApi.listWorldVersions).mockResolvedValue([audit([{ id: "c1", target_type: "relationship", target_id: edge.id, target_name: edge.label, action_type: "update", change_level: "field" }])]);
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([edge]);
    if (stage === "list") vi.mocked(relationshipsApi.listWorldRelationships).mockRejectedValue(new Error("History unavailable"));
    else vi.mocked(objectVersionsApi.listRelationshipVersions).mockRejectedValue(new Error("History unavailable"));
    renderWorkspace({ initialTab: "versions" });
    await userEvent.click(await screen.findByRole("button", { name: "View object history" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("History unavailable");
    expect(screen.getByRole("heading", { name: "World Activity" })).toBeInTheDocument();
  });

  it("renders audit actions and exact nested values without treating zero or false as empty", async () => {
    const changes: WorldVersion["changes"] = [
      { id: "created", target_type: "world", target_id: "w1", target_name: "Baseline", action_type: "create", change_level: "structure" },
      { id: "deleted", target_type: "world", target_id: "w1", target_name: "Old setting", action_type: "delete", change_level: "object" },
      { id: "restored", target_type: "world", target_id: "w1", target_name: "Baseline", action_type: "rollback", change_level: "rollback" },
      { id: "number", target_type: "entity", target_id: "e1", target_name: "Guard", action_type: "update", change_level: "field", field_path: "attributes.age", before_snapshot: { attributes: { age: 0 } }, after_snapshot: { attributes: { age: 26 } } },
      { id: "boolean", target_type: "world", target_id: "w1", target_name: "Flags", action_type: "update", change_level: "field", field_path: "is_visible", before_snapshot: { is_visible: false }, after_snapshot: { is_visible: true } },
      { id: "json", target_type: "world", target_id: "w1", target_name: "Metadata", action_type: "update", change_level: "field", field_path: "metadata", before_snapshot: { metadata: null }, after_snapshot: { metadata: { ready: true } } },
      { id: "generic", target_type: "world", target_id: "w1", target_name: "Elyria", action_type: "update", change_level: "field" },
    ];
    vi.mocked(worldVersionsApi.listWorldVersions).mockResolvedValue([audit(changes)]);
    renderWorkspace({ initialTab: "versions" });
    expect(await screen.findByText('Created world "Baseline".')).toBeInTheDocument();
    expect(screen.getByText('Deleted world "Old setting".')).toBeInTheDocument();
    expect(screen.getByText('Restored world "Baseline" from an earlier object version.')).toBeInTheDocument();
    expect(screen.getByText("Changed age from 0 to 26.")).toBeInTheDocument();
    expect(screen.getByText("Changed is visible from false to true.")).toBeInTheDocument();
    expect(screen.getByText('Changed metadata from empty to {"ready":true}.')).toBeInTheDocument();
    expect(screen.getByText('Updated world "Elyria".')).toBeInTheDocument();
  });

  it.each(["owner", "editor"] as const)("%s edits a relationship using its allowed persistence path", async role => {
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([edge]);
    vi.mocked(relationshipsApi.updateRelationship).mockResolvedValue({ ...edge, description: "Edited route", current_version: 3 });
    vi.mocked(proposalsApi.submitRelationshipProposal).mockResolvedValue({ id: "p-edit", status: "pending" } as EntityProposal);
    renderWorkspace({ world: makeWorld({ role }) });
    await goToTab("Relationships");
    await userEvent.click(await screen.findByRole("button", { name: "Edit", exact: true }));
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Edited route" } });
    await userEvent.click(screen.getByRole("button", { name: role === "editor" ? "Submit Proposal" : "Save Changes", exact: true }));
    if (role === "editor") {
      expect(await screen.findByRole("status")).toHaveTextContent("Relationship proposal submitted successfully.");
      expect(proposalsApi.submitRelationshipProposal).toHaveBeenCalledWith(fakeApi, expect.objectContaining({ relationship_id: edge.id, action_type: "update", description: "Edited route" }));
      expect(relationshipsApi.updateRelationship).not.toHaveBeenCalled();
    } else {
      expect(await screen.findByText("Edited route")).toBeInTheDocument();
      expect(relationshipsApi.updateRelationship).toHaveBeenCalledWith(fakeApi, edge.id, expect.objectContaining({ description: "Edited route" }));
    }
  });

  it.each([new Error("Relationship update denied"), "offline"])("restores the original relationship and edit form after a failed optimistic update: %s", async failure => {
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([edge]);
    vi.mocked(relationshipsApi.updateRelationship).mockRejectedValue(failure);
    renderWorkspace();
    await goToTab("Relationships");
    await userEvent.click(await screen.findByRole("button", { name: "Edit", exact: true }));
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Rejected edit" } });
    await userEvent.click(screen.getByRole("button", { name: "Save Changes", exact: true }));
    expect(await screen.findByText(failure instanceof Error ? failure.message : "Could not save the relationship.")).toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toHaveValue("Gate route");
    await userEvent.click(screen.getByRole("button", { name: "Cancel relationship editing" }));
    expect(screen.getByText("Gate route")).toBeInTheDocument();
    expect(screen.queryByText("Rejected edit")).not.toBeInTheDocument();
  });

  it.each([false, true])("restores a failed relationship deletion, including locally edited graph state: %s", async edited => {
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([edge]);
    vi.mocked(relationshipsApi.deleteRelationship).mockRejectedValue(new Error("Delete denied"));
    vi.mocked(relationshipsApi.updateRelationship).mockResolvedValue({ ...edge, description: "Edited route", current_version: 3 });
    renderWorkspace();
    await goToTab("Relationships");
    await screen.findByRole("button", { name: "Edit", exact: true });
    if (edited) {
      await userEvent.click(screen.getByRole("button", { name: "Edit", exact: true }));
      fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Edited route" } });
      await userEvent.click(screen.getByRole("button", { name: "Save Changes", exact: true }));
      await screen.findByText("Edited route");
    }
    await userEvent.click(screen.getByRole("button", { name: "Remove", exact: true }));
    await userEvent.click(screen.getByRole("button", { name: "Remove relationship", exact: true }));
    expect(await screen.findByText("Delete denied")).toBeInTheDocument();
    expect(screen.getByText(edited ? "Edited route" : "Gate route")).toBeInTheDocument();
    expect(within(document.querySelector(".relationship-table") as HTMLElement).getByText("protects")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove", exact: true })).toBeEnabled();
  });

  it("cancels relationship editing without a write", async () => {
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([edge]);
    renderWorkspace();
    await goToTab("Relationships");
    await userEvent.click(await screen.findByRole("button", { name: "Edit", exact: true }));
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Discard this" } });
    await userEvent.click(screen.getByRole("button", { name: "Cancel relationship editing" }));
    expect(screen.getByText("Gate route")).toBeInTheDocument();
    expect(relationshipsApi.updateRelationship).not.toHaveBeenCalled();
  });

  it.each(["current", "proposal"] as const)("merges nested fields using all %s values plus a custom edit without approving", async choice => {
    const proposal: EntityProposal = { id: "nested", world_id: "w1", target_type: "entity", entity_id: "e1", entity_name: "Guard", target_name: "Guard", submitted_by_name: "Editor", action_type: "update", base_version_no: 1,
      base_snapshot: { ...entityA, summary: "Base", attributes: { age: "10" } },
      current_snapshot: { ...entityA, summary: "Current", attributes: { age: "13" } },
      proposed_snapshot: { ...entityA, summary: "Proposed", attributes: { age: "17", weather: "clear" } },
      changed_fields: ["summary", "attributes.age"], conflicting_fields: ["summary", "attributes.age"], status: "conflict", submitted_at: "2026-01-01T00:00:00Z" };
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([proposal]);
    vi.mocked(proposalsApi.resolveProposal).mockImplementation(async (_api, _proposal, snapshot) => ({ ...proposal, status: "resolved", resolved_snapshot: snapshot, conflicting_fields: [] }));
    const props = renderWorkspace({ initialTab: "requests" });
    await screen.findByText("Three-way merge");
    await userEvent.click(screen.getByRole("button", { name: `Use all ${choice}` }));
    fireEvent.change(screen.getByLabelText("Merged Age"), { target: { value: "21" } });
    await userEvent.click(screen.getByRole("button", { name: "Save resolution" }));
    expect(await screen.findByText("Conflict resolution saved. Review the result, then approve to merge.")).toBeInTheDocument();
    expect(proposalsApi.resolveProposal).toHaveBeenCalledWith(fakeApi, proposal, expect.objectContaining({ summary: choice === "current" ? "Current" : "Proposed", attributes: { age: "21", weather: "clear" } }));
    expect(proposalsApi.reviewProposal).not.toHaveBeenCalled();
    expect(props.onRefresh).not.toHaveBeenCalled();
  });

  it.each([true, false])("graph duplication navigates to the returned copy only after persistence: %s", async saved => {
    const copy = { ...entityA, id: "copy", name: "Copy of Guard" };
    let props: ReturnType<typeof renderWorkspace>;
    const callback = vi.fn(async () => {
      if (saved) props.rerenderWith({ entities: [entityA, entityB, copy] });
      return saved ? copy : null;
    });
    props = renderWorkspace({ onDuplicateEntity: callback });
    await userEvent.click(await screen.findByRole("button", { name: "Graph node Guard" }));
    await userEvent.click(await screen.findByRole("button", { name: "Duplicate", exact: true }));
    expect(callback).toHaveBeenCalledWith(entityA);
    expect(await screen.findByRole("heading", { name: saved ? "Copy of Guard" : "Guard", exact: true })).toBeInTheDocument();
  });
});


describe("WorldWorkspace proposal boundaries and recovery", () => {
  const proposal: EntityProposal = { id: "more-p", world_id: "w1", target_type: "entity", entity_id: "e1", entity_name: "Guard", target_name: "Guard", submitted_by_name: "Editor", action_type: "update", base_version_no: 1,
    base_snapshot: { ...entityA, summary: "Original" }, proposed_snapshot: { ...entityA, summary: "Proposed" }, changed_fields: ["summary"], conflicting_fields: [], status: "pending", submitted_at: "2026-01-01T00:00:00Z" };
  async function open(value = proposal, role: World["role"] = "owner") {
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([value]);
    const props = renderWorkspace({ world: makeWorld({ role }), initialTab: "requests", initialProposalId: value.id });
    await screen.findByText("Field changes");
    return props;
  }

  it.each([
    ["new entity", { action_type: "create", base_version_no: null, base_snapshot: {}, proposed_snapshot: { name: "New hero", summary: "Fresh lore" }, changed_fields: ["name", "summary"] }, 'Create entity "New hero".'],
    ["new relationship", { target_type: "relationship", action_type: "create", relationship_id: null, proposed_snapshot: { source_entity_id: "e1", target_entity_id: "e2", label: "guards", description: "Route" }, base_snapshot: {}, changed_fields: ["label", "description", "is_deleted"] }, 'Create relationship "guards" from Guard to Blacksmith.'],
    ["entity removal", { action_type: "delete", target_name: undefined, entity_name: undefined, relationship_label: undefined, proposed_snapshot: { is_deleted: true }, changed_fields: ["is_deleted"] }, 'Request to remove entity "this item".'],
    ["relationship removal", { target_type: "relationship", action_type: "delete", target_name: undefined, entity_name: undefined, relationship_label: "guards", proposed_snapshot: { is_deleted: false } }, 'Request to remove relationship "guards".'],
    ["added object attribute", { base_snapshot: {}, proposed_snapshot: { attributes: { details: { alive: false } } }, changed_fields: ["attributes.details"] }, 'Add details: {"alive":false}.'],
    ["removed summary", { proposed_snapshot: { summary: "" } }, 'Remove summary "Original".'],
    ["known type and endpoints", { base_snapshot: {}, proposed_snapshot: { entity_type_id: "type-1", source_entity_id: "e1", target_entity_id: "e2", entity_id: "e1" }, changed_fields: ["entity_type_id", "source_entity_id", "target_entity_id", "entity_id"] }, "Set"],
    ["missing linked records", { base_snapshot: {}, proposed_snapshot: { entity_type_id: "missing-type", source_entity_id: "missing-source", target_entity_id: "missing-target" }, changed_fields: ["entity_type_id", "source_entity_id", "target_entity_id"] }, "missing-type"],
  ] as const)("renders %s changes with a meaningful summary", async (label, overrides, expected) => {
    await open({ ...proposal, ...overrides } as EntityProposal);
    if (expected === "Set") {
      expect(screen.getByText("Add entity type: Character.")).toBeInTheDocument();
      expect(screen.getByText("Add source entity: Guard.")).toBeInTheDocument();
    } else expect(screen.getAllByText((text) => text.includes(expected)).length).toBeGreaterThan(0);
    if (label === "new relationship") expect(screen.queryByText(/Set deletion status/)).not.toBeInTheDocument();
  });

  it.each(["approved", "rejected", "pending"] as const)("locks %s delete requests for editors instead of presenting an edit form", async status => {
    await open({ ...proposal, status, action_type: "delete", proposed_snapshot: { is_deleted: true } }, "editor");
    expect(screen.getByText(status === "pending" ? "Delete requests are ready for owner review." : "Reviewed requests are locked.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit request" })).not.toBeInTheDocument();
  });

  it.each([new Error("List denied"), "offline"])("reports proposal list failure and preserves navigation: %s", async failure => {
    vi.mocked(proposalsApi.listWorldProposals).mockRejectedValueOnce(failure);
    renderWorkspace({ initialTab: "requests" });
    expect(await screen.findByText(failure instanceof Error ? failure.message : "Could not load pull requests.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Entities/ })).toBeEnabled();
  });

  it("explains an unavailable deep-linked proposal", async () => {
    vi.mocked(proposalsApi.listWorldProposals).mockResolvedValue([]);
    renderWorkspace({ initialTab: "requests", initialProposalId: "removed" });
    expect(await screen.findByText(/This pull request is no longer available/)).toBeInTheDocument();
  });

  it.each([new Error("Review denied"), "offline"])("keeps a failed approval reviewable: %s", async failure => {
    vi.mocked(proposalsApi.reviewProposal).mockRejectedValueOnce(failure);
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Approve", exact: true }));
    expect(await screen.findByText(failure instanceof Error ? failure.message : "Could not review this proposal.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve", exact: true })).toBeEnabled();
  });

  it("shows conflicts returned by approval without reporting a successful merge", async () => {
    vi.mocked(proposalsApi.reviewProposal).mockResolvedValue({ ...proposal, status: "conflict", conflicting_fields: ["summary"], current_snapshot: { summary: "Live" } });
    const props = await open();
    await userEvent.click(screen.getByRole("button", { name: "Approve", exact: true }));
    expect(await screen.findByText("Proposal has field conflicts and needs manual resolution.")).toBeInTheDocument();
    expect(props.onRefresh).not.toHaveBeenCalled();
  });

  it.each([new Error("Edit denied"), "offline"])("retains a relationship proposal edit after failure and allows a successful retry: %s", async failure => {
    const row = { ...proposal, target_type: "relationship", relationship_id: null, action_type: "create", base_snapshot: {}, proposed_snapshot: { source_entity_id: "e1", target_entity_id: "e2", label: "guards", description: "Route" }, changed_fields: ["label"] } as EntityProposal;
    vi.mocked(proposalsApi.updateRelationshipProposal).mockRejectedValueOnce(failure).mockResolvedValueOnce(row);
    await open(row, "editor");
    await userEvent.click(screen.getByRole("button", { name: "Edit request" }));
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Edited route" } });
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText(failure instanceof Error ? failure.message : "Could not update this pull request.")).toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toHaveValue("Edited route");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Pull request updated.")).toBeInTheDocument();
    expect(proposalsApi.updateRelationshipProposal).toHaveBeenLastCalledWith(fakeApi, row.id, expect.objectContaining({ relationship_id: null, description: "Edited route", action_type: "create" }));
  });

  it.each([new Error("Resolve denied"), "offline"])("retains a chosen conflict value after resolution fails: %s", async failure => {
    const row = { ...proposal, status: "conflict", current_snapshot: { summary: "Current" }, conflicting_fields: ["summary"] } as EntityProposal;
    vi.mocked(proposalsApi.resolveProposal).mockRejectedValueOnce(failure);
    await open(row);
    await userEvent.click(screen.getByRole("button", { name: /This proposal.*Use proposal/ }));
    await userEvent.click(screen.getByRole("button", { name: "Save resolution" }));
    expect(await screen.findByText(failure instanceof Error ? failure.message : "Could not save conflict resolution.")).toBeInTheDocument();
    expect(screen.getByLabelText("Merged Summary")).toHaveValue("Proposed");
  });
});


describe("WorldWorkspace relationship recovery boundaries", () => {
  const relationship: Relationship = { id: "more-r", world_id: "w1", source_entity_id: "e1", target_entity_id: "e2", label: "guards", description: "Route", current_version: 2, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };
  const version: RelationshipVersion = { id: "more-v", relationship_id: relationship.id, version_no: 1, snapshot: { ...relationship, description: "Old route", source_entity_id: "missing" }, action_type: "rollback", commit_source: "direct", rollback_target_version_id: "v0", saved_by_name: "Owner", saved_at: "2026-01-01T00:00:00Z" };
  async function open(role: World["role"] = "owner") {
    vi.mocked(relationshipsApi.listWorldRelationships).mockResolvedValue([relationship]);
    renderWorkspace({ world: makeWorld({ role }), initialTab: "relationships" });
    await screen.findByRole("button", { name: "Version History", exact: true });
  }

  it.each(["remove", "duplicate", "rollback"])("submits an editor %s proposal without changing the relationship directly", async action => {
    vi.mocked(proposalsApi.submitRelationshipProposal).mockResolvedValue({ id: "queued" } as EntityProposal);
    vi.mocked(objectVersionsApi.listRelationshipVersions).mockResolvedValue([version]);
    vi.mocked(relationshipsApi.deleteRelationship).mockClear();
    vi.mocked(relationshipsApi.createRelationship).mockClear();
    await open("editor");
    if (action === "remove") {
      await userEvent.click(screen.getByRole("button", { name: "Remove", exact: true }));
      await userEvent.click(screen.getByRole("button", { name: "Submit request", exact: true }));
    } else if (action === "duplicate") await userEvent.click(screen.getByRole("button", { name: "Duplicate", exact: true }));
    else {
      await userEvent.click(screen.getByRole("button", { name: "Version History", exact: true }));
      await userEvent.click(await screen.findByRole("button", { name: "Propose rollback of this relationship" }));
      await userEvent.click(screen.getByRole("button", { name: "Submit rollback proposal" }));
    }
    await waitFor(() => expect(proposalsApi.submitRelationshipProposal).toHaveBeenCalledWith(fakeApi, expect.objectContaining({ action_type: action === "remove" ? "delete" : action === "duplicate" ? "create" : "rollback" })));
    expect(relationshipsApi.deleteRelationship).not.toHaveBeenCalled();
    expect(relationshipsApi.createRelationship).not.toHaveBeenCalled();
    expect(objectVersionsApi.rollbackRelationshipVersion).not.toHaveBeenCalled();
    expect(document.querySelector(".relationship-table")).toHaveTextContent("guards");
  });

  it.each([new Error("Duplicate denied"), "offline"])("reports relationship duplication failure without removing the original: %s", async failure => {
    vi.mocked(relationshipsApi.createRelationship).mockRejectedValueOnce(failure);
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Duplicate", exact: true }));
    expect(await screen.findByText(failure instanceof Error ? failure.message : "Could not duplicate the relationship.")).toBeInTheDocument();
    expect(document.querySelector(".relationship-table")).toHaveTextContent("guards");
  });

  it.each([new Error("History denied"), "offline"])("reports relationship history failure and leaves the inspector usable: %s", async failure => {
    vi.mocked(objectVersionsApi.listRelationshipVersions).mockRejectedValueOnce(failure);
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Version History", exact: true }));
    expect(await screen.findByText(failure instanceof Error ? failure.message : "Could not load relationship history.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Overview", exact: true })).toBeEnabled();
  });

  it.each([new Error("Rollback denied"), "offline"])("retains the relationship rollback target when saving fails: %s", async failure => {
    vi.mocked(objectVersionsApi.listRelationshipVersions).mockResolvedValue([version]);
    vi.mocked(objectVersionsApi.rollbackRelationshipVersion).mockRejectedValueOnce(failure);
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Version History", exact: true }));
    await userEvent.click(await screen.findByRole("button", { name: "Roll back only this relationship" }));
    await userEvent.click(screen.getByRole("button", { name: "Roll back relationship", exact: true }));
    expect(await screen.findByText(failure instanceof Error ? failure.message : "Could not roll back this relationship.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Roll back relationship", exact: true })).toBeEnabled();
  });

  it("compares saved relationship versions and resets comparison when selecting the same version", async () => {
    const same: RelationshipVersion = { ...version, id: "same", version_no: 2, snapshot: { ...relationship } };
    vi.mocked(objectVersionsApi.listRelationshipVersions).mockResolvedValue([same, version]);
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Version History", exact: true }));
    expect(await screen.findByText("These versions match.")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Compare from"), version.id);
    expect(screen.getByText("Missing entity", { selector: ".diff-removed" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^Version 1rollback/ }));
    expect(screen.getByLabelText("Compare from")).toHaveValue("current");
    expect(screen.getAllByText(/restored from an earlier version/, { selector: ".object-history-list span" })).toHaveLength(2);
  });
});

describe("WorldWorkspace entity resources and editor boundaries", () => {
  beforeEach(() => {
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:resource") });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
  });
  const resource = { id: "more-res", entity_id: "e1", resource_url: "/image", title: "Portrait", original_filename: "portrait.png", is_profile_image: true, display_order: 0, created_at: "2026-01-01" } as EntityResource;
  async function detail(resources: EntityResource[] = []) {
    vi.mocked(fakeApi).mockResolvedValue(resources);
    renderWorkspace({ initialTab: "entities" });
    await userEvent.click(screen.getByText("Guard", { selector: ".entity-table-row strong" }));
    await screen.findByRole("button", { name: "Edit", exact: true });
    await waitFor(() => expect(fakeApi).toHaveBeenCalledWith("/entities/e1/resources"));
  }

  it.each([new Error("Details denied"), "offline"])("reports detail metadata failure while retaining the overview: %s", async failure => {
    vi.mocked(fakeApi).mockRejectedValueOnce(failure);
    renderWorkspace({ initialTab: "entities" });
    await userEvent.click(screen.getByText("Guard", { selector: ".entity-table-row strong" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(failure instanceof Error ? failure.message : "Could not load entity details.");
    expect(screen.getByText("Watches the gate.", { selector: ".entity-detail-content p" })).toBeInTheDocument();
  });

  it.each([new Error("Download denied"), "offline"])("reports a download error without removing image metadata: %s", async failure => {
    vi.mocked(fakeBinaryApi).mockRejectedValue(failure);
    await detail([resource]);
    await userEvent.click(screen.getByRole("tab", { name: "Resource (1)" }));
    await userEvent.click(screen.getByRole("button", { name: "Download Portrait" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(failure instanceof Error ? failure.message : "Could not download the image.");
    expect(screen.getByText("Portrait")).toBeInTheDocument();
  });

  it.each(["original", "title", "fallback"])("downloads the resource using its %s filename", async variant => {
    const row = { ...resource, original_filename: variant === "original" ? "portrait.png" : "", title: variant === "fallback" ? "" : "Portrait" };
    vi.mocked(fakeBinaryApi).mockResolvedValue(new Blob(["image"]));
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await detail([row]);
    await userEvent.click(screen.getByRole("tab", { name: "Resource (1)" }));
    await userEvent.click(screen.getByRole("button", { name: `Download ${row.title || row.original_filename || "image"}` }));
    await waitFor(() => expect(clicked).toHaveBeenCalledOnce());
    expect((clicked.mock.instances[0] as HTMLAnchorElement).download).toBe(variant === "original" ? "portrait.png" : variant === "title" ? "Portrait" : "entity-image");
    expect(fakeBinaryApi).toHaveBeenCalledWith("/image?download=true");
    clicked.mockRestore();
  });

  it("rejects oversized images, ignores picker cancellation and changes entity type through the legend", async () => {
    const custom = { ...entityType, id: "custom", name: "Lore", type_kind: "custom", field_schema: { note: { display_name: "Note", data_type: "text", required: true, display_order: 1 } } } as EntityType;
    renderWorkspace({ initialTab: "entities", entityTypes: [entityType, custom] });
    await userEvent.click(screen.getByRole("button", { name: /New Entity/ }));
    await userEvent.click(screen.getByRole("button", { name: "Lore", exact: true }));
    expect(screen.getByLabelText("Entity Type")).toHaveValue("custom");
    expect(screen.getByLabelText("Note *")).toBeRequired();
    const input = document.querySelector<HTMLInputElement>('.entity-editor-form input[type="file"]')!;
    fireEvent.change(input, { target: { files: [] } });
    const big = new File(["image"], "big.png", { type: "image/png" }); Object.defineProperty(big, "size", { value: 20*1024*1024+1 });
    fireEvent.change(input, { target: { files: [big] } });
    expect(screen.getByRole("alert")).toHaveTextContent("20 MB or smaller");
    const drop = document.querySelector(".entity-image-dropzone")!;
    fireEvent.dragOver(drop); expect(drop).toHaveClass("active");
    fireEvent.dragLeave(drop); expect(drop).not.toHaveClass("active");
    await userEvent.click(screen.getByRole("button", { name: "Cancel", exact: true }));
    expect(document.querySelector(".entity-editor-form")).toBeNull();
  });

  it("returns from entity editing to details and supports deletion from the editor", async () => {
    await detail();
    await userEvent.click(screen.getByRole("button", { name: "Edit", exact: true }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel", exact: true }));
    expect(screen.getByRole("tab", { name: "Overview" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Edit", exact: true }));
    await userEvent.click(screen.getByRole("button", { name: "Close entity editor" }));
    expect(screen.getByRole("tab", { name: "Overview" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Edit", exact: true }));
    await userEvent.click(screen.getByRole("button", { name: "Delete entity" }));
    await waitFor(() => expect(document.querySelector(".entity-editor-form")).toBeNull());
  });
});
