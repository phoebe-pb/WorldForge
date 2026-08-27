import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import cytoscape, { Core } from "cytoscape";

import { GraphEdge, GraphNode } from "../../types";

const ENTITY_TYPE_COLOURS: Record<string, string> = {
  Character: "#2f7d75",
  Event: "#b85c57",
  Faction: "#7766a6",
  Item: "#b4872f",
  Location: "#c66b3d",
  Spell: "#4779a7",
};

const FALLBACK_TYPE_COLOURS = ["#56876d", "#976b8b", "#8a744f", "#4f7f8f", "#a65f73"];
const FIT_PADDING = 34;
const DEFAULT_FIT_ZOOM = 1.25;

function colourForEntityType(entityTypeName: string) {
  const systemColour = ENTITY_TYPE_COLOURS[entityTypeName];
  if (systemColour) return systemColour;
  const hash = Array.from(entityTypeName).reduce((total, character) => total + character.charCodeAt(0), 0);
  return FALLBACK_TYPE_COLOURS[hash % FALLBACK_TYPE_COLOURS.length];
}

function fitGraph(graph: Core) {
  graph.fit(undefined, FIT_PADDING);
  if (graph.zoom() > DEFAULT_FIT_ZOOM) {
    graph.zoom(DEFAULT_FIT_ZOOM);
    graph.center();
  }
}

export type GraphCanvasHandle = {
  fit: () => void;
  reset: () => void;
};

export type GraphCanvasProps = {
  ariaLabel?: string;
  edges: GraphEdge[];
  nodes: GraphNode[];
  onNodeSelect?: (nodeId: string | null) => void;
  selectedNodeId?: string | null;
};

export const GraphCanvas = forwardRef<GraphCanvasHandle, GraphCanvasProps>(function GraphCanvas(
  {
    ariaLabel = "Interactive knowledge graph",
    edges,
    nodes,
    onNodeSelect,
    selectedNodeId = null,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cytoscapeRef = useRef<Core | null>(null);
  const onNodeSelectRef = useRef(onNodeSelect);
  onNodeSelectRef.current = onNodeSelect;

  useImperativeHandle(ref, () => ({
    fit: () => {
      const graph = cytoscapeRef.current;
      if (graph) fitGraph(graph);
    },
    reset: () => {
      const graph = cytoscapeRef.current;
      if (!graph) return;
      graph.reset();
      fitGraph(graph);
    },
  }), []);

  useEffect(() => {
    if (!containerRef.current) return;

    cytoscapeRef.current?.destroy();
    const graph = cytoscape({
      container: containerRef.current,
      elements: [
        ...nodes.map((node) => ({
          data: {
            id: node.id,
            label: node.name,
            type: node.entity_type_name,
            colour: colourForEntityType(node.entity_type_name),
          },
        })),
        ...edges.map((edge) => ({
          data: {
            id: edge.id,
            source: edge.source_entity_id,
            target: edge.target_entity_id,
            label: edge.label,
          },
        })),
      ],
      layout: {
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
      },
      minZoom: 0.25,
      maxZoom: 2.5,
      style: [
        {
          selector: "node",
          style: {
            "background-color": "data(colour)",
            "border-color": "#fffdf8",
            "border-width": 2,
            color: "#202124",
            label: "data(label)",
            "font-size": 9,
            "font-weight": 600,
            "text-background-color": "#fffdf8",
            "text-background-opacity": 0.88,
            "text-background-padding": "2px",
            "text-max-width": "82px",
            "text-margin-y": 7,
            "text-wrap": "wrap",
            "text-valign": "bottom",
            height: 30,
            shape: "ellipse",
            width: 30,
          },
        },
        {
          selector: "node:selected",
          style: {
            "border-color": "#202124",
            "border-width": 3,
          },
        },
        {
          selector: "edge",
          style: {
            "curve-style": "bezier",
            "line-color": "#7aa09b",
            "target-arrow-color": "#7aa09b",
            "target-arrow-shape": "triangle",
            "arrow-scale": 0.75,
            color: "#55524c",
            label: "data(label)",
            "font-size": 8,
            "text-background-color": "#f4f1eb",
            "text-background-opacity": 0.9,
            "text-background-padding": "2px",
            width: 1.5,
          },
        },
      ],
    });

    graph.on("tap", "node", (event) => {
      onNodeSelectRef.current?.(event.target.id());
    });
    graph.on("tap", (event) => {
      if (event.target === graph) onNodeSelectRef.current?.(null);
    });

    const resizeObserver = new ResizeObserver(() => graph.resize());
    resizeObserver.observe(containerRef.current);
    cytoscapeRef.current = graph;
    const fitFrame = window.requestAnimationFrame(() => fitGraph(graph));

    return () => {
      window.cancelAnimationFrame(fitFrame);
      resizeObserver.disconnect();
      graph.destroy();
      if (cytoscapeRef.current === graph) cytoscapeRef.current = null;
    };
  }, [edges, nodes]);

  useEffect(() => {
    const graph = cytoscapeRef.current;
    if (!graph) return;
    graph.nodes().unselect();
    if (selectedNodeId) graph.getElementById(selectedNodeId).select();
  }, [selectedNodeId]);

  return (
    <div
      ref={containerRef}
      className="knowledge-graph-canvas"
      aria-label={ariaLabel}
      data-empty={nodes.length === 0}
    />
  );
});
