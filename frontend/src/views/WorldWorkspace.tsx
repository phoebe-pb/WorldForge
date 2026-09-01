import { FormEvent, lazy, Suspense, useEffect, useMemo, useState } from "react";
import { BookOpen, Bot, ChevronDown, GitPullRequest, Globe2, List, Lock, MessageCircle, Network, Plus, Search, Settings, Users, X } from "lucide-react";
import { createRelationship, deleteRelationship, listWorldRelationships, updateRelationship } from "../api/relationships";
import { WIZARDING_WORLD_GRAPH } from "../components/knowledge-graph/mockData";
import { getEntityTypeColor } from "../components/knowledge-graph/entityTypeColors";
import { ApiClient, Entity, EntityType, GraphNode, Relationship, World } from "../types";

const KnowledgeGraphPanel = lazy(() =>
  import("../components/knowledge-graph").then(module => ({ default: module.KnowledgeGraphPanel })),
);

type Props = {
  api: ApiClient;
  world: World;
  entities: Entity[];
  entityTypes: EntityType[];
  isLoading: boolean;
  onRefresh: () => void;
  onCreateEntity: (event: FormEvent<HTMLFormElement>) => void;
  onOpenEntity: (entity: Entity) => void;
  onBackToWorlds: () => void;
  onOpenFullGraph: () => void;
  onOpenAccessSettings: (world: World) => void;
};

type WorldTab = "overview" | "entities" | "relationships" | "assistant" | "forum" | "requests" | "settings";

export function WorldWorkspace({ api, world, entities, entityTypes, isLoading, onRefresh, onCreateEntity, onOpenEntity, onBackToWorlds, onOpenFullGraph, onOpenAccessSettings }: Props) {
  const [activeTab, setActiveTab] = useState<WorldTab>("overview");
  const [entitySearch, setEntitySearch] = useState("");
  const [mode, setMode] = useState<"editor" | "viewer">(world.role === "viewer" ? "viewer" : "editor");
  const [overviewMode, setOverviewMode] = useState<"graph" | "list">("graph");
  const [showCreateEntity, setShowCreateEntity] = useState(false);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [relationshipSearch, setRelationshipSearch] = useState("");
  const [selectedRelationship, setSelectedRelationship] = useState<Relationship | null>(null);
  const [showRelationshipForm, setShowRelationshipForm] = useState(false);
  const [editingRelationship, setEditingRelationship] = useState<Relationship | null>(null);
  const [relationshipMessage, setRelationshipMessage] = useState("");
  const [isRelationshipLoading, setIsRelationshipLoading] = useState(false);
  const [selectedGraphNode, setSelectedGraphNode] = useState<GraphNode | null>(
    WIZARDING_WORLD_GRAPH.nodes.find(node => node.id === "ron-weasley") ?? WIZARDING_WORLD_GRAPH.nodes[0] ?? null,
  );

  const filteredEntities = useMemo(() => {
    const q = entitySearch.trim().toLowerCase();
    if (!q) return entities;
    return entities.filter(e => e.name.toLowerCase().includes(q) || e.summary.toLowerCase().includes(q));
  }, [entities, entitySearch]);

  const entityNames = useMemo(() => new Map(entities.map(entity => [entity.id, entity.name])), [entities]);
  const filteredRelationships = useMemo(() => {
    const query = relationshipSearch.trim().toLowerCase();
    if (!query) return relationships;
    return relationships.filter(relationship => [entityNames.get(relationship.source_entity_id), relationship.label, entityNames.get(relationship.target_entity_id), relationship.description].some(value => value?.toLowerCase().includes(query)));
  }, [entityNames, relationshipSearch, relationships]);

  useEffect(() => {
    if (activeTab === "entities" || activeTab === "relationships") onRefresh();
    if (activeTab === "relationships") void loadRelationships();
  }, [activeTab]);

  useEffect(() => {
    setActiveTab("overview");
    setOverviewMode("graph");
    setRelationships([]);
    setSelectedRelationship(null);
    setSelectedGraphNode(
      WIZARDING_WORLD_GRAPH.nodes.find(node => node.id === "ron-weasley") ?? WIZARDING_WORLD_GRAPH.nodes[0] ?? null,
    );
  }, [world.id]);

  const tabs: { id: WorldTab; label: string; icon: typeof BookOpen }[] = [
    { id: "overview", label: "World Overview", icon: Network },
    { id: "entities", label: "Entities", icon: List },
    { id: "relationships", label: "Relationships", icon: Network },
    { id: "assistant", label: "AI Assistant", icon: Bot },
    { id: "forum", label: "Forum", icon: MessageCircle },
    { id: "requests", label: "Pull Request", icon: GitPullRequest },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  function handleCreateEntity(event: FormEvent<HTMLFormElement>) {
    onCreateEntity(event);
    setShowCreateEntity(false);
  }

  async function loadRelationships() {
    setIsRelationshipLoading(true);
    setRelationshipMessage("");
    try {
      const list = await listWorldRelationships(api, world.id);
      setRelationships(list);
      setSelectedRelationship(current => current ? list.find(item => item.id === current.id) ?? null : list[0] ?? null);
    } catch (error) {
      setRelationshipMessage(error instanceof Error ? error.message : "Could not load relationships.");
    } finally {
      setIsRelationshipLoading(false);
    }
  }

  async function handleRelationshipSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload = {
      source_entity_id: String(data.get("source_entity_id")),
      target_entity_id: String(data.get("target_entity_id")),
      label: String(data.get("label")).trim(),
      description: String(data.get("description") || "").trim(),
    };
    setIsRelationshipLoading(true);
    setRelationshipMessage("");
    try {
      if (editingRelationship) await updateRelationship(api, editingRelationship.id, payload);
      else await createRelationship(api, { world_id: world.id, ...payload });
      setShowRelationshipForm(false);
      setEditingRelationship(null);
      await loadRelationships();
    } catch (error) {
      setRelationshipMessage(error instanceof Error ? error.message : "Could not save the relationship.");
      setIsRelationshipLoading(false);
    }
  }

  async function handleRemoveRelationship() {
    if (!selectedRelationship || !window.confirm("Remove this relationship?")) return;
    setIsRelationshipLoading(true);
    try {
      await deleteRelationship(api, selectedRelationship.id);
      setSelectedRelationship(null);
      await loadRelationships();
    } catch (error) {
      setRelationshipMessage(error instanceof Error ? error.message : "Could not remove the relationship.");
      setIsRelationshipLoading(false);
    }
  }

  async function handleDuplicateRelationship() {
    if (!selectedRelationship) return;
    setIsRelationshipLoading(true);
    setRelationshipMessage("");
    try {
      await createRelationship(api, {
        world_id: world.id,
        source_entity_id: selectedRelationship.source_entity_id,
        target_entity_id: selectedRelationship.target_entity_id,
        label: `${selectedRelationship.label} copy`,
        description: selectedRelationship.description,
      });
      await loadRelationships();
    } catch (error) {
      setRelationshipMessage(error instanceof Error ? error.message : "Could not duplicate the relationship.");
      setIsRelationshipLoading(false);
    }
  }

  function formatRelationshipDate(value: string) {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  }

  return (
    <div className="world-workspace">
      <header className="world-workspace-header">
        <div className="world-heading">
          <button className="world-workspace-mountain-button" type="button" onClick={onBackToWorlds} title="Back to World Management">
            <img className="world-workspace-mountain" src="/assets/mountain.png" alt="Back to World Management" />
          </button>
          <div className="world-heading-copy">
            <button className="world-back-button" type="button" onClick={onBackToWorlds}>
              ← Back to World Board
            </button>
            <div className="world-title-row">
            <h1>{world.name}</h1>
            <span className={`world-header-visibility ${world.visibility}`}>
              {world.visibility !== "private" ? <Globe2 size={13}/> : <Lock size={13}/>}
              {world.visibility}
            </span>
            </div>
          </div>
        </div>

        <label className="world-mode-select">
          <span>You are currently in:</span>
          <div>
            <select value={mode} onChange={e => setMode(e.target.value as "editor" | "viewer")} disabled={world.role === "viewer"}>
              {world.role !== "viewer" && <option value="editor">Editor Mode</option>}
              <option value="viewer">Viewer Mode</option>
            </select>
            <ChevronDown size={16}/>
          </div>
        </label>
      </header>

      <nav className="world-tab-nav">
        {tabs.map(tab => {
          const Icon = tab.icon;
          return (
            <button key={tab.id} type="button" className={activeTab === tab.id ? "active" : ""} onClick={() => setActiveTab(tab.id)}>
              <Icon size={16}/><span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <main className="world-tab-content">
        {activeTab === "overview" && (
          <section>
            <div className="world-overview-heading">
              <div className="world-overview-heading-main">
                <p className="world-overview-description">{world.description || "No world description has been added yet."}</p>
                <div className="view-switcher">
                  <button type="button" className={overviewMode === "graph" ? "active" : ""} onClick={() => setOverviewMode("graph")}><Network size={15}/>Graph</button>
                  <button type="button" className={overviewMode === "list" ? "active" : ""} onClick={() => setOverviewMode("list")}><List size={15}/>List</button>
                </div>
              </div>
            </div>

            <div className="world-overview-layout">
              <section className="world-overview-graph-area">
                {overviewMode === "graph" ? (
                  <Suspense fallback={<div className="world-graph-loading">Loading knowledge graph…</div>}>
                    <KnowledgeGraphPanel
                      data={WIZARDING_WORLD_GRAPH}
                      entityId={selectedGraphNode?.id}
                      onNodeSelect={setSelectedGraphNode}
                      worldId={world.id}
                      variant="preview"
                    />
                  </Suspense>
                ) : (
                  <div className="world-graph-list" aria-label="Knowledge graph entities">
                    {WIZARDING_WORLD_GRAPH.nodes.map(node => (
                      <button
                        key={node.id}
                        type="button"
                        className={selectedGraphNode?.id === node.id ? "active" : ""}
                        onClick={() => setSelectedGraphNode(node)}
                      >
                        <span
                          className="world-graph-list-dot"
                          style={{ backgroundColor: getEntityTypeColor(node.entity_type_name, node.color) }}
                        />
                        <span><strong>{node.name}</strong><small>{node.entity_type_name}</small></span>
                        <small>{WIZARDING_WORLD_GRAPH.edges.filter(edge => edge.source_entity_id === node.id || edge.target_entity_id === node.id).length} links</small>
                      </button>
                    ))}
                  </div>
                )}
                <div className="world-graph-actions">
                  {mode === "editor" && (
                    <button className="world-primary-outline" type="button" onClick={() => setActiveTab("entities")}>
                      <Plus size={16}/>New Entity
                    </button>
                  )}
                  <button className="world-primary-outline" type="button" onClick={onOpenFullGraph}>
                    <Network size={16}/>Open full graph →
                  </button>
                </div>
              </section>

              <aside className={`world-entity-inspector${selectedGraphNode ? " open" : ""}`}>
                {selectedGraphNode ? (
                  <>
                    <div className="world-entity-inspector-heading">
                      <div>
                        <span>{selectedGraphNode.entity_type_name}</span>
                        <h2>{selectedGraphNode.name}</h2>
                      </div>
                      <button type="button" onClick={() => setSelectedGraphNode(null)} aria-label="Close entity details"><X size={18}/></button>
                    </div>
                    <div className="world-entity-inspector-meta">
                      <div className="world-entity-placeholder" aria-hidden="true"><BookOpen size={30}/></div>
                      <dl>
                        <div><dt>Type</dt><dd>{selectedGraphNode.entity_type_name}</dd></div>
                        <div><dt>Status</dt><dd>Approved</dd></div>
                        <div><dt>Source</dt><dd>Demo snapshot</dd></div>
                        <div><dt>Connections</dt><dd>{WIZARDING_WORLD_GRAPH.edges.filter(edge => edge.source_entity_id === selectedGraphNode.id || edge.target_entity_id === selectedGraphNode.id).length}</dd></div>
                      </dl>
                    </div>
                    <div className="world-entity-inspector-tabs" aria-label="Entity detail sections">
                      <button className="active" type="button">Overview</button>
                      <button type="button">Relationships</button>
                      <button type="button">Version History</button>
                      <button type="button">Notes</button>
                    </div>
                    <section className="world-entity-description">
                      <h3>Description</h3>
                      <p>{selectedGraphNode.summary || "No description has been added yet."}</p>
                    </section>
                    {mode === "editor" && (
                      <div className="world-entity-inspector-actions">
                        <button type="button" disabled title="Available when entity editing is connected">Edit</button>
                        <button type="button" disabled title="Available when entity editing is connected">Duplicate</button>
                        <button type="button" disabled title="Available when entity editing is connected">Remove</button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="world-entity-inspector-empty">
                    <Network size={30}/><h2>Select an entity</h2><p>Choose a graph node or list item to inspect its details.</p>
                  </div>
                )}
              </aside>
            </div>
          </section>
        )}

        {activeTab === "entities" && (
          <section>
            <div className="world-section-heading">
              <div><h2>Entities</h2><p>Browse the entities already stored in this world.</p></div>
              {mode === "editor" && <button className="world-primary-button" type="button" onClick={() => setShowCreateEntity((visible) => !visible)}><Plus size={16}/>{showCreateEntity ? "Cancel" : "New Entity"}</button>}
            </div>

            {mode === "editor" && showCreateEntity && (
              <form className="workspace-entity-form" onSubmit={handleCreateEntity}>
                <select name="entity_type_id" aria-label="Entity type" required>
                  {entityTypes.map((entityType) => <option key={entityType.id} value={entityType.id}>{entityType.name}</option>)}
                </select>
                <input name="name" placeholder="Entity name" required />
                <input name="summary" placeholder="Short summary" />
                <textarea name="body" placeholder="Lore, notes, history, constraints" />
                <button className="world-primary-button" type="submit"><Plus size={16}/>Add Entity</button>
              </form>
            )}

            <label className="entity-search-box"><Search size={17}/><input type="search" value={entitySearch} onChange={e => setEntitySearch(e.target.value)} placeholder="Search entities..."/></label>

            <div className="entity-table">
              <div className="entity-table-head"><span>Name</span><span>Summary</span><span>Status</span></div>
              {isLoading ? (
                <div className="world-empty-state"><List size={30}/><h3>Loading entities...</h3></div>
              ) : filteredEntities.length ? filteredEntities.map(entity => (
                <article className="entity-table-row" key={entity.id}>
                  <strong>{entity.name}</strong><span>{entity.summary || "No summary"}</span>
                  <button className="entity-row-action" type="button" onClick={() => onOpenEntity(entity)}>{mode === "editor" ? "Open / edit" : "View details"}</button>
                </article>
              )) : (
                <div className="world-empty-state"><List size={30}/><h3>No entities found</h3><p>{entitySearch ? "No entities match your search." : "This world does not have any entities yet."}</p></div>
              )}
            </div>
          </section>
        )}

        {activeTab === "relationships" && (
          <section className="relationships-page">
            <div className="world-section-heading">
              <div><h2>Manage Relationships</h2><p>Connect entities and maintain how they relate within this world.</p></div>
              {world.role === "owner" && <button className="world-primary-button" type="button" onClick={() => { setEditingRelationship(null); setShowRelationshipForm(visible => !visible); }}><Plus size={16}/>{showRelationshipForm ? "Cancel" : "New Relationship"}</button>}
            </div>

            {showRelationshipForm && world.role === "owner" && (
              <form key={editingRelationship?.id ?? "new-relationship"} className="relationship-form" onSubmit={handleRelationshipSubmit}>
                <label><span>From entity</span><select name="source_entity_id" defaultValue={editingRelationship?.source_entity_id} required><option value="">Select entity</option>{entities.map(entity => <option key={entity.id} value={entity.id}>{entity.name}</option>)}</select></label>
                <label><span>Relationship type</span><input name="label" defaultValue={editingRelationship?.label} placeholder="e.g. Rules, Belongs to, Located in" required /></label>
                <label><span>To entity</span><select name="target_entity_id" defaultValue={editingRelationship?.target_entity_id} required><option value="">Select entity</option>{entities.map(entity => <option key={entity.id} value={entity.id}>{entity.name}</option>)}</select></label>
                <label className="relationship-description-field"><span>Description</span><textarea name="description" defaultValue={editingRelationship?.description} placeholder="Describe this relationship..." /></label>
                <button className="world-primary-button" type="submit" disabled={isRelationshipLoading}>{editingRelationship ? "Save Changes" : "Create Relationship"}</button>
              </form>
            )}

            {relationshipMessage && <p className="relationship-message" role="alert">{relationshipMessage}</p>}
            <div className="relationships-layout">
              <div className="relationships-list-panel">
                <label className="relationship-search"><Search size={17}/><input type="search" value={relationshipSearch} onChange={event => setRelationshipSearch(event.target.value)} placeholder="Search relationships..." /></label>
                <div className="relationship-table">
                  <div className="relationship-table-head"><span>From Entity</span><span>Relationship Type</span><span>To Entity</span><span>Updated</span></div>
                  {isRelationshipLoading && !relationships.length ? <div className="world-empty-state"><Network size={30}/><h3>Loading relationships...</h3></div> : filteredRelationships.length ? filteredRelationships.map(relationship => (
                    <button key={relationship.id} type="button" className={`relationship-table-row${selectedRelationship?.id === relationship.id ? " active" : ""}`} onClick={() => setSelectedRelationship(relationship)}>
                      <span>{entityNames.get(relationship.source_entity_id) ?? "Unknown entity"}</span><strong>{relationship.label}</strong><span>{entityNames.get(relationship.target_entity_id) ?? "Unknown entity"}</span><time>{formatRelationshipDate(relationship.updated_at)}</time>
                    </button>
                  )) : <div className="world-empty-state"><Network size={30}/><h3>No relationships found</h3><p>{relationshipSearch ? "Try a different search." : "Create the first relationship between two entities."}</p></div>}
                </div>
              </div>

              <aside className="relationship-inspector">
                {selectedRelationship ? <>
                  <div className="relationship-inspector-heading"><div><span>Relationship</span><h2>{entityNames.get(selectedRelationship.source_entity_id)} — {selectedRelationship.label} — {entityNames.get(selectedRelationship.target_entity_id)}</h2></div><button type="button" aria-label="Close relationship details" onClick={() => setSelectedRelationship(null)}><X size={18}/></button></div>
                  <dl className="relationship-meta">
                    <div><dt>Relationship Type</dt><dd>{selectedRelationship.label}</dd></div>
                    <div><dt>Created</dt><dd>{formatRelationshipDate(selectedRelationship.created_at)}</dd></div>
                    <div><dt>Updated</dt><dd>{formatRelationshipDate(selectedRelationship.updated_at)}</dd></div>
                    <div><dt>Version</dt><dd>{selectedRelationship.current_version}</dd></div>
                  </dl>
                  <div className="relationship-inspector-tabs"><button type="button" className="active">Overview</button><button type="button">Version History</button></div>
                  <section className="relationship-description"><h3>Description</h3><p>{selectedRelationship.description || "No description has been added yet."}</p></section>
                  {world.role === "owner" && <div className="relationship-actions"><button type="button" onClick={() => { setEditingRelationship(selectedRelationship); setShowRelationshipForm(true); }}>Edit</button><button type="button" onClick={() => void handleDuplicateRelationship()}>Duplicate</button><button type="button" className="danger" onClick={() => void handleRemoveRelationship()}>Remove</button></div>}
                </> : <div className="world-entity-inspector-empty"><Network size={30}/><h2>Select a relationship</h2><p>Choose a relationship from the list to inspect its details.</p></div>}
              </aside>
            </div>
          </section>
        )}

        {activeTab === "assistant" && (
          <section className="assistant-page">
            <aside className="assistant-sidebar">
              <button type="button" className="world-primary-button"><Plus size={16}/>New Chat</button>
              <h3>Recent</h3><div className="world-empty-compact">No AI conversations yet.</div>
            </aside>
            <div className="assistant-chat">
              <div className="world-empty-state"><Bot size={38}/><h3>AI Assistant</h3><p>Start a conversation about {world.name}. Chat history will appear here once the AI chat API is connected.</p></div>
              <form className="assistant-composer" onSubmit={e => e.preventDefault()}>
                <textarea placeholder="Ask the AI Assistant anything about your world..."/>
                <button className="world-primary-button" type="submit">Send</button>
              </form>
            </div>
          </section>
        )}

        {activeTab === "forum" && (
          <section className="forum-page">
            <aside className="forum-list">
              <div className="forum-toolbar">
                <label><Search size={16}/><input type="search" placeholder="Search posts..."/></label>
                {mode === "editor" && <button className="world-primary-button" type="button">New post</button>}
              </div>
              <div className="world-empty-state small"><MessageCircle size={30}/><h3>No forum posts yet</h3><p>Posts from this world will appear here.</p></div>
            </aside>
            <div className="forum-thread"><div className="world-empty-state"><MessageCircle size={38}/><h3>Select a forum post</h3><p>Choose a post on the left to read and reply.</p></div></div>
          </section>
        )}

        {activeTab === "requests" && (
          <section>
            <div className="world-section-heading"><div><h2>Pull Requests</h2><p>Review and manage proposed changes to this world.</p></div></div>
            <div className="request-tabs"><button className="active" type="button">Requests</button><button type="button">Merged</button><button type="button">Declined</button><button type="button">All Requests</button></div>
            <div className="request-table">
              <div className="request-table-head"><span>Title</span><span>Author</span><span>Requested</span><span>Action</span></div>
              <div className="world-empty-state"><GitPullRequest size={34}/><h3>No pull requests</h3><p>Pull requests will appear here once the collaboration API is connected.</p></div>
            </div>
          </section>
        )}

        {activeTab === "settings" && (
          <section>
            <div className="world-section-heading"><div><h2>World Settings</h2><p>Review the current world information and access settings.</p></div></div>
            <div className="settings-card">
              <label><span>World Description</span><textarea value={world.description} readOnly/></label>
              <div className="settings-field">
                <span>Visibility</span>
                <div className="visibility-option active">
                  {world.visibility !== "private" ? <Globe2 size={18}/> : <Lock size={18}/>}
                  <div><strong>{world.visibility}</strong><p>{world.visibility !== "private" ? "Anyone on the platform can view this world." : "Only invited collaborators can view this world."}</p></div>
                </div>
              </div>
              <div className="settings-field">
                <span>Collaborators & Access</span>
                <p className="settings-help">Manage viewers, editors, co-owners and world visibility.</p>
                <button type="button" className="world-primary-outline" onClick={() => onOpenAccessSettings(world)}><Users size={16}/>Manage access</button>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
