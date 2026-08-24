import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import {
  Bot,
  BookOpen,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Network,
  Plus,
  Search,
  Settings,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api";

type View = "home" | "worlds" | "agent" | "graph" | "collaboration";
type WorldRole = "owner" | "co_owner" | "editor" | "viewer";
type WorldVisibility = "private" | "public";

type World = {
  id: string;
  name: string;
  description: string;
  visibility: WorldVisibility;
  role?: WorldRole;
};

type EntityType = {
  id: string;
  name: string;
};

type Entity = {
  id: string;
  name: string;
  summary: string;
};

const navItems: Array<{ id: View; label: string; icon: typeof LayoutDashboard }> = [
  { id: "home", label: "Dashboard", icon: LayoutDashboard },
  { id: "worlds", label: "World Management", icon: BookOpen },
  { id: "agent", label: "AI Agent", icon: Bot },
  { id: "graph", label: "Knowledge Graph", icon: Network },
  { id: "collaboration", label: "Collaboration", icon: Users },
];

function App() {
  const [token, setToken] = useState(localStorage.getItem("access_token") ?? "");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [activeView, setActiveView] = useState<View>("home");
  const [worlds, setWorlds] = useState<World[]>([]);
  const [selectedWorld, setSelectedWorld] = useState<World | null>(null);
  const [entityTypes, setEntityTypes] = useState<EntityType[]>([]);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [message, setMessage] = useState("");
  const [workspaceMessage, setWorkspaceMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | WorldRole>("all");
  const [totalWorldCount, setTotalWorldCount] = useState(0);
  const [accessWorld, setAccessWorld] = useState<World | null>(null);
  const [accessVisibility, setAccessVisibility] = useState<WorldVisibility>("private");
  const [accessViewerEmails, setAccessViewerEmails] = useState("");
  const [accessEditorEmails, setAccessEditorEmails] = useState("");
  const [accessCoOwnerEmails, setAccessCoOwnerEmails] = useState("");

  useEffect(() => {
    if (token) {
      loadWorlds();
    }
  }, [token]);

  const filteredWorlds = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return worlds.filter((world) => {
      const matchesQuery =
        !query ||
        world.name.toLowerCase().includes(query) ||
        world.description.toLowerCase().includes(query);
      const matchesRole = roleFilter === "all" || world.role === roleFilter;
      return matchesQuery && matchesRole;
    });
  }, [roleFilter, searchQuery, worlds]);

  const ownedWorlds = filteredWorlds.filter((world) => world.role === "owner" || world.role === "co_owner");
  const editableWorlds = filteredWorlds.filter((world) => world.role === "editor");
  const viewOnlyWorlds = filteredWorlds.filter((world) => world.role === "viewer");

  function clearSession(reason = "") {
    localStorage.removeItem("access_token");
    setToken("");
    setWorlds([]);
    setTotalWorldCount(0);
    setSelectedWorld(null);
    setEntityTypes([]);
    setEntities([]);
    setActiveView("home");
    setWorkspaceMessage("");
    setMessage(reason);
    closeAccessSettings();
  }

  async function api(path: string, options: RequestInit = {}) {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
    if (!response.ok) {
      if (response.status === 401 && !path.startsWith("/auth/")) {
        const sessionMessage = "Your session has expired. Please log in again.";
        clearSession(sessionMessage);
        throw new Error(sessionMessage);
      }
      const detail = await response.json().catch(() => ({}));
      throw new Error(formatApiError(detail.detail, response.statusText));
    }
    if (response.status === 204) return null;
    return response.json();
  }

  function formatApiError(detail: unknown, fallback: string) {
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((item) => item?.msg ?? item?.message)
        .filter(Boolean)
        .join(". ");
    }
    return fallback;
  }

  function getPasswordError(password: string) {
    if (password.length < 8) return "Password must be at least 8 characters long.";
    if (!/[a-z]/.test(password)) return "Password must include a lowercase letter.";
    if (!/[A-Z]/.test(password)) return "Password must include an uppercase letter.";
    if (!/[0-9]/.test(password)) return "Password must include a number.";
    return "";
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get("password"));
    const confirmPassword = String(data.get("confirm_password") || "");
    const payload = {
      email: String(data.get("email")).trim(),
      password,
      display_name: String(data.get("display_name") || data.get("email")),
    };
    if (mode === "register") {
      const passwordError = getPasswordError(password);
      if (passwordError) {
        setMessage(passwordError);
        return;
      }
      if (password !== confirmPassword) {
        setMessage("Passwords do not match.");
        return;
      }
    }
    try {
      setIsSubmitting(true);
      setMessage("");
      if (mode === "register") {
        await api("/auth/register", { method: "POST", body: JSON.stringify(payload) });
      }
      const result = await api("/auth/login", { method: "POST", body: JSON.stringify(payload) });
      localStorage.setItem("access_token", result.access_token);
      setToken(result.access_token);
      setMessage("");
      form.reset();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Authentication failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function resetLocalPassword(form: HTMLFormElement | null) {
    if (!form) return;
    const data = new FormData(form);
    const password = String(data.get("password"));
    const passwordError = getPasswordError(password);
    if (passwordError) {
      setMessage(passwordError);
      return;
    }
    try {
      setIsSubmitting(true);
      setMessage("");
      const result = await api("/auth/local-reset-password", {
        method: "POST",
        body: JSON.stringify({
          email: String(data.get("email")).trim(),
          password,
        }),
      });
      localStorage.setItem("access_token", result.access_token);
      setToken(result.access_token);
      form.reset();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not reset local password");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function loadWorlds() {
    try {
      const result = await api("/worlds");
      const visibleWorlds = Array.isArray(result) ? result : result.worlds;
      setWorlds(visibleWorlds);
      setTotalWorldCount(Array.isArray(result) ? visibleWorlds.length : result.total_world_count);
      if (visibleWorlds.length && !selectedWorld) {
        await loadWorldDetails(visibleWorlds[0]);
      }
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : "Could not load worlds");
    }
  }

  async function selectWorld(world: World) {
    setActiveView("worlds");
    await loadWorldDetails(world);
  }

  async function loadWorldDetails(world: World) {
    try {
      setWorkspaceMessage("");
      setSelectedWorld(world);
      const [types, list] = await Promise.all([
        api(`/worlds/${world.id}/entity-types`),
        api(`/entities?world_id=${world.id}`),
      ]);
      setEntityTypes(types);
      setEntities(list);
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : "Could not load world");
    }
  }

  async function createWorld(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const visibility = String(data.get("visibility")) as WorldVisibility;
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      const world = await api("/worlds", {
        method: "POST",
        body: JSON.stringify({
          name: String(data.get("name")),
          description: String(data.get("description")),
          visibility,
          viewer_emails: parseEmailList(String(data.get("viewer_emails") || "")),
          editor_emails: parseEmailList(String(data.get("editor_emails") || "")),
          co_owner_emails: parseEmailList(String(data.get("co_owner_emails") || "")),
        }),
      });
      const ownedWorld = { ...world, role: world.role ?? "owner" };
      form.reset();
      setTotalWorldCount((current) => current + 1);
      setWorlds((current) => [ownedWorld, ...current]);
      await selectWorld(ownedWorld);
      setWorkspaceMessage(`Created world "${ownedWorld.name}".`);
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : "Could not create world");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteWorld(world: World) {
    if (world.role !== "owner" && world.role !== "co_owner") {
      setWorkspaceMessage("Only owners can delete a world.");
      return;
    }
    const confirmed = window.confirm(`Delete "${world.name}" and all of its entities?`);
    if (!confirmed) return;
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      await api(`/worlds/${world.id}`, { method: "DELETE" });
      setWorlds((current) => current.filter((item) => item.id !== world.id));
      setTotalWorldCount((current) => Math.max(0, current - 1));
      if (selectedWorld?.id === world.id) {
        setSelectedWorld(null);
        setEntityTypes([]);
        setEntities([]);
      }
      setWorkspaceMessage(`Deleted world "${world.name}".`);
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : "Could not delete world");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function createEntity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!selectedWorld || !entityTypes[0]) return;
    const data = new FormData(form);
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      const entity = await api("/entities", {
        method: "POST",
        body: JSON.stringify({
          world_id: selectedWorld.id,
          entity_type_id: String(data.get("entity_type_id")),
          name: String(data.get("name")),
          summary: String(data.get("summary")),
          body: String(data.get("body")),
        }),
      });
      form.reset();
      setEntities((current) => [entity, ...current]);
      setWorkspaceMessage(`Added entity "${entity.name}".`);
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : "Could not create entity");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function openAccessSettings(world: World) {
    try {
      setWorkspaceMessage("");
      const access = await api(`/worlds/${world.id}/access`);
      setAccessWorld(world);
      setAccessVisibility(access.visibility);
      setAccessViewerEmails(access.viewer_emails.join("\n"));
      setAccessEditorEmails(access.editor_emails.join("\n"));
      setAccessCoOwnerEmails(access.co_owner_emails.join("\n"));
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : "Could not load world access");
    }
  }

  function closeAccessSettings() {
    setAccessWorld(null);
    setAccessVisibility("private");
    setAccessViewerEmails("");
    setAccessEditorEmails("");
    setAccessCoOwnerEmails("");
  }

  async function updateWorldAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessWorld) return;
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      const world = await api(`/worlds/${accessWorld.id}/access`, {
        method: "PUT",
        body: JSON.stringify({
          visibility: accessVisibility,
          viewer_emails: parseEmailList(accessViewerEmails),
          editor_emails: parseEmailList(accessEditorEmails),
          co_owner_emails: parseEmailList(accessCoOwnerEmails),
        }),
      });
      setWorlds((current) => current.map((item) => (item.id === world.id ? world : item)));
      if (selectedWorld?.id === world.id) {
        setSelectedWorld(world);
      }
      closeAccessSettings();
      setWorkspaceMessage(`Updated access for "${world.name}".`);
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : "Could not update world access");
    } finally {
      setIsSubmitting(false);
    }
  }

  function logout() {
    clearSession();
  }

  function switchMode(nextMode: "login" | "register") {
    setMode(nextMode);
    setMessage("");
  }

  if (!token) {
    return (
      <main className="auth-shell">
        <section className="auth-panel">
          <BookOpen aria-hidden="true" />
          <h1>Worldbuilding Platform</h1>
          <div className="segmented">
            <button type="button" className={mode === "login" ? "active" : ""} onClick={() => switchMode("login")}>Login</button>
            <button type="button" className={mode === "register" ? "active" : ""} onClick={() => switchMode("register")}>Register</button>
          </div>
          <form key={mode} onSubmit={handleAuth} id="auth-form">
            {mode === "register" && <input name="display_name" placeholder="Display name" required />}
            <input name="email" type="email" placeholder="Email" required />
            <input name="password" type="password" placeholder={mode === "login" ? "Password or new local password" : "Password"} required />
            {mode === "register" && (
              <>
                <input name="confirm_password" type="password" placeholder="Enter password again" required />
                <p className="password-rule">Use at least 8 characters with uppercase, lowercase, and a number.</p>
              </>
            )}
            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Working..." : mode === "login" ? "Login" : "Create account"}
            </button>
            {mode === "login" && (
              <>
                <p className="password-rule">If this local test account will not log in, enter a new strong password and use reset.</p>
                <button type="button" className="secondary-action" disabled={isSubmitting} onClick={(event) => resetLocalPassword(event.currentTarget.form)}>
                  Reset local password
                </button>
              </>
            )}
          </form>
          {message && <p className="message">{message}</p>}
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside>
        <div className="brand"><BookOpen aria-hidden="true" /> Worldforge</div>
        <nav className="primary-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.id} className={activeView === item.id ? "active" : ""} onClick={() => setActiveView(item.id)}>
                <Icon size={16} /> {item.label}
              </button>
            );
          })}
        </nav>
        <form className="stack" onSubmit={createWorld}>
          <input name="name" placeholder="New world name" required />
          <textarea name="description" placeholder="World premise" />
          <select name="visibility" defaultValue="private" aria-label="World visibility">
            <option value="private">Private world</option>
            <option value="public">Public world</option>
          </select>
          <textarea name="viewer_emails" className="compact-textarea" placeholder="Viewer emails" />
          <textarea name="editor_emails" className="compact-textarea" placeholder="Editor emails" />
          <textarea name="co_owner_emails" className="compact-textarea" placeholder="Co-owner emails" />
          <button type="submit" disabled={isSubmitting}><Plus size={16} /> Create world</button>
        </form>
        {workspaceMessage && <p className="sidebar-message">{workspaceMessage}</p>}
        <button className="ghost" onClick={logout}><LogOut size={16} /> Logout</button>
      </aside>

      <section className="workspace">
        {activeView === "home" && renderHome()}
        {activeView === "worlds" && renderWorldManagement()}
        {activeView === "agent" && <ComingSoon icon={<Bot />} title="AI Agent Chatbot" text="This space will host world-aware AI discussion, lore brainstorming, and generated draft review." />}
        {activeView === "graph" && <ComingSoon icon={<Network />} title="Knowledge Graph" text="This area will visualize entity relationships and graph navigation once relationship APIs are expanded." />}
        {activeView === "collaboration" && <ComingSoon icon={<Users />} title="Collaboration Center" text="This area will show editor proposals, approvals, version history, and permission management." />}
      </section>
      {accessWorld && renderAccessModal()}
    </main>
  );

  function renderHome() {
    return (
      <>
        <header>
          <h1>Project Dashboard</h1>
          <p>Start from world management, AI agent discussion, knowledge graph, or collaboration workflows.</p>
        </header>
        <section className="feature-grid">
          <button className="feature-tile" onClick={() => setActiveView("worlds")}>
            <BookOpen />
            <span>World Management</span>
            <small>Create worlds, search them, manage roles, and define entities.</small>
          </button>
          <button className="feature-tile" onClick={() => setActiveView("agent")}>
            <Bot />
            <span>Ask AI Agent</span>
            <small>Reserved for context-aware lore generation and chatbot support.</small>
          </button>
          <button className="feature-tile" onClick={() => setActiveView("graph")}>
            <Network />
            <span>Knowledge Graph</span>
            <small>Reserved for visualizing entity relationships and tree layers.</small>
          </button>
          <button className="feature-tile" onClick={() => setActiveView("collaboration")}>
            <GitBranch />
            <span>Review Contributions</span>
            <small>Reserved for approvals, locks, version rollback, and editor workflow.</small>
          </button>
        </section>
        <section className="summary-strip">
          <div><strong>{totalWorldCount}</strong><span>Total worlds</span></div>
          <div><strong>{ownedWorlds.length}</strong><span>Owned</span></div>
          <div><strong>{editableWorlds.length}</strong><span>Editable</span></div>
          <div><strong>{viewOnlyWorlds.length}</strong><span>View only</span></div>
        </section>
      </>
    );
  }

  function renderWorldManagement() {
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
              <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search worlds" />
            </label>
            <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value as typeof roleFilter)}>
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
            <WorldGroup title="Owned worlds" worlds={ownedWorlds} />
            <WorldGroup title="Editable worlds" worlds={editableWorlds} emptyText="Worlds shared with you as editor will appear here." />
            <WorldGroup title="View-only worlds" worlds={viewOnlyWorlds} emptyText="Worlds shared with you as viewer will appear here." />
          </div>
          <div className="world-detail">
            {selectedWorld ? (
              <>
                <div className="detail-heading">
                  <div>
                    <span className="role-pill">{formatRole(selectedWorld.role)}</span>
                    <span className="visibility-pill">{selectedWorld.visibility}</span>
                    <h2>{selectedWorld.name}</h2>
                    <p>{selectedWorld.description || "No description yet."}</p>
                  </div>
                  {(selectedWorld.role === "owner" || selectedWorld.role === "co_owner") && (
                    <div className="detail-actions">
                      <button onClick={() => openAccessSettings(selectedWorld)} disabled={isSubmitting}>
                        <Settings size={16} /> Access
                      </button>
                      <button className="danger-button" onClick={() => deleteWorld(selectedWorld)} disabled={isSubmitting}>
                        <Trash2 size={16} /> Delete world
                      </button>
                    </div>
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
                  <form className="entity-form" onSubmit={createEntity}>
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
                      <h3>{entity.name}</h3>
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

  function WorldGroup({ title, worlds: groupWorlds, emptyText = "No worlds in this group yet." }: { title: string; worlds: World[]; emptyText?: string }) {
    return (
      <section className="world-group">
        <h2>{title}</h2>
        {groupWorlds.map((world) => (
          <button key={world.id} className={selectedWorld?.id === world.id ? "world-card active" : "world-card"} onClick={() => selectWorld(world)}>
            <span>{world.name}</span>
            <small>{world.description || "No description yet."}</small>
          </button>
        ))}
        {!groupWorlds.length && <p className="empty-note">{emptyText}</p>}
      </section>
    );
  }

  function renderAccessModal() {
    return (
      <div className="modal-backdrop" role="presentation" onMouseDown={closeAccessSettings}>
        <section className="modal" role="dialog" aria-modal="true" aria-labelledby="access-title" onMouseDown={(event) => event.stopPropagation()}>
          <div className="modal-heading">
            <div>
              <h2 id="access-title">World access</h2>
              <p>{accessWorld?.name}</p>
            </div>
            <button type="button" className="icon-button" onClick={closeAccessSettings} aria-label="Close access settings">
              <X size={18} />
            </button>
          </div>
          <form className="access-form" onSubmit={updateWorldAccess}>
            <label>
              Visibility
              <select value={accessVisibility} onChange={(event) => setAccessVisibility(event.target.value as WorldVisibility)}>
                <option value="private">Private world</option>
                <option value="public">Public world</option>
              </select>
            </label>
            <label>
              Viewers
              <textarea value={accessViewerEmails} onChange={(event) => setAccessViewerEmails(event.target.value)} placeholder="viewer@example.com" />
            </label>
            <label>
              Editors
              <textarea value={accessEditorEmails} onChange={(event) => setAccessEditorEmails(event.target.value)} placeholder="editor@example.com" />
            </label>
            <label>
              Co-owners
              <textarea value={accessCoOwnerEmails} onChange={(event) => setAccessCoOwnerEmails(event.target.value)} placeholder="coowner@example.com" />
            </label>
            <div className="modal-actions">
              <button type="button" className="secondary-action" onClick={closeAccessSettings}>Cancel</button>
              <button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save access"}</button>
            </div>
          </form>
        </section>
      </div>
    );
  }
}

function ComingSoon({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="coming-soon">
      {icon}
      <h1>{title}</h1>
      <p>{text}</p>
    </div>
  );
}

function formatRole(role?: WorldRole) {
  if (!role) return "unknown";
  return role.replace("_", " ");
}

function parseEmailList(value: string) {
  return value
    .split(/[\s,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

createRoot(document.getElementById("root")!).render(<App />);
