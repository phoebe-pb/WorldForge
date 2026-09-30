import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Expand, Minimize2, Maximize2, Minus, Plus, Shuffle, SlidersHorizontal } from "lucide-react";

import { createRelationship, getWorldGraph, invalidateWorldGraphCache } from "../../api/relationships";
import { RelationshipLabelField } from "../RelationshipLabelField";
import { ApiClient, GraphEdge, GraphNode, WorldGraph } from "../../types";
import { getEntityTypeColor } from "./entityTypeColors";
import { GraphCanvas, GraphCanvasHandle, GraphSizeMode } from "./GraphCanvas";

export type KnowledgeGraphVariant = "preview" | "entity" | "full";

export type KnowledgeGraphPanelProps = {
  api?: ApiClient;
  canCreateRelationships?: boolean;
  data?: WorldGraph;
  entityId?: string;
  fallbackData?: WorldGraph;
  onEdgeSelect?: (edge: GraphEdge | null) => void;
  onNodeSelect?: (node: GraphNode | null) => void;
  onOpenFullGraph?: () => void;
  variant?: KnowledgeGraphVariant;
  relationshipId?: string;
  worldId: string;
};

export function KnowledgeGraphPanel({
  api,
  canCreateRelationships = false,
  data,
  entityId,
  fallbackData,
  onEdgeSelect,
  onNodeSelect,
  onOpenFullGraph,
  variant = "full",
  relationshipId,
  worldId,
}: KnowledgeGraphPanelProps) {
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState("");
  const graphRef = useRef<GraphCanvasHandle | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;
  const [remoteData, setRemoteData] = useState<WorldGraph | null>(null);
  const [isLoading, setIsLoading] = useState(!data && Boolean(api));
  const [loadError, setLoadError] = useState("");
  const [fallbackNotice, setFallbackNotice] = useState("");
  const [isUsingFallback, setIsUsingFallback] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(entityId ?? null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(relationshipId ?? null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [sizeMode, setSizeMode] = useState<GraphSizeMode>("connections");
  const [alwaysShowRelationshipLabels, setAlwaysShowRelationshipLabels] = useState(false);
  const [fadeUnrelated, setFadeUnrelated] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLegendOpen, setIsLegendOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [sourceEntityId, setSourceEntityId] = useState("");
  const [targetEntityId, setTargetEntityId] = useState("");
  const [relationshipLabel, setRelationshipLabel] = useState("");
  const [relationshipDescription, setRelationshipDescription] = useState("");
  const [createMessage, setCreateMessage] = useState("");
  const [createMessageType, setCreateMessageType] = useState<"success" | "error">("success");

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === surfaceRef.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  async function toggleFullscreen() {
    setFullscreenError("");
    try {
      if (document.fullscreenElement === surfaceRef.current) {
        await document.exitFullscreen();
      } else {
        await surfaceRef.current?.requestFullscreen();
      }
    } catch {
      setFullscreenError("Fullscreen is unavailable in this browser. You can still pan and zoom the graph.");
    }
  }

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
  }, [data, fallbackData, worldId]);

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
    const nextSelectedEdgeId = relationshipId && scopedData.edges.some((edge) => edge.id === relationshipId)
      ? relationshipId
      : null;
    const nextSelectedNodeId = !nextSelectedEdgeId && entityId && scopedData.nodes.some((node) => node.id === entityId)
      ? entityId
      : null;
    setSelectedEdgeId(nextSelectedEdgeId);
    setSelectedNodeId(nextSelectedNodeId);
  }, [entityId, relationshipId, scopedData.edges, scopedData.nodes, variant, worldId]);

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

  useEffect(() => {
    if (selectedEdgeId && !scopedData.edges.some((edge) => edge.id === selectedEdgeId)) {
      setSelectedEdgeId(null);
      onEdgeSelect?.(null);
    }
  }, [onEdgeSelect, scopedData.edges, selectedEdgeId]);

  const selectedNode = scopedData.nodes.find((node) => node.id === selectedNodeId) ?? null;
  const connectionCount = selectedNode
    ? scopedData.edges.filter(
        (edge) => edge.source_entity_id === selectedNode.id || edge.target_entity_id === selectedNode.id,
      ).length
    : 0;
  const legendEntries = useMemo(() => {
    const orderedTypes = [...new Map(
      graphData.nodes.map((node) => [node.entity_type_name, node]),
    ).values()];
    return orderedTypes.sort((left, right) => left.entity_type_name.localeCompare(right.entity_type_name));
  }, [graphData.nodes]);

  function selectNode(nodeId: string | null) {
    setSelectedNodeId(nodeId);
    setSelectedEdgeId(null);
    onNodeSelect?.(scopedData.nodes.find((node) => node.id === nodeId) ?? null);
    onEdgeSelect?.(null);
  }

  function selectEdge(edgeId: string | null) {
    setSelectedEdgeId(edgeId);
    setSelectedNodeId(null);
    onEdgeSelect?.(scopedData.edges.find((edge) => edge.id === edgeId) ?? null);
    onNodeSelect?.(null);
  }

  async function submitRelationship(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!apiRef.current || data) return;
    if (sourceEntityId === targetEntityId) {
      setCreateMessageType("error");
      setCreateMessage("Source and target must be different entities.");
      return;
    }

    const pendingId = `pending-${Date.now()}`;
    const submittedLabel = relationshipLabel.trim();
    const submittedDescription = relationshipDescription;
    const pendingEdge: GraphEdge = {
      id: pendingId,
      source_entity_id: sourceEntityId,
      target_entity_id: targetEntityId,
      label: submittedLabel,
      description: submittedDescription,
    };
    setRemoteData(current => current ? { ...current, edges: [...current.edges, pendingEdge] } : current);
    setRelationshipLabel("");
    setRelationshipDescription("");
    setCreateMessage("");

    try {
      const saved = await createRelationship(apiRef.current, {
        world_id: worldId,
        source_entity_id: sourceEntityId,
        target_entity_id: targetEntityId,
        label: submittedLabel,
        description: submittedDescription,
      });
      setRemoteData(current => current ? {
        ...current,
        edges: current.edges.map(edge => edge.id === pendingId ? {
          id: saved.id,
          source_entity_id: saved.source_entity_id,
          target_entity_id: saved.target_entity_id,
          label: saved.label,
          description: saved.description,
        } : edge),
      } : current);
      setCreateMessageType("success");
        setCreateMessage("Relationship created.");
      invalidateWorldGraphCache(worldId);
    } catch (error) {
      setRemoteData(current => current ? {
        ...current,
        edges: current.edges.filter(edge => edge.id !== pendingId),
      } : current);
      setRelationshipLabel(submittedLabel);
      setRelationshipDescription(submittedDescription);
      setCreateMessageType("error");
      setCreateMessage(error instanceof Error ? error.message : "Could not create the relationship.");
    }
  }

  const showCreateFlow =
    variant === "full" && canCreateRelationships && Boolean(api) && !isUsingFallback;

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
        </div>
      </div>

      {fallbackNotice && (
        <p className="knowledge-graph-fallback" role="status">
          {fallbackNotice}
        </p>
      )}

      {fullscreenError && <p className="knowledge-graph-fallback" role="status">{fullscreenError}</p>}
      <div className="knowledge-graph-surface" ref={surfaceRef}>
        <GraphCanvas
          ref={graphRef}
          adaptToViewport={variant !== "entity"}
          layoutKey={worldId}
          nodes={scopedData.nodes}
          edges={scopedData.edges}
          selectedNodeId={selectedNodeId}
          hoveredNodeId={hoveredNodeId}
          onEdgeSelect={selectEdge}
          onHoveredNodeChange={setHoveredNodeId}
          onNodeSelect={selectNode}
          selectedEdgeId={selectedEdgeId}
          sizeMode={sizeMode}
          alwaysShowRelationshipLabels={alwaysShowRelationshipLabels}
          fadeUnrelated={fadeUnrelated}
        />
        {scopedData.nodes.length > 0 && (
          <>
            <div className="knowledge-graph-toolbar" aria-label="Graph controls">
              <button type="button" onClick={() => void toggleFullscreen()} aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"} title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}>
                {isFullscreen ? <Minimize2 size={14} /> : <Expand size={14} />}
              </button>
              <button type="button" onClick={() => graphRef.current?.zoomIn()} aria-label="Zoom in"><Plus size={15} /></button>
              <button type="button" onClick={() => graphRef.current?.zoomOut()} aria-label="Zoom out"><Minus size={15} /></button>
              <button type="button" onClick={() => graphRef.current?.fit()} aria-label="Fit graph to view"><Maximize2 size={14} /></button>
              <button
                type="button"
                onClick={() => graphRef.current?.reset()}
                aria-label="Adaptive layout"
                title="Adaptive layout — arrange nodes to fit this canvas"
              >
                <Shuffle size={14} />
              </button>
            </div>
            <div className="knowledge-graph-settings-panel" data-open={isSettingsOpen}>
              <button
                type="button"
                className="knowledge-graph-settings-toggle"
                aria-expanded={isSettingsOpen}
                onClick={() => setIsSettingsOpen((current) => !current)}
              >
                <SlidersHorizontal size={13} />
                <span>Display settings</span>
                <ChevronDown size={14} className={isSettingsOpen ? "open" : ""} />
              </button>
              {isSettingsOpen && (
                <div className="knowledge-graph-settings-body">
                  <div className="knowledge-graph-setting-group">
                    <span>Node size</span>
                    <div className="knowledge-graph-segmented">
                      <button type="button" className={sizeMode === "connections" ? "selected" : ""} onClick={() => setSizeMode("connections")}>Connections</button>
                      <button type="button" className={sizeMode === "uniform" ? "selected" : ""} onClick={() => setSizeMode("uniform")}>Uniform</button>
                    </div>
                  </div>
                  <div className="knowledge-graph-setting-group toggles">
                    <label>
                      <input type="checkbox" checked={alwaysShowRelationshipLabels} onChange={(event) => setAlwaysShowRelationshipLabels(event.target.checked)} />
                      <span>Always show relationship labels</span>
                    </label>
                    <label>
                      <input type="checkbox" checked={fadeUnrelated} onChange={(event) => setFadeUnrelated(event.target.checked)} />
                      <span>Fade unrelated entities</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
            {legendEntries.length > 0 && (
              <div className="knowledge-graph-legend" data-open={isLegendOpen} aria-label="Entity type colour guide">
                <button
                  type="button"
                  className="knowledge-graph-legend-toggle"
                  aria-expanded={isLegendOpen}
                  onClick={() => setIsLegendOpen((current) => !current)}
                >
                  <span className="knowledge-graph-legend-swatches" aria-hidden="true">
                    {legendEntries.slice(0, 4).map((node) => (
                      <span key={node.id} style={{ backgroundColor: getEntityTypeColor(node.entity_type_name, node.color) }} />
                    ))}
                  </span>
                  <span>Entity types</span>
                  <ChevronDown size={14} className={isLegendOpen ? "open" : ""} />
                </button>
                {isLegendOpen && (
                  <div className="knowledge-graph-legend-body">
                    {legendEntries.map((node) => (
                      <div key={node.id} className="knowledge-graph-legend-item">
                        <span className="knowledge-graph-legend-dot" style={{ backgroundColor: getEntityTypeColor(node.entity_type_name, node.color) }} />
                        <span>{node.entity_type_name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
        {(isLoading || loadError || !scopedData.nodes.length) && (
          <p className={`knowledge-graph-empty${loadError ? " error" : ""}`} role={loadError ? "alert" : undefined}>
            {isLoading
              ? "Loading graph data…"
              : loadError || "No entities are available for this graph."}
          </p>
        )}
      </div>

      {showCreateFlow && (
        <form className="knowledge-graph-create" data-open={isCreateOpen} onSubmit={submitRelationship}>
          <div className="knowledge-graph-create-heading">
            <div>
              <h3>Create relationship</h3>
              <p>
                {scopedData.nodes.length >= 2 && !scopedData.edges.length
                  ? "Connect two entities to create the first edge in this world."
                  : "Add a directed, labelled connection between two entities."}
              </p>
            </div>
            <button
              type="button"
              className="knowledge-graph-create-toggle"
              aria-expanded={isCreateOpen}
              aria-controls={`knowledge-graph-create-body-${worldId}`}
              onClick={() => setIsCreateOpen((current) => !current)}
            >
              {isCreateOpen ? <ChevronDown size={14} className="open" /> : <Plus size={14} />}
              <span>{isCreateOpen ? "Hide" : "New relationship"}</span>
            </button>
          </div>
          {isCreateOpen && (
            <div className="knowledge-graph-create-body" id={`knowledge-graph-create-body-${worldId}`}>
              <div className="knowledge-graph-create-fields">
                <label>
                  Source
                  <select
                    value={sourceEntityId}
                    onChange={(event) => setSourceEntityId(event.target.value)}
                    required
                    disabled={scopedData.nodes.length < 2}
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
                    disabled={scopedData.nodes.length < 2}
                  >
                    <option value="">Select target</option>
                    {scopedData.nodes.map((node) => (
                      <option key={node.id} value={node.id} disabled={node.id === sourceEntityId}>
                        {node.name} · {node.entity_type_name}
                      </option>
                    ))}
                  </select>
                </label>
                <RelationshipLabelField
                  value={relationshipLabel}
                  onChange={setRelationshipLabel}
                  existingLabels={graphData.edges.map(edge => edge.label)}
                  disabled={scopedData.nodes.length < 2}
                />
                <label>
                  Description <span>(optional)</span>
                  <input
                    value={relationshipDescription}
                    onChange={(event) => setRelationshipDescription(event.target.value)}
                    placeholder="Add context for this connection"
                    disabled={scopedData.nodes.length < 2}
                  />
                </label>
              </div>
              <div className="knowledge-graph-create-actions">
                {createMessage && (
                  <p className={`knowledge-graph-create-message ${createMessageType}`} role="status" aria-live="polite">
                    {createMessage}
                  </p>
                )}
                <button type="submit" disabled={scopedData.nodes.length < 2}>
                  Create relationship
                </button>
              </div>
            </div>
          )}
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
