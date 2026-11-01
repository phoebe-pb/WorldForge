import { GuideTopic } from "./components/WorldForgeGuide";
import { WorkspaceToast } from "./components/WorkspaceToast";
import { FormEvent, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Bot, Users, X } from "lucide-react";
import { createRoot } from "react-dom/client";

import { ApiRequestError, requestApi, requestApiBlob } from "./api/client";
import { avatarPath } from "./api/profile";
import { uploadWorldCover, worldCoverPath } from "./api/worldCovers";
import { submitEntityProposal } from "./api/proposals";
import { invalidateWorldGraphCache } from "./api/relationships";
import { AccessModal } from "./components/AccessModal";
import { AuthPanel } from "./components/AuthPanel";
import { ComingSoon } from "./components/ComingSoon";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { RegistrationPrompt } from "./components/RegistrationPrompt";
import { CurrentUserContext, GuestModeContext } from "./components/AppTopBar";
import { CurrentUserAvatarContext, UserAvatarLoaderContext } from "./components/UserAvatar";
import { WorldCoverLoader, WorldCoverLoaderContext } from "./components/WorldCover";
import { EntityEditModal } from "./components/EntityEditModal";
import { Sidebar } from "./components/Sidebar";
import {
  EditorAccessRequestStatus,
  CurrentUser,
  Entity,
  EntityType,
  InvitationStatus,
  Notification as AppNotification,
  PendingInvitation,
  UserSearchResult,
  View,
  World,
  WorldAccess,
  WorldMember,
  WorldRole,
  WorldWorkspace,
  WorldVisibility,
} from "./types";
import { getPasswordError } from "./utils/forms";
import { isCollaborationEnabled, isWorldPublic } from "./utils/format";
import { resizeCoverImage } from "./utils/imageResize";
import { Dashboard } from "./views/Dashboard";
import { Notifications } from "./views/Notifications";
import { UserProfile } from "./views/UserProfile";
import { WorldManagement } from "./views/WorldManagement";
import { WorldWorkspace as WorldWorkspaceView } from "./views/WorldWorkspace";

function attributesFromForm(data: FormData): Record<string, string> {
  const attributes: Record<string, string> = {};
  data.forEach((value, key) => {
    if (!key.startsWith("attribute.")) return;
    const textValue = String(value).trim();
    if (textValue) attributes[key.slice("attribute.".length)] = textValue;
  });
  return attributes;
}
import "./styles.css";

type WorldListResponse = { worlds: World[]; total_world_count: number; owned_world_count: number; collaborator_count: number } | World[];

// Notifications that mean the current user's role in some world just changed.
const ACCESS_NOTIFICATION_TYPES = new Set(["world_access_changed", "editor_access_request_reviewed"]);

const BACK_LABELS: Partial<Record<View, string>> = {
  home: "Back to Dashboard",
  world: "Back to World",
  worlds: "Back to World Board",
  profile: "Back to Profile",
  notifications: "Back to Notifications",
};

const KnowledgeGraph = lazy(() =>
  import("./views/KnowledgeGraph").then((module) => ({ default: module.KnowledgeGraph })),
);

export function App() {
  const [token, setToken] = useState(localStorage.getItem("access_token") ?? "");
  const [isGuest, setIsGuest] = useState(false);
  const [registrationAction, setRegistrationAction] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [activeView, setActiveView] = useState<View>("home");
  const [worldOriginView, setWorldOriginView] = useState<View>("worlds");
  const [graphOriginView, setGraphOriginView] = useState<View>("worlds");
  const [worlds, setWorlds] = useState<World[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [selectedWorld, setSelectedWorld] = useState<World | null>(null);
  const [notificationToOpen, setNotificationToOpen] = useState<AppNotification | null>(null);
  const [worldInitialProposalId, setWorldInitialProposalId] = useState<string | undefined>();
  const [worldInitialTab, setWorldInitialTab] = useState<"overview" | "entities" | "relationships" | "assistant" | "forum" | "requests" | "settings" | undefined>();
  const [entityTypes, setEntityTypes] = useState<EntityType[]>([]);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [entityResourceRevision, setEntityResourceRevision] = useState(0);
  const [editingEntity, setEditingEntity] = useState<Entity | null>(null);
  const [isWorldLoading, setIsWorldLoading] = useState(() => Boolean(localStorage.getItem("access_token")));
  const [message, setMessage] = useState("");
  const [workspaceMessage, setWorkspaceMessage] = useState("");
  const [workspaceMessageType, setWorkspaceMessageType] = useState<"success" | "error">("success");
  const [pendingDeleteEntity, setPendingDeleteEntity] = useState<Entity | null>(null);
  const [pendingDeleteWorld, setPendingDeleteWorld] = useState<World | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createWorldRequestKey, setCreateWorldRequestKey] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | WorldRole>("all");
  const [totalWorldCount, setTotalWorldCount] = useState(0);
  const [ownedWorldCount, setOwnedWorldCount] = useState(0);
  const [collaboratorCount, setCollaboratorCount] = useState(0);
  const [accessWorld, setAccessWorld] = useState<World | null>(null);
  const [accessVisibility, setAccessVisibility] = useState<WorldVisibility>("private");
  const [accessMembers, setAccessMembers] = useState<WorldMember[]>([]);
  const [accessViewerEmails, setAccessViewerEmails] = useState<string[]>([]);
  const [accessEditorEmails, setAccessEditorEmails] = useState<string[]>([]);
  const [accessCoOwnerEmails, setAccessCoOwnerEmails] = useState<string[]>([]);
  const [accessInvitations, setAccessInvitations] = useState<PendingInvitation[]>([]);
  const worldDetailsRequestRef = useRef(0);
  const worldWorkspaceCacheRef = useRef<Record<string, WorldWorkspace>>({});
  const notificationRequestInFlightRef = useRef(false);
  // Ids marked read locally whose read state the server has not yet echoed back.
  const pendingReadNotificationIdsRef = useRef(new Set<string>());
  // Ids already delivered by the notification poll; null until the first poll seeds it.
  const seenNotificationIdsRef = useRef<Set<string> | null>(null);
  const worldAccessRequestInFlightRef = useRef(false);
  // Background refreshes run from long-lived listeners, so they read the open world through refs.
  const selectedWorldRef = useRef(selectedWorld);
  const activeViewRef = useRef(activeView);
  selectedWorldRef.current = selectedWorld;
  activeViewRef.current = activeView;
  const deleteEntityConfirmationRef = useRef<((confirmed: boolean) => void) | null>(null);
  const deleteWorldConfirmationRef = useRef<((confirmed: boolean) => void) | null>(null);

  useEffect(() => {
    if (token) {
      loadCurrentUser();
      loadWorlds();
      loadNotifications();
    } else if (isGuest) {
      loadWorlds();
    }
  }, [token, isGuest]);

  useEffect(() => {
    if (!token) return;

    const refreshVisibleNotifications = () => {
      if (document.visibilityState === "visible") void loadNotifications(true);
    };
    // Removals and visibility changes send no notification, so also recheck access on return.
    const refreshVisibleState = () => {
      if (document.visibilityState !== "visible") return;
      void loadNotifications(true);
      void refreshWorldAccess();
    };
    const intervalId = window.setInterval(refreshVisibleNotifications, 5000);
    window.addEventListener("focus", refreshVisibleState);
    document.addEventListener("visibilitychange", refreshVisibleState);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshVisibleState);
      document.removeEventListener("visibilitychange", refreshVisibleState);
    };
  }, [token]);

  const loadUserAvatar = useMemo(() => (path: string) => requestApiBlob(path, token), [token]);
  const avatarUpdatedAt = currentUser?.avatar_updated_at ?? null;
  useEffect(() => {
    if (!token || !avatarUpdatedAt) {
      setAvatarUrl("");
      return;
    }
    let objectUrl = "";
    let cancelled = false;
    requestApiBlob(avatarPath(avatarUpdatedAt), token)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setAvatarUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setAvatarUrl("");
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token, avatarUpdatedAt]);

  // One fetch per world cover version for the whole session; cleared when the token changes.
  const worldCoverCacheRef = useRef(new Map<string, Promise<string>>());
  const loadWorldCover = useMemo<WorldCoverLoader>(() => {
    const cache = worldCoverCacheRef.current;
    for (const pending of cache.values()) {
      void pending.then((url) => URL.revokeObjectURL(url), () => undefined);
    }
    cache.clear();
    return (worldId, coverUpdatedAt) => {
      const key = `${worldId}:${coverUpdatedAt}`;
      let pending = cache.get(key);
      if (!pending) {
        pending = requestApiBlob(worldCoverPath(worldId, coverUpdatedAt), token).then((blob) => URL.createObjectURL(blob));
        pending.catch(() => cache.delete(key));
        cache.set(key, pending);
      }
      return pending;
    };
  }, [token]);

  useEffect(() => {
    if (!workspaceMessage) return;
    const timeoutId = window.setTimeout(() => setWorkspaceMessage(""), 10000);
    return () => window.clearTimeout(timeoutId);
  }, [workspaceMessage]);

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
  const unreadNotificationCount = notifications.filter((notification) => !notification.is_read).length;

  // Keep consumers' effects stable during notification and other background updates.
  // Authentication changes intentionally invalidate both clients and their image effects.
  const api = useMemo(() => async <T,>(path: string, options: RequestInit = {}) => {
    return requestApi<T>(path, token, options, clearSession);
  }, [token]);

  const binaryApi = useMemo(() => async (path: string, options: RequestInit = {}) => {
    return requestApiBlob(path, token, options, clearSession);
  }, [token]);


  function showWorkspaceMessage(text: string, type: "success" | "error" = "success") {
    setWorkspaceMessageType(type);
    setWorkspaceMessage(text);
  }

  function requestDeleteEntityConfirmation(entity: Entity) {
    setPendingDeleteEntity(entity);
    return new Promise<boolean>((resolve) => {
      deleteEntityConfirmationRef.current = resolve;
    });
  }

  function requestDeleteWorldConfirmation(world: World) {
    setPendingDeleteWorld(world);
    return new Promise<boolean>((resolve) => {
      deleteWorldConfirmationRef.current = resolve;
    });
  }

  function resolveDeleteEntityConfirmation(confirmed: boolean) {
    deleteEntityConfirmationRef.current?.(confirmed);
    deleteEntityConfirmationRef.current = null;
    setPendingDeleteEntity(null);
  }

  function resolveDeleteWorldConfirmation(confirmed: boolean) {
    deleteWorldConfirmationRef.current?.(confirmed);
    deleteWorldConfirmationRef.current = null;
    setPendingDeleteWorld(null);
  }

  function clearSession(reason = "") {
    localStorage.removeItem("access_token");
    setToken("");
    setIsGuest(false);
    setCurrentUser(null);
    setWorlds([]);
    setNotifications([]);
    setTotalWorldCount(0);
    setOwnedWorldCount(0);
    setCollaboratorCount(0);
    setSelectedWorld(null);
    setWorldInitialTab(undefined);
    setWorldInitialProposalId(undefined);
    setEntityTypes([]);
    setEntities([]);
    setEditingEntity(null);
    setPendingDeleteEntity(null);
    setPendingDeleteWorld(null);
    setIsWorldLoading(false);
    worldWorkspaceCacheRef.current = {};
    seenNotificationIdsRef.current = null;
    setActiveView("home");
    setWorkspaceMessage("");
    setMessage(reason);
    closeAccessSettings();
  }

  async function loadNotifications(silent = false) {
    if (notificationRequestInFlightRef.current) return;
    notificationRequestInFlightRef.current = true;
    try {
      const list = await api<AppNotification[]>("/notifications");
      const seenIds = seenNotificationIdsRef.current;
      const accessChanged = seenIds !== null && list.some((notification) => (
        ACCESS_NOTIFICATION_TYPES.has(notification.type) && !seenIds.has(notification.id)
      ));
      seenNotificationIdsRef.current = new Set(list.map((notification) => notification.id));
      if (accessChanged) void refreshWorldAccess();
      const pendingReadIds = pendingReadNotificationIdsRef.current;
      setNotifications(list.map((notification) => {
        if (!pendingReadIds.has(notification.id)) return notification;
        if (notification.is_read) {
          pendingReadIds.delete(notification.id);
          return notification;
        }
        return { ...notification, is_read: true };
      }));
    } catch (error) {
      if (!silent) {
        showWorkspaceMessage(error instanceof Error ? error.message : "Could not load notifications", "error");
      }
    } finally {
      notificationRequestInFlightRef.current = false;
    }
  }

  async function loadCurrentUser() {
    try {
      const user = await api<CurrentUser>("/auth/me");
      setCurrentUser(user);
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not load the current user", "error");
    }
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
      const result = await api<{ access_token: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      localStorage.setItem("access_token", result.access_token);
      setIsGuest(false);
      setIsWorldLoading(true);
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

  function applyWorldList(result: WorldListResponse) {
    const visibleWorlds = Array.isArray(result) ? result : result.worlds;
    setWorlds(visibleWorlds);
    setTotalWorldCount(Array.isArray(result) ? visibleWorlds.length : result.total_world_count);
    setOwnedWorldCount(Array.isArray(result) ? visibleWorlds.filter((world) => world.role === "owner").length : result.owned_world_count);
    setCollaboratorCount(Array.isArray(result) ? visibleWorlds.filter((world) => world.role === "editor" || world.role === "co_owner").length : result.collaborator_count);
    setSelectedWorld(current => current
      ? visibleWorlds.find(world => world.id === current.id) ?? visibleWorlds[0] ?? null
      : visibleWorlds[0] ?? null);
    return visibleWorlds;
  }

  // Picks up role changes made by a world manager without a page reload.
  async function refreshWorldAccess() {
    if (worldAccessRequestInFlightRef.current) return;
    worldAccessRequestInFlightRef.current = true;
    try {
      const currentWorld = selectedWorldRef.current;
      const visibleWorlds = applyWorldList(await api<WorldListResponse>("/worlds"));
      if (!currentWorld) return;
      const refreshedWorld = visibleWorlds.find((world) => world.id === currentWorld.id);
      if (!refreshedWorld) {
        if (activeViewRef.current === "world" || activeViewRef.current === "graph") {
          setActiveView("home");
          showWorkspaceMessage(`You no longer have access to ${currentWorld.name}.`, "error");
        }
      } else if (refreshedWorld.role !== currentWorld.role) {
        showWorkspaceMessage(`Your access to ${refreshedWorld.name} is now ${(refreshedWorld.role ?? "viewer").replace("_", "-")}.`);
      }
    } catch {
      // Best effort: the next access notification or tab focus retries.
    } finally {
      worldAccessRequestInFlightRef.current = false;
    }
  }

  async function loadWorlds() {
    setIsWorldLoading(true);
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        applyWorldList(await api<WorldListResponse>("/worlds"));
        setWorkspaceMessage("");
        setIsWorldLoading(false);
        return;
      } catch (error) {
        lastError = error;
        if (attempt < 2) {
          await new Promise((resolve) => window.setTimeout(resolve, 1000));
        }
      }
    }
    if (!worlds.length) {
      showWorkspaceMessage(lastError instanceof Error ? lastError.message : "Could not load worlds", "error");
    }
    setIsWorldLoading(false);
  }

  async function selectWorld(world: World) {
    await loadWorldDetails(world);
  }

  async function openWorld(world: World) {
    setWorldInitialTab(undefined);
    if (activeView !== "world") setWorldOriginView(activeView);
    setActiveView("world");
    void loadWorldDetails(world);
  }

  async function openWorldPullRequests(notification: AppNotification) {
    if (!notification.world_id) return;
    const world = worlds.find((item) => item.id === notification.world_id) ?? selectedWorld;
    if (!world || world.id !== notification.world_id) {
      showWorkspaceMessage("Could not find the world for this pull request notification.", "error");
      return;
    }
    try {
      setIsSubmitting(true);
      setWorldInitialTab("requests");
      setWorldInitialProposalId(notification.entity_proposal_id ?? notification.relationship_proposal_id ?? undefined);
      if (activeView !== "world") setWorldOriginView(activeView);
      setActiveView("world");
      await loadWorldDetails(world);
      if (!notification.is_read) {
        await api(`/notifications/${notification.id}/read`, { method: "POST" });
        await loadNotifications();
      }
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not open this pull request.", "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function openKnowledgeGraph(world: World) {
    await loadWorldDetails(world);
    if (activeView !== "graph") setGraphOriginView(activeView);
    setActiveView("graph");
  }

  async function loadWorldDetails(world: World) {
    const requestId = worldDetailsRequestRef.current + 1;
    worldDetailsRequestRef.current = requestId;
    const cachedWorkspace = worldWorkspaceCacheRef.current[world.id];
    try {
      setWorkspaceMessage("");
      setSelectedWorld(world);
      setEditingEntity(null);
      if (cachedWorkspace) {
        setEntityTypes(cachedWorkspace.entity_types);
        setEntities(cachedWorkspace.entities);
        setIsWorldLoading(false);
      } else {
        setEntityTypes([]);
        setEntities([]);
        setIsWorldLoading(true);
      }
      const workspace = await api<WorldWorkspace>(`/worlds/${world.id}/workspace`);
      if (requestId !== worldDetailsRequestRef.current) {
        return;
      }
      worldWorkspaceCacheRef.current[world.id] = workspace;
      setEntityTypes(workspace.entity_types);
      setEntities(workspace.entities);
      setWorkspaceMessage("");
    } catch (error) {
      if (requestId === worldDetailsRequestRef.current) {
        showWorkspaceMessage(error instanceof Error ? error.message : "Could not load world", "error");
      }
    } finally {
      if (requestId === worldDetailsRequestRef.current) {
        setIsWorldLoading(false);
      }
    }
  }

  function replaceWorld(world: World) {
    setWorlds((current) => current.map((item) => (item.id === world.id ? { ...item, ...world } : item)));
    setSelectedWorld((current) => (current?.id === world.id ? { ...current, ...world } : current));
  }

  async function createWorld(
    event: FormEvent<HTMLFormElement>,
    invites: { editorEmails: string[]; coOwnerEmails: string[] },
    onCreated: () => void,
    coverImage?: File | null,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const visibility = String(data.get("visibility")) as WorldVisibility;
    const coverFile = coverImage ?? data.get("cover_image");
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      // Resize before creating the world so an unreadable image fails without side effects.
      const cover = coverFile instanceof File && coverFile.size > 0 ? await resizeCoverImage(coverFile) : null;
      const createdWorld = await api<World>("/worlds", {
        method: "POST",
        body: JSON.stringify({
          name: String(data.get("name")),
          description: String(data.get("description")),
          visibility,
          viewer_emails: [],
          editor_emails: isCollaborationEnabled(visibility) ? invites.editorEmails : [],
          co_owner_emails: isCollaborationEnabled(visibility) ? invites.coOwnerEmails : [],
        }),
      });
      let world = createdWorld;
      let coverError = "";
      if (cover) {
        try {
          world = await uploadWorldCover(api, createdWorld.id, cover);
        } catch (error) {
          coverError = error instanceof Error ? error.message : "the cover image could not be uploaded";
        }
      }
      const ownedWorld = { ...world, role: world.role ?? "owner" };
      form.reset();
      onCreated();
      setTotalWorldCount((current) => current + 1);
      setWorlds((current) => [ownedWorld, ...current]);
      await selectWorld(ownedWorld);
      if (coverError) {
        showWorkspaceMessage(`Created world "${ownedWorld.name}", but its cover image was not saved: ${coverError}`, "error");
      } else {
        showWorkspaceMessage(`Created world "${ownedWorld.name}".`);
      }
      return true;
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not create world", "error");
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function searchRegisteredUsers(query: string) {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return [];
    const users = await api<UserSearchResult[]>(`/auth/users/search?q=${encodeURIComponent(query)}`);
    return users.filter(
      (user) =>
        user.email.toLowerCase().includes(normalizedQuery) ||
        user.display_name.toLowerCase().includes(normalizedQuery),
    );
  }

  async function deleteWorld(world: World) {
    if (world.role !== "owner") {
      showWorkspaceMessage("Only owners can delete a world.", "error");
      return;
    }
    const confirmed = await requestDeleteWorldConfirmation(world);
    if (!confirmed) return;
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      await api(`/worlds/${world.id}`, { method: "DELETE" });
      delete worldWorkspaceCacheRef.current[world.id];
      setWorlds((current) => current.filter((item) => item.id !== world.id));
      setTotalWorldCount((current) => Math.max(0, current - 1));
      if (selectedWorld?.id === world.id) {
        setSelectedWorld(null);
        setEntityTypes([]);
        setEntities([]);
        setActiveView("worlds");
      }
      showWorkspaceMessage(`Deleted world "${world.name}".`);
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not delete world", "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function uploadEntityImage(entityId: string, image: File | null | undefined) {
    if (!image || !image.size) return "";
    try {
      const upload = new FormData();
      upload.append("file", image);
      upload.append("title", image.name);
      upload.append("is_profile_image", "true");
      await api(`/entities/${entityId}/resources`, { method: "POST", body: upload });
      const updated = await api<Entity>(`/entities/${entityId}`);
      setEntities(current => current.map(item => item.id === updated.id ? updated : item));
      delete worldWorkspaceCacheRef.current[updated.world_id];
      setEntityResourceRevision(current => current + 1);
      return "";
    } catch (error) {
      return error instanceof Error ? error.message : "the image could not be uploaded";
    }
  }

  async function createEntity(event: FormEvent<HTMLFormElement>, image?: File | null): Promise<Entity | null> {
    event.preventDefault();
    const form = event.currentTarget;
    if (!selectedWorld || !entityTypes[0]) return null;
    const data = new FormData(form);
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      const entityTypeId = String(data.get("entity_type_id"));
      const selectedType = entityTypes.find((type) => type.id === entityTypeId);
      const payload = {
        world_id: selectedWorld.id,
        entity_type_id: entityTypeId,
        name: String(data.get("name")),
        summary: String(data.get("summary") || ""),
        body: "",
        attributes: selectedType?.type_kind === "custom" ? {} : attributesFromForm(data),
      };
      if (selectedWorld.role === "editor") {
        await submitEntityProposal(api, {
          ...payload,
          entity_id: null,
          action_type: "create",
        });
        form.reset();
        showWorkspaceMessage("Entity proposal submitted successfully.", "success");
        return null;
      }
      const entity = await api<Entity>("/entities", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      form.reset();
      delete worldWorkspaceCacheRef.current[selectedWorld.id];
      invalidateWorldGraphCache(selectedWorld.id);
      setEntities((current) => [entity, ...current]);
      showWorkspaceMessage(`Added entity "${entity.name}".${image ? " Uploading its image…" : ""}`);
      if (image) {
        void uploadEntityImage(entity.id, image).then(imageError => {
          showWorkspaceMessage(
            imageError ? `Added entity "${entity.name}", but ${imageError}` : `Added entity "${entity.name}" and its image.`,
            imageError ? "error" : "success",
          );
        });
      }
      return entity;
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : selectedWorld.role === "editor" ? "Failed to submit proposal. Please try again." : "Could not create entity", "error");
      return null;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function updateEntity(event: FormEvent<HTMLFormElement>, entity: Entity, image?: File | null): Promise<Entity | null> {
    event.preventDefault();
    if (!selectedWorld || selectedWorld.role === "viewer") return null;
    const data = new FormData(event.currentTarget);
    const entityTypeId = String(data.get("entity_type_id"));
    const selectedType = entityTypes.find((type) => type.id === entityTypeId);
    const isCustomType = selectedType?.type_kind === "custom";
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      if (selectedWorld.role === "editor") {
        await submitEntityProposal(api, {
          world_id: selectedWorld.id,
          entity_id: entity.id,
          entity_type_id: entityTypeId,
          name: String(data.get("name")),
          summary: String(data.get("summary") || ""),
          body: "",
          attributes: isCustomType ? {} : attributesFromForm(data),
          action_type: "update",
        });
        showWorkspaceMessage("Entity proposal submitted successfully.", "success");
        return entity;
      }
      const payload = {
        entity_type_id: entityTypeId,
        name: String(data.get("name")),
        summary: String(data.get("summary") || ""),
        body: "",
        attributes: isCustomType ? {} : attributesFromForm(data),
      };
      const optimisticEntity: Entity = {
        ...entity,
        ...payload,
        current_version: entity.current_version + 1,
        updated_at: new Date().toISOString(),
      };
      delete worldWorkspaceCacheRef.current[selectedWorld.id];
      invalidateWorldGraphCache(selectedWorld.id);
      setEntities((current) => current.map((item) => (item.id === entity.id ? optimisticEntity : item)));
      setEditingEntity(optimisticEntity);
      setIsSubmitting(false);
      void (async () => {
        try {
          const updatedEntity = await api<Entity>(`/entities/${entity.id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          });
          setEntities((current) => current.map((item) => (item.id === updatedEntity.id ? updatedEntity : item)));
          setEditingEntity(current => current?.id === updatedEntity.id ? updatedEntity : current);
          showWorkspaceMessage(`Updated entity "${updatedEntity.name}".${image ? " Uploading its image…" : ""}`);
          if (image) {
            const imageError = await uploadEntityImage(entity.id, image);
            showWorkspaceMessage(
              imageError ? `Updated entity "${updatedEntity.name}", but ${imageError}` : `Updated entity "${updatedEntity.name}" and its image.`,
              imageError ? "error" : "success",
            );
          }
        } catch (error) {
          setEntities((current) => current.map((item) => (item.id === entity.id ? entity : item)));
          setEditingEntity(current => current?.id === entity.id ? entity : current);
          showWorkspaceMessage(error instanceof Error ? error.message : "Could not update entity", "error");
        }
      })();
      return optimisticEntity;
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not update entity", "error");
      return null;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function updateEntityInline(event: FormEvent<HTMLFormElement>, entity: Entity, image?: File | null) {
    const updated = await updateEntity(event, entity, image);
    if (updated) setEditingEntity(null);
    return updated;
  }

  async function createEntityType(payload: { name: string; color: string }) {
    if (!selectedWorld || (selectedWorld.role !== "owner" && selectedWorld.role !== "co_owner")) return null;
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      const entityType = await api<EntityType>(`/worlds/${selectedWorld.id}/entity-types`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      delete worldWorkspaceCacheRef.current[selectedWorld.id];
      setEntityTypes((current) => [...current, entityType]);
      showWorkspaceMessage(`Created entity type "${entityType.name}".`);
      return entityType;
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not create entity type", "error");
      return null;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function duplicateEntity(entity: Entity): Promise<Entity | null> {
    if (!selectedWorld || selectedWorld.role === "viewer") return null;
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      if (selectedWorld.role === "editor") {
        await submitEntityProposal(api, {
          world_id: entity.world_id,
          entity_id: null,
          entity_type_id: entity.entity_type_id,
          name: `Copy of ${entity.name}`,
          copy_source_entity_id: entity.id,
          summary: entity.summary,
          body: entity.body,
          attributes: entity.attributes,
          action_type: "create",
        });
        showWorkspaceMessage(`Submitted duplicate entity "${entity.name}" for owner review.`);
        return null;
      }
      const duplicate = await api<Entity>("/entities", {
        method: "POST",
        body: JSON.stringify({
          world_id: entity.world_id,
          entity_type_id: entity.entity_type_id,
          name: `Copy of ${entity.name}`,
          copy_source_entity_id: entity.id,
          summary: entity.summary,
          body: entity.body,
          attributes: entity.attributes,
        }),
      });
      delete worldWorkspaceCacheRef.current[selectedWorld.id];
      setEntities((current) => [duplicate, ...current]);
      showWorkspaceMessage(`Duplicated entity "${entity.name}".`);
      return duplicate;
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not duplicate entity", "error");
      return null;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteEntity(entity: Entity): Promise<boolean> {
    if (!selectedWorld || selectedWorld.role === "viewer") return false;
    const confirmed = await requestDeleteEntityConfirmation(entity);
    if (!confirmed) return false;
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      if (selectedWorld.role === "editor") {
        await submitEntityProposal(api, {
          world_id: entity.world_id,
          entity_id: entity.id,
          entity_type_id: entity.entity_type_id,
          name: entity.name,
          summary: entity.summary,
          body: entity.body,
          attributes: entity.attributes,
          action_type: "delete",
        });
        showWorkspaceMessage(`Submitted delete request for "${entity.name}" for owner review.`);
        return true;
      }
      delete worldWorkspaceCacheRef.current[selectedWorld.id];
      invalidateWorldGraphCache(selectedWorld.id);
      setEntities((current) => current.filter((item) => item.id !== entity.id));
      setEditingEntity(null);
      try {
        await api(`/entities/${entity.id}`, { method: "DELETE" });
      } catch (error) {
        // Losing the response does not cancel a committed server transaction.
        // Verify the entity before rolling back the optimistic removal.
        let deleted = false;
        if (error instanceof ApiRequestError && error.status === undefined) {
          try {
            const current = await api<Entity>(`/entities/${entity.id}`);
            deleted = current.is_deleted === true;
          } catch (verificationError) {
            deleted = verificationError instanceof ApiRequestError && verificationError.status === 404;
          }
        }
        if (!deleted) {
          setEntities((current) => current.some(item => item.id === entity.id) ? current : [entity, ...current]);
          throw error;
        }
      }
      showWorkspaceMessage(`Deleted entity "${entity.name}".`);
      return true;
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not delete entity", "error");
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function openAccessSettings(world: World) {
    try {
      setWorkspaceMessage("");
      const access = await api<WorldAccess>(`/worlds/${world.id}/access`);
      setAccessWorld(world);
      setAccessVisibility(access.visibility);
      setAccessMembers(access.members ?? []);
      setAccessViewerEmails(access.viewer_emails ?? []);
      setAccessEditorEmails(access.editor_emails ?? []);
      setAccessCoOwnerEmails(access.co_owner_emails ?? []);
      setAccessInvitations(access.invitations ?? access.pending_invitations ?? []);
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not load world access", "error");
    }
  }

  function closeAccessSettings() {
    setAccessWorld(null);
    setAccessVisibility("private");
    setAccessMembers([]);
    setAccessViewerEmails([]);
    setAccessEditorEmails([]);
    setAccessCoOwnerEmails([]);
    setAccessInvitations([]);
  }

  function addInviteEmail(role: WorldRole, email: string) {
    if (!email) return;
    setAccessViewerEmails((current) => current.filter((item) => item !== email));
    setAccessEditorEmails((current) => current.filter((item) => item !== email));
    setAccessCoOwnerEmails((current) => current.filter((item) => item !== email));
    setAccessMembers((current) => current.map((member) => member.email === email ? { ...member, role } : member));
    if (role === "editor") {
      setAccessEditorEmails((current) => (current.includes(email) ? current : [...current, email]));
    }
    if (role === "co_owner") {
      setAccessCoOwnerEmails((current) => (current.includes(email) ? current : [...current, email]));
    }
  }

  function setMemberRole(email: string, role: WorldRole | "remove") {
    setAccessViewerEmails((current) => current.filter((item) => item !== email));
    setAccessEditorEmails((current) => current.filter((item) => item !== email));
    setAccessCoOwnerEmails((current) => current.filter((item) => item !== email));
    if (role === "remove") {
      setAccessMembers((current) => current.filter((member) => member.email !== email));
      return;
    }
    setAccessMembers((current) => current.map((member) => member.email === email ? { ...member, role } : member));
    if (role === "viewer") setAccessViewerEmails((current) => [...current, email]);
    if (role === "editor") setAccessEditorEmails((current) => [...current, email]);
    if (role === "co_owner") setAccessCoOwnerEmails((current) => [...current, email]);
  }

  function removeInviteEmail(role: WorldRole, email: string) {
    if (role === "editor") {
      setAccessEditorEmails((current) => current.filter((item) => item !== email));
    }
    if (role === "co_owner") {
      setAccessCoOwnerEmails((current) => current.filter((item) => item !== email));
    }
  }

  async function updateWorldAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessWorld) return;
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      const collaborationEnabled = isCollaborationEnabled(accessVisibility);
      const memberEmails = accessMembers.filter((member) => member.role !== "owner").map((member) => member.email);
      const currentMemberEmails = new Set(accessMembers.map((member) => member.email.toLowerCase()));
      const newInvitationCount = new Set(
        [...accessEditorEmails, ...accessCoOwnerEmails]
          .map((email) => email.toLowerCase())
          .filter((email) => !currentMemberEmails.has(email)),
      ).size;
      const world = await api<World>(`/worlds/${accessWorld.id}/access`, {
        method: "PUT",
        body: JSON.stringify({
          visibility: accessVisibility,
          viewer_emails: collaborationEnabled
            ? accessViewerEmails
            : isWorldPublic(accessVisibility) ? memberEmails : [],
          editor_emails: collaborationEnabled ? accessEditorEmails : [],
          co_owner_emails: collaborationEnabled ? accessCoOwnerEmails : [],
        }),
      });
      setWorlds((current) => current.map((item) => (item.id === world.id ? world : item)));
      if (selectedWorld?.id === world.id) {
        setSelectedWorld(world);
      }
      await loadNotifications();
      closeAccessSettings();
      showWorkspaceMessage(newInvitationCount > 0
        ? `Updated access for "${world.name}" and sent ${newInvitationCount} invitation${newInvitationCount === 1 ? "" : "s"}.`
        : `Updated access for "${world.name}".`);
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not update world access", "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  function logout() {
    clearSession();
  }

  async function requestEditAccess(world: World) {
    if (isGuest) {
      setRegistrationAction("request editor access");
      return;
    }
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      await api(`/worlds/${world.id}/editor-requests`, { method: "POST" });
      await loadNotifications();
      showWorkspaceMessage(`Sent editor request for "${world.name}".`);
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not request editor access", "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function tryGuideFeature(topic: GuideTopic) {
    if (topic === "create") {
      if (isGuest) setRegistrationAction("create a world");
      else setCreateWorldRequestKey(key => key + 1);
      return;
    }
    const canTry = (world: World) => {
      if (topic === "collaboration") return (world.role === "owner" || world.role === "co_owner") && (world.visibility === "private_group" || world.visibility === "public_collaborate");
      if (topic === "assistant" || topic === "entities" || topic === "proposals") return world.role !== "viewer";
      return true;
    };
    const world = (selectedWorld && canTry(selectedWorld) ? selectedWorld : null) ?? worlds.find(canTry);
    if (!world) {
      setActiveView("worlds");
      showWorkspaceMessage(topic === "collaboration" ? "Choose a world you own or co-own with collaboration enabled, or create one to invite people." : "Choose or create a world with access to this feature to get started.");
      return;
    }
    if (topic === "collaboration") {
      await openAccessSettings(world);
      return;
    }
    setWorldInitialProposalId(undefined);
    setWorldInitialTab(topic === "proposals" ? "requests" : topic === "overview" ? "overview" : topic);
    setWorldOriginView("home");
    setActiveView("world");
    await loadWorldDetails(world);
  }

  async function openNotification(notification: AppNotification) {
    if (notification.entity_proposal_id || notification.relationship_proposal_id) {
      if (notification.world_id && worlds.some(world => world.id === notification.world_id)) {
        await openWorldPullRequests(notification);
        return;
      }
    }
    if (notification.invitation_id || notification.editor_request_id) {
      setNotificationToOpen(notification);
      setActiveView("notifications");
      return;
    }
    const world = worlds.find(item => item.id === notification.world_id);
    if (world) {
      await openWorld(world);
      if (!notification.is_read) await markNotificationRead(notification);
      return;
    }
    setNotificationToOpen(notification);
    setActiveView("notifications");
    showWorkspaceMessage("Open the notification details; its linked content may no longer be available.");
  }

  async function markNotificationRead(notification: AppNotification) {
    const setReadState = (isRead: boolean) => setNotifications((current) => current.map((item) => (
      item.id === notification.id ? { ...item, is_read: isRead } : item
    )));
    pendingReadNotificationIdsRef.current.add(notification.id);
    setReadState(true);
    try {
      await api(`/notifications/${notification.id}/read`, { method: "POST" });
    } catch (error) {
      pendingReadNotificationIdsRef.current.delete(notification.id);
      setReadState(false);
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not update notification", "error");
    }
  }

  async function respondInvitation(notification: AppNotification, decision: InvitationStatus) {
    if (!notification.invitation_id) return;
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      await api(`/notifications/invitations/${notification.invitation_id}/respond`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      await loadWorlds();
      await loadNotifications();
      showWorkspaceMessage(`Invitation ${decision}.`);
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not respond to invitation", "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function reviewEditorRequest(notification: AppNotification, decision: EditorAccessRequestStatus) {
    if (!notification.editor_request_id) return;
    try {
      setIsSubmitting(true);
      setWorkspaceMessage("");
      await api(`/worlds/editor-requests/${notification.editor_request_id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      await api(`/notifications/${notification.id}/read`, { method: "POST" });
      await loadWorlds();
      await loadNotifications();
      showWorkspaceMessage(`Editor request ${decision}.`);
    } catch (error) {
      showWorkspaceMessage(error instanceof Error ? error.message : "Could not review editor request", "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  function switchMode(nextMode: "login" | "register") {
    setMode(nextMode);
    setMessage("");
  }

  function enterGuestMode() {
    setMessage("");
    setIsGuest(true);
    setActiveView("worlds");
  }

  function leaveGuestForAuth(nextMode: "login" | "register") {
    setRegistrationAction(null);
    setIsGuest(false);
    setSelectedWorld(null);
    setWorlds([]);
    switchMode(nextMode);
  }

  if (!token && !isGuest) {
    return (
      <AuthPanel
        isSubmitting={isSubmitting}
        message={message}
        mode={mode}
        onResetLocalPassword={resetLocalPassword}
        onSubmit={handleAuth}
        onSwitchMode={switchMode}
        onExploreWorlds={enterGuestMode}
      />
    );
  }

  return (
    <CurrentUserContext.Provider value={currentUser}>
    <GuestModeContext.Provider value={isGuest}>
    <CurrentUserAvatarContext.Provider value={avatarUrl}>
    <UserAvatarLoaderContext.Provider value={loadUserAvatar}>
    <WorldCoverLoaderContext.Provider value={loadWorldCover}>
    <main className="app-shell">
      <Sidebar
        activeView={activeView}
        createWorldRequestKey={createWorldRequestKey}
        isSubmitting={isSubmitting}
        unreadNotificationCount={unreadNotificationCount}
        onCreateWorld={createWorld}
        onLogout={logout}
        onSearchUsers={searchRegisteredUsers}
        onSetActiveView={setActiveView}
        isGuest={isGuest}
        onLogin={() => leaveGuestForAuth("login")}
        onRegister={() => leaveGuestForAuth("register")}
      />
      {workspaceMessage && <WorkspaceToast message={workspaceMessage} type={workspaceMessageType} onDismiss={() => setWorkspaceMessage("")}/>}
      <section className="workspace">
        {activeView === "home" && (
          <Dashboard
            notifications={notifications}
            onOpenNotification={openNotification}
            onTryGuide={tryGuideFeature}
            editableWorldCount={editableWorlds.length}
            ownedWorldCount={ownedWorldCount}
            collaboratorCount={collaboratorCount}
            totalWorldCount={totalWorldCount}
            unreadNotificationCount={unreadNotificationCount}
            viewOnlyWorldCount={viewOnlyWorlds.length}
            isWorldLoading={isWorldLoading}
            worlds={worlds}
            onSelectWorld={openWorld}
            onSetActiveView={view => { if (view === "notifications") setNotificationToOpen(null); setActiveView(view); }}
          />
        )}
        {activeView === "profile" && (
          <UserProfile
            api={api}
            unreadNotificationCount={unreadNotificationCount}
            worlds={worlds}
            onCreateWorld={() => setCreateWorldRequestKey((key) => key + 1)}
            onOpenWorld={openWorld}
            onSetActiveView={setActiveView}
            onUserUpdated={setCurrentUser}
          />
        )}
        {activeView === "worlds" && (
          <WorldManagement
            editableWorlds={editableWorlds}
            entities={entities}
            entityTypes={entityTypes}
            isSubmitting={isSubmitting}
            isWorldLoading={isWorldLoading}
            ownedWorlds={ownedWorlds}
            roleFilter={roleFilter}
            searchQuery={searchQuery}
            selectedWorld={selectedWorld}
            viewOnlyWorlds={viewOnlyWorlds}
            onCreateEntity={createEntity}
            onDeleteWorld={deleteWorld}
            onOpenEntity={setEditingEntity}
            onOpenAccessSettings={openAccessSettings}
            onOpenCreateWorld={() => setCreateWorldRequestKey((key) => key + 1)}
            onOpenKnowledgeGraph={openKnowledgeGraph}
            onOpenWorld={openWorld}
            onRequestEditAccess={requestEditAccess}
            onSelectWorld={selectWorld}
            onSetRoleFilter={setRoleFilter}
            onSetSearchQuery={setSearchQuery}
            unreadNotificationCount={unreadNotificationCount}
            onSetActiveView={setActiveView}
            isGuest={isGuest}
          />
        )}
        {activeView === "notifications" && (
          <Notifications
            initialNotification={notificationToOpen}
            isSubmitting={isSubmitting}
            notifications={notifications}
            onMarkRead={markNotificationRead}
            onOpenPullRequests={openWorldPullRequests}
            onRespondInvitation={respondInvitation}
            onReviewEditorRequest={reviewEditorRequest}
            onSetActiveView={setActiveView}
          />
        )}
        {activeView === "world" && selectedWorld && (
          <WorldWorkspaceView
            api={api}
            token={token}
            binaryApi={binaryApi}
            world={selectedWorld}
            entities={entities}
            entityTypes={entityTypes}
            entityResourceRevision={entityResourceRevision}
            isLoading={isWorldLoading}
            isSubmitting={isSubmitting}
            onCreateEntity={createEntity}
            onCreateEntityType={createEntityType}
            onUpdateEntity={updateEntityInline}
            onDeleteEntity={deleteEntity}
            onDuplicateEntity={duplicateEntity}
            onDeleteWorld={deleteWorld}
            onRefresh={() => {
              if (selectedWorld) void loadWorldDetails(selectedWorld);
            }}
            onBackToWorlds={() => setActiveView(worldOriginView)}
            backLabel={BACK_LABELS[worldOriginView] ?? "Back"}
            initialTab={worldInitialTab}
            initialProposalId={worldInitialProposalId}
            onOpenFullGraph={() => {
              setGraphOriginView("world");
              setActiveView("graph");
            }}
            onOpenAccessSettings={openAccessSettings}
            onWorldUpdated={replaceWorld}
            unreadNotificationCount={unreadNotificationCount}
            onSetActiveView={setActiveView}
            isGuest={isGuest}
            onRequireRegistration={setRegistrationAction}
          />
        )}
        {activeView === "agent" && <ComingSoon icon={<Bot />} title="AI Agent Chatbot" text="This space will host world-aware AI discussion, lore brainstorming, and generated draft review." unreadNotificationCount={unreadNotificationCount} onSetActiveView={setActiveView} />}
        {activeView === "graph" && (
          <Suspense fallback={<div className="world-loading">Loading Knowledge Graph…</div>}>
            <KnowledgeGraph
              api={api}
              canCreateRelationships={
                selectedWorld?.role === "owner" ||
                selectedWorld?.role === "co_owner" ||
                selectedWorld?.role === "editor"
              }
              worldId={selectedWorld?.id}
              worldName={selectedWorld?.name}
              onBack={() => setActiveView(graphOriginView)}
              backLabel={BACK_LABELS[graphOriginView] ?? "Back"}
              unreadNotificationCount={unreadNotificationCount}
              onSetActiveView={setActiveView}
            />
          </Suspense>
        )}
        {activeView === "collaboration" && <ComingSoon icon={<Users />} title="Collaboration Center" text="This area will show editor proposals, approvals, version history, and permission management." unreadNotificationCount={unreadNotificationCount} onSetActiveView={setActiveView} />}
      </section>
      {accessWorld && (
        <AccessModal
          coOwnerEmails={accessCoOwnerEmails}
          currentUserEmail={currentUser?.email ?? ""}
          editorEmails={accessEditorEmails}
          viewerEmails={accessViewerEmails}
          members={accessMembers}
          isSubmitting={isSubmitting}
          invitations={accessInvitations}
          visibility={accessVisibility}
          world={accessWorld}
          onClose={closeAccessSettings}
          onAddInviteEmail={addInviteEmail}
          onRemoveInviteEmail={removeInviteEmail}
          onSearchUsers={searchRegisteredUsers}
          onSetMemberRole={setMemberRole}
          onSetVisibility={setAccessVisibility}
          onSubmit={updateWorldAccess}
        />
      )}
      {editingEntity && selectedWorld && (
        <EntityEditModal
          canEdit={selectedWorld.role !== "viewer"}
          entity={editingEntity}
          entityTypes={entityTypes}
          isSubmitting={isSubmitting}
          onClose={() => setEditingEntity(null)}
          onDelete={deleteEntity}
          onSubmit={updateEntity}
        />
      )}
      {pendingDeleteEntity && (
        <ConfirmDialog
          confirmLabel={selectedWorld?.role === "editor" ? "Submit request" : "Delete entity"}
          isSubmitting={isSubmitting}
          message={
            selectedWorld?.role === "editor"
              ? `We will send a delete proposal for "${pendingDeleteEntity.name}" to the owner for review. The entity will stay unchanged until the owner approves it.`
              : "This cannot be undone."
          }
          title={`Delete entity "${pendingDeleteEntity.name}"?`}
          tone="danger"
          onCancel={() => resolveDeleteEntityConfirmation(false)}
          onConfirm={() => resolveDeleteEntityConfirmation(true)}
        />
      )}
      {pendingDeleteWorld && (
        <ConfirmDialog
          confirmLabel="Delete world"
          isSubmitting={isSubmitting}
          message="This will delete the world and all of its entities. This cannot be undone."
          title={`Delete "${pendingDeleteWorld.name}"?`}
          tone="danger"
          onCancel={() => resolveDeleteWorldConfirmation(false)}
          onConfirm={() => resolveDeleteWorldConfirmation(true)}
        />
      )}
      {registrationAction && (
        <RegistrationPrompt
          action={registrationAction}
          onClose={() => setRegistrationAction(null)}
          onRegister={() => leaveGuestForAuth("register")}
        />
      )}
    </main>
    </WorldCoverLoaderContext.Provider>
    </UserAvatarLoaderContext.Provider>
    </CurrentUserAvatarContext.Provider>
    </GuestModeContext.Provider>
    </CurrentUserContext.Provider>
  );
}

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
