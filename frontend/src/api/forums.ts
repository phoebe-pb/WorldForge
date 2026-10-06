import { ApiClient, ForumPost, ForumThread, ForumThreadSummary } from "../types";

export function listForumThreads(
  api: ApiClient,
  worldId: string,
  query = "",
  visibility: "all" | "public" | "private" = "all",
) {
  const params = new URLSearchParams({ world_id: worldId });
  if (query.trim()) params.set("q", query.trim());
  params.set("visibility", visibility);
  return api<ForumThreadSummary[]>(`/forums/threads?${params.toString()}`);
}

export function getForumThread(api: ApiClient, threadId: string) {
  return api<ForumThread>(`/forums/threads/${threadId}`);
}

export function createForumThread(
  api: ApiClient,
  payload: { world_id: string; title: string; content: string; visibility: "public" | "private" },
) {
  return api<ForumThread>("/forums/threads", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createForumReply(api: ApiClient, threadId: string, content: string, parentPostId?: string) {
  return api<ForumPost>(`/forums/threads/${threadId}/posts`, {
    method: "POST",
    body: JSON.stringify({ content, ...(parentPostId ? { parent_post_id: parentPostId } : {}) }),
  });
}
