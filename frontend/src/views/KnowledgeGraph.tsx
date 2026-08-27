import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import cytoscape, { Core } from "cytoscape";
import { Link2, Network, Pencil, Plus, Trash2 } from "lucide-react";

import {
  createRelationship,
  deleteRelationship,
  getWorldGraph,
  updateRelationship,
} from "../api/relationships";
import { ApiClient, GraphEdge, GraphNode, World, WorldGraph } from "../types";

type KnowledgeGraphProps = {
  api: ApiClient;
  initialWorldId?: string;
  worlds: World[];
};

const EMPTY_GRAPH: WorldGraph = { world_id: "", nodes: [], edges: [] };

export function KnowledgeGraph({ api, initialWorldId, worlds }: KnowledgeGraphProps) {
  const apiRef = useRef(api);
  const graphContainerRef = useRef<HTMLDivElement | null>(null);
  const cytoscapeRef = useRef<Core | null>(null);
  const [worldId, setWorldId] = useState(initialWorldId ?? worlds[0]?.id ?? "");
  const [graph, setGraph] = useState<WorldGraph>(EMPTY_GRAPH);
  const [entityTypeFilter, setEntityTypeFilter] = useState("all");
  const [relationshipFilter, setRelationshipFilter] = useState("all");
  const [selectedNodeId, setSelectedNodeId] = useState("");
  const [selectedEdgeId, setSelectedEdgeId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  apiRef.current = api;

  useEffect(() => {
    if (!worldId && worlds[0]) {
      setWorldId(initialWorldId ?? worlds[0].id);
      return;
    }
    if (worldId && !worlds.some((world) => world.id === worldId)) {
      setWorldId(worlds[0]?.id ?? "");
    }
  }, [initialWorldId, worldId, worlds]);

  useEffect(() => {
    setEntityTypeFilter("all");
    setRelationshipFilter("all");
    setMessage("");
    setError("");
  }, [worldId]);

  useEffect(() => {
    let cancelled = false;
    if (!worldId) {
      setGraph(EMPTY_GRAPH);
      return;
    }

    setIsLoading(true);
    setError("");
    getWorldGraph(apiRef.current, worldId)
      .then((result) => {
        if (!cancelled) {
          setGraph(result);
          setSelectedNodeId("");
          setSelectedEdgeId("");
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Could not load the graph");
          setGraph({ ...EMPTY_GRAPH, world_id: worldId });
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshKey, worldId]);

  const entityTypes = useMemo(
    () => [...new Set(graph.nodes.map((node) => node.entity_type_name))].sort(),
    [graph.nodes],
  );
  const relationshipLabels = useMemo(
    () => [...new Set(graph.edges.map((edge) => edge.label))].sort(),
    [graph.edges],
  );
  const visibleNodes = useMemo(
    () => graph.nodes.filter((node) => entityTypeFilter === "all" || node.entity_type_name === entityTypeFilter),
    [entityTypeFilter, graph.nodes],
  );
  const visibleNodeIds = useMemo(() => new Set(visibleNodes.map((node) => node.id)), [visibleNodes]);
  const visibleEdges = useMemo(
    () =>
      graph.edges.filter(
        (edge) =>
          visibleNodeIds.has(edge.source_entity_id) &&
          visibleNodeIds.has(edge.target_entity_id) &&
          (relationshipFilter === "all" || edge.label === relationshipFilter),
      ),
    [graph.edges, relationshipFilter, visibleNodeIds],
  );

  useEffect(() => {
    if (!graphContainerRef.current || isLoading) return;

    cytoscapeRef.current?.destroy();
    const instance = cytoscape({
      container: graphContainerRef.current,
      elements: [
        ...visibleNodes.map((node) => ({
          data: {
            id: node.id,
            label: node.name,
            type: node.entity_type_name,
          },
        })),
        ...visibleEdges.map((edge) => ({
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
        padding: 42,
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
            "text-background-opacity": 0.88,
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
        {
          selector: "edge:selected",
          style: {
            "line-color": "#c66b3d",
            "target-arrow-color": "#c66b3d",
            width: 4,
          },
        },
      ],
    });

    instance.on("tap", "node", (event) => {
      setSelectedNodeId(event.target.id());
      setSelectedEdgeId("");
    });
    instance.on("tap", "edge", (event) => {
      setSelectedEdgeId(event.target.id());
      setSelectedNodeId("");
    });
    instance.on("tap", (event) => {
      if (event.target === instance) {
        setSelectedNodeId("");
        setSelectedEdgeId("");
      }
    });
    cytoscapeRef.current = instance;

    return () => {
      instance.destroy();
      if (cytoscapeRef.current === instance) cytoscapeRef.current = null;
    };
  }, [isLoading, visibleEdges, visibleNodes]);

  const selectedWorld = worlds.find((world) => world.id === worldId);
  const canEdit = Boolean(selectedWorld && selectedWorld.role !== "viewer");
  const selectedNode = graph.nodes.find((node) => node.id === selectedNodeId);
  const selectedEdge = graph.edges.find((edge) => edge.id === selectedEdgeId);
  const selectedNodeEdges = selectedNode
    ? graph.edges.filter(
        (edge) => edge.source_entity_id === selectedNode.id || edge.target_entity_id === selectedNode.id,
      )
    : [];

  function entityName(entityId: string) {
    return graph.nodes.find((node) => node.id === entityId)?.name ?? "Unknown entity";
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      setIsSaving(true);
      setError("");
      setMessage("");
      await createRelationship(apiRef.current, {
        world_id: worldId,
        source_entity_id: String(data.get("source_entity_id")),
        target_entity_id: String(data.get("target_entity_id")),
        label: String(data.get("label")),
        description: String(data.get("description")),
      });
      form.reset();
      setMessage("Relationship created.");
      setRefreshKey((current) => current + 1);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not create relationship");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedEdge) return;
    const data = new FormData(event.currentTarget);
    try {
      setIsSaving(true);
      setError("");
      setMessage("");
      await updateRelationship(apiRef.current, selectedEdge.id, {
        label: String(data.get("label")),
        description: String(data.get("description")),
      });
      setMessage("Relationship updated.");
      setRefreshKey((current) => current + 1);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not update relationship");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(edge: GraphEdge) {
    if (!window.confirm(`Delete the relationship “${edge.label}”?`)) return;
    try {
      setIsSaving(true);
      setError("");
      setMessage("");
      await deleteRelationship(apiRef.current, edge.id);
      setMessage("Relationship deleted.");
      setSelectedEdgeId("");
      setRefreshKey((current) => current + 1);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not delete relationship");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <header className="workspace-header graph-header">
        <div>
          <h1>Knowledge Graph</h1>
          <p>Connect world entities with directed, user-defined labels, then explore the result.</p>
        </div>
        <label>
          World
          <select value={worldId} onChange={(event) => setWorldId(event.target.value)}>
            {worlds.map((world) => <option key={world.id} value={world.id}>{world.name}</option>)}
          </select>
        </label>
      </header>

      {!worlds.length ? (
        <div className="empty"><Network aria-hidden="true" /> Create or join a world before opening its graph.</div>
      ) : (
        <div className="graph-workspace">
          <section className="graph-main-panel">
            <div className="graph-toolbar">
              <label>
                Entity type
                <select value={entityTypeFilter} onChange={(event) => setEntityTypeFilter(event.target.value)}>
                  <option value="all">All entity types</option>
                  {entityTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
              </label>
              <label>
                Relationship
                <select value={relationshipFilter} onChange={(event) => setRelationshipFilter(event.target.value)}>
                  <option value="all">All relationship labels</option>
                  {relationshipLabels.map((label) => <option key={label} value={label}>{label}</option>)}
                </select>
              </label>
              <button type="button" className="secondary-action" onClick={() => cytoscapeRef.current?.fit(undefined, 42)}>
                Fit graph
              </button>
            </div>
            {isLoading && <div className="graph-overlay">Loading graph…</div>}
            <div ref={graphContainerRef} className="graph-canvas" aria-label="Interactive knowledge graph" />
            {!isLoading && !graph.nodes.length && (
              <div className="graph-empty">This world has no entities yet. Add entities in World Management first.</div>
            )}
            {!isLoading && graph.nodes.length > 0 && !graph.edges.length && (
              <div className="graph-empty">No relationships yet. Use the form to connect two entities.</div>
            )}
          </section>

          <aside className="graph-side-panel">
            {(message || error) && <p className={error ? "graph-message error" : "graph-message"}>{error || message}</p>}

            {selectedNode && (
              <GraphNodeDetails node={selectedNode} edges={selectedNodeEdges} entityName={entityName} />
            )}

            {selectedEdge && (
              <section className="graph-card">
                <div className="mini-heading"><Pencil size={16} /><span>Edit relationship</span></div>
                <p><strong>{entityName(selectedEdge.source_entity_id)}</strong> → <strong>{entityName(selectedEdge.target_entity_id)}</strong></p>
                <form key={selectedEdge.id} className="graph-form" onSubmit={handleUpdate}>
                  <label>Label<input name="label" defaultValue={selectedEdge.label} maxLength={150} required /></label>
                  <label>Description<textarea name="description" defaultValue={selectedEdge.description} /></label>
                  <div className="graph-form-actions">
                    <button type="submit" disabled={!canEdit || isSaving}>Save</button>
                    <button type="button" className="danger-button" disabled={!canEdit || isSaving} onClick={() => handleDelete(selectedEdge)}>
                      <Trash2 size={15} /> Delete
                    </button>
                  </div>
                </form>
              </section>
            )}

            {!selectedNode && !selectedEdge && (
              <section className="graph-card graph-help">
                <Network aria-hidden="true" />
                <h2>Explore the world</h2>
                <p>Drag nodes to arrange them, scroll to zoom, drag the background to pan, or select a node or edge for details.</p>
              </section>
            )}

            {canEdit && graph.nodes.length > 1 && (
              <section className="graph-card">
                <div className="mini-heading"><Plus size={16} /><span>Add relationship</span></div>
                <form className="graph-form" onSubmit={handleCreate}>
                  <label>
                    Source entity
                    <select name="source_entity_id" defaultValue="" required>
                      <option value="" disabled>Select source</option>
                      {graph.nodes.map((node) => <option key={node.id} value={node.id}>{node.name}</option>)}
                    </select>
                  </label>
                  <label>
                    Target entity
                    <select name="target_entity_id" defaultValue="" required>
                      <option value="" disabled>Select target</option>
                      {graph.nodes.map((node) => <option key={node.id} value={node.id}>{node.name}</option>)}
                    </select>
                  </label>
                  <label>Relationship label<input name="label" placeholder="friend of, owns, located at…" maxLength={150} required /></label>
                  <label>Description<textarea name="description" placeholder="Optional context" /></label>
                  <button type="submit" disabled={isSaving}><Link2 size={16} /> Connect entities</button>
                </form>
              </section>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

function GraphNodeDetails({
  node,
  edges,
  entityName,
}: {
  node: GraphNode;
  edges: GraphEdge[];
  entityName: (entityId: string) => string;
}) {
  return (
    <section className="graph-card">
      <span className="role-pill">{node.entity_type_name}</span>
      <h2>{node.name}</h2>
      <p>{node.summary || "No summary yet."}</p>
      <h3>Connections</h3>
      <div className="connection-list">
        {edges.map((edge) => (
          <div key={edge.id}>
            <span>{edge.source_entity_id === node.id ? "Outgoing" : "Incoming"}</span>
            <strong>{edge.label}</strong>
            <small>{entityName(edge.source_entity_id === node.id ? edge.target_entity_id : edge.source_entity_id)}</small>
          </div>
        ))}
        {!edges.length && <p>No connections for this entity.</p>}
      </div>
    </section>
  );
}
