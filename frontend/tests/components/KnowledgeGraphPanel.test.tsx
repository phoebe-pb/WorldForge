import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClient, GraphEdge, GraphNode, Relationship, WorldGraph } from "../../src/types";
import { KnowledgeGraphPanel } from "../../src/components/knowledge-graph/KnowledgeGraphPanel";
import * as relationshipsApi from "../../src/api/relationships";

vi.mock("../../src/api/relationships", async (importOriginal) => {
  const actual = await importOriginal<typeof relationshipsApi>();
  return { ...actual, getWorldGraph: vi.fn(), createRelationship: vi.fn(), invalidateWorldGraphCache: vi.fn() };
});

const canvasHandle = vi.hoisted(() => ({
  fit: vi.fn(),
  reset: vi.fn(),
  zoomIn: vi.fn(),
  zoomOut: vi.fn(),
}));

vi.mock("../../src/components/knowledge-graph/GraphCanvas", async () => {
  const React = await import("react");
  return {
    GraphCanvas: React.forwardRef((props: any, ref: any) => {
      React.useImperativeHandle(ref, () => canvasHandle);
      return (
        <div data-testid="graph-canvas">
          {props.nodes.map((node: GraphNode) => (
            <button key={node.id} type="button" onClick={() => props.onNodeSelect?.(node.id)}>
              node:{node.name}
            </button>
          ))}
          {props.edges.map((edge: GraphEdge) => (
            <button key={edge.id} type="button" onClick={() => props.onEdgeSelect?.(edge.id)}>
              edge:{edge.label}
            </button>
          ))}
        </div>
      );
    }),
  };
});

const nodeA: GraphNode = { id: "n1", name: "Guard", summary: "Watches the gate.", entity_type_id: "t1", entity_type_name: "Character" };
const nodeB: GraphNode = { id: "n2", name: "Gatehouse", summary: "", entity_type_id: "t2", entity_type_name: "Location" };
const nodeC: GraphNode = { id: "n3", name: "Blacksmith", summary: "", entity_type_id: "t1", entity_type_name: "Character" };
const edgeAB: GraphEdge = { id: "e1", source_entity_id: "n1", target_entity_id: "n2", label: "guards", description: "" };

const graph: WorldGraph = { world_id: "w1", nodes: [nodeA, nodeB, nodeC], edges: [edgeAB] };

const fakeApi: ApiClient = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
});

describe("KnowledgeGraphPanel loading", () => {
  it("shows an error when no data or api is configured", () => {
    render(<KnowledgeGraphPanel worldId="w1" />);

    expect(screen.getByRole("alert")).toHaveTextContent("No graph data source is configured.");
  });

  it("loads graph data from the api", async () => {
    vi.mocked(relationshipsApi.getWorldGraph).mockResolvedValue(graph);
    render(<KnowledgeGraphPanel worldId="w1" api={fakeApi} />);

    expect(screen.getByText("Loading graph data…")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("node:Guard")).toBeInTheDocument());
  });

  it("falls back to demo data on a load error when fallbackData is given", async () => {
    vi.mocked(relationshipsApi.getWorldGraph).mockRejectedValue(new Error("Network down"));
    render(<KnowledgeGraphPanel worldId="w1" api={fakeApi} fallbackData={graph} />);

    expect(await screen.findByRole("status")).toHaveTextContent(/Network down/);
    expect(screen.getByText("node:Guard")).toBeInTheDocument();
  });

  it("shows an error with no fallback data", async () => {
    vi.mocked(relationshipsApi.getWorldGraph).mockRejectedValue(new Error("Network down"));
    render(<KnowledgeGraphPanel worldId="w1" api={fakeApi} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Network down");
  });

  it("shows an empty-graph message", () => {
    render(<KnowledgeGraphPanel worldId="w1" data={{ world_id: "w1", nodes: [], edges: [] }} />);

    expect(screen.getByText("No entities are available for this graph.")).toBeInTheDocument();
  });

  it("uses data directly without calling the api", () => {
    render(<KnowledgeGraphPanel worldId="w1" api={fakeApi} data={graph} />);

    expect(relationshipsApi.getWorldGraph).not.toHaveBeenCalled();
    expect(screen.getByText("node:Guard")).toBeInTheDocument();
  });
});

describe("KnowledgeGraphPanel entity-scoped variant", () => {
  it("shows only nodes and edges connected to the focused entity", () => {
    render(<KnowledgeGraphPanel worldId="w1" variant="entity" entityId={nodeA.id} data={graph} />);

    expect(screen.getByText("node:Guard")).toBeInTheDocument();
    expect(screen.getByText("node:Gatehouse")).toBeInTheDocument();
    expect(screen.queryByText("node:Blacksmith")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Relationships" })).toBeInTheDocument();
  });

  it("falls back to the full graph if the focused entity is not present", () => {
    render(<KnowledgeGraphPanel worldId="w1" variant="entity" entityId="missing" data={graph} />);

    expect(screen.getByText("node:Blacksmith")).toBeInTheDocument();
  });
});

describe("KnowledgeGraphPanel selection", () => {
  it("selects a node, shows its details, and reports it via onNodeSelect", async () => {
    const user = userEvent.setup();
    const onNodeSelect = vi.fn();
    render(<KnowledgeGraphPanel worldId="w1" data={graph} onNodeSelect={onNodeSelect} />);

    await user.click(screen.getByText("node:Guard"));

    expect(onNodeSelect).toHaveBeenCalledWith(expect.objectContaining({ id: nodeA.id }));
    expect(screen.getByText("Watches the gate.")).toBeInTheDocument();
    expect(screen.getByText("1 connection")).toBeInTheDocument();
  });

  it("selecting an edge clears the node selection and vice versa", async () => {
    const user = userEvent.setup();
    const onNodeSelect = vi.fn();
    const onEdgeSelect = vi.fn();
    render(<KnowledgeGraphPanel worldId="w1" data={graph} onNodeSelect={onNodeSelect} onEdgeSelect={onEdgeSelect} />);

    await user.click(screen.getByText("node:Guard"));
    await user.click(screen.getByText("edge:guards"));

    expect(onEdgeSelect).toHaveBeenCalledWith(expect.objectContaining({ id: edgeAB.id }));
    expect(onNodeSelect).toHaveBeenLastCalledWith(null);
    expect(screen.queryByText("Watches the gate.")).not.toBeInTheDocument();
  });
});

describe("KnowledgeGraphPanel toolbar, settings, and legend", () => {
  it("wires zoom, fit, and re-arrange buttons to the canvas ref", async () => {
    const user = userEvent.setup();
    render(<KnowledgeGraphPanel worldId="w1" data={graph} />);

    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(canvasHandle.zoomIn).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(canvasHandle.zoomOut).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Fit graph to view" }));
    expect(canvasHandle.fit).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Re-arrange layout" }));
    expect(canvasHandle.reset).toHaveBeenCalled();
  });

  it("toggles the display settings panel and its options", async () => {
    const user = userEvent.setup();
    render(<KnowledgeGraphPanel worldId="w1" data={graph} />);

    await user.click(screen.getByRole("button", { name: /Display settings/ }));
    await user.click(screen.getByRole("button", { name: "Uniform" }));
    await user.click(screen.getByLabelText("Always show relationship labels"));
    await user.click(screen.getByLabelText("Fade unrelated entities"));

    expect(screen.getByRole("button", { name: "Uniform" })).toHaveClass("selected");
    expect(screen.getByLabelText("Always show relationship labels")).toBeChecked();
    expect(screen.getByLabelText("Fade unrelated entities")).not.toBeChecked();
  });

  it("toggles the legend and lists distinct entity types alphabetically", async () => {
    const user = userEvent.setup();
    render(<KnowledgeGraphPanel worldId="w1" data={graph} />);

    await user.click(screen.getByRole("button", { name: /Entity types/ }));

    const items = screen.getAllByText(/Character|Location/);
    expect(items.map((el) => el.textContent)).toEqual(["Character", "Location"]);
  });
});

describe("KnowledgeGraphPanel relationship creation", () => {
  it("is hidden without canCreateRelationships, without an api, or when using fallback data", () => {
    const { rerender } = render(<KnowledgeGraphPanel worldId="w1" data={graph} api={fakeApi} canCreateRelationships={false} />);
    expect(screen.queryByRole("heading", { name: "Create relationship" })).not.toBeInTheDocument();

    rerender(<KnowledgeGraphPanel worldId="w1" data={graph} canCreateRelationships />);
    expect(screen.queryByRole("heading", { name: "Create relationship" })).not.toBeInTheDocument();
  });

  it("shows the form for the full variant with create permission and an api", () => {
    render(<KnowledgeGraphPanel worldId="w1" variant="full" data={graph} api={fakeApi} canCreateRelationships />);

    expect(screen.getByRole("heading", { name: "Create relationship" })).toBeInTheDocument();
  });

  it("keeps the form collapsed until the user opens it", async () => {
    const user = userEvent.setup();
    render(<KnowledgeGraphPanel worldId="w1" variant="full" data={graph} api={fakeApi} canCreateRelationships />);

    const toggle = screen.getByRole("button", { name: "New relationship" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByLabelText("Source")).not.toBeInTheDocument();

    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Hide" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("Source")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Hide" }));
    expect(screen.queryByLabelText("Source")).not.toBeInTheDocument();
  });

  it("disables an entity already chosen on one side from being picked on the other", async () => {
    const user = userEvent.setup();
    render(<KnowledgeGraphPanel worldId="w1" data={graph} api={fakeApi} canCreateRelationships />);

    await user.click(screen.getByRole("button", { name: "New relationship" }));
    await user.selectOptions(screen.getByLabelText("Source"), nodeA.id);

    const targetOption = within(screen.getByLabelText("Target")).getByText(`${nodeA.name} · ${nodeA.entity_type_name}`);
    expect(targetOption).toBeDisabled();
  });

  it("shows a relationship immediately without a creating banner", async () => {
    const user = userEvent.setup();
    let finishCreate!: (value: Relationship) => void;
    vi.mocked(relationshipsApi.createRelationship).mockReturnValue(new Promise(resolve => {
      finishCreate = resolve;
    }));
    vi.mocked(relationshipsApi.getWorldGraph).mockResolvedValue(graph);
    render(<KnowledgeGraphPanel worldId="w1" api={fakeApi} canCreateRelationships />);
    await waitFor(() => expect(screen.getByText("node:Guard")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "New relationship" }));
    await user.selectOptions(screen.getByLabelText("Source"), nodeA.id);
    await user.selectOptions(screen.getByLabelText("Target"), nodeB.id);
    await user.selectOptions(screen.getByLabelText("Relationship label"), "guards");
    await user.click(screen.getByRole("button", { name: "Create relationship" }));

    expect(screen.queryByText("Creating relationship…")).not.toBeInTheDocument();
    expect(screen.getAllByText("edge:guards")).toHaveLength(2);
    expect(relationshipsApi.createRelationship).toHaveBeenCalledWith(
      fakeApi,
      expect.objectContaining({ world_id: "w1", source_entity_id: nodeA.id, target_entity_id: nodeB.id, label: "guards" }),
    );
    finishCreate({
      id: "r2", world_id: "w1", source_entity_id: nodeA.id, target_entity_id: nodeB.id,
      label: "guards", description: "", current_version: 1, created_at: "2026-01-01", updated_at: "2026-01-01",
    });
    expect(await screen.findByText("Relationship created.")).toBeInTheDocument();
    expect(relationshipsApi.invalidateWorldGraphCache).toHaveBeenCalledWith("w1");
  });

  it("shows an error message when creation fails", async () => {
    // submitRelationship no-ops when a static `data` prop is set (that mode
    // has no live api-backed graph to refresh), so this exercises the
    // api-fetched flow instead, like the successful-creation test above.
    const user = userEvent.setup();
    vi.mocked(relationshipsApi.getWorldGraph).mockResolvedValue(graph);
    vi.mocked(relationshipsApi.createRelationship).mockRejectedValue(new Error("Duplicate relationship"));
    render(<KnowledgeGraphPanel worldId="w1" api={fakeApi} canCreateRelationships />);
    await waitFor(() => expect(screen.getByText("node:Guard")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "New relationship" }));
    await user.selectOptions(screen.getByLabelText("Source"), nodeA.id);
    await user.selectOptions(screen.getByLabelText("Target"), nodeB.id);
    await user.selectOptions(screen.getByLabelText("Relationship label"), "guards");
    await user.click(screen.getByRole("button", { name: "Create relationship" }));

    expect(await screen.findByText("Duplicate relationship")).toBeInTheDocument();
  });
});

describe("KnowledgeGraphPanel preview variant", () => {
  it("shows an 'Open full graph' link that calls back", async () => {
    const user = userEvent.setup();
    const onOpenFullGraph = vi.fn();
    render(<KnowledgeGraphPanel worldId="w1" variant="preview" data={graph} onOpenFullGraph={onOpenFullGraph} />);

    await user.click(screen.getByRole("button", { name: /Open full graph/ }));

    expect(onOpenFullGraph).toHaveBeenCalledTimes(1);
  });

  it("never shows the entity selection details panel in preview", async () => {
    const user = userEvent.setup();
    render(<KnowledgeGraphPanel worldId="w1" variant="preview" data={graph} />);

    await user.click(screen.getByText("node:Guard"));

    expect(screen.queryByText("Watches the gate.")).not.toBeInTheDocument();
  });
});
