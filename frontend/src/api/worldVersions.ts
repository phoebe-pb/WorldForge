import { ApiClient, WorldVersion } from "../types";

export function listWorldVersions(api: ApiClient, worldId: string) {
  return api<WorldVersion[]>(`/worlds/${worldId}/versions`);
}

export function rollbackWorldVersion(api: ApiClient, worldId: string, versionId: string) {
  return api<{ restored_version: WorldVersion }>(`/worlds/${worldId}/versions/${versionId}/rollback`, {
    method: "POST",
  });
}
