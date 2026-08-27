import { useMemo, useState } from "react";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Globe2,
  Lock,
  MoreHorizontal,
  Search,
  Settings2,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Entity, EntityType, World, WorldRole } from "../types";

type Props = {
  editableWorlds: World[];
  entities: Entity[];
  entityTypes: EntityType[];
  isSubmitting: boolean;
  ownedWorlds: World[];
  roleFilter: "all" | WorldRole;
  searchQuery: string;
  selectedWorld: World | null;
  viewOnlyWorlds: World[];
  onCreateEntity: (event: React.FormEvent<HTMLFormElement>) => void;
  onDeleteWorld: (world: World) => void;
  onOpenAccessSettings: (world: World) => void;
  onSelectWorld: (world: World) => void;
  onSetRoleFilter: (role: "all" | WorldRole) => void;
  onSetSearchQuery: (query: string) => void;
};

type Tab = "all" | "owned" | "collaborating" | "public";
type SortMode = "default" | "name-asc" | "name-desc";
const covers = ["worlds-cover-one","worlds-cover-two","worlds-cover-three","worlds-cover-four","worlds-cover-five"];

export function WorldManagement({
  editableWorlds, entities, entityTypes, isSubmitting, ownedWorlds,
  searchQuery, selectedWorld, viewOnlyWorlds, onDeleteWorld,
  onOpenAccessSettings, onSelectWorld, onSetSearchQuery,
}: Props) {
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<SortMode>("default");
  const [page, setPage] = useState(1);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const worlds = useMemo(() => {
    const map = new Map<string, World>();
    [...ownedWorlds, ...editableWorlds, ...viewOnlyWorlds].forEach(w => map.set(w.id, w));
    let list = Array.from(map.values());
    if (tab === "owned") list = list.filter(w => w.role === "owner" || w.role === "co_owner");
    if (tab === "collaborating") list = list.filter(w => w.role === "editor" || w.role === "viewer");
    if (tab === "public") list = list.filter(w => w.visibility === "public");
    if (sort === "name-asc") list = [...list].sort((a,b) => a.name.localeCompare(b.name));
    if (sort === "name-desc") list = [...list].sort((a,b) => b.name.localeCompare(a.name));
    return list;
  }, [tab, sort, ownedWorlds, editableWorlds, viewOnlyWorlds]);

  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(worlds.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visible = worlds.slice((safePage - 1) * pageSize, safePage * pageSize);

  const roleLabel = (w: World) =>
    w.role === "owner" ? "Owner" :
    w.role === "co_owner" ? "Co-owner" :
    w.role === "editor" ? "Editor" :
    w.role === "viewer" ? "Viewer" : "Member";

  const canManage = selectedWorld?.role === "owner" || selectedWorld?.role === "co_owner";

  return (
    <div className="worlds-page">
      <section className="worlds-main">
        <div className="worlds-heading">
          <h1>My Worlds</h1>
          <p>Manage and access all the worlds you own or contribute to.</p>
        </div>

        <div className="world-tabs">
          {([
            ["all","All Worlds"], ["owned","Owned by me"],
            ["collaborating","Collaborating"], ["public","Public world"]
          ] as [Tab,string][]).map(([id,label]) => (
            <button key={id} type="button" className={tab === id ? "active" : ""} onClick={() => { setTab(id); setPage(1); }}>
              {label}
            </button>
          ))}
        </div>

        <div className="worlds-toolbar">
          <label className="worlds-search">
            <Search size={17} />
            <input type="search" value={searchQuery} placeholder="Search worlds..." onChange={e => { onSetSearchQuery(e.target.value); setPage(1); }} />
          </label>
          <label className="worlds-sort">
            <span>Sort:</span>
            <select value={sort} onChange={e => { setSort(e.target.value as SortMode); setPage(1); }}>
              <option value="default">Default order</option>
              <option value="name-asc">Name A–Z</option>
              <option value="name-desc">Name Z–A</option>
            </select>
          </label>
        </div>

        {visible.length ? (
          <div className="worlds-card-grid">
            {visible.map((world, i) => (
              <button key={world.id} type="button" className={`worlds-card ${selectedWorld?.id === world.id ? "selected" : ""}`} onClick={() => {onSelectWorld(world);setIsDetailOpen(true);}}>
                <div className={`worlds-card-image ${covers[i % covers.length]}`}>
                  <span className={`worlds-visibility-badge ${world.visibility}`}>
                    {world.visibility === "public" ? <Globe2 size={11}/> : <Lock size={11}/>}
                    {world.visibility}
                  </span>
                  <span className="worlds-card-menu"><MoreHorizontal size={16}/></span>
                </div>
                <div className="worlds-card-content">
                  <h2>{world.name}</h2>
                  <p>{world.description || "No description has been added to this world yet."}</p>
                  <div className="worlds-card-footer">
                    <span>{roleLabel(world)}</span>
                    <span>Open details</span>
                  </div>
                </div>
              </button>
            ))}

            <div className="worlds-create-placeholder">
              <span>+</span>
              <strong>Create New World</strong>
              <small>Use the Create New World button in the sidebar.</small>
            </div>
          </div>
        ) : (
          <div className="worlds-empty">
            <BookOpen size={28}/>
            <h2>No worlds found</h2>
            <p>{searchQuery ? "No worlds match your current search." : "There are no worlds in this category yet."}</p>
          </div>
        )}

        {pageCount > 1 && (
          <div className="worlds-pagination">
            <button type="button" disabled={safePage === 1} onClick={() => setPage(p => Math.max(1, p-1))}><ChevronLeft size={15}/></button>
            {Array.from({length:pageCount},(_,i)=>i+1).map(n => (
              <button key={n} type="button" className={safePage === n ? "active" : ""} onClick={() => setPage(n)}>{n}</button>
            ))}
            <button type="button" disabled={safePage === pageCount} onClick={() => setPage(p => Math.min(pageCount, p+1))}><ChevronRight size={15}/></button>
          </div>
        )}
      </section>

      {selectedWorld && isDetailOpen && (
        <aside className="worlds-detail-panel">
          <div className="worlds-detail-header">
            <h2>{selectedWorld.name}</h2>

            <button
              type="button"
              className="worlds-detail-close"
              onClick={() => setIsDetailOpen(false)}
              aria-label="Close world details"
            >
              <X size={18} />
            </button>
          </div>

        <div className="worlds-detail-image worlds-cover-one" />

        <div className="worlds-detail-actions">
          <button
            type="button"
            className="worlds-open-button"
            onClick={() => onSelectWorld(selectedWorld)}
          >
            Open World
          </button>

          {canManage && (
            <button
              type="button"
              className="worlds-icon-action"
              onClick={() => onOpenAccessSettings(selectedWorld)}
              title="World access settings"
            >
              <Settings2 size={17} />
            </button>
          )}
        </div>

        <section className="worlds-detail-section">
          <h3>Overview</h3>

          <p>
            {selectedWorld.description ||
              "No description has been added to this world yet."}
          </p>
        </section>

        <dl className="worlds-detail-list">
          <div>
            <dt>Visibility</dt>
            <dd>{selectedWorld.visibility}</dd>
          </div>

          <div>
            <dt>Your role</dt>
            <dd>{roleLabel(selectedWorld)}</dd>
          </div>

          <div>
            <dt>Entities</dt>
            <dd>{entities.length}</dd>
          </div>

          <div>
            <dt>Entity types</dt>
            <dd>{entityTypes.length}</dd>
          </div>
        </dl>

            <section className="worlds-collaboration-summary">
              <div>
                <Users size={17} />
                <h3>Access</h3>
              </div>

              <p>
                {canManage
                  ? "You can manage this world's visibility and collaborators."
                  : `You currently have ${roleLabel(
                      selectedWorld
                    ).toLowerCase()} access.`}
              </p>

              {canManage && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenAccessSettings(selectedWorld)
                  }
                >
                  Manage access
                </button>
              )}
            </section>

            {canManage && (
              <div className="worlds-danger-zone">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onDeleteWorld(selectedWorld)}
                >
                  <Trash2 size={15} />
                  Delete world
                </button>
              </div>
            )}
          </aside>
    )}
    </div>
  );
}
