import {
  ApiClient,
  Relationship,
  RelationshipCreate,
  RelationshipUpdate,
  WorldGraph,
} from "../types";

const WORLD_GRAPH_CACHE_TTL_MS = 60_000;
const worldGraphCache = new Map<string, { expiresAt: number; data: WorldGraph }>();
const worldGraphRequests = new Map<string, Promise<WorldGraph>>();

export function getWorldGraph(api: ApiClient, worldId: string) {
  const cached = worldGraphCache.get(worldId);

  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve(cached.data);
  }

  const pendingRequest = worldGraphRequests.get(worldId);
  if (pendingRequest) return pendingRequest;

  const request = api<WorldGraph>(`/worlds/${worldId}/graph`)
    .then((data) => {
      if (worldGraphRequests.get(worldId) === request) {
        worldGraphCache.set(worldId, {
          expiresAt: Date.now() + WORLD_GRAPH_CACHE_TTL_MS,
          data,
        });
      }
      return data;
    })
    .finally(() => {
      if (worldGraphRequests.get(worldId) === request) worldGraphRequests.delete(worldId);
    });
  worldGraphRequests.set(worldId, request);
  return request;
}

export function invalidateWorldGraphCache(worldId?: string) {
  if (!worldId) {
    worldGraphCache.clear();
    worldGraphRequests.clear();
    return;
  }

  worldGraphCache.delete(worldId);
  worldGraphRequests.delete(worldId);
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
