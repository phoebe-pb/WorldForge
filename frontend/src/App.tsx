import { FormEvent, useEffect, useMemo, useState } from "react";
import { Bot, Network, Users } from "lucide-react";
import { createRoot } from "react-dom/client";

import { apiRequest } from "./api/client";
import { AuthPanel } from "./components/AuthPanel";
import { ComingSoon } from "./components/ComingSoon";
import { EntityEditModal } from "./components/EntityEditModal";
import { Sidebar } from "./components/Sidebar";
import { Dashboard } from "./views/Dashboard";
import { WorldManagement } from "./views/WorldManagement";
import { AuthMode, Entity, EntityType, View, World, WorldRole } from "./types";
import "./styles.css";

function App() {
  const [token, setToken] = useState(localStorage.getItem("access_token") ?? "");
  const [mode, setMode] = useState<AuthMode>("login");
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
  const [editingEntity, setEditingEntity] = useState<Entity | null>(null);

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

  function api<T>(path: string, options: RequestInit = {}) {
    return apiRequest<T>(path, token, options);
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
      const result = await api<{ access_token: string }>("/auth/login", { method: "POST", body: JSON.stringify(payload) });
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
      const result = await api<{ access_token: string }>("/auth/local-reset-password", {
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
      const result = await api<World[]>("/worlds");
      setWorlds(result);
      if (result.length && !selectedWorld) {
        await loadWorldDetails(result[0]);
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
        api<EntityType[]>(`/worlds/${world.id}/entity-types`),
        api<Entity[]>(`/entities?world_id=${world.id}`),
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
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      const world = await api<World>("/worlds", {
        method: "POST",
        body: JSON.stringify({
          name: String(data.get("name")),
          description: String(data.get("description")),
        }),
      });
      const ownedWorld = { ...world, role: world.role ?? "owner" };
      form.reset();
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
      await api<null>(`/worlds/${world.id}`, { method: "DELETE" });
      setWorlds((current) => current.filter((item) => item.id !== world.id));
      if (selectedWorld?.id === world.id) {
        setSelectedWorld(null);
        setEntityTypes([]);
        setEntities([]);
        setEditingEntity(null);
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
      const entity = await api<Entity>("/entities", {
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

  async function updateEntity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!editingEntity || !selectedWorld) return;
    const data = new FormData(form);
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      const entity = await api<Entity>(`/entities/${editingEntity.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          entity_type_id: String(data.get("entity_type_id")),
          name: String(data.get("name")),
          summary: String(data.get("summary")),
          body: String(data.get("body")),
          attributes: editingEntity.attributes ?? {},
        }),
      });
      setEntities((current) => current.map((item) => (item.id === entity.id ? entity : item)));
      setEditingEntity(null);
      form.reset();
      setWorkspaceMessage(`Updated entity "${entity.name}".`);
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : "Could not update entity");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteEntity(entity: Entity) {
    const confirmed = window.confirm(`Delete entity "${entity.name}"?`);
    if (!confirmed) return;
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      await api<null>(`/entities/${entity.id}`, { method: "DELETE" });
      setEntities((current) => current.filter((item) => item.id !== entity.id));
      if (editingEntity?.id === entity.id) {
        setEditingEntity(null);
      }
      setWorkspaceMessage(`Deleted entity "${entity.name}".`);
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : "Could not delete entity");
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

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setMessage("");
  }

  if (!token) {
    return (
      <AuthPanel
        mode={mode}
        message={message}
        isSubmitting={isSubmitting}
        onAuth={handleAuth}
        onResetLocalPassword={resetLocalPassword}
        onSwitchMode={switchMode}
      />
    );
  }

  return (
    <main className="app-shell">
      <Sidebar
        activeView={activeView}
        workspaceMessage={workspaceMessage}
        isSubmitting={isSubmitting}
        onViewChange={setActiveView}
        onCreateWorld={createWorld}
        onLogout={logout}
      />

      <section className="workspace">
        {activeView === "home" && (
          <Dashboard
            worlds={worlds}
            ownedCount={ownedWorlds.length}
            editableCount={editableWorlds.length}
            viewOnlyCount={viewOnlyWorlds.length}
            onViewChange={setActiveView}
          />
        )}
        {activeView === "worlds" && (
          <WorldManagement
            ownedWorlds={ownedWorlds}
            editableWorlds={editableWorlds}
            viewOnlyWorlds={viewOnlyWorlds}
            selectedWorld={selectedWorld}
            entityTypes={entityTypes}
            entities={entities}
            searchQuery={searchQuery}
            roleFilter={roleFilter}
            isSubmitting={isSubmitting}
            onSearchChange={setSearchQuery}
            onRoleFilterChange={setRoleFilter}
            onSelectWorld={selectWorld}
            onDeleteWorld={deleteWorld}
            onCreateEntity={createEntity}
            onEditEntity={setEditingEntity}
            onDeleteEntity={deleteEntity}
          />
        )}
        {activeView === "agent" && (
          <ComingSoon
            icon={<Bot />}
            title="AI Agent Chatbot"
            text="This space will host world-aware AI discussion, lore brainstorming, and generated draft review."
          />
        )}
        {activeView === "graph" && (
          <ComingSoon
            icon={<Network />}
            title="Knowledge Graph"
            text="This area will visualize entity relationships and graph navigation once relationship APIs are expanded."
          />
        )}
        {activeView === "collaboration" && (
          <ComingSoon
            icon={<Users />}
            title="Collaboration Center"
            text="This area will show editor proposals, approvals, version history, and permission management."
          />
        )}
        {editingEntity && (
          <EntityEditModal
            entity={editingEntity}
            entityTypes={entityTypes}
            isSubmitting={isSubmitting}
            onClose={() => setEditingEntity(null)}
            onSubmit={updateEntity}
          />
        )}
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
