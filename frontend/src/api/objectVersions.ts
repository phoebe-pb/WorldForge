import { ApiClient, Entity, EntityVersion, Relationship, RelationshipVersion } from "../types";

export function listEntityVersions(api: ApiClient, entityId: string) {
  return api<EntityVersion[]>(`/entities/${entityId}/versions`);
}

export function rollbackEntityVersion(api: ApiClient, entityId: string, versionId: string) {
  return api<Entity>(`/entities/${entityId}/versions/${versionId}/rollback`, { method: "POST" });
}

export function listRelationshipVersions(api: ApiClient, relationshipId: string) {
  return api<RelationshipVersion[]>(`/relationships/${relationshipId}/versions`);
}

export function rollbackRelationshipVersion(api: ApiClient, relationshipId: string, versionId: string) {
  return api<Relationship>(`/relationships/${relationshipId}/versions/${versionId}/rollback`, { method: "POST" });
}

export function listDeletedEntities(api: ApiClient, worldId: string) {
  return api<Entity[]>(`/entities?world_id=${encodeURIComponent(worldId)}&deleted_only=true`);
}

export function listDeletedRelationships(api: ApiClient, worldId: string) {
  return api<Relationship[]>(`/relationships?world_id=${encodeURIComponent(worldId)}&deleted_only=true`);
}
