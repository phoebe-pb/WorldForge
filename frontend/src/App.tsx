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
  const [workspaceMessage, setWorkspaceMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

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
      throw new Error(formatApiError(detail.detail, response.statusText));
    }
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
    const data = new FormData(event.currentTarget);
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
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not reset local password");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function loadWorlds() {
    try {
      const result = await api("/worlds");
      setWorlds(result);
      if (result.length && !selectedWorld) {
        await selectWorld(result[0]);
      }
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : "Could not load worlds");
    }
  }

  async function selectWorld(world: World) {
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
    const data = new FormData(event.currentTarget);
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      const world = await api("/worlds", {
        method: "POST",
        body: JSON.stringify({
          name: String(data.get("name")),
          description: String(data.get("description")),
        }),
      });
      event.currentTarget.reset();
      setWorlds((current) => [world, ...current]);
      await selectWorld(world);
      setWorkspaceMessage(`Created world "${world.name}".`);
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : "Could not create world");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function createEntity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedWorld || !entityTypes[0]) return;
    const data = new FormData(event.currentTarget);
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
      event.currentTarget.reset();
      setEntities((current) => [entity, ...current]);
      setWorkspaceMessage(`Added entity "${entity.name}".`);
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : "Could not create entity");
    } finally {
      setIsSubmitting(false);
    }
  }

  function logout() {
    localStorage.removeItem("access_token");
    setToken("");
    setWorlds([]);
    setSelectedWorld(null);
    setMessage("");
    setWorkspaceMessage("");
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
          <form onSubmit={handleAuth} id="auth-form">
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
        <div className="brand"><BookOpen aria-hidden="true" /> Worlds</div>
        <form className="stack" onSubmit={createWorld}>
          <input name="name" placeholder="New world name" required />
          <textarea name="description" placeholder="World premise" />
          <button type="submit" disabled={isSubmitting}><Plus size={16} /> Create world</button>
        </form>
        {workspaceMessage && <p className="sidebar-message">{workspaceMessage}</p>}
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
                <button type="submit" disabled={isSubmitting}><Plus size={16} /> Add entity</button>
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
