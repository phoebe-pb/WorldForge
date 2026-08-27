import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Maximize2 } from "lucide-react";

import { createRelationship, getWorldGraph } from "../../api/relationships";
import { ApiClient, GraphNode, WorldGraph } from "../../types";
import { GraphCanvas, GraphCanvasHandle } from "./GraphCanvas";

export type KnowledgeGraphVariant = "preview" | "entity" | "full";

export type KnowledgeGraphPanelProps = {
  api?: ApiClient;
  canCreateRelationships?: boolean;
  data?: WorldGraph;
  entityId?: string;
  fallbackData?: WorldGraph;
  onNodeSelect?: (node: GraphNode | null) => void;
  onOpenFullGraph?: () => void;
  variant?: KnowledgeGraphVariant;
  worldId: string;
};

export function KnowledgeGraphPanel({
  api,
  canCreateRelationships = false,
  data,
  entityId,
  fallbackData,
  onNodeSelect,
  onOpenFullGraph,
  variant = "full",
  worldId,
}: KnowledgeGraphPanelProps) {
  const graphRef = useRef<GraphCanvasHandle | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;
  const [remoteData, setRemoteData] = useState<WorldGraph | null>(null);
  const [isLoading, setIsLoading] = useState(!data && Boolean(api));
  const [loadError, setLoadError] = useState("");
  const [fallbackNotice, setFallbackNotice] = useState("");
  const [isUsingFallback, setIsUsingFallback] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(entityId ?? null);
  const [sourceEntityId, setSourceEntityId] = useState("");
  const [targetEntityId, setTargetEntityId] = useState("");
  const [relationshipLabel, setRelationshipLabel] = useState("");
  const [relationshipDescription, setRelationshipDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [createMessage, setCreateMessage] = useState("");
  const [createMessageType, setCreateMessageType] = useState<"success" | "error">("success");

  const graphData = data ?? remoteData ?? { world_id: worldId, nodes: [], edges: [] };

  useEffect(() => {
    if (data) {
      setIsLoading(false);
      setLoadError("");
      setFallbackNotice("");
      setIsUsingFallback(false);
      return;
    }
    if (!apiRef.current) {
      setRemoteData(null);
      setIsLoading(false);
      setLoadError("No graph data source is configured.");
      return;
    }

    let isCancelled = false;
    setRemoteData(null);
    setIsLoading(true);
    setLoadError("");
    setFallbackNotice("");
    setIsUsingFallback(false);
    getWorldGraph(apiRef.current, worldId)
      .then((nextData) => {
        if (!isCancelled) setRemoteData(nextData);
      })
      .catch((error) => {
        if (!isCancelled) {
          if (fallbackData) {
            setRemoteData({ ...fallbackData, world_id: worldId });
            setFallbackNotice(
              `${error instanceof Error ? error.message : "Live graph data is unavailable."} Showing the built-in demo snapshot.`,
            );
            setIsUsingFallback(true);
          } else {
            setLoadError(error instanceof Error ? error.message : "Could not load the knowledge graph.");
          }
        }
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [data, fallbackData, refreshVersion, worldId]);

  const scopedData = useMemo(() => {
    if (variant !== "entity" || !entityId || !graphData.nodes.some((node) => node.id === entityId)) {
      return graphData;
    }

    const edges = graphData.edges.filter(
      (edge) => edge.source_entity_id === entityId || edge.target_entity_id === entityId,
    );
    const visibleNodeIds = new Set<string>([entityId]);
    edges.forEach((edge) => {
      visibleNodeIds.add(edge.source_entity_id);
      visibleNodeIds.add(edge.target_entity_id);
    });
    return {
      world_id: graphData.world_id,
      nodes: graphData.nodes.filter((node) => visibleNodeIds.has(node.id)),
      edges,
    };
  }, [graphData, entityId, variant]);

  useEffect(() => {
    const nextSelectedId = entityId && scopedData.nodes.some((node) => node.id === entityId) ? entityId : null;
    setSelectedNodeId(nextSelectedId);
  }, [entityId, scopedData.nodes, variant, worldId]);

  useEffect(() => {
    setSourceEntityId("");
    setTargetEntityId("");
    setRelationshipLabel("");
    setRelationshipDescription("");
    setCreateMessage("");
  }, [worldId]);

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

  async function submitRelationship(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!apiRef.current || data) return;
    if (sourceEntityId === targetEntityId) {
      setCreateMessageType("error");
      setCreateMessage("Source and target must be different entities.");
      return;
    }

    try {
      setIsCreating(true);
      setCreateMessage("");
      await createRelationship(apiRef.current, {
        world_id: worldId,
        source_entity_id: sourceEntityId,
        target_entity_id: targetEntityId,
        label: relationshipLabel,
        description: relationshipDescription,
      });
      setRelationshipLabel("");
      setRelationshipDescription("");
      setCreateMessageType("success");
      setCreateMessage("Relationship created. The graph has been refreshed.");
      setRefreshVersion((current) => current + 1);
    } catch (error) {
      setCreateMessageType("error");
      setCreateMessage(error instanceof Error ? error.message : "Could not create the relationship.");
    } finally {
      setIsCreating(false);
    }
  }

  const showCreateFlow =
    variant === "full" && canCreateRelationships && Boolean(api) && !data && !isUsingFallback;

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

      {fallbackNotice && (
        <p className="knowledge-graph-fallback" role="status">
          {fallbackNotice}
        </p>
      )}

      <div className="knowledge-graph-surface">
        <GraphCanvas
          ref={graphRef}
          nodes={scopedData.nodes}
          edges={scopedData.edges}
          selectedNodeId={selectedNodeId}
          onNodeSelect={selectNode}
        />
        {(isLoading || loadError || !scopedData.nodes.length) && (
          <p className={`knowledge-graph-empty${loadError ? " error" : ""}`} role={loadError ? "alert" : undefined}>
            {isLoading
              ? "Loading graph data…"
              : loadError || "No entities are available for this graph."}
          </p>
        )}
      </div>

      {showCreateFlow && (
        <form className="knowledge-graph-create" onSubmit={submitRelationship}>
          <div className="knowledge-graph-create-heading">
            <div>
              <h3>Create relationship</h3>
              <p>
                {scopedData.nodes.length >= 2 && !scopedData.edges.length
                  ? "Connect two entities to create the first edge in this world."
                  : "Add a directed, labelled connection between two entities."}
              </p>
            </div>
            <span aria-hidden="true">source → target</span>
          </div>
          <div className="knowledge-graph-create-fields">
            <label>
              Source
              <select
                value={sourceEntityId}
                onChange={(event) => setSourceEntityId(event.target.value)}
                required
                disabled={isCreating || scopedData.nodes.length < 2}
              >
                <option value="">Select source</option>
                {scopedData.nodes.map((node) => (
                  <option key={node.id} value={node.id} disabled={node.id === targetEntityId}>
                    {node.name} · {node.entity_type_name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Target
              <select
                value={targetEntityId}
                onChange={(event) => setTargetEntityId(event.target.value)}
                required
                disabled={isCreating || scopedData.nodes.length < 2}
              >
                <option value="">Select target</option>
                {scopedData.nodes.map((node) => (
                  <option key={node.id} value={node.id} disabled={node.id === sourceEntityId}>
                    {node.name} · {node.entity_type_name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Relationship label
              <input
                value={relationshipLabel}
                onChange={(event) => setRelationshipLabel(event.target.value)}
                placeholder="e.g. member of"
                maxLength={150}
                required
                disabled={isCreating || scopedData.nodes.length < 2}
              />
            </label>
            <label>
              Description <span>(optional)</span>
              <input
                value={relationshipDescription}
                onChange={(event) => setRelationshipDescription(event.target.value)}
                placeholder="Add context for this connection"
                disabled={isCreating || scopedData.nodes.length < 2}
              />
            </label>
          </div>
          <div className="knowledge-graph-create-actions">
            {createMessage && (
              <p className={`knowledge-graph-create-message ${createMessageType}`} role="status" aria-live="polite">
                {createMessage}
              </p>
            )}
            <button type="submit" disabled={isCreating || scopedData.nodes.length < 2}>
              {isCreating ? "Creating…" : "Create relationship"}
            </button>
          </div>
        </form>
      )}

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
