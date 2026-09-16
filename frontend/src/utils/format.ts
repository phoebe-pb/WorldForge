import { WorldRole, WorldVisibility } from "../types";

export function formatRole(role?: WorldRole) {
  if (!role) return "unknown";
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
  if (visibility === "public_view") return "Public View";
  if (visibility === "public_collaborate") return "Public Collaborate";
  if (visibility === "private_group") return "Private Group";
  return "Private World";
}
