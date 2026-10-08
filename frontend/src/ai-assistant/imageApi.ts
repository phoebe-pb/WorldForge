import { API_BASE, formatApiError, requestApiBlob } from "../api/client";
import type { Source } from "./api";
import type { World } from "../types";

export type ImageTarget = "world_cover" | "entity_image";
export type ImageStyle = "painterly" | "watercolor" | "cinematic" | "ink" | "realistic";
export type ImageRatio = "1:1" | "3:4" | "4:3" | "16:9";
export type ImageDraft = {
  id: string; world_id: string; entity_id: string | null; target_kind: ImageTarget; target_name: string;
  prompt: string; style: ImageStyle; aspect_ratio: ImageRatio;
  status: "prepared" | "generating" | "draft" | "saved" | "submitted"; created_at: string;
  saved_at?: string | null; proposal_status?: "pending" | "conflict" | "resolved" | "approved" | "rejected" | null;
  brief: { scene: string; established_facts: { source_key: string; quote: string }[]; creative_choices: string[]; conflicts: string[] };
  sources: Source[]; image_url: string | null; error_message: string | null;
  adoption: { destination: string; entity_id?: string; resource_id?: string; kept_current?: boolean } | null;
};
export type ImageBriefInput = {
  world_id: string; target_kind: ImageTarget; entity_id: string | null; reference_ids: string[];
  prompt: string; style: ImageStyle; aspect_ratio: ImageRatio;
};
export type ImageAdoption = { draft: ImageDraft; world: World | null };

export async function imageRequest<T>(path: string, token: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  if (signal?.aborted) cancel();
  const timer = window.setTimeout(cancel, 190000);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: body === undefined ? "GET" : "POST", signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 204) return undefined as T;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(response.status === 401 ? "Session expired. Sign in again." :
      data.detail?.message ?? formatApiError(data.detail, `Request failed (${response.status})`));
    return data as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("The request stopped or timed out. Refresh image drafts before retrying; generation may still finish.");
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

export const imageBlob = (path: string, token: string, signal?: AbortSignal) => requestApiBlob(path, token, { signal });
