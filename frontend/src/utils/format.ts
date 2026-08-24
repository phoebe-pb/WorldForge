import { WorldRole } from "../types";

export function formatRole(role?: WorldRole) {
  if (!role) return "unknown";
  return role.replace("_", " ");
}
