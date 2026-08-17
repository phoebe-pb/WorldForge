export type View = "home" | "worlds" | "agent" | "graph" | "collaboration";

export type AuthMode = "login" | "register";

export type WorldRole = "owner" | "co_owner" | "editor" | "viewer";

export type World = {
  id: string;
  name: string;
  description: string;
  role?: WorldRole;
};

export type EntityType = {
  id: string;
  name: string;
};

export type Entity = {
  id: string;
  entity_type_id: string;
  name: string;
  summary: string;
  body: string;
  attributes: Record<string, unknown>;
  current_version: number;
};
