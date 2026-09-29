import { ApiClient, World } from "../types";

export function uploadWorldCover(api: ApiClient, worldId: string, image: Blob) {
  const form = new FormData();
  form.append("file", image, "cover");
  return api<World>(`/worlds/${worldId}/cover`, { method: "PUT", body: form });
}

export function deleteWorldCover(api: ApiClient, worldId: string) {
  return api<World>(`/worlds/${worldId}/cover`, { method: "DELETE" });
}

export function worldCoverPath(worldId: string, coverUpdatedAt: string) {
  return `/worlds/${worldId}/cover?v=${encodeURIComponent(coverUpdatedAt)}`;
}
