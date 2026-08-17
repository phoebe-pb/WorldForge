import { FormEvent } from "react";
import { BookOpen, Pencil, Plus, Search, Settings, Trash2 } from "lucide-react";

import { Entity, EntityType, World, WorldRole } from "../types";

type WorldManagementProps = {
  ownedWorlds: World[];
  editableWorlds: World[];
  viewOnlyWorlds: World[];
  selectedWorld: World | null;
  entityTypes: EntityType[];
  entities: Entity[];
  searchQuery: string;
  roleFilter: "all" | WorldRole;
  isSubmitting: boolean;
  onSearchChange: (query: string) => void;
  onRoleFilterChange: (role: "all" | WorldRole) => void;
  onSelectWorld: (world: World) => void;
  onDeleteWorld: (world: World) => void;
  onCreateEntity: (event: FormEvent<HTMLFormElement>) => void;
  onEditEntity: (entity: Entity) => void;
  onDeleteEntity: (entity: Entity) => void;
};

export function WorldManagement({
  ownedWorlds,
  editableWorlds,
  viewOnlyWorlds,
  selectedWorld,
  entityTypes,
  entities,
  searchQuery,
  roleFilter,
  isSubmitting,
  onSearchChange,
  onRoleFilterChange,
  onSelectWorld,
  onDeleteWorld,
  onCreateEntity,
  onEditEntity,
  onDeleteEntity,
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
            <input value={searchQuery} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search worlds" />
          </label>
          <select value={roleFilter} onChange={(event) => onRoleFilterChange(event.target.value as "all" | WorldRole)}>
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
          <WorldGroup
            title="Editable worlds"
            worlds={editableWorlds}
            selectedWorld={selectedWorld}
            emptyText="Worlds shared with you as editor will appear here."
            onSelectWorld={onSelectWorld}
          />
          <WorldGroup
            title="View-only worlds"
            worlds={viewOnlyWorlds}
            selectedWorld={selectedWorld}
            emptyText="Worlds shared with you as viewer will appear here."
            onSelectWorld={onSelectWorld}
          />
        </div>
        <div className="world-detail">
          {selectedWorld ? (
            <>
              <div className="detail-heading">
                <div>
                  <span className="role-pill">{formatRole(selectedWorld.role)}</span>
                  <h2>{selectedWorld.name}</h2>
                  <p>{selectedWorld.description || "No description yet."}</p>
                </div>
                {(selectedWorld.role === "owner" || selectedWorld.role === "co_owner") && (
                  <button className="danger-button" onClick={() => onDeleteWorld(selectedWorld)} disabled={isSubmitting}>
                    <Trash2 size={16} /> Delete world
                  </button>
                )}
              </div>
              <section className="entity-tools">
                <div className="mini-heading">
                  <Settings size={16} />
                  <span>Entity setup</span>
                </div>
                <div className="entity-type-list">
                  {entityTypes.map((type) => <span key={type.id}>{type.name}</span>)}
                </div>
                <form className="entity-form" onSubmit={onCreateEntity}>
                  <select name="entity_type_id" required>
                    {entityTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                  </select>
                  <input name="name" placeholder="Entity name" required />
                  <input name="summary" placeholder="Short summary" />
                  <textarea name="body" placeholder="Lore, notes, history, constraints" />
                  <button type="submit" disabled={isSubmitting}><Plus size={16} /> Add entity</button>
                </form>
              </section>
              <section className="entity-list">
                {entities.map((entity) => (
                  <article key={entity.id}>
                    <div className="entity-card-header">
                      <h3>{entity.name}</h3>
                      <div className="icon-actions">
                        <button type="button" aria-label={`Edit ${entity.name}`} title="Edit entity" onClick={() => onEditEntity(entity)}>
                          <Pencil size={15} />
                        </button>
                        <button type="button" aria-label={`Delete ${entity.name}`} title="Delete entity" className="icon-danger" onClick={() => onDeleteEntity(entity)}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                    <p>{entity.summary || "No summary yet."}</p>
                  </article>
                ))}
                {!entities.length && <p className="empty-note">No entities yet. Add the first character, location, faction, item, or event.</p>}
              </section>
            </>
          ) : (
            <div className="empty"><BookOpen aria-hidden="true" /> Select or create a world to begin.</div>
          )}
        </div>
      </section>
    </>
  );
}

type WorldGroupProps = {
  title: string;
  worlds: World[];
  selectedWorld: World | null;
  emptyText?: string;
  onSelectWorld: (world: World) => void;
};

function WorldGroup({
  title,
  worlds,
  selectedWorld,
  emptyText = "No worlds in this group yet.",
  onSelectWorld,
}: WorldGroupProps) {
  return (
    <section className="world-group">
      <h2>{title}</h2>
      {worlds.map((world) => (
        <button key={world.id} className={selectedWorld?.id === world.id ? "world-card active" : "world-card"} onClick={() => onSelectWorld(world)}>
          <span>{world.name}</span>
          <small>{world.description || "No description yet."}</small>
        </button>
      ))}
      {!worlds.length && <p className="empty-note">{emptyText}</p>}
    </section>
  );
}

function formatRole(role?: WorldRole) {
  if (!role) return "unknown";
  return role.replace("_", " ");
}
