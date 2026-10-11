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
  image_model?: string | null;
  brief: { input_mode?: "direct"; generation_prompt?: string; scene: string; established_facts: { source_key: string; quote: string }[]; creative_choices: string[]; conflicts: string[] };
  sources: Source[]; image_url: string | null; error_message: string | null;
  adoption: { destination: string; entity_id?: string; resource_id?: string; kept_current?: boolean } | null;
};
export type ImageBriefInput = {
  world_id: string; target_kind: ImageTarget; entity_id: string | null; reference_ids: string[];
  prompt: string; style: ImageStyle; aspect_ratio: ImageRatio;
};
export type ImageAdoption = { draft: ImageDraft; world: World | null };
export type ImageGenerationEvent =
  | { type: "status"; message: string }
  | { type: "sources"; sources: Source[] }
  | { type: "request"; payload: Record<string, unknown> }
  | { type: "preview"; b64_json: string; mime_type: "image/jpeg" }
  | { type: "done"; draft: ImageDraft }
  | { type: "error"; message: string };

export async function streamImage(path: string, token: string, body: unknown, generationId: string,
  signal: AbortSignal, onEvent: (event: ImageGenerationEvent) => void): Promise<ImageDraft> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.addEventListener("abort", cancel, { once: true });
  if (signal.aborted) cancel();
  const timer = window.setTimeout(cancel, 370000);
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: "POST", signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(response.status === 401 ? "Session expired. Sign in again." :
        data.detail?.message ?? formatApiError(data.detail, `Request failed (${response.status})`));
    }
    if (!response.body) throw new Error("Streaming is unavailable in this browser.");
    reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const handle = (line: string): ImageDraft | undefined => {
      if (!line.trim()) return;
      if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
      const event = JSON.parse(line) as ImageGenerationEvent;
      if (event.type === "error") throw new Error(event.message);
      onEvent(event);
      if (event.type === "done") return event.draft;
    };
    while (true) {
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      let newline: number;
      while ((newline = buffer.indexOf("\n")) >= 0) {
        const draft = handle(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        if (draft) return draft;
      }
      if (done) {
        const draft = handle(buffer);
        if (draft) return draft;
        throw new Error("The image stream ended before completion. Refresh image drafts before retrying.");
      }
    }
  } catch (error) {
    if (controller.signal.aborted) {
      // Remove a completed result too if Stop raced with the final DB commit.
      const cleanup = new AbortController();
      const cleanupTimer = window.setTimeout(() => cleanup.abort(), 10000);
      try {
        await imageRequest(`/assistant/images/drafts/${generationId}/stop`, token, {}, cleanup.signal);
      } catch {
        throw new Error("Generation stopped. Could not confirm draft cleanup; refresh image drafts.");
      } finally {
        window.clearTimeout(cleanupTimer);
      }
      throw new Error(signal.aborted ? "Generation stopped. No image draft was saved." :
        "Image generation timed out. No image draft was saved.");
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
    await reader?.cancel().catch(() => {});
    reader?.releaseLock();
    controller.abort();
  }
}

export async function imageRequest<T>(path: string, token: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  if (signal?.aborted) cancel();
  const timer = window.setTimeout(cancel, 370000);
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
