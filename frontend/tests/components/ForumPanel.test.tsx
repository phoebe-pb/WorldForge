import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ApiClient, ForumPost, ForumThread, ForumThreadSummary } from "../../src/types";
import { ForumPanel } from "../../src/components/ForumPanel";

const summary: ForumThreadSummary = {
  id: "t1",
  world_id: "w1",
  title: "Origins of the guard",
  category: "Lore",
  author_id: "u1",
  author_name: "Alice",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  reply_count: 1,
};

const openingPost: ForumPost = {
  id: "p1",
  thread_id: "t1",
  content: "How did the guard begin?",
  author_id: "u1",
  author_name: "Alice",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const detail: ForumThread = { ...summary, posts: [openingPost] };

function fakeApi(overrides: {
  threads?: ForumThreadSummary[];
  onList?: (query: string) => void;
  detail?: ForumThread;
  onCreateThread?: () => ForumThread;
  onReply?: () => ForumPost;
  failList?: boolean;
} = {}) {
  const threads = [...(overrides.threads ?? [summary])];
  const api = vi.fn(async (path: string, options?: RequestInit) => {
    if (path.startsWith("/forums/threads?")) {
      if (overrides.failList) throw new Error("Network down");
      const query = new URLSearchParams(path.split("?")[1]).get("q") ?? "";
      overrides.onList?.(query);
      return threads as unknown;
    }
    if (options?.method === "POST" && path === "/forums/threads") {
      const created = overrides.onCreateThread?.() ?? detail;
      threads.unshift(created);
      return created as unknown;
    }
    if (options?.method === "POST" && /\/posts$/.test(path)) {
      return (overrides.onReply?.() ?? openingPost) as unknown;
    }
    if (/^\/forums\/threads\/[^/]+$/.test(path)) {
      return (overrides.detail ?? detail) as unknown;
    }
    throw new Error(`Unhandled path in test: ${path} ${options?.method ?? "GET"}`);
  });
  return api as unknown as ApiClient;
}

describe("ForumPanel", () => {
  it("requests the forum list only once on mount", async () => {
    const onList = vi.fn();
    const api = fakeApi({ onList });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads />);

    await screen.findByText("Origins of the guard");
    await new Promise((resolve) => window.setTimeout(resolve, 300));

    expect(onList).toHaveBeenCalledTimes(1);
    expect(onList).toHaveBeenCalledWith("");
  });

  it("shows a loading state and then the thread list", async () => {
    const api = fakeApi();
    render(<ForumPanel api={api} worldId="w1" canCreateThreads />);

    expect(screen.getByText("Loading discussions...")).toBeInTheDocument();
    expect(await screen.findByText("Origins of the guard")).toBeInTheDocument();
    expect(screen.getByText("Lore")).toBeInTheDocument();
    expect(screen.getByText(/1 reply/)).toBeInTheDocument();
  });

  it("shows an empty state when there are no threads", async () => {
    const api = fakeApi({ threads: [] });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads />);

    expect(await screen.findByText("No discussions found")).toBeInTheDocument();
  });

  it("shows an error message when loading fails", async () => {
    const api = fakeApi({ failList: true });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Network down");
  });

  it("hides the New button when the viewer cannot create threads", async () => {
    const api = fakeApi();
    render(<ForumPanel api={api} worldId="w1" canCreateThreads={false} />);

    await screen.findByText("Origins of the guard");
    expect(screen.queryByRole("button", { name: /New/ })).not.toBeInTheDocument();
  });

  it("opens a thread and shows its posts", async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    render(<ForumPanel api={api} worldId="w1" canCreateThreads />);

    await user.click(await screen.findByText("Origins of the guard"));

    expect(await screen.findByRole("heading", { name: "Origins of the guard" })).toBeInTheDocument();
    expect(screen.getByText("How did the guard begin?")).toBeInTheDocument();
    expect(screen.getByText("Opening post")).toBeInTheDocument();
  });

  it("creates a new thread and selects it", async () => {
    const user = userEvent.setup();
    const created: ForumThread = { ...detail, id: "t2", title: "A brand new topic", posts: [] };
    const api = fakeApi({ onCreateThread: () => created });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads />);
    await screen.findByText("Origins of the guard");

    await user.click(screen.getByRole("button", { name: /New/ }));
    await user.type(screen.getByLabelText("Title"), "A brand new topic");
    await user.type(screen.getByLabelText("Category or tag"), "News");
    await user.type(screen.getByLabelText("Opening post"), "First post here.");
    await user.click(screen.getByRole("button", { name: "Create discussion" }));

    expect(await screen.findByRole("heading", { name: "A brand new topic" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Create discussion" })).not.toBeInTheDocument();
  });

  it("posts a reply to the open thread", async () => {
    const user = userEvent.setup();
    const reply: ForumPost = { ...openingPost, id: "p2", author_name: "Bob", content: "Great question!" };
    const api = fakeApi({ onReply: () => reply });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads />);
    await user.click(await screen.findByText("Origins of the guard"));
    await screen.findByText("How did the guard begin?");

    await user.type(screen.getByLabelText("Add a reply"), "Great question!");
    await user.click(screen.getByRole("button", { name: "Post reply" }));

    expect(await screen.findByText("Great question!")).toBeInTheDocument();
    expect(screen.getByText(/2 replies/)).toBeInTheDocument();
  });

  it("debounces search input into a query parameter", async () => {
    const user = userEvent.setup();
    const onList = vi.fn();
    const api = fakeApi({ onList });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads />);
    await screen.findByText("Origins of the guard");
    onList.mockClear();

    await user.type(screen.getByLabelText("Search discussions"), "guard");

    await waitFor(() => expect(onList).toHaveBeenCalledWith("guard"), { timeout: 1000 });
  });

  it("reloads from scratch when the world changes", async () => {
    const api = fakeApi();
    const { rerender } = render(<ForumPanel api={api} worldId="w1" canCreateThreads />);
    await userEvent.setup().click(await screen.findByText("Origins of the guard"));
    await screen.findByRole("heading", { name: "Origins of the guard" });

    rerender(<ForumPanel api={api} worldId="w2" canCreateThreads />);

    await waitFor(() => expect(screen.queryByRole("heading", { name: "Origins of the guard" })).not.toBeInTheDocument());
  });
});
