import { FormEvent, useEffect, useState } from "react";
import { BookOpen, GitBranch, Plus, Search, Share2, Settings, Trash2 } from "lucide-react";

import { Entity, EntityType, World, WorldRole } from "../types";
import { formatRole, formatVisibility } from "../utils/format";

type WorldManagementProps = {
  editableWorlds: World[];
  entities: Entity[];
  entityTypes: EntityType[];
  isSubmitting: boolean;
  isWorldLoading: boolean;
  ownedWorlds: World[];
  roleFilter: "all" | WorldRole;
  searchQuery: string;
  selectedWorld: World | null;
  viewOnlyWorlds: World[];
  onCreateEntity: (event: FormEvent<HTMLFormElement>) => void;
  onDeleteWorld: (world: World) => void;
  onOpenEntity: (entity: Entity) => void;
  onOpenAccessSettings: (world: World) => void;
  onOpenKnowledgeGraph: (world: World) => void;
  onRequestEditAccess: (world: World) => void;
  onSelectWorld: (world: World) => void;
  onSetRoleFilter: (role: "all" | WorldRole) => void;
  onSetSearchQuery: (query: string) => void;
};

export function WorldManagement({
  editableWorlds,
  entities,
  entityTypes,
  isSubmitting,
  isWorldLoading,
  ownedWorlds,
  roleFilter,
  searchQuery,
  selectedWorld,
  viewOnlyWorlds,
  onCreateEntity,
  onDeleteWorld,
  onOpenEntity,
  onOpenAccessSettings,
  onOpenKnowledgeGraph,
  onRequestEditAccess,
  onSelectWorld,
  onSetRoleFilter,
  onSetSearchQuery,
}: WorldManagementProps) {
  return (
    <>
      <header className="workspace-header">
        <div>
          <h1>World Management</h1>
          <p>Search worlds, filter by role, open a world, add entities, or delete worlds you own.</p>
        </div>
        <div className="search-row">
          <label className="search-box">
            <Search size={16} />
            <input value={searchQuery} onChange={(event) => onSetSearchQuery(event.target.value)} placeholder="Search worlds" />
          </label>
          <select value={roleFilter} onChange={(event) => onSetRoleFilter(event.target.value as typeof roleFilter)}>
            <option value="all">All roles</option>
            <option value="owner">Owner</option>
            <option value="co_owner">Co-owner</option>
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
        </div>
      </header>
      <section className="world-layout">
        <div className="world-column">
          <WorldGroup title="Owned worlds" worlds={ownedWorlds} selectedWorld={selectedWorld} onSelectWorld={onSelectWorld} />
          <WorldGroup title="Editable worlds" worlds={editableWorlds} selectedWorld={selectedWorld} emptyText="Worlds shared with you as editor will appear here." onSelectWorld={onSelectWorld} />
          <WorldGroup title="View-only worlds" worlds={viewOnlyWorlds} selectedWorld={selectedWorld} emptyText="Worlds shared with you as viewer will appear here." onSelectWorld={onSelectWorld} />
        </div>
        <div className="world-detail">
          {selectedWorld ? (
            <WorldDetail
              entities={entities}
              entityTypes={entityTypes}
              isSubmitting={isSubmitting}
              isWorldLoading={isWorldLoading}
              world={selectedWorld}
              onCreateEntity={onCreateEntity}
              onDeleteWorld={onDeleteWorld}
              onOpenEntity={onOpenEntity}
              onOpenAccessSettings={onOpenAccessSettings}
              onOpenKnowledgeGraph={onOpenKnowledgeGraph}
              onRequestEditAccess={onRequestEditAccess}
            />
          ) : (
            <div className="empty"><BookOpen aria-hidden="true" /> Select or create a world to begin.</div>
          )}
        </div>
      </section>
    </>
  );
}

function WorldDetail({
  entities,
  entityTypes,
  isSubmitting,
  isWorldLoading,
  world,
  onCreateEntity,
  onDeleteWorld,
  onOpenEntity,
  onOpenAccessSettings,
  onOpenKnowledgeGraph,
  onRequestEditAccess,
}: {
  entities: Entity[];
  entityTypes: EntityType[];
  isSubmitting: boolean;
  isWorldLoading: boolean;
  world: World;
  onCreateEntity: (event: FormEvent<HTMLFormElement>) => void;
  onDeleteWorld: (world: World) => void;
  onOpenEntity: (entity: Entity) => void;
  onOpenAccessSettings: (world: World) => void;
  onOpenKnowledgeGraph: (world: World) => void;
  onRequestEditAccess: (world: World) => void;
}) {
  const [selectedEntityTypeId, setSelectedEntityTypeId] = useState("");

  useEffect(() => {
    if (!entityTypes.some((type) => type.id === selectedEntityTypeId)) {
      setSelectedEntityTypeId(entityTypes[0]?.id ?? "");
    }
  }, [entityTypes, selectedEntityTypeId]);

  const selectedEntityType = entityTypes.find((type) => type.id === selectedEntityTypeId);

  return (
    <>
      <div className="detail-heading">
        <div>
          {world.cover_page_image_url && (
            <img className="world-cover-detail" src={world.cover_page_image_url} alt={`Cover for ${world.name}`} />
          )}
          <span className="role-pill">{formatRole(world.role)}</span>
          <span className="visibility-pill">{formatVisibility(world.visibility)}</span>
          <h2>{world.name}</h2>
          <p>{world.description || "No description yet."}</p>
        </div>
        <div className="detail-actions">
          <button onClick={() => onOpenKnowledgeGraph(world)}>
            <Share2 size={16} /> Open knowledge graph
          </button>
          {(world.role === "owner" || world.role === "co_owner") && (
            <>
              <button onClick={() => onOpenAccessSettings(world)} disabled={isSubmitting}>
                <Settings size={16} /> Access
              </button>
              <button className="danger-button" onClick={() => onDeleteWorld(world)} disabled={isSubmitting}>
                <Trash2 size={16} /> Delete world
              </button>
            </>
          )}
          {world.visibility === "public_collaborate" && world.role === "viewer" && (
            <button onClick={() => onRequestEditAccess(world)} disabled={isSubmitting}>
              <GitBranch size={16} /> Request edit access
            </button>
          )}
        </div>
      </div>
      {isWorldLoading ? (
        <div className="world-loading">Loading world content...</div>
      ) : (
        <>
          <section className="entity-tools">
            <div className="mini-heading">
              <Settings size={16} />
              <span>Entity setup</span>
            </div>
            <div className="entity-type-list">
              {entityTypes.map((type) => (
                <span key={type.id}>
                  <i className="entity-type-color" style={{ backgroundColor: type.color }} aria-hidden="true" />
                  {type.name}
                </span>
              ))}
            </div>
            {world.role !== "viewer" ? (
              <form className="entity-form" onSubmit={onCreateEntity}>
                <select
                  name="entity_type_id"
                  required
                  value={selectedEntityTypeId}
                  onChange={(event) => setSelectedEntityTypeId(event.target.value)}
                >
                  {entityTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                </select>
                <input name="name" placeholder="Entity name" required />
                <input name="summary" placeholder="Short summary" />
                {selectedEntityType?.type_kind !== "custom" && (
                  <textarea name="body" placeholder="Lore, notes, history, constraints" />
                )}
                <button type="submit" disabled={isSubmitting}><Plus size={16} /> Add entity</button>
              </form>
            ) : (
              <p className="empty-note">This world is view-only for you.</p>
            )}
          </section>
          <section className="entity-list">
            {entities.map((entity) => (
              <article key={entity.id}>
                <h3>{entity.name}</h3>
                <small>{entityTypes.find((type) => type.id === entity.entity_type_id)?.name ?? "Unknown type"}</small>
                <p>{entity.summary || "No summary yet."}</p>
                <button type="button" className="entity-open-button" onClick={() => onOpenEntity(entity)}>
                  {world.role === "viewer" ? "View details" : "Open / edit"}
                </button>
              </article>
            ))}
            {!entities.length && <p className="empty-note">No entities yet. Add the first character, location, faction, organisation, or item.</p>}
          </section>
        </>
      )}
    </>
  );
}

function WorldGroup({
  emptyText = "No worlds in this group yet.",
  selectedWorld,
  title,
  worlds,
  onSelectWorld,
}: {
  emptyText?: string;
  selectedWorld: World | null;
  title: string;
  worlds: World[];
  onSelectWorld: (world: World) => void;
}) {
  return (
    <section className="world-group">
      <h2>{title}</h2>
      {worlds.map((world) => (
        <button key={world.id} className={selectedWorld?.id === world.id ? "world-card active" : "world-card"} onClick={() => onSelectWorld(world)}>
          {world.cover_page_image_url && (
            <img className="world-card-cover" src={world.cover_page_image_url} alt="" />
          )}
          <span>{world.name}</span>
          <small>{world.description || "No description yet."}</small>
          <small>Updated {new Date(world.updated_at).toLocaleDateString()}</small>
        </button>
      ))}
      {!worlds.length && <p className="empty-note">{emptyText}</p>}
    </section>
  );
}
