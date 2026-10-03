import { FormEvent, useMemo, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Globe2, Lock, MoreHorizontal, Search, Settings2, Share2, Trash2, Users, X } from "lucide-react";
import { Entity, EntityType, View, World, WorldRole } from "../types";
import { AppTopBar } from "../components/AppTopBar";
import { WorldCoverImage } from "../components/WorldCover";
import { formatVisibility, isCollaborationEnabled, isWorldPublic } from "../utils/format";

type Props = {
  editableWorlds: World[]; entities: Entity[]; entityTypes: EntityType[]; isSubmitting: boolean; isWorldLoading: boolean;
  ownedWorlds: World[]; roleFilter: "all" | WorldRole; searchQuery: string; selectedWorld: World | null; viewOnlyWorlds: World[];
  onCreateEntity: (event: FormEvent<HTMLFormElement>) => void; onDeleteWorld: (world: World) => void;
  onOpenEntity: (entity: Entity) => void;
  onOpenCreateWorld: () => void;
  onOpenAccessSettings: (world: World) => void; onOpenKnowledgeGraph: (world: World) => void; onOpenWorld: (world: World) => void;
  onRequestEditAccess: (world: World) => void; onSelectWorld: (world: World) => void;
  onSetRoleFilter: (role: "all" | WorldRole) => void; onSetSearchQuery: (query: string) => void;
  unreadNotificationCount: number; onSetActiveView: (view: View) => void;
  isGuest?: boolean;
};

type Tab = "all" | "owned" | "collaborating" | "public";
type SortMode = "default" | "name-asc" | "name-desc";
const covers = ["worlds-cover-one", "worlds-cover-two", "worlds-cover-three", "worlds-cover-four", "worlds-cover-five"];

export function WorldManagement({ editableWorlds, entities, entityTypes, isSubmitting, ownedWorlds, roleFilter, searchQuery, selectedWorld, viewOnlyWorlds, onDeleteWorld, onOpenAccessSettings, onOpenCreateWorld, onOpenKnowledgeGraph, onOpenWorld, onRequestEditAccess, onSelectWorld, onSetRoleFilter, onSetSearchQuery, unreadNotificationCount, onSetActiveView, isGuest = false }: Props) {
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<SortMode>("default");
  const [page, setPage] = useState(1);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const worldCoverClasses = useMemo(() => {
    const classes = new Map<string, string>();
    [...ownedWorlds, ...editableWorlds, ...viewOnlyWorlds].forEach((world) => {
      if (!classes.has(world.id)) classes.set(world.id, covers[classes.size % covers.length]);
    });
    return classes;
  }, [ownedWorlds, editableWorlds, viewOnlyWorlds]);
  const worlds = useMemo(() => {
    const map = new Map<string, World>();
    [...ownedWorlds, ...editableWorlds, ...viewOnlyWorlds].forEach((world) => map.set(world.id, world));
    let list = Array.from(map.values());
    if (tab === "all" && !isGuest) list = list.filter((world) => world.is_member !== false);
    if (tab === "owned") list = list.filter((world) => world.role === "owner" || world.role === "co_owner");
    if (tab === "collaborating") list = list.filter((world) => world.is_member !== false && (world.role === "editor" || world.role === "viewer"));
    if (tab === "public") list = list.filter((world) => isWorldPublic(world.visibility));
    if (sort === "name-asc") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "name-desc") list = [...list].sort((a, b) => b.name.localeCompare(a.name));
    return list;
  }, [tab, sort, ownedWorlds, editableWorlds, viewOnlyWorlds, isGuest]);
  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(worlds.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visible = worlds.slice((safePage - 1) * pageSize, safePage * pageSize);
  const roleLabel = (world: World) => world.role === "owner" ? "Owner" : world.role === "co_owner" ? "Co-owner" : world.role === "editor" ? "Editor" : world.role === "viewer" ? "Viewer" : "Member";
  const canManage = selectedWorld?.role === "owner" || selectedWorld?.role === "co_owner";
  const canDelete = selectedWorld?.role === "owner";

  return <div className="worlds-page-shell">
    <AppTopBar unreadNotificationCount={unreadNotificationCount} onSetActiveView={onSetActiveView} />
    <div className="worlds-page"><section className="worlds-main">
    <div className="worlds-heading"><h1>{isGuest ? "Explore Worlds" : "My Worlds"}</h1><p>{isGuest ? "Browse public worlds as a guest." : "Manage and access all the worlds you own or contribute to."}</p></div>
    {!isGuest && <div className="world-tabs">{([["all", "All Worlds"], ["owned", "Owned by me"], ["collaborating", "Collaborating"], ["public", "Public world"]] as [Tab, string][]).map(([id, label]) => <button key={id} type="button" className={tab === id ? "active" : ""} onClick={() => { setTab(id); setPage(1); }}>{label}</button>)}</div>}
    <div className="worlds-toolbar"><label className="worlds-search"><Search size={17} /><input type="search" value={searchQuery} placeholder="Search worlds..." onChange={(event) => { onSetSearchQuery(event.target.value); setPage(1); }} /></label><label className="worlds-sort"><span>Sort:</span><select value={sort} onChange={(event) => { setSort(event.target.value as SortMode); setPage(1); }}><option value="default">Default order</option><option value="name-asc">Name A-Z</option><option value="name-desc">Name Z-A</option></select></label></div>
    {visible.length ? <div className="worlds-card-grid">{visible.map((world) => <button key={world.id} type="button" className={`worlds-card ${selectedWorld?.id === world.id ? "selected" : ""}`} onClick={() => { onSelectWorld(world); setIsDetailOpen(true); }}><WorldCoverImage world={world} className={`worlds-card-image ${worldCoverClasses.get(world.id) ?? covers[0]}`}><span className={`worlds-visibility-badge ${world.visibility}`}>{isWorldPublic(world.visibility) ? <Globe2 size={11} /> : <Lock size={11} />}{formatVisibility(world.visibility)}</span><span className="worlds-card-menu"><MoreHorizontal size={16} /></span></WorldCoverImage><div className="worlds-card-content"><h2>{world.name}</h2><p>{world.description || "No description has been added to this world yet."}</p><div className="worlds-card-footer"><span>{roleLabel(world)}</span><span>Open details</span></div></div></button>)}{!isGuest && <button type="button" className="worlds-create-placeholder" onClick={onOpenCreateWorld}><span>+</span><strong>Create New World</strong><small>Start building a new world.</small></button>}</div> : <div className="worlds-empty"><BookOpen size={28} /><h2>No worlds found</h2><p>{searchQuery ? "No worlds match your current search." : "There are no public worlds to explore yet."}</p></div>}
    {pageCount > 1 && <div className="worlds-pagination"><button type="button" disabled={safePage === 1} onClick={() => setPage((pageNumber) => Math.max(1, pageNumber - 1))}><ChevronLeft size={15} /></button>{Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => <button key={number} type="button" className={safePage === number ? "active" : ""} onClick={() => setPage(number)}>{number}</button>)}<button type="button" disabled={safePage === pageCount} onClick={() => setPage((pageNumber) => Math.min(pageCount, pageNumber + 1))}><ChevronRight size={15} /></button></div>}
  </section>
  {selectedWorld && isDetailOpen && <aside className="worlds-detail-panel"><div className="worlds-detail-header"><h2>{selectedWorld.name}</h2><button type="button" className="worlds-detail-close" onClick={() => setIsDetailOpen(false)} aria-label="Close world details"><X size={18} /></button></div><WorldCoverImage world={selectedWorld} className={`worlds-detail-image ${worldCoverClasses.get(selectedWorld.id) ?? covers[0]}`} /><div className="worlds-detail-actions"><button type="button" className="worlds-open-button" onClick={() => onOpenWorld(selectedWorld)}>Open World</button><button type="button" className="worlds-icon-action" onClick={() => onOpenKnowledgeGraph(selectedWorld)} title="Open knowledge graph"><Share2 size={17} /></button>{canManage && <button type="button" className="worlds-icon-action" onClick={() => onOpenAccessSettings(selectedWorld)} title="World access settings"><Settings2 size={17} /></button>}</div><section className="worlds-detail-section"><h3>Overview</h3><p>{selectedWorld.description || "No description has been added to this world yet."}</p></section><dl className="worlds-detail-list"><div><dt>Visibility</dt><dd>{formatVisibility(selectedWorld.visibility)}</dd></div><div><dt>Collaboration</dt><dd>{isCollaborationEnabled(selectedWorld.visibility) ? "Enabled" : "Disabled"}</dd></div><div><dt>Your role</dt><dd>{isGuest ? "Guest viewer" : roleLabel(selectedWorld)}</dd></div><div><dt>Entities</dt><dd>{entities.length}</dd></div><div><dt>Entity types</dt><dd>{entityTypes.length}</dd></div></dl><section className="worlds-collaboration-summary"><div><Users size={17} /><h3>Access</h3></div><p>{canManage ? "You can manage this world's collaborators." : `You currently have ${isGuest ? "guest viewer" : roleLabel(selectedWorld).toLowerCase()} access.`}</p>{canManage && <button type="button" onClick={() => onOpenAccessSettings(selectedWorld)}>Manage access</button>}{isWorldPublic(selectedWorld.visibility) && isCollaborationEnabled(selectedWorld.visibility) && selectedWorld.role === "viewer" && <button type="button" onClick={() => onRequestEditAccess(selectedWorld)}>Request edit access</button>}</section>{canDelete && <div className="worlds-danger-zone"><button type="button" disabled={isSubmitting} onClick={() => onDeleteWorld(selectedWorld)}><Trash2 size={15} />Delete world</button></div>}</aside>}
  </div>
  </div>;
}
