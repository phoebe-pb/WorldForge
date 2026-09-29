import { API_BASE, formatApiError } from "../api/client";

export type SourceOrigin = "world" | "selected" | "selected_relationship" | "retrieved";
export type Source = { key: string; name: string; record: Record<string, unknown>; origin: SourceOrigin };
export type Draft = {
  id: string; world_id: string; entity_id: string | null; name: string; prompt: string; text: string;
  entity_type_id?: string | null;
  status: "draft" | "saved" | "pending" | "approved" | "rejected" | "conflict" | "resolved" | "unavailable" | "discarded"; sources: Source[];
  reviewed_by_id?: string | null;
  adoption: { kind: string; entity_id?: string; relationship_id?: string; proposal_id?: string; proposal_status?: string } | null;
};

export function draftStatusLabel(status: Draft["status"]): string {
  return {
    draft: "Draft", saved: "Saved", pending: "Pending approval", approved: "Approved",
    rejected: "Rejected by owner", conflict: "Needs owner review", resolved: "Pending approval",
    unavailable: "Review status unavailable", discarded: "Discarded",
  }[status];
}

export type GenerationEvent =
  | { type: "status"; message: string }
  | { type: "sources"; sources: Source[] }
  | { type: "delta"; text: string }
  | { type: "done"; draft: Draft }
  | { type: "error"; message: string };

export async function streamDraft(token: string, body: unknown, signal: AbortSignal,
  onEvent: (event: GenerationEvent) => void): Promise<Draft> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.addEventListener("abort", cancel, { once: true });
  if (signal.aborted) cancel();
  const timer = window.setTimeout(cancel, 180000);
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    const response = await fetch(`${API_BASE}/assistant/generate/stream`, {
      method: "POST", signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(response.status === 401 ? "Session expired. Sign in again." : formatApiError(data.detail, `Request failed (${response.status})`));
    }
    if (!response.body) throw new Error("Streaming is unavailable in this browser.");
    reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const handle = (line: string): Draft | undefined => {
      if (!line.trim()) return;
      const event = JSON.parse(line) as GenerationEvent;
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
        throw new Error("Connection ended before completion. Refresh drafts before retrying; the preview cannot be submitted.");
      }
    }
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(signal.aborted
        ? "Generation stopped. The preview cannot be submitted. Refresh drafts if completion was already in progress."
        : "Generation exceeded 3 minutes. The preview cannot be submitted. Refresh drafts before retrying.");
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

// AI generation needs a longer deadline than the shared 10-second CRUD client.
export async function assistantRequest<T>(path: string, token: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  if (signal?.aborted) cancel();
  // Limit the total browser wait, including retrieval and generation, to 3 minutes.
  const timer = window.setTimeout(cancel, 180000);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: body === undefined ? "GET" : "POST", signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401) throw new Error("Session expired. Sign in on the main page, then reload.");
      throw new Error(data.detail?.message ?? formatApiError(data.detail, `Request failed (${response.status})`));
    }
    return data as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw new Error("Request cancelled or timed out. Refresh drafts before retrying a save.");
    throw error;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}
