import { WorldRole, WorldVisibility } from "../types";

export function formatRole(role?: WorldRole) {
  if (!role) return "unknown";
  return role.replace("_", " ");
}

export function formatVisibility(visibility: WorldVisibility) {
  if (visibility === "public_view") return "Public View";
  if (visibility === "public_collaborate") return "Public Collaborate";
  if (visibility === "private_group") return "Private Group";
  return "Private World";
}
