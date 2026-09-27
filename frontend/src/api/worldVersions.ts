import { ApiClient, WorldVersion } from "../types";

export function listWorldVersions(api: ApiClient, worldId: string) {
  return api<WorldVersion[]>(`/worlds/${worldId}/versions`);
}
