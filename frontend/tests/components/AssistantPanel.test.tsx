import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Entity, EntityType, World } from "../../src/types";
import { AssistantPanel } from "../../src/ai-assistant/AssistantPanel";
import * as api from "../../src/ai-assistant/api";
import type { Draft, GenerationEvent, Source } from "../../src/ai-assistant/api";

vi.mock("../../src/ai-assistant/api", async (importOriginal) => {
  const actual = await importOriginal<typeof api>();
  return { ...actual, assistantRequest: vi.fn(), streamDraft: vi.fn() };
});

const world: World = {
  id: "w1",
  name: "Elyria",
  description: "",
  visibility: "private",
  role: "owner",
  updated_at: "2026-01-01T00:00:00Z",
};

const entityType: EntityType = {
  id: "type-1",
  world_id: "w1",
  name: "Character",
  type_kind: "predefined",
  description: "",
  field_schema: {},
  color: "#336699",
  display_size: 24,
};

const existingEntity: Entity = {
  id: "e1",
  world_id: "w1",
  entity_type_id: entityType.id,
  name: "Guard",
  summary: "Watches the gate.",
  body: "",
  attributes: {},
  current_version: 1,
  created_by_name: "Alice",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

function makeDraft(overrides: Partial<Draft> = {}): Draft {
  return {
    id: "draft-1",
    world_id: "w1",
    entity_id: null,
    name: "Festival",
    prompt: "Write a guard's backstory",
    text: "",
    status: "draft",
    sources: [],
    adoption: null,
    ...overrides,
  };
}

function mockWorkspace(overrides: { entities?: Entity[]; types?: EntityType[]; drafts?: Draft[] } = {}) {
  const drafts = [...(overrides.drafts ?? [])];
  vi.mocked(api.assistantRequest).mockImplementation((async (path: string, _token: string, _body?: unknown) => {
    if (path.endsWith("/workspace")) {
      return { entities: overrides.entities ?? [], entity_types: overrides.types ?? [entityType] };
    }
    if (path.startsWith("/assistant/drafts?world_id=")) {
      return drafts;
    }
    throw new Error(`Unhandled path in test: ${path}`);
  }) as typeof api.assistantRequest);
  return drafts;
}

async function waitForLoad() {
  await waitFor(() => expect(screen.getByRole("button", { name: "New draft" })).toBeInTheDocument());
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("AssistantPanel recovery and review states", () => {
  it("shows a loading error and disables generation when no entity types exist", async () => {
    vi.mocked(api.assistantRequest).mockRejectedValueOnce(new Error("Workspace unavailable"));
    render(<AssistantPanel token="t" world={world}/>);
    expect(await screen.findByText("Workspace unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate draft" })).toBeDisabled();
  });

  it("resets an opened draft without deleting it and allows reference deselection", async () => {
    mockWorkspace({ entities: [existingEntity], drafts: [makeDraft({ text: "Stored text" })] });
    render(<AssistantPanel token="t" world={world}/>); await waitForLoad();
    await userEvent.click(screen.getByText("Write a guard's backstory"));
    await userEvent.click(screen.getByRole("button", { name: "New draft" }));
    expect(screen.getByLabelText("Name")).toHaveValue("");
    expect(screen.queryByLabelText("Proposed summary")).not.toBeInTheDocument();
    expect(screen.getByText("Write a guard's backstory")).toBeInTheDocument();
    await userEvent.click(screen.getByText(/Add reference entities/));
    await userEvent.click(screen.getByRole("checkbox", { name: "Guard" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Guard" }));
    expect(screen.getByRole("checkbox", { name: "Guard" })).not.toBeChecked();
    expect(vi.mocked(api.assistantRequest).mock.calls.some(([path]) => path.endsWith("/discard"))).toBe(false);
  });

  it.each(["pending", "conflict", "resolved", "unavailable", "rejected"] as const)("opens %s drafts read-only with their source records", async status => {
    const sources: Source[] = ["world", "selected", "selected_relationship", "retrieved"].map((origin, i) => ({
      key: `s${i}`, name: `Source ${i}`, origin: origin as Source["origin"],
      record: { list: ["A", { key: "B" }], structured: { enabled: false }, count: 0, absent: null },
    }));
    mockWorkspace({ drafts: [makeDraft({ status, text: "Reviewed content", sources, adoption: { kind: "proposal", proposal_id: "p1" } })] });
    const requests = vi.fn();
    render(<AssistantPanel token="t" world={world} onOpenRequests={requests}/>); await waitForLoad();
    await userEvent.click(screen.getByText("Write a guard's backstory"));
    await userEvent.click(screen.getByText(/Settings used for this draft/));
    await userEvent.click(screen.getByText("Source 0"));
    expect(screen.getAllByText("0").length).toBeGreaterThan(0);
    expect(screen.getByText("Reviewed content")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save draft" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "View in Pull Requests" }));
    expect(requests).toHaveBeenCalledOnce();
  });

  it("retains edited content on save failure and shows a safe error for unknown rejections", async () => {
    mockWorkspace({ drafts: [makeDraft({ text: "Original" })] });
    const original = vi.mocked(api.assistantRequest).getMockImplementation()!;
    vi.mocked(api.assistantRequest).mockImplementation((async (path, ...args) => {
      if (path.endsWith("/save")) throw "Offline";
      return original(path, ...args);
    }) as typeof api.assistantRequest);
    render(<AssistantPanel token="t" world={world}/>); await waitForLoad();
    await userEvent.click(screen.getByText("Write a guard's backstory"));
    await userEvent.type(screen.getByLabelText("Proposed summary"), " edited");
    await userEvent.click(screen.getByRole("button", { name: "Save draft" }));
    expect(await screen.findByText("Request failed")).toBeInTheDocument();
    expect(screen.getByLabelText("Proposed summary")).toHaveValue("Original edited");
  });

  it("refreshes review status on return and retains content through transient refresh failure", async () => {
    const rows = mockWorkspace({ drafts: [makeDraft({ status: "pending", text: "Pending text" })] });
    render(<AssistantPanel token="t" world={world}/>); await waitForLoad();
    await userEvent.click(screen.getByText("Write a guard's backstory"));
    rows[0] = { ...rows[0], status: "approved", text: "Approved text" };
    fireEvent(window, new Event("focus"));
    expect(await screen.findByText("Approved text")).toBeInTheDocument();
    vi.mocked(api.assistantRequest).mockRejectedValueOnce(new Error("Offline"));
    await act(async () => { fireEvent(document, new Event("visibilitychange")); });
    expect(screen.getByText("Approved text")).toBeInTheDocument();
    expect(screen.queryByText("Offline")).not.toBeInTheDocument();
  });

  it("does not apply a generation result after leaving the panel", async () => {
    mockWorkspace();
    let finish: (draft: Draft) => void = () => {};
    vi.mocked(api.streamDraft).mockImplementation(() => new Promise<Draft>(resolve => { finish = resolve; }));
    const view = render(<AssistantPanel token="t" world={world}/>); await waitForLoad();
    await userEvent.type(screen.getByLabelText("Name"), "New");
    await userEvent.type(screen.getByLabelText("What would you like to create or improve?"), "Create lore");
    await userEvent.click(screen.getByRole("button", { name: "Generate draft" }));
    const signal = vi.mocked(api.streamDraft).mock.calls[0][2];
    view.unmount(); expect(signal.aborted).toBe(true);
    await act(async () => finish(makeDraft({ text: "Late" })));
    expect(screen.queryByText("Late")).not.toBeInTheDocument();
  });
});

describe("AssistantPanel access", () => {
  it("shows an unavailable message for a viewer", () => {
    render(<AssistantPanel token="t" world={{ ...world, role: "viewer" }} />);

    expect(screen.getByText(/available to owners, co-owners and editors/)).toBeInTheDocument();
  });

  it("shows a read-only-mode message for a non-viewer in read-only mode", () => {
    render(<AssistantPanel token="t" world={world} readOnly />);

    expect(screen.getByText(/Switch to Owner or Editor mode/)).toBeInTheDocument();
  });
});

describe("AssistantPanel loading and draft list", () => {
  it("loads the workspace and lists existing drafts", async () => {
    mockWorkspace({ entities: [existingEntity], drafts: [makeDraft({ prompt: "Old draft prompt" })] });
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();

    expect(screen.getByText(/Old draft prompt/)).toBeInTheDocument();
    expect(screen.getByText("Draft")).toBeInTheDocument();
  });

  it("shows a no-drafts message when there are none", async () => {
    mockWorkspace({});
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();

    expect(screen.getByText("No drafts yet.")).toBeInTheDocument();
  });

  it("opens a stored draft from the list", async () => {
    const stored = makeDraft({ id: "d1", prompt: "Guard lore", text: "Prior text", entity_id: existingEntity.id, name: "Guard" });
    mockWorkspace({ entities: [existingEntity], drafts: [stored] });
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();

    await userEvent.setup().click(screen.getByText(/Guard lore/));

    const editDraft = screen.getByRole("heading", { name: "Edit draft" }).closest("section");
    const currentSummary = screen.getByText("Current summary");
    expect(editDraft).toBeInTheDocument();
    expect(currentSummary).toBeInTheDocument();
    expect(editDraft).not.toContainElement(currentSummary);
    expect(screen.getByLabelText("Proposed summary")).toHaveValue("Prior text");
    expect(screen.queryByText(/Only name and summary are adopted/)).not.toBeInTheDocument();
  });
});

describe("AssistantPanel task and reference selection", () => {
  it("switches between create and update, showing the matching field", async () => {
    const user = userEvent.setup();
    mockWorkspace({ entities: [existingEntity] });
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();

    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    expect(screen.getByLabelText("Entity type")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Improve an existing entity" }));
    expect(screen.getByLabelText("Entity to improve")).toBeInTheDocument();
    expect(screen.queryByLabelText("Name")).not.toBeInTheDocument();
  });

  it("caps reference selection at five", async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 6 }, (_, i) => ({ ...existingEntity, id: `e${i}`, name: `Entity ${i}` }));
    mockWorkspace({ entities: many });
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();

    await user.click(screen.getByText(/Add reference entities/));
    for (let i = 0; i < 5; i++) {
      await user.click(screen.getByRole("checkbox", { name: `Entity ${i}` }));
    }
    expect(screen.getByRole("checkbox", { name: "Entity 5" })).toBeDisabled();
  });

  it("filters references by search text", async () => {
    const user = userEvent.setup();
    mockWorkspace({ entities: [existingEntity, { ...existingEntity, id: "e2", name: "Blacksmith" }] });
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();
    await user.click(screen.getByText(/Add reference entities/));

    await user.type(screen.getByLabelText("Find a reference"), "black");

    expect(screen.getByRole("checkbox", { name: "Blacksmith" })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Guard" })).not.toBeInTheDocument();
  });

  it("disables Generate until a prompt is entered, and re-disables it in update mode without a target", async () => {
    const user = userEvent.setup();
    mockWorkspace({ entities: [existingEntity], types: [entityType] });
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();

    expect(screen.getByRole("button", { name: "Generate draft" })).toBeDisabled();
    await user.type(screen.getByLabelText(/What would you like to create or improve/), "Some prompt");
    expect(screen.getByRole("button", { name: "Generate draft" })).toBeDisabled();
    await user.type(screen.getByLabelText("Name"), "Festival");
    expect(screen.getByRole("button", { name: "Generate draft" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Improve an existing entity" }));
    expect(screen.getByRole("button", { name: "Generate draft" })).toBeDisabled();

    await user.selectOptions(screen.getByLabelText("Entity to improve"), existingEntity.id);
    expect(screen.getByRole("button", { name: "Generate draft" })).toBeEnabled();
    expect(screen.getByText("Current summary")).toBeInTheDocument();
    expect(screen.getByText(existingEntity.summary)).toBeInTheDocument();
  });
});

describe("AssistantPanel generation", () => {
  it.each([
    ["create", "", null], ["create", "1", 1], ["create", "50", 50],
    ["update", "", null], ["update", "1", 1], ["update", "50", 50],
  ] as const)("sends the %s word setting %s independently from prompt text", async (mode, words, expected) => {
    const user = userEvent.setup();
    mockWorkspace({ entities: [existingEntity] });
    vi.mocked(api.streamDraft).mockResolvedValue(makeDraft({ text: "Synthetic draft." }));
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();
    if (mode === "update") {
      await user.click(screen.getByRole("button", { name: "Improve an existing entity" }));
      await user.selectOptions(screen.getByLabelText("Entity to improve"), existingEntity.id);
      expect(screen.getByText(/Current summary \[3\] words/)).toBeInTheDocument();
    } else {
      await user.type(screen.getByLabelText("Name"), "Festival");
    }
    if (words) await user.type(screen.getByLabelText(mode === "create" ? "Desired summary" : "Additional words to generate"), words);
    await user.type(screen.getByLabelText(/What would you like to create or improve/), "Write exactly 999 words");
    await user.click(screen.getByRole("button", { name: "Generate draft" }));
    await waitFor(() => expect(api.streamDraft).toHaveBeenCalledTimes(1));
    expect(vi.mocked(api.streamDraft).mock.calls[0][1]).toMatchObject({
      entity_id: mode === "update" ? existingEntity.id : null,
      requested_words: expected, prompt: "Write exactly 999 words",
    });
  });

  it.each(["0", "-1", "1.5"])("rejects invalid desired word count %s before streaming", async words => {
    const user = userEvent.setup();
    mockWorkspace({});
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();
    await user.type(screen.getByLabelText("Name"), "Festival");
    await user.type(screen.getByLabelText(/What would you like to create or improve/), "Synthetic summary");
    const input = screen.getByLabelText("Desired summary");
    await user.type(input, words);
    expect(input).toBeInvalid();
    await user.click(screen.getByRole("button", { name: "Generate draft" }));
    expect(api.streamDraft).not.toHaveBeenCalled();
  });

  it("saves edited summary as a draft without adoption and reopens it", async () => {
    const user = userEvent.setup();
    const original = makeDraft({ text: "Original synthetic draft." });
    mockWorkspace({ drafts: [original] });
    const previous = vi.mocked(api.assistantRequest).getMockImplementation()!;
    vi.mocked(api.assistantRequest).mockImplementation((async (path, token, body, signal) => {
      if (path === "/assistant/drafts/draft-1/save") return { ...original, text: "Edited synthetic draft." };
      return previous(path, token, body, signal);
    }) as typeof api.assistantRequest);
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();
    await user.click(screen.getByRole("button", { name: /Write a guard's backstory/ }));
    await user.clear(screen.getByLabelText("Proposed summary"));
    await user.type(screen.getByLabelText("Proposed summary"), "Edited synthetic draft.");
    await user.click(screen.getByRole("button", { name: "Save draft", exact: true }));
    await waitFor(() => expect(screen.getByText("Draft saved.")).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "New draft", exact: true }));
    await user.click(screen.getByRole("button", { name: /Write a guard's backstory/ }));
    expect(screen.getByLabelText("Proposed summary")).toHaveValue("Edited synthetic draft.");
    expect(vi.mocked(api.assistantRequest).mock.calls.filter(([path]) => path.endsWith("/adopt"))).toHaveLength(0);
  });

  it("streams status, sources, and text, then opens the finished draft", async () => {
    const user = userEvent.setup();
    mockWorkspace({ types: [entityType] });
    const sources: Source[] = [
      { key: "entity:e1", name: "Guard", record: { summary: "Watches the gate." }, origin: "selected" },
      { key: "entity:e2", name: "Watchtower", record: { summary: "An old tower." }, origin: "retrieved" },
    ];
    const events: GenerationEvent[] = [
      { type: "status", message: "Finding relevant settings..." },
      { type: "sources", sources },
      { type: "delta", text: "A steadfast " },
      { type: "delta", text: "protector." },
    ];
    const finished = makeDraft({ id: "new-draft", name: "Guardian", text: "A steadfast protector.", status: "draft", sources });
    let requestBody: unknown;
    vi.mocked(api.streamDraft).mockImplementation((async (_token, body, signal, onEvent) => {
      requestBody = body;
      for (const event of events) {
        if (signal.aborted) throw new Error("aborted");
        onEvent(event);
      }
      return finished;
    }) as typeof api.streamDraft);
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();
    await user.type(screen.getByLabelText("Name"), "Guardian");
    await user.type(screen.getByLabelText(/What would you like to create or improve/), "Tell me about the guard");

    await user.click(screen.getByRole("button", { name: "Generate draft" }));

    await waitFor(() => expect(screen.getByRole("heading", { name: "Edit draft" })).toBeInTheDocument());
    expect(requestBody).toEqual(expect.objectContaining({ name: "Guardian" }));
    expect(screen.getByLabelText("Proposed summary")).toHaveValue("A steadfast protector.");
    expect(screen.getByLabelText("Name")).toBeDisabled();
    expect(screen.getByText("Selected")).toBeInTheDocument();
    expect(screen.getByText("Automatically retrieved")).toBeInTheDocument();
  });

  it("shows an error message when generation fails", async () => {
    const user = userEvent.setup();
    mockWorkspace({ types: [entityType] });
    vi.mocked(api.streamDraft).mockRejectedValue(new Error("The AI service returned no usable draft."));
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();
    await user.type(screen.getByLabelText("Name"), "Guardian");
    await user.type(screen.getByLabelText(/What would you like to create or improve/), "Tell me about the guard");

    await user.click(screen.getByRole("button", { name: "Generate draft" }));

    expect(await screen.findByText("The AI service returned no usable draft.")).toBeInTheDocument();
    expect(screen.getByText("Generation incomplete — preview only")).toBeInTheDocument();
  });

  it("stops generation from the Stop button", async () => {
    const user = userEvent.setup();
    mockWorkspace({ types: [entityType] });
    let capturedSignal: AbortSignal | undefined;
    vi.mocked(api.streamDraft).mockImplementation((async (_token, _body, signal, onEvent) => {
      capturedSignal = signal;
      onEvent({ type: "delta", text: "Incomplete preview" });
      return new Promise<Draft>((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("Generation stopped.")), { once: true });
      });
    }) as typeof api.streamDraft);
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();
    await user.type(screen.getByLabelText("Name"), "Guardian");
    await user.type(screen.getByLabelText(/What would you like to create or improve/), "Tell me about the guard");
    await user.click(screen.getByRole("button", { name: "Generate draft" }));

    await screen.findByRole("button", { name: "Stop generation" });
    expect(screen.getByLabelText("Generated draft preview")).toHaveTextContent("Incomplete preview");
    expect(screen.queryByLabelText("Proposed summary")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save draft", exact: true })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Stop generation" }));

    expect(capturedSignal?.aborted).toBe(true);
    expect(await screen.findByText("Generation incomplete — preview only")).toBeInTheDocument();
    expect(screen.queryByLabelText("Proposed summary")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save draft", exact: true })).not.toBeInTheDocument();
    expect(screen.getByText("No drafts yet.")).toBeInTheDocument();
    expect(vi.mocked(api.assistantRequest).mock.calls.filter(([path]) => /\/(save|adopt)$/.test(path))).toHaveLength(0);
  });
});

describe("AssistantPanel adopting and discarding", () => {
  it.each([
    { mode: "predefined", label: "member of" },
    { mode: "existing", label: "protects" },
    { mode: "custom", label: "trades with" },
  ])("adds a $mode relationship label to the adoption request", async ({ mode, label }) => {
    const user = userEvent.setup();
    const stored = makeDraft({ id: "d1", prompt: "Festival lore", text: "Draft summary" });
    let adoptionBody: unknown;
    vi.mocked(api.assistantRequest).mockImplementation((async (path: string, _token: string, body?: unknown) => {
      if (path.endsWith("/workspace")) return { entities: [existingEntity], entity_types: [entityType] };
      if (path.startsWith("/assistant/drafts?world_id=")) return [stored];
      if (/\/adopt$/.test(path)) {
        adoptionBody = body;
        return { ...stored, status: "saved", adoption: { kind: "entity", entity_id: "new-entity", relationship_id: "r1" } };
      }
      throw new Error(`Unhandled path: ${path}`);
    }) as typeof api.assistantRequest);
    render(<AssistantPanel token="t" world={world} existingRelationshipLabels={["protects"]} />);
    await waitForLoad();
    await user.click(screen.getByText(/Festival lore/));
    expect(screen.getByLabelText("Name")).toBeDisabled();
    await user.click(screen.getByText("Add relationship (optional)"));
    const labelSelect = screen.getByRole("combobox", { name: "Relationship label" });
    expect(labelSelect).toBeDisabled();
    await user.selectOptions(screen.getByLabelText("Related entity"), existingEntity.id);
    if (mode === "custom") {
      await user.selectOptions(labelSelect, screen.getByRole("option", { name: "Custom relationship…" }));
      await user.type(screen.getByLabelText("Custom relationship label"), label);
    } else {
      await user.selectOptions(labelSelect, label);
    }
    await user.selectOptions(screen.getByLabelText("Direction"), "incoming");

    await user.click(screen.getByRole("button", { name: "Create Entity" }));

    await waitFor(() => expect(adoptionBody).toEqual(expect.objectContaining({
      relationship: {
        related_entity_id: existingEntity.id,
        label,
        direction: "incoming",
      },
    })));
  });

  it("does not offer relationships when improving an existing entity", async () => {
    const user = userEvent.setup();
    const related = { ...existingEntity, id: "e2", name: "Captain" };
    const stored = makeDraft({ id: "d1", entity_id: existingEntity.id, text: "Improved summary" });
    mockWorkspace({ entities: [existingEntity, related], drafts: [stored] });
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();
    await user.click(screen.getByText(/guard's backstory/));

    expect(screen.queryByText("Add relationship (optional)")).not.toBeInTheDocument();
  });

  it("removes a directly saved draft from Your drafts", async () => {
    const user = userEvent.setup();
    const stored = makeDraft({ id: "d1", prompt: "Festival lore", text: "Draft summary" });
    vi.mocked(api.assistantRequest).mockImplementation((async (path: string) => {
      if (path.endsWith("/workspace")) return { entities: [], entity_types: [entityType] };
      if (path.startsWith("/assistant/drafts?world_id=")) return [stored];
      if (/\/adopt$/.test(path)) return {
        ...stored, status: "saved", adoption: { kind: "entity", entity_id: "new-entity" },
      };
      throw new Error(`Unhandled path: ${path}`);
    }) as typeof api.assistantRequest);
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();
    await user.click(screen.getByText(/Festival lore/));
    expect(screen.getByLabelText("Name")).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Create Entity" }));

    expect(await screen.findByText("Saved to the world with a version record.")).toBeInTheDocument();
    expect(screen.getByText("No drafts yet.")).toBeInTheDocument();
    expect(screen.queryByText(/Festival lore/)).not.toBeInTheDocument();
  });

  it("adopts a draft and reports it was submitted for review", async () => {
    const user = userEvent.setup();
    const stored = makeDraft({ id: "d1", prompt: "Guard lore", name: "Guard" });
    const drafts = mockWorkspace({ entities: [existingEntity], types: [entityType], drafts: [stored] });
    const adopted = { ...stored, status: "pending" as const, adoption: { kind: "proposal", proposal_id: "p1" } };
    vi.mocked(api.assistantRequest).mockImplementation((async (path: string, _t: string, _b?: unknown) => {
      if (path.endsWith("/workspace")) return { entities: [existingEntity], entity_types: [entityType] };
      if (path.startsWith("/assistant/drafts?world_id=")) return drafts;
      if (/\/adopt$/.test(path)) return adopted;
      throw new Error(`Unhandled path: ${path}`);
    }) as typeof api.assistantRequest);
    const onSaved = vi.fn();
    render(<AssistantPanel token="t" world={{ ...world, role: "editor" }} onSaved={onSaved} />);
    await waitForLoad();
    await user.click(screen.getByText(/Guard lore/));
    expect(screen.getByLabelText("Name")).toBeDisabled();
    await user.type(screen.getByLabelText("Proposed summary"), "A summary");

    await user.click(screen.getByRole("button", { name: "Submit request" }));

    expect(await screen.findByText(/Submitted to the existing Pull Requests queue/)).toBeInTheDocument();
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it("discards a draft", async () => {
    const user = userEvent.setup();
    const stored = makeDraft({ id: "d1", prompt: "Guard lore" });
    const onDiscard = vi.fn();
    vi.mocked(api.assistantRequest).mockImplementation((async (path: string) => {
      if (path.endsWith("/workspace")) return { entities: [], entity_types: [entityType] };
      if (path.startsWith("/assistant/drafts?world_id=")) return [stored];
      if (/\/discard$/.test(path)) { onDiscard(); return undefined; }
      throw new Error(`Unhandled path: ${path}`);
    }) as typeof api.assistantRequest);
    render(<AssistantPanel token="t" world={world} />);
    await waitForLoad();
    await user.click(screen.getByText(/Guard lore/));

    await user.click(screen.getByRole("button", { name: "Discard draft" }));

    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Draft deleted.")).toBeInTheDocument();
    expect(screen.getByText("No drafts yet.")).toBeInTheDocument();
  });

  it("shows a read-only view with a Pull Requests link for a submitted draft", async () => {
    const user = userEvent.setup();
    const submitted = makeDraft({
      id: "d1",
      prompt: "Guard lore",
      status: "pending",
      text: "Final proposed text.",
      adoption: { kind: "proposal", proposal_id: "p1" },
    });
    mockWorkspace({ drafts: [submitted] });
    const onOpenRequests = vi.fn();
    render(<AssistantPanel token="t" world={world} onOpenRequests={onOpenRequests} />);
    await waitForLoad();

    await user.click(screen.getByText(/Guard lore/));

    expect(screen.getByText("Final proposed text.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "View in Pull Requests" }));
    expect(onOpenRequests).toHaveBeenCalledTimes(1);
  });
});
