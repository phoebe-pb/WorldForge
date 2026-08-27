import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import cytoscape, { Core } from "cytoscape";

import { GraphEdge, GraphNode } from "../../types";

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
    fit: () => cytoscapeRef.current?.fit(undefined, 36),
    reset: () => {
      const graph = cytoscapeRef.current;
      if (!graph) return;
      graph.reset();
      graph.fit(undefined, 36);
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
        padding: 36,
        nodeRepulsion: () => 9000,
      },
      minZoom: 0.25,
      maxZoom: 2.5,
      style: [
        {
          selector: "node",
          style: {
            "background-color": "#2f5d62",
            "border-color": "#fffdf8",
            "border-width": 3,
            color: "#202124",
            label: "data(label)",
            "font-size": 12,
            "font-weight": 700,
            "text-background-color": "#fffdf8",
            "text-background-opacity": 0.9,
            "text-background-padding": "4px",
            "text-margin-y": 10,
            "text-valign": "bottom",
            height: 42,
            width: 42,
          },
        },
        {
          selector: "node:selected",
          style: {
            "background-color": "#c66b3d",
            "border-color": "#f0c8a7",
            "border-width": 5,
          },
        },
        {
          selector: "edge",
          style: {
            "curve-style": "bezier",
            "line-color": "#7aa09b",
            "target-arrow-color": "#7aa09b",
            "target-arrow-shape": "triangle",
            color: "#55524c",
            label: "data(label)",
            "font-size": 10,
            "text-background-color": "#f4f1eb",
            "text-background-opacity": 0.92,
            "text-background-padding": "3px",
            width: 2,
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

    return () => {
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
