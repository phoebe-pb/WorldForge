import { useEffect, useMemo, useState } from "react";
import { BookOpen, Bot, ChevronDown, FileText, GitPullRequest, Globe2, List, Lock, MessageCircle, Network, Plus, Search, Settings, Users } from "lucide-react";
import { Entity, EntityType, World } from "../types";

type Props = {
  world: World;
  entities: Entity[];
  entityTypes: EntityType[];
  isLoading: boolean;
  onRefresh: () => void;
  onBackToWorlds: () => void;
  onOpenAccessSettings: (world: World) => void;
};

type WorldTab = "overview" | "entities" | "assistant" | "forum" | "requests" | "settings";

export function WorldWorkspace({ world, entities, entityTypes, isLoading, onRefresh, onBackToWorlds, onOpenAccessSettings }: Props) {
  const [activeTab, setActiveTab] = useState<WorldTab>("overview");
  const [entitySearch, setEntitySearch] = useState("");
  const [mode, setMode] = useState<"editor" | "viewer">(world.role === "viewer" ? "viewer" : "editor");

  const filteredEntities = useMemo(() => {
    const q = entitySearch.trim().toLowerCase();
    if (!q) return entities;
    return entities.filter(e => e.name.toLowerCase().includes(q) || e.summary.toLowerCase().includes(q));
  }, [entities, entitySearch]);

  useEffect(() => {
    if (activeTab === "entities") onRefresh();
  }, [activeTab]);

  const tabs: { id: WorldTab; label: string; icon: typeof BookOpen }[] = [
    { id: "overview", label: "World Overview", icon: Network },
    { id: "entities", label: "Entities", icon: List },
    { id: "assistant", label: "AI Assistant", icon: Bot },
    { id: "forum", label: "Forum", icon: MessageCircle },
    { id: "requests", label: "Pull Request", icon: GitPullRequest },
    { id: "settings", label: "Settings", icon: Settings },
  ];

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
              <p className="world-overview-description">{world.description || "No world description has been added yet."}</p>
              <div className="view-switcher">
                <button type="button" className="active"><Network size={15}/>Graph</button>
                <button type="button"><List size={15}/>List</button>
              </div>
            </div>

            <div className="world-overview-layout">
              <section className="knowledge-graph-panel">
                <div className="knowledge-graph-empty">
                  <Network size={42}/>
                  <h2>Knowledge Graph</h2>
                  <p>Relationships between entities will appear here when graph relationship data is connected.</p>
                </div>
                <button className="world-primary-outline" type="button" onClick={() => setActiveTab("entities")}>
                  <Plus size={16}/>New Entity
                </button>
              </section>

              <aside className="world-summary-panel">
                <div className="world-summary-card"><BookOpen size={20}/><div><strong>{entities.length}</strong><span>Entities</span></div></div>
                <div className="world-summary-card"><FileText size={20}/><div><strong>{entityTypes.length}</strong><span>Entity types</span></div></div>
                <div className="world-summary-card"><Users size={20}/><div><strong>{world.role?.replace("_"," ") || "member"}</strong><span>Your role</span></div></div>
              </aside>
            </div>
          </section>
        )}

        {activeTab === "entities" && (
          <section>
            <div className="world-section-heading">
              <div><h2>Entities</h2><p>Browse the entities already stored in this world.</p></div>
              {mode === "editor" && <button className="world-primary-button" type="button"><Plus size={16}/>New Entity</button>}
            </div>

            <label className="entity-search-box"><Search size={17}/><input type="search" value={entitySearch} onChange={e => setEntitySearch(e.target.value)} placeholder="Search entities..."/></label>

            <div className="entity-table">
              <div className="entity-table-head"><span>Name</span><span>Summary</span><span>Status</span></div>
              {isLoading ? (
                <div className="world-empty-state"><List size={30}/><h3>Loading entities...</h3></div>
              ) : filteredEntities.length ? filteredEntities.map(entity => (
                <article className="entity-table-row" key={entity.id}>
                  <strong>{entity.name}</strong><span>{entity.summary || "No summary"}</span><span className="entity-status-pill">Available</span>
                </article>
              )) : (
                <div className="world-empty-state"><List size={30}/><h3>No entities found</h3><p>{entitySearch ? "No entities match your search." : "This world does not have any entities yet."}</p></div>
              )}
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
