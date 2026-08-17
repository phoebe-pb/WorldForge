import { FormEvent, useEffect, useState } from "react";
import { BookOpen, LogOut, Plus, Sparkles } from "lucide-react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api";

type World = {
  id: string;
  name: string;
  description: string;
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

function App() {
  const [token, setToken] = useState(localStorage.getItem("access_token") ?? "");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [worlds, setWorlds] = useState<World[]>([]);
  const [selectedWorld, setSelectedWorld] = useState<World | null>(null);
  const [entityTypes, setEntityTypes] = useState<EntityType[]>([]);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (token) {
      loadWorlds();
    }
  }, [token]);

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
      const detail = await response.json().catch(() => ({}));
      throw new Error(detail.detail ?? response.statusText);
    }
    return response.json();
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload = {
      email: String(data.get("email")),
      password: String(data.get("password")),
      display_name: String(data.get("display_name") || data.get("email")),
    };
    try {
      if (mode === "register") {
        await api("/auth/register", { method: "POST", body: JSON.stringify(payload) });
      }
      const result = await api("/auth/login", { method: "POST", body: JSON.stringify(payload) });
      localStorage.setItem("access_token", result.access_token);
      setToken(result.access_token);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Authentication failed");
    }
  }

  async function loadWorlds() {
    const result = await api("/worlds");
    setWorlds(result);
    if (result.length && !selectedWorld) {
      selectWorld(result[0]);
    }
  }

  async function selectWorld(world: World) {
    setSelectedWorld(world);
    const [types, list] = await Promise.all([
      api(`/worlds/${world.id}/entity-types`),
      api(`/entities?world_id=${world.id}`),
    ]);
    setEntityTypes(types);
    setEntities(list);
  }

  async function createWorld(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const world = await api("/worlds", {
      method: "POST",
      body: JSON.stringify({
        name: String(data.get("name")),
        description: String(data.get("description")),
      }),
    });
    event.currentTarget.reset();
    await loadWorlds();
    await selectWorld(world);
  }

  async function createEntity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedWorld || !entityTypes[0]) return;
    const data = new FormData(event.currentTarget);
    await api("/entities", {
      method: "POST",
      body: JSON.stringify({
        world_id: selectedWorld.id,
        entity_type_id: String(data.get("entity_type_id")),
        name: String(data.get("name")),
        summary: String(data.get("summary")),
        body: String(data.get("body")),
      }),
    });
    event.currentTarget.reset();
    await selectWorld(selectedWorld);
  }

  function logout() {
    localStorage.removeItem("access_token");
    setToken("");
    setWorlds([]);
    setSelectedWorld(null);
  }

  if (!token) {
    return (
      <main className="auth-shell">
        <section className="auth-panel">
          <BookOpen aria-hidden="true" />
          <h1>Worldbuilding Platform</h1>
          <div className="segmented">
            <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Login</button>
            <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>Register</button>
          </div>
          <form onSubmit={handleAuth}>
            {mode === "register" && <input name="display_name" placeholder="Display name" required />}
            <input name="email" type="email" placeholder="Email" required />
            <input name="password" type="password" placeholder="Password" required />
            <button type="submit">{mode === "login" ? "Login" : "Create account"}</button>
          </form>
          {message && <p className="message">{message}</p>}
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside>
        <div className="brand"><BookOpen aria-hidden="true" /> Worlds</div>
        <form className="stack" onSubmit={createWorld}>
          <input name="name" placeholder="New world name" required />
          <textarea name="description" placeholder="World premise" />
          <button type="submit"><Plus size={16} /> Create world</button>
        </form>
        <nav>
          {worlds.map((world) => (
            <button key={world.id} className={selectedWorld?.id === world.id ? "active" : ""} onClick={() => selectWorld(world)}>
              {world.name}
            </button>
          ))}
        </nav>
        <button className="ghost" onClick={logout}><LogOut size={16} /> Logout</button>
      </aside>

      <section className="workspace">
        {selectedWorld ? (
          <>
            <header>
              <h1>{selectedWorld.name}</h1>
              <p>{selectedWorld.description || "No description yet."}</p>
            </header>
            <section className="tool-band">
              <form className="entity-form" onSubmit={createEntity}>
                <select name="entity_type_id" required>
                  {entityTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                </select>
                <input name="name" placeholder="Entity name" required />
                <input name="summary" placeholder="Short summary" />
                <textarea name="body" placeholder="Lore, notes, history, constraints" />
                <button type="submit"><Plus size={16} /> Add entity</button>
              </form>
            </section>
            <section className="entity-list">
              {entities.map((entity) => (
                <article key={entity.id}>
                  <h2>{entity.name}</h2>
                  <p>{entity.summary || "No summary yet."}</p>
                </article>
              ))}
            </section>
          </>
        ) : (
          <div className="empty"><Sparkles aria-hidden="true" /> Create a world to begin.</div>
        )}
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
