import { WorldRole, WorldVisibility } from "../types";

export type WorldVisibilitySetting = "private" | "public";
export type WorldCollaborationSetting = "disabled" | "enabled";

export function formatRole(role?: WorldRole) {
  if (!role) return "unknown";
  if (role === "co_owner") return "co-owner";
  return role.replace("_", " ");
}

// Mirrors the backend's ROLE_PRIORITY (app/api/routes/worlds.py) so the UI can
// tell whether inviting someone to a role would actually change anything.
export const ROLE_PRIORITY: Record<WorldRole, number> = {
  viewer: 1,
  editor: 2,
  co_owner: 3,
  owner: 4,
};

export function formatVisibility(visibility: WorldVisibility) {
  return isWorldPublic(visibility) ? "Public" : "Private";
}

export function isWorldPublic(visibility: WorldVisibility) {
  return visibility === "public_view" || visibility === "public_collaborate";
}

export function isCollaborationEnabled(visibility: WorldVisibility) {
  return visibility === "private_group" || visibility === "public_collaborate";
}

export function getWorldVisibilitySetting(visibility: WorldVisibility): WorldVisibilitySetting {
  return isWorldPublic(visibility) ? "public" : "private";
}

export function getWorldCollaborationSetting(visibility: WorldVisibility): WorldCollaborationSetting {
  return isCollaborationEnabled(visibility) ? "enabled" : "disabled";
}

// The API still stores the two access settings in one legacy field. Keep the
// conversion in one place so users only work with the clearer independent
// controls throughout the UI.
export function toWorldAccessMode(
  visibility: WorldVisibilitySetting,
  collaboration: WorldCollaborationSetting,
): WorldVisibility {
  if (visibility === "public") {
    return collaboration === "enabled" ? "public_collaborate" : "public_view";
  }
  return collaboration === "enabled" ? "private_group" : "private";
}

export function relativeTime(value: string) {
  const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}
