import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2 } from "lucide-react";

import { GraphNode, WorldGraph } from "../../types";
import { GraphCanvas, GraphCanvasHandle } from "./GraphCanvas";
import { WIZARDING_WORLD_GRAPH } from "./mockData";

export type KnowledgeGraphVariant = "preview" | "entity" | "full";

export type KnowledgeGraphPanelProps = {
  data?: WorldGraph;
  entityId?: string;
  onNodeSelect?: (node: GraphNode | null) => void;
  onOpenFullGraph?: () => void;
  variant?: KnowledgeGraphVariant;
  worldId: string;
};

export function KnowledgeGraphPanel({
  data = WIZARDING_WORLD_GRAPH,
  entityId,
  onNodeSelect,
  onOpenFullGraph,
  variant = "full",
  worldId,
}: KnowledgeGraphPanelProps) {
  const graphRef = useRef<GraphCanvasHandle | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(entityId ?? null);

  const scopedData = useMemo(() => {
    if (variant !== "entity" || !entityId || !data.nodes.some((node) => node.id === entityId)) {
      return data;
    }

    const edges = data.edges.filter(
      (edge) => edge.source_entity_id === entityId || edge.target_entity_id === entityId,
    );
    const visibleNodeIds = new Set<string>([entityId]);
    edges.forEach((edge) => {
      visibleNodeIds.add(edge.source_entity_id);
      visibleNodeIds.add(edge.target_entity_id);
    });
    return {
      world_id: data.world_id,
      nodes: data.nodes.filter((node) => visibleNodeIds.has(node.id)),
      edges,
    };
  }, [data, entityId, variant]);

  useEffect(() => {
    const nextSelectedId = entityId && scopedData.nodes.some((node) => node.id === entityId) ? entityId : null;
    setSelectedNodeId(nextSelectedId);
  }, [entityId, variant, worldId]);

  useEffect(() => {
    if (selectedNodeId && !scopedData.nodes.some((node) => node.id === selectedNodeId)) {
      setSelectedNodeId(null);
    }
  }, [scopedData.nodes, selectedNodeId]);

  const selectedNode = scopedData.nodes.find((node) => node.id === selectedNodeId) ?? null;
  const connectionCount = selectedNode
    ? scopedData.edges.filter(
        (edge) => edge.source_entity_id === selectedNode.id || edge.target_entity_id === selectedNode.id,
      ).length
    : 0;

  function selectNode(nodeId: string | null) {
    setSelectedNodeId(nodeId);
    onNodeSelect?.(scopedData.nodes.find((node) => node.id === nodeId) ?? null);
  }

  return (
    <section
      className={`knowledge-graph-panel knowledge-graph-panel--${variant}`}
      data-world-id={worldId}
    >
      <div className="knowledge-graph-panel-header">
        <div>
          <h2>{variant === "entity" ? "Relationships" : "Knowledge Graph"}</h2>
          {variant === "full" && <p>Select a node to inspect it. Drag, pan, or zoom to explore.</p>}
        </div>
        <div className="knowledge-graph-controls">
          {variant === "preview" && onOpenFullGraph && (
            <button type="button" className="knowledge-graph-open" onClick={onOpenFullGraph}>
              Open full graph →
            </button>
          )}
          {variant !== "preview" && (
            <button type="button" className="secondary-action" onClick={() => graphRef.current?.fit()}>
              <Maximize2 size={15} /> Fit graph
            </button>
          )}
        </div>
      </div>

      <div className="knowledge-graph-surface">
        <GraphCanvas
          ref={graphRef}
          nodes={scopedData.nodes}
          edges={scopedData.edges}
          selectedNodeId={selectedNodeId}
          onNodeSelect={selectNode}
        />
        {!scopedData.nodes.length && (
          <p className="knowledge-graph-empty">No entities are available for this graph.</p>
        )}
      </div>

      {variant !== "preview" && selectedNode && (
        <div className="knowledge-graph-selection" aria-live="polite">
          <span>{selectedNode.entity_type_name}</span>
          <div>
            <strong>{selectedNode.name}</strong>
            <p>{selectedNode.summary || "No summary yet."}</p>
          </div>
          <small>{connectionCount} {connectionCount === 1 ? "connection" : "connections"}</small>
        </div>
      )}
    </section>
  );
}
