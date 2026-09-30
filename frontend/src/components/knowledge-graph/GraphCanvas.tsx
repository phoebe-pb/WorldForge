import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import cytoscape, { Core } from "cytoscape";

import { GraphEdge, GraphNode } from "../../types";
import { getEntityTypeColor } from "./entityTypeColors";
import { clearGraphPositions, GraphPositions, loadGraphPositions, loadGraphLayoutMetadata, saveGraphPositions } from "./graphLayoutStore";
import { adaptPositions } from "./adaptiveLayout";
import { getEdgeVisualCurve } from "./relationshipVisuals";

const FIT_PADDING = 34;
const DEFAULT_FIT_ZOOM = 1.25;
const NEW_NODE_SPREAD = 90;
// Golden angle keeps successive new nodes from stacking without using randomness,
// which would reintroduce the jitter this placement exists to avoid.
const GOLDEN_ANGLE_RADIANS = 2.399963;

const LAYOUT_OPTIONS = {
  name: "cose",
  animate: false,
  fit: true,
  padding: FIT_PADDING,
  componentSpacing: 100,
  edgeElasticity: () => 80,
  gravity: 0.35,
  idealEdgeLength: () => 145,
  nodeDimensionsIncludeLabels: true,
  nodeOverlap: 28,
  nodeRepulsion: () => 20000,
  numIter: 1500,
  spacingFactor: 1.2,
} as const;

function fitGraph(graph: Core) {
  graph.fit(undefined, FIT_PADDING);
  if (graph.zoom() > DEFAULT_FIT_ZOOM) {
    graph.zoom(DEFAULT_FIT_ZOOM);
    graph.center();
  }
}

function runFullLayout(graph: Core) {
  graph.layout({ ...LAYOUT_OPTIONS }).run();
  fitGraph(graph);
}

function readPositions(graph: Core): GraphPositions {
  const positions: GraphPositions = {};
  graph.nodes().forEach((node) => {
    const { x, y } = node.position();
    positions[node.id()] = { x, y };
  });
  return positions;
}

export type GraphSizeMode = "connections" | "uniform";

export type GraphCanvasHandle = {
  fit: () => void;
  reset: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
};

export type GraphCanvasProps = {
  adaptToViewport?: boolean;
  alwaysShowRelationshipLabels?: boolean;
  ariaLabel?: string;
  edges: GraphEdge[];
  fadeUnrelated?: boolean;
  hoveredNodeId?: string | null;
  /** Scopes saved node positions, so every view of one world reopens the same layout. */
  layoutKey?: string;
  nodes: GraphNode[];
  onEdgeSelect?: (edgeId: string | null) => void;
  onHoveredNodeChange?: (nodeId: string | null) => void;
  onNodeSelect?: (nodeId: string | null) => void;
  selectedEdgeId?: string | null;
  selectedNodeId?: string | null;
  sizeMode?: GraphSizeMode;
};

function getNodeDegree(nodeId: string, edges: GraphEdge[]) {
  return edges.filter(
    (edge) => edge.source_entity_id === nodeId || edge.target_entity_id === nodeId,
  ).length;
}

function getNodeSize(nodeId: string, edges: GraphEdge[], sizeMode: GraphSizeMode) {
  if (sizeMode === "uniform") return 42;

  const degree = getNodeDegree(nodeId, edges);
  if (degree <= 2) return 34;
  if (degree <= 5) return 48;
  return 68;
}

function buildNodeData(node: GraphNode, edges: GraphEdge[]) {
  return {
    id: node.id,
    label: node.name,
    degree: getNodeDegree(node.id, edges),
    type: node.entity_type_name,
    colour: getEntityTypeColor(node.entity_type_name, node.color),
  };
}

function buildEdgeData(edge: GraphEdge) {
  return {
    id: edge.id,
    source: edge.source_entity_id,
    target: edge.target_entity_id,
    label: edge.label,
  };
}

/**
 * Anchors each added node to its already-placed neighbours so the rest of the
 * graph keeps the positions the user has been looking at. A full re-layout
 * would move every node, which is what makes a periodic refresh feel like the
 * graph is jumping around.
 */
function placeAddedNodes(graph: Core, addedNodeIds: string[]) {
  const addedIdSet = new Set(addedNodeIds);
  const settledNodes = graph.nodes().filter((node) => !addedIdSet.has(node.id()));
  const fallbackCentre = settledNodes.nonempty()
    ? { x: settledNodes.boundingBox().x1 + settledNodes.boundingBox().w / 2, y: settledNodes.boundingBox().y1 + settledNodes.boundingBox().h / 2 }
    : { x: 0, y: 0 };

  addedNodeIds.forEach((nodeId, index) => {
    const node = graph.getElementById(nodeId);
    if (node.empty()) return;
    const anchorPositions: cytoscape.Position[] = [];
    node.neighborhood().nodes().forEach((neighbour) => {
      if (!addedIdSet.has(neighbour.id())) anchorPositions.push(neighbour.position());
    });
    const anchor = anchorPositions.length
      ? {
          x: anchorPositions.reduce((total, position) => total + position.x, 0) / anchorPositions.length,
          y: anchorPositions.reduce((total, position) => total + position.y, 0) / anchorPositions.length,
        }
      : fallbackCentre;
    const angle = index * GOLDEN_ANGLE_RADIANS;
    node.position({
      x: anchor.x + Math.cos(angle) * NEW_NODE_SPREAD,
      y: anchor.y + Math.sin(angle) * NEW_NODE_SPREAD,
    });
  });
}

function applyGraphVisualState(
  graph: Core,
  {
    edges,
    nodes,
    sizeMode,
    selectedEdgeId,
    selectedNodeId,
    hoveredNodeId,
    fadeUnrelated,
    alwaysShowRelationshipLabels,
  }: {
    edges: GraphEdge[];
    nodes: GraphNode[];
    sizeMode: GraphSizeMode;
    selectedEdgeId: string | null;
    selectedNodeId: string | null;
    hoveredNodeId: string | null;
    fadeUnrelated: boolean;
    alwaysShowRelationshipLabels: boolean;
  },
) {
  const selectedEdge = selectedEdgeId
    ? edges.find((edge) => edge.id === selectedEdgeId) ?? null
    : null;
  const selectedEdgeEndpoints = selectedEdge
    ? new Set([selectedEdge.source_entity_id, selectedEdge.target_entity_id])
    : new Set<string>();
  const selectedNeighbors = selectedNodeId
    ? new Set(
        edges
          .filter(
            (edge) => edge.source_entity_id === selectedNodeId || edge.target_entity_id === selectedNodeId,
          )
          .flatMap((edge) => [edge.source_entity_id, edge.target_entity_id]),
      )
    : new Set<string>();

  const hoveredNeighbors = hoveredNodeId
    ? new Set(
        edges
          .filter(
            (edge) => edge.source_entity_id === hoveredNodeId || edge.target_entity_id === hoveredNodeId,
          )
          .flatMap((edge) => [edge.source_entity_id, edge.target_entity_id]),
      )
    : new Set<string>();

  graph.nodes().forEach((node) => {
    const nodeId = node.id();
    const isSelected = selectedNodeId === nodeId;
    const isSelectedEdgeEndpoint = selectedEdgeEndpoints.has(nodeId);
    const isConnectedToSelection = selectedNodeId !== null && selectedNeighbors.has(nodeId);
    const isConnectedToHover = hoveredNodeId !== null && hoveredNeighbors.has(nodeId);
    const nodeSize = getNodeSize(nodeId, edges, sizeMode);

    let opacity = 1;
    if (selectedNodeId && !isSelected && !isConnectedToSelection && fadeUnrelated) {
      opacity = 0.18;
    }
    if (selectedEdgeId && !isSelectedEdgeEndpoint && fadeUnrelated) {
      opacity = 0.18;
    }
    if (hoveredNodeId && hoveredNodeId !== nodeId && !isConnectedToHover && !isSelected && !isSelectedEdgeEndpoint && fadeUnrelated) {
      opacity = Math.min(opacity, 0.55);
    }

    // Entity names are always visible; fading only dims the label so it stays legible.
    const isFaded = opacity < 1;

    node.style({
      width: nodeSize,
      height: nodeSize,
      opacity,
      "border-width": isSelected || isSelectedEdgeEndpoint ? 3 : 2,
      "border-color": isSelected || isSelectedEdgeEndpoint ? "#1f2d2a" : "rgba(255,255,255,0.9)",
      "text-opacity": isFaded ? 0.5 : 1,
      "font-size": 12,
      "font-weight": isSelected || isSelectedEdgeEndpoint ? 700 : 600,
      "text-max-width": "110px",
      "text-margin-y": 8,
      "text-background-color": "#ffffff",
      "text-background-opacity": isFaded ? 0.4 : 0.85,
      "text-background-padding": "2px",
      "text-background-shape": "roundrectangle",
      label: node.data("label"),
    });
  });

  graph.edges().forEach((edge) => {
    const edgeSource = edge.source().id();
    const edgeTarget = edge.target().id();
    const isSelectedEdge = selectedEdgeId === edge.id();
    const isConnectedToSelection =
      selectedNodeId !== null &&
      (edgeSource === selectedNodeId || edgeTarget === selectedNodeId);
    const isConnectedToHover =
      hoveredNodeId !== null && (edgeSource === hoveredNodeId || edgeTarget === hoveredNodeId);
    const showLabel =
      alwaysShowRelationshipLabels || isSelectedEdge || isConnectedToSelection || isConnectedToHover;
    const curve = getEdgeVisualCurve(
      {
        id: edge.id(),
        source_entity_id: edgeSource,
        target_entity_id: edgeTarget,
        label: edge.data("label") ?? "",
        description: edge.data("description") ?? "",
      },
      edges,
    );

    let opacity = 0.8;
    if (selectedNodeId && !isConnectedToSelection && fadeUnrelated) {
      opacity = 0.08;
    }
    if (selectedEdgeId && !isSelectedEdge && fadeUnrelated) {
      opacity = 0.08;
    }
    if (hoveredNodeId && !isSelectedEdge && !isConnectedToHover && !isConnectedToSelection && fadeUnrelated) {
      opacity = Math.min(opacity, 0.35);
    }

    edge.style({
      opacity,
      width: isSelectedEdge ? 2.8 : isConnectedToSelection || isConnectedToHover ? 1.6 : 1.2,
      "line-color": isSelectedEdge ? "#17654f" : isConnectedToSelection || isConnectedToHover ? "#7a8a91" : "#c9d0d4",
      "target-arrow-color": isSelectedEdge ? "#17654f" : isConnectedToSelection || isConnectedToHover ? "#7a8a91" : "#c9d0d4",
      "font-size": showLabel ? 8 : 0,
      "text-opacity": showLabel ? 1 : 0,
      color: "#3c4a42",
      "text-background-color": "#ffffff",
      "text-background-opacity": showLabel ? 0.92 : 0,
      "text-background-padding": "3px",
      "text-background-shape": "roundrectangle",
      "text-border-color": "#d9e0dd",
      "text-border-width": showLabel ? 1 : 0,
      "text-border-opacity": showLabel ? 1 : 0,
      "text-margin-y": curve.labelOffset,
      label: showLabel ? edge.data("label") : "",
      "curve-style": curve.isParallel ? "unbundled-bezier" : "straight",
      "control-point-distances": curve.isParallel ? [curve.controlPointDistance] : [0],
      "control-point-weights": [0.5],
      "target-arrow-shape": "triangle",
      "arrow-scale": 0.55,
      "text-rotation": "autorotate",
    });
  });

  if (selectedNodeId) {
    const selectedElement = graph.getElementById(selectedNodeId);
    if (selectedElement.nonempty()) {
      selectedElement.style({
        "border-width": 3,
        "border-color": "#1a2523",
        scale: 1.08,
      });
    }
  }

  if (hoveredNodeId) {
    const hoveredElement = graph.getElementById(hoveredNodeId);
    if (hoveredElement.nonempty()) {
      hoveredElement.style({
        scale: 1.05,
      });
    }
  }

  const nodeIdsInView = new Set(nodes.map((node) => node.id));
  graph.nodes().forEach((node) => {
    if (!nodeIdsInView.has(node.id())) {
      node.style({ display: "none" });
    }
  });
}

export const GraphCanvas = forwardRef<GraphCanvasHandle, GraphCanvasProps>(function GraphCanvas(
  {
    adaptToViewport = true,
    alwaysShowRelationshipLabels = false,
    ariaLabel = "Interactive knowledge graph",
    edges,
    fadeUnrelated = true,
    hoveredNodeId = null,
    layoutKey,
    nodes,
    onEdgeSelect,
    onHoveredNodeChange,
    onNodeSelect,
    selectedEdgeId = null,
    selectedNodeId = null,
    sizeMode = "connections",
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cytoscapeRef = useRef<Core | null>(null);
  const onNodeSelectRef = useRef(onNodeSelect);
  onNodeSelectRef.current = onNodeSelect;
  const onEdgeSelectRef = useRef(onEdgeSelect);
  onEdgeSelectRef.current = onEdgeSelect;
  const onHoveredNodeChangeRef = useRef(onHoveredNodeChange);
  onHoveredNodeChangeRef.current = onHoveredNodeChange;
  const layoutKeyRef = useRef(layoutKey);
  layoutKeyRef.current = layoutKey;
  const adaptToViewportRef = useRef(adaptToViewport);
  adaptToViewportRef.current = adaptToViewport;
  // Node ids this instance has already positioned. Once a node is in here its
  // position is the user's to change, never something a refresh overwrites.
  const placedNodeIdsRef = useRef(new Set<string>());
  const activeLayoutKeyRef = useRef<string | undefined>(undefined);
  const hasFramedRef = useRef(false);
  const manualLayoutRef = useRef(false);
  const layoutAspectRef = useRef(0);

  function viewport() {
    const bounds = containerRef.current?.getBoundingClientRect();
    return { width: bounds?.width ?? 0, height: bounds?.height ?? 0 };
  }

  function adaptLayout(graph: Core) {
    if (!adaptToViewportRef.current) return;
    const { width, height } = viewport();
    if (!width || !height) return;
    const positions = adaptPositions(readPositions(graph), width, height);
    graph.batch(() => graph.nodes().forEach(node => { node.position(positions[node.id()]); }));
    layoutAspectRef.current = width / height;
  }

  const persistPositions = () => {
    const graph = cytoscapeRef.current;
    if (graph && layoutKeyRef.current) saveGraphPositions(layoutKeyRef.current, readPositions(graph),
      (adaptToViewportRef.current || manualLayoutRef.current) ? {
        mode: manualLayoutRef.current ? "manual" : "auto", aspectRatio: layoutAspectRef.current,
      } : loadGraphLayoutMetadata(layoutKeyRef.current));
  };

  useImperativeHandle(ref, () => ({
    fit: () => {
      const graph = cytoscapeRef.current;
      if (graph) fitGraph(graph);
    },
    reset: () => {
      const graph = cytoscapeRef.current;
      if (!graph) return;
      if (layoutKeyRef.current) clearGraphPositions(layoutKeyRef.current);
      graph.reset();
      manualLayoutRef.current = false;
      runFullLayout(graph);
      adaptLayout(graph);
      fitGraph(graph);
      persistPositions();
    },
    zoomIn: () => {
      const graph = cytoscapeRef.current;
      if (graph) graph.zoom(graph.zoom() * 1.15);
    },
    zoomOut: () => {
      const graph = cytoscapeRef.current;
      if (graph) graph.zoom(graph.zoom() / 1.15);
    },
  }), []);

  useEffect(() => {
    if (!containerRef.current) return;

    const graph = cytoscape({
      container: containerRef.current,
      elements: [],
      minZoom: 0.02,
      maxZoom: 2.5,
      style: [
        {
          selector: "node",
          style: {
            "background-color": "data(colour)",
            "border-color": "rgba(255,255,255,0.9)",
            "border-width": 2,
            color: "#1f2d2a",
            label: "data(label)",
            "font-size": 12,
            "font-weight": 600,
            "text-max-width": "110px",
            "text-margin-y": 8,
            "text-wrap": "wrap",
            "text-valign": "bottom",
            "text-background-color": "#ffffff",
            "text-background-opacity": 0.85,
            "text-background-padding": "2px",
            "text-background-shape": "roundrectangle",
            shape: "ellipse",
            width: 42,
            height: 42,
            opacity: 1,
          },
        },
        {
          selector: "edge",
          style: {
            "curve-style": "bezier",
            "line-color": "#c9d0d4",
            "target-arrow-color": "#c9d0d4",
            "target-arrow-shape": "triangle",
            "arrow-scale": 0.55,
            color: "#445259",
            "font-size": 0,
            label: "",
            width: 1.2,
            opacity: 0.8,
          },
        },
      ],
    });

    graph.on("tap", "node", (event) => {
      onNodeSelectRef.current?.(event.target.id());
    });
    graph.on("tap", "edge", (event) => {
      onEdgeSelectRef.current?.(event.target.id());
    });
    graph.on("tap", (event) => {
      if (event.target === graph) {
        onNodeSelectRef.current?.(null);
        onEdgeSelectRef.current?.(null);
      }
    });
    graph.on("mouseover", "node", (event) => {
      onHoveredNodeChangeRef.current?.(event.target.id());
    });
    graph.on("mouseout", "node", () => {
      onHoveredNodeChangeRef.current?.(null);
    });
    graph.on("dragfree", "node", () => {
      manualLayoutRef.current = true;
      persistPositions();
    });

    let resizeTimer: number | undefined;
    const resizeObserver = new ResizeObserver(() => {
      graph.resize();
      if (graph.nodes().nonempty()) fitGraph(graph);
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        const { width, height } = viewport();
        const ratio = width / height;
        const previous = layoutAspectRef.current;
        if (adaptToViewportRef.current && graph.nodes().nonempty() && width > 0 && height > 0 && !manualLayoutRef.current
          && (!previous || Math.abs(Math.log(ratio / previous)) > Math.log(1.2))) {
          adaptLayout(graph);
          fitGraph(graph);
          persistPositions();
        }
      }, 180);
    });
    resizeObserver.observe(containerRef.current);
    cytoscapeRef.current = graph;

    return () => {
      resizeObserver.disconnect();
      window.clearTimeout(resizeTimer);
      graph.destroy();
      if (cytoscapeRef.current === graph) cytoscapeRef.current = null;
    };
  }, []);

  // Patches the existing graph rather than rebuilding it, so nodes that are
  // already on screen keep their positions across refreshes. Only a graph with
  // no surviving nodes (first load, or switching world) earns a full layout.
  useEffect(() => {
    const graph = cytoscapeRef.current;
    if (!graph) return;

    const incomingNodeIds = new Set(nodes.map((node) => node.id));
    const incomingEdgeIds = new Set(edges.map((edge) => edge.id));

    graph.batch(() => {
      graph
        .elements()
        .filter((element) =>
          element.isNode() ? !incomingNodeIds.has(element.id()) : !incomingEdgeIds.has(element.id()),
        )
        .remove();

      nodes.forEach((node) => {
        const data = buildNodeData(node, edges);
        const existing = graph.getElementById(node.id);
        if (existing.empty()) {
          graph.add({ group: "nodes", data });
          return;
        }
        existing.data(data);
      });

      edges.forEach((edge) => {
        const existing = graph.getElementById(edge.id);
        if (existing.empty()) {
          graph.add({ group: "edges", data: buildEdgeData(edge) });
          return;
        }
        existing.data({ label: edge.label });
      });
    });

    if (activeLayoutKeyRef.current !== layoutKey) {
      activeLayoutKeyRef.current = layoutKey;
      placedNodeIdsRef.current = new Set();
      hasFramedRef.current = false;
    }
    placedNodeIdsRef.current.forEach((nodeId) => {
      if (!incomingNodeIds.has(nodeId)) placedNodeIdsRef.current.delete(nodeId);
    });

    const savedPositions = layoutKey ? loadGraphPositions(layoutKey) : {};
    if (!hasFramedRef.current) {
      const metadata = layoutKey ? loadGraphLayoutMetadata(layoutKey) : null;
      manualLayoutRef.current = Object.keys(savedPositions).length > 0 && metadata?.mode !== "auto";
      layoutAspectRef.current = metadata?.aspectRatio ?? 0;
    }
    const unplacedNodeIds: string[] = [];
    nodes.forEach((node) => {
      if (placedNodeIdsRef.current.has(node.id)) return;
      const saved = savedPositions[node.id];
      if (saved) {
        graph.getElementById(node.id).position({ ...saved });
        placedNodeIdsRef.current.add(node.id);
        return;
      }
      unplacedNodeIds.push(node.id);
    });

    if (unplacedNodeIds.length) {
      if (unplacedNodeIds.length === nodes.length) {
        manualLayoutRef.current = false;
        runFullLayout(graph);
        adaptLayout(graph);
        fitGraph(graph);
        hasFramedRef.current = true;
      } else {
        placeAddedNodes(graph, unplacedNodeIds);
      }
      unplacedNodeIds.forEach((nodeId) => placedNodeIdsRef.current.add(nodeId));
      persistPositions();
    }

    // Frame a restored layout once per instance; afterwards the viewport is the
    // user's, so a refresh must not pan or zoom it.
    if (!hasFramedRef.current && nodes.length) {
      if (!manualLayoutRef.current) {
        adaptLayout(graph);
        persistPositions();
      }
      fitGraph(graph);
      hasFramedRef.current = true;
    }
  }, [edges, nodes, layoutKey]);

  useEffect(() => {
    const graph = cytoscapeRef.current;
    if (!graph) return;
    applyGraphVisualState(graph, {
      edges,
      nodes,
      sizeMode,
      selectedEdgeId,
      selectedNodeId,
      hoveredNodeId,
      fadeUnrelated,
      alwaysShowRelationshipLabels,
    });
    graph.elements().unselect();
    if (selectedNodeId) {
      const selectedElement = graph.getElementById(selectedNodeId);
      if (selectedElement.nonempty()) selectedElement.select();
    }
    if (selectedEdgeId) {
      const selectedElement = graph.getElementById(selectedEdgeId);
      if (selectedElement.nonempty()) selectedElement.select();
    }
  }, [alwaysShowRelationshipLabels, edges, fadeUnrelated, hoveredNodeId, nodes, selectedEdgeId, selectedNodeId, sizeMode]);

  return (
    <div
      ref={containerRef}
      className="knowledge-graph-canvas"
      aria-label={ariaLabel}
      data-empty={nodes.length === 0}
    />
  );
});
