import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GraphEdge, GraphNode } from "../../src/types";

type FakeElement = {
  id: string;
  data: Record<string, unknown>;
  position: { x: number; y: number };
  isNode: boolean;
  source?: string;
  target?: string;
  styles?: Record<string, unknown>;
  selected?: boolean;
};

// Stands in for cose: it moves every node, which is exactly what must not
// happen on a refresh.
const layoutRuns = vi.fn(() => {
  elements
    .filter((element) => element.isNode)
    .forEach((element, index) => {
      element.position = { x: 1000 + index * 50, y: 2000 + index * 50 };
    });
});
const fitCalls = vi.fn();
let onResize: () => void;
let elements: FakeElement[] = [];
const graphHandlers = new Map<string, (event?: any) => void>();
let graphInstance: any;
let zoomLevel = 1;
const zoomCalls = vi.fn();

function wrap(element: FakeElement | undefined) {
  return {
    id: () => element?.id ?? "",
    isNode: () => Boolean(element?.isNode),
    empty: () => !element,
    nonempty: () => Boolean(element),
    select: () => { if (element) element.selected = true; },
    style: (value: Record<string, unknown>) => { if (element) Object.assign(element.styles ??= {}, value); },
    data: (value?: unknown) => {
      if (typeof value === "string") return element?.data[value];
      if (value && element) Object.assign(element.data, value);
      return element?.data;
    },
    position: (value?: { x: number; y: number }) => {
      if (value && element) element.position = value;
      return element?.position ?? { x: 0, y: 0 };
    },
    source: () => wrap(elements.find((item) => item.id === element?.source)),
    target: () => wrap(elements.find((item) => item.id === element?.target)),
    neighborhood: () => {
      const connected = elements.filter(
        (item) => !item.isNode && (item.source === element?.id || item.target === element?.id),
      );
      const neighbourIds = new Set(
        connected.flatMap((edge) => [edge.source, edge.target]).filter((id) => id && id !== element?.id),
      );
      return collection(elements.filter((item) => item.isNode && neighbourIds.has(item.id)));
    },
  };
}

function collection(items: FakeElement[]): any {
  return {
    forEach: (callback: (element: any, index: number) => void) =>
      items.forEach((item, index) => callback(wrap(item), index)),
    map: (callback: (element: any) => unknown) => items.map((item) => callback(wrap(item))),
    filter: (predicate: (element: any) => boolean) => collection(items.filter((item) => predicate(wrap(item)))),
    remove: () => {
      const doomed = new Set(items.map((item) => item.id));
      elements = elements.filter((item) => !doomed.has(item.id));
    },
    nodes: () => collection(items.filter((item) => item.isNode)),
    nonempty: () => items.length > 0,
    empty: () => items.length === 0,
    unselect: () => { items.forEach(item => { item.selected = false; }); },
    boundingBox: () => ({ x1: 0, y1: 0, w: 0, h: 0 }),
    length: items.length,
  };
}

vi.mock("cytoscape", () => ({
  default: vi.fn(() => {
    // A fresh instance starts empty, the way a real remount does.
    elements = [];
    graphInstance = {
    on: (event: string, selector: unknown, callback?: (event?: any) => void) => {
      if (callback) { graphHandlers.set(`${event}:${selector}`, callback); graphHandlers.set(event, callback); }
      else graphHandlers.set(`${event}:background`, selector as (event?: any) => void);
    },
    resize: () => undefined,
    destroy: () => undefined,
    batch: (callback: () => void) => callback(),
    elements: () => collection(elements),
    nodes: () => collection(elements.filter((item) => item.isNode)),
    edges: () => collection(elements.filter((item) => !item.isNode)),
    getElementById: (id: string) => wrap(elements.find((item) => item.id === id)),
    add: ({ group, data }: { group: string; data: Record<string, string> }) => {
      elements.push({
        id: data.id,
        data,
        position: { x: 0, y: 0 },
        isNode: group === "nodes",
        source: data.source,
        target: data.target,
      });
    },
    layout: () => ({ run: layoutRuns }),
    fit: fitCalls,
    center: () => undefined,
    reset: () => undefined,
    zoom: (value?: number) => { if (value !== undefined) { zoomLevel = value; zoomCalls(value); } return zoomLevel; },
    extent: () => ({ x1: 0, y1: 0, x2: 0, y2: 0 }),
    }; return graphInstance;
  }),
}));

const { GraphCanvas } = await import("../../src/components/knowledge-graph/GraphCanvas");
const { saveGraphPositions, loadGraphPositions } = await import(
  "../../src/components/knowledge-graph/graphLayoutStore"
);
const cytoscape = (await import("cytoscape")).default;

const nodeA: GraphNode = { id: "n1", name: "Guard", summary: "", entity_type_id: "t1", entity_type_name: "Character" };
const nodeB: GraphNode = { id: "n2", name: "Gatehouse", summary: "", entity_type_id: "t2", entity_type_name: "Location" };
const nodeC: GraphNode = { id: "n3", name: "Smith", summary: "", entity_type_id: "t1", entity_type_name: "Character" };
const edgeAB: GraphEdge = { id: "e1", source_entity_id: "n1", target_entity_id: "n2", label: "guards", description: "" };
const edgeBC: GraphEdge = { id: "e2", source_entity_id: "n2", target_entity_id: "n3", label: "employs", description: "" };

/** A refresh hands down freshly built arrays even when the content is identical. */
function clone<T>(items: T[]): T[] {
  return items.map((item) => ({ ...item }));
}

function positionOf(id: string) {
  const element = elements.find((item) => item.id === id);
  return element ? { ...element.position } : null;
}

beforeEach(() => {
  graphHandlers.clear();
  zoomLevel = 1; zoomCalls.mockClear();
  elements = [];
  layoutRuns.mockClear();
  fitCalls.mockClear();
  vi.mocked(cytoscape).mockClear();
  window.localStorage.clear();
  global.ResizeObserver = class {
    constructor(callback: () => void) { onResize = callback; }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("GraphCanvas layout stability", () => {
  it("fades unrelated nodes and edges and marks selected and hovered entities", () => {
    const isolated = { ...nodeC, id: "n4", name: "Unrelated" };
    const { rerender } = render(<GraphCanvas nodes={[nodeA, nodeB, nodeC, isolated]} edges={[edgeAB, edgeBC]} selectedNodeId="n1"/>);
    const style = (id: string) => elements.find(item => item.id === id)!.styles!;
    expect(style("n1")["border-width"]).toBe(3);
    expect(style("n3").opacity).toBe(0.18);
    expect(style("e2").opacity).toBe(0.08);
    expect(style("e1").label).toBe("guards");
    expect(elements.find(item => item.id === "n1")!.selected).toBe(true);
    rerender(<GraphCanvas nodes={[nodeA, nodeB, nodeC, isolated]} edges={[edgeAB, edgeBC]} selectedEdgeId="e1" hoveredNodeId="n3"/>);
    expect(style("e1").width).toBe(2.8);
    expect(style("n2")["border-width"]).toBe(3);
    expect(style("n3").scale).toBe(1.05);
    expect(elements.find(item => item.id === "e1")!.selected).toBe(true);
    rerender(<GraphCanvas nodes={[nodeA, nodeB, nodeC, isolated]} edges={[edgeAB, edgeBC]} hoveredNodeId="n1"/>);
    expect(style("n4").opacity).toBe(0.55);
    expect(style("e2").opacity).toBe(0.35);
    rerender(<GraphCanvas nodes={[nodeA, nodeB, nodeC, isolated]} edges={[edgeAB, edgeBC]} selectedNodeId="n1" hoveredNodeId="n3" fadeUnrelated={false} sizeMode="uniform" alwaysShowRelationshipLabels/>);
    expect(style("n4").opacity).toBe(1);
    expect(style("n4").width).toBe(42);
    expect(style("e2").label).toBe("employs");
  });

  it("routes node, edge, background and hover events to the latest callbacks", () => {
    const select = vi.fn(), edge = vi.fn(), hover = vi.fn(), replaced = vi.fn();
    const view = render(<GraphCanvas nodes={[nodeA, nodeB]} edges={[edgeAB]} onNodeSelect={select} onEdgeSelect={edge} onHoveredNodeChange={hover}/>);
    graphHandlers.get("tap:node")!({ target: { id: () => "n1" } });
    graphHandlers.get("tap:edge")!({ target: { id: () => "e1" } });
    graphHandlers.get("mouseover:node")!({ target: { id: () => "n2" } });
    graphHandlers.get("mouseout:node")!();
    expect(select).toHaveBeenCalledWith("n1"); expect(edge).toHaveBeenCalledWith("e1");
    expect(hover.mock.calls).toEqual([["n2"], [null]]);
    graphHandlers.get("tap:background")!({ target: graphInstance });
    expect(select).toHaveBeenLastCalledWith(null); expect(edge).toHaveBeenLastCalledWith(null);
    view.rerender(<GraphCanvas nodes={[nodeA, nodeB]} edges={[edgeAB]} onNodeSelect={replaced}/>);
    graphHandlers.get("tap:node")!({ target: { id: () => "n2" } });
    expect(replaced).toHaveBeenCalledWith("n2");
    graphHandlers.get("tap:edge")!({ target: { id: () => "e1" } });
    graphHandlers.get("tap:background")!({ target: {} });
  });

  it("supports zoom controls and caps excessive fit zoom", () => {
    const handle = { current: null as any };
    render(<GraphCanvas ref={handle} nodes={[nodeA]} edges={[]} adaptToViewport={false}/>);
    handle.current.zoomIn(); expect(zoomLevel).toBeCloseTo(1.15);
    handle.current.zoomOut(); expect(zoomLevel).toBeCloseTo(1);
    zoomLevel = 2;
    handle.current.fit(); expect(zoomLevel).toBe(1.25);
    expect(fitCalls).toHaveBeenCalled();
  });

  it("sizes nodes by connection count and renders parallel relationships", () => {
    const neighbours = Array.from({ length: 6 }, (_, i) => ({ ...nodeB, id: `other-${i}` }));
    const edges = neighbours.map((node, i) => ({ ...edgeAB, id: `r-${i}`, target_entity_id: node.id }));
    const view = render(<GraphCanvas nodes={[nodeA, ...neighbours]} edges={edges}/>);
    expect(elements.find(item => item.id === "n1")!.styles!.width).toBe(68);
    view.rerender(<GraphCanvas nodes={[nodeA, ...neighbours]} edges={edges.slice(0, 3)}/>);
    expect(elements.find(item => item.id === "n1")!.styles!.width).toBe(48);
    view.rerender(<GraphCanvas nodes={[nodeA, nodeB]} edges={[edgeAB, { ...edgeAB, id: "parallel", label: "visits" }]}/>);
    expect(elements.find(item => item.id === "e1")!.styles!["curve-style"]).toBe("unbundled-bezier");
  });

  it("places disconnected newcomers without moving settled nodes", () => {
    const view = render(<GraphCanvas nodes={[nodeA]} edges={[]}/>);
    const position = positionOf("n1");
    view.rerender(<GraphCanvas nodes={[nodeA, nodeB, nodeC]} edges={[edgeBC]}/>);
    expect(positionOf("n1")).toEqual(position);
    expect(positionOf("n2")).not.toEqual(positionOf("n3"));
    expect(positionOf("n2")).not.toEqual({ x: 0, y: 0 });
  });
  it("adapts on an aspect-ratio change, preserves dragged positions, and resumes auto layout on request", () => {
    vi.useFakeTimers();
    let bounds = { width: 400, height: 800 };
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => bounds as DOMRect);
    const handle = { current: null as { reset: () => void } | null };
    render(<GraphCanvas ref={handle as never} layoutKey="adaptive-resize" nodes={[nodeA, nodeB, nodeC]} edges={[edgeAB, edgeBC]} />);
    const before = positionOf("n1");
    bounds = { width: 1400, height: 450 };
    onResize();
    vi.advanceTimersByTime(200);
    expect(positionOf("n1")).not.toEqual(before);
    expect(layoutRuns).toHaveBeenCalledTimes(1);
    const placed = elements.find(item => item.id === "n1")!;
    placed.position = { x: 512, y: 256 };
    graphHandlers.get("dragfree")!();
    bounds = { width: 400, height: 800 };
    onResize();
    vi.advanceTimersByTime(200);
    expect(positionOf("n1")).toEqual({ x: 512, y: 256 });
    handle.current?.reset();
    expect(positionOf("n1")).not.toEqual({ x: 512, y: 256 });
    expect(JSON.parse(localStorage.getItem("worldforge.graph-layout.adaptive-resize.metadata")!).mode).toBe("auto");
  });

  it("fits resized viewports without moving saved nodes or rerunning layout", () => {
    render(<GraphCanvas nodes={[nodeA, nodeB]} edges={[edgeAB]} />);
    const placed = elements.find(item => item.id === "n1")!;
    placed.position = { x: 512, y: 256 };
    fitCalls.mockClear();
    layoutRuns.mockClear();
    onResize();
    expect(fitCalls).toHaveBeenCalledTimes(1);
    expect(layoutRuns).not.toHaveBeenCalled();
    expect(positionOf("n1")).toEqual({ x: 512, y: 256 });
  });

  it("lays out once on first data and keeps the same cytoscape instance across refreshes", () => {
    const { rerender } = render(<GraphCanvas nodes={[nodeA, nodeB]} edges={[edgeAB]} />);

    expect(cytoscape).toHaveBeenCalledTimes(1);
    expect(layoutRuns).toHaveBeenCalledTimes(1);

    rerender(<GraphCanvas nodes={clone([nodeA, nodeB])} edges={clone([edgeAB])} />);
    rerender(<GraphCanvas nodes={clone([nodeA, nodeB])} edges={clone([edgeAB])} />);

    expect(cytoscape).toHaveBeenCalledTimes(1);
    expect(layoutRuns).toHaveBeenCalledTimes(1);
  });

  it("preserves node positions when a refresh delivers unchanged data", () => {
    const { rerender } = render(<GraphCanvas nodes={[nodeA, nodeB]} edges={[edgeAB]} />);

    const placed = elements.find((item) => item.id === "n1");
    if (placed) placed.position = { x: 512, y: 256 };

    rerender(<GraphCanvas nodes={clone([nodeA, nodeB])} edges={clone([edgeAB])} />);

    expect(positionOf("n1")).toEqual({ x: 512, y: 256 });
  });

  it("adds a new node without re-running the layout for the existing ones", () => {
    const { rerender } = render(<GraphCanvas nodes={[nodeA, nodeB]} edges={[edgeAB]} />);

    const placed = elements.find((item) => item.id === "n2");
    if (placed) placed.position = { x: 300, y: 100 };
    layoutRuns.mockClear();

    rerender(<GraphCanvas nodes={[nodeA, nodeB, nodeC]} edges={[edgeAB, edgeBC]} />);

    expect(layoutRuns).not.toHaveBeenCalled();
    expect(positionOf("n2")).toEqual({ x: 300, y: 100 });
    // The newcomer is anchored to its only settled neighbour rather than the origin.
    expect(positionOf("n3")).not.toEqual({ x: 0, y: 0 });
  });

  it("drops a removed node without disturbing the survivors", () => {
    const { rerender } = render(<GraphCanvas nodes={[nodeA, nodeB, nodeC]} edges={[edgeAB, edgeBC]} />);

    const placed = elements.find((item) => item.id === "n1");
    if (placed) placed.position = { x: 42, y: 84 };
    layoutRuns.mockClear();

    rerender(<GraphCanvas nodes={[nodeA, nodeB]} edges={[edgeAB]} />);

    expect(layoutRuns).not.toHaveBeenCalled();
    expect(positionOf("n3")).toBeNull();
    expect(positionOf("n1")).toEqual({ x: 42, y: 84 });
  });

  it("runs a full layout when every node is replaced, such as switching world", () => {
    const { rerender } = render(<GraphCanvas nodes={[nodeA, nodeB]} edges={[edgeAB]} />);
    layoutRuns.mockClear();

    const otherWorldNode: GraphNode = { id: "n9", name: "Harbour", summary: "", entity_type_id: "t2", entity_type_name: "Location" };
    rerender(<GraphCanvas nodes={[otherWorldNode]} edges={[]} />);

    expect(layoutRuns).toHaveBeenCalledTimes(1);
  });

  it("restores a saved layout instead of laying the graph out again", () => {
    // A layout saved by an earlier visit to this world.
    saveGraphPositions("world-restore", { n1: { x: 120, y: 240 }, n2: { x: 360, y: 80 } });

    render(<GraphCanvas layoutKey="world-restore" nodes={[nodeA, nodeB]} edges={[edgeAB]} />);

    expect(layoutRuns).not.toHaveBeenCalled();
    expect(positionOf("n1")).toEqual({ x: 120, y: 240 });
    expect(positionOf("n2")).toEqual({ x: 360, y: 80 });
  });

  it("reopens the same layout after the canvas is unmounted and mounted again", () => {
    const { unmount } = render(<GraphCanvas layoutKey="world-roundtrip" nodes={[nodeA, nodeB]} edges={[edgeAB]} />);

    // Stands in for the user dragging nodes, which persists through the same store.
    saveGraphPositions("world-roundtrip", { n1: { x: 15, y: 25 }, n2: { x: 35, y: 45 } });
    unmount();
    layoutRuns.mockClear();

    // Reopening the full graph, or coming back to this world, builds a new canvas.
    render(<GraphCanvas layoutKey="world-roundtrip" nodes={[nodeA, nodeB]} edges={[edgeAB]} />);

    expect(layoutRuns).not.toHaveBeenCalled();
    expect(positionOf("n1")).toEqual({ x: 15, y: 25 });
    expect(positionOf("n2")).toEqual({ x: 35, y: 45 });
  });

  it("keeps each world's layout under its own key", () => {
    saveGraphPositions("world-one", { n1: { x: 11, y: 22 }, n2: { x: 33, y: 44 } });
    const { unmount } = render(<GraphCanvas layoutKey="world-one" nodes={[nodeA, nodeB]} edges={[edgeAB]} />);
    unmount();
    layoutRuns.mockClear();

    render(<GraphCanvas layoutKey="world-two" nodes={[nodeA, nodeB]} edges={[edgeAB]} />);

    // A different world has no saved layout, so it earns a fresh one.
    expect(layoutRuns).toHaveBeenCalledTimes(1);
    expect(loadGraphPositions("world-one")).toEqual({ n1: { x: 11, y: 22 }, n2: { x: 33, y: 44 } });
  });

  it("keeps positions for nodes outside a scoped view", () => {
    saveGraphPositions("world-scoped", {
      n1: { x: 1, y: 2 },
      n2: { x: 3, y: 4 },
      "off-screen": { x: 999, y: 888 },
    });

    // An entity-scoped graph only ever sees part of the world.
    render(<GraphCanvas layoutKey="world-scoped" nodes={[nodeA, nodeB]} edges={[edgeAB]} />);

    expect(loadGraphPositions("world-scoped")["off-screen"]).toEqual({ x: 999, y: 888 });
  });

  it("re-tidies and forgets the saved layout when reset is requested", () => {
    saveGraphPositions("world-reset", { n1: { x: 70, y: 90 }, n2: { x: 10, y: 10 } });
    const handle = { current: null as { reset: () => void } | null };
    render(<GraphCanvas ref={handle as never} layoutKey="world-reset" nodes={[nodeA, nodeB]} edges={[edgeAB]} />);
    expect(layoutRuns).not.toHaveBeenCalled();

    handle.current?.reset();

    expect(layoutRuns).toHaveBeenCalledTimes(1);
    expect(loadGraphPositions("world-reset")).not.toEqual({ n1: { x: 70, y: 90 }, n2: { x: 10, y: 10 } });
  });

  it("refreshes a renamed entity in place without moving it", () => {
    const { rerender } = render(<GraphCanvas nodes={[nodeA, nodeB]} edges={[edgeAB]} />);

    const placed = elements.find((item) => item.id === "n1");
    if (placed) placed.position = { x: 10, y: 20 };
    layoutRuns.mockClear();

    rerender(<GraphCanvas nodes={[{ ...nodeA, name: "Night Guard" }, nodeB]} edges={[edgeAB]} />);

    expect(layoutRuns).not.toHaveBeenCalled();
    expect(positionOf("n1")).toEqual({ x: 10, y: 20 });
    expect(elements.find((item) => item.id === "n1")?.data.label).toBe("Night Guard");
  });
});
