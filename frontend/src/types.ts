import { LayoutDashboard } from "lucide-react";

export type View =
  | "home"
  | "worlds"
  | "world"
  | "agent"
  | "graph"
  | "collaboration";
export type WorldRole = "owner" | "co_owner" | "editor" | "viewer";
export type WorldVisibility = "private" | "public";

export type World = {
  id: string;
  name: string;
  description: string;
  visibility: WorldVisibility;
  role?: WorldRole;
};

export type EntityType = {
  id: string;
  name: string;
};

export type Entity = {
  id: string;
  name: string;
  summary: string;
};

export type NavItem = {
  id: View;
  label: string;
  icon: typeof LayoutDashboard;
};

export type ApiClient = <T = unknown>(path: string, options?: RequestInit) => Promise<T>;

export type WorldAccess = {
  visibility: WorldVisibility;
  viewer_emails: string[];
  editor_emails: string[];
  co_owner_emails: string[];
};
