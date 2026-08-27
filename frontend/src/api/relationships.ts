import {
  ApiClient,
  Relationship,
  RelationshipCreate,
  RelationshipUpdate,
  WorldGraph,
} from "../types";

export function getWorldGraph(api: ApiClient, worldId: string) {
  return api<WorldGraph>(`/worlds/${worldId}/graph`);
}

export function listWorldRelationships(api: ApiClient, worldId: string) {
  return api<Relationship[]>(`/relationships?world_id=${encodeURIComponent(worldId)}`);
}

export function listEntityRelationships(api: ApiClient, entityId: string) {
  return api<Relationship[]>(`/relationships/entity/${entityId}`);
}

export function createRelationship(api: ApiClient, payload: RelationshipCreate) {
  return api<Relationship>("/relationships", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateRelationship(api: ApiClient, relationshipId: string, payload: RelationshipUpdate) {
  return api<Relationship>(`/relationships/${relationshipId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteRelationship(api: ApiClient, relationshipId: string) {
  return api(`/relationships/${relationshipId}`, { method: "DELETE" });
}
