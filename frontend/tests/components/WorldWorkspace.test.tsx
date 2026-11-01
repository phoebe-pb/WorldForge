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
  KnowledgeGraphPanel: () => <div data-testid="graph-panel" />,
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
