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
  visibility: "public",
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
  onList?: (query: string, visibility: string) => void;
  detail?: ForumThread;
  onCreateThread?: () => ForumThread;
  onCreatePayload?: (payload: Record<string, unknown>) => void;
  onReply?: () => ForumPost;
  failList?: boolean;
} = {}) {
  const threads = [...(overrides.threads ?? [summary])];
  const api = vi.fn(async (path: string, options?: RequestInit) => {
    if (path.startsWith("/forums/threads?")) {
      if (overrides.failList) throw new Error("Network down");
      const params = new URLSearchParams(path.split("?")[1]);
      overrides.onList?.(params.get("q") ?? "", params.get("visibility") ?? "all");
      return threads as unknown;
    }
    if (options?.method === "POST" && path === "/forums/threads") {
      overrides.onCreatePayload?.(JSON.parse(String(options.body)));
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
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);

    await screen.findByText("Origins of the guard");
    await new Promise((resolve) => window.setTimeout(resolve, 300));

    expect(onList).toHaveBeenCalledTimes(1);
    expect(onList).toHaveBeenCalledWith("", "all");
  });

  it("shows a loading state and then the thread list", async () => {
    const api = fakeApi();
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);

    expect(screen.getByText("Loading discussions...")).toBeInTheDocument();
    expect(await screen.findByText("Origins of the guard")).toBeInTheDocument();
    expect(screen.getByText("public")).toBeInTheDocument();
    expect(screen.getByText("Showing 1 discussion")).toBeInTheDocument();
    expect(screen.getByText("by Alice")).toBeInTheDocument();
    expect(screen.getByText(/1 reply/)).toBeInTheDocument();
  });

  it("shows an empty state when there are no threads", async () => {
    const api = fakeApi({ threads: [] });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);

    expect(await screen.findByText("No discussions found")).toBeInTheDocument();
  });

  it("shows an error message when loading fails", async () => {
    const api = fakeApi({ failList: true });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Network down");
  });

  it("lets viewers create public discussions without a visibility selector", async () => {
    const user = userEvent.setup();
    const onCreatePayload = vi.fn();
    const api = fakeApi({ onCreatePayload });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads={false} />);

    await screen.findByText("Origins of the guard");
    await user.click(screen.getByRole("button", { name: /Add Discussion/ }));
    expect(screen.queryByLabelText("Visibility")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Title"), "Viewer topic");
    await user.type(screen.getByLabelText("Opening post"), "A public idea");
    await user.click(screen.getByRole("button", { name: "Create discussion" }));

    expect(onCreatePayload).toHaveBeenCalledWith(expect.objectContaining({ visibility: "public" }));
  });

  it("opens a thread and shows its posts", async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);

    await user.click(await screen.findByText("Origins of the guard"));

    expect(await screen.findByRole("heading", { name: "Origins of the guard" })).toBeInTheDocument();
    expect(screen.getByText("How did the guard begin?")).toBeInTheDocument();
    expect(screen.getByText("Opening post")).toBeInTheDocument();
    expect(screen.queryByLabelText("Search discussions")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Back to discussions" }));
    expect(screen.getByLabelText("Search discussions")).toBeInTheDocument();
  });

  it("creates a new thread and selects it", async () => {
    const user = userEvent.setup();
    const created: ForumThread = { ...detail, id: "t2", title: "A brand new topic", posts: [] };
    const api = fakeApi({ onCreateThread: () => created });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);
    await screen.findByText("Origins of the guard");

    await user.click(screen.getByRole("button", { name: /Add Discussion/ }));
    await user.type(screen.getByLabelText("Title"), "A brand new topic");
    await user.selectOptions(screen.getByLabelText("Visibility"), "private");
    await user.type(screen.getByLabelText("Opening post"), "First post here.");
    await user.click(screen.getByRole("button", { name: "Create discussion" }));

    expect(await screen.findByRole("heading", { name: "A brand new topic" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Create discussion" })).not.toBeInTheDocument();
  });

  it("posts a reply to the open thread", async () => {
    const user = userEvent.setup();
    const reply: ForumPost = { ...openingPost, id: "p2", author_name: "Bob", content: "Great question!" };
    const api = fakeApi({ onReply: () => reply });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);
    await user.click(await screen.findByText("Origins of the guard"));
    await screen.findByText("How did the guard begin?");

    await user.type(screen.getByLabelText("Add a reply"), "Great question!");
    await user.click(screen.getByRole("button", { name: "Post reply" }));

    expect(await screen.findByText("Great question!")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to discussions" }));
    expect(screen.getByText(/2 replies/)).toBeInTheDocument();
  });

  it("prompts guests to register instead of posting a reply", async () => {
    const user = userEvent.setup();
    const onRequireRegistration = vi.fn();
    const api = fakeApi();
    render(
      <ForumPanel
        api={api}
        worldId="w1"
        canCreateThreads
        canViewPrivateThreads={false}
        isGuest
        onRequireRegistration={onRequireRegistration}
      />,
    );
    await user.click(await screen.findByText("Origins of the guard"));
    await user.type(screen.getByLabelText("Add a reply"), "Guest reply");
    await user.click(screen.getByRole("button", { name: "Post reply" }));

    expect(onRequireRegistration).toHaveBeenCalledWith("reply to forum posts");
    expect(api).not.toHaveBeenCalledWith(
      "/forums/threads/t1/posts",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("debounces search input into a query parameter", async () => {
    const user = userEvent.setup();
    const onList = vi.fn();
    const api = fakeApi({ onList });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);
    await screen.findByText("Origins of the guard");
    onList.mockClear();

    await user.type(screen.getByLabelText("Search discussions"), "guard");

    await waitFor(() => expect(onList).toHaveBeenCalledWith("guard", "all"), { timeout: 1000 });
  });

  it("reloads from scratch when the world changes", async () => {
    const api = fakeApi();
    const { rerender } = render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);
    await userEvent.setup().click(await screen.findByText("Origins of the guard"));
    await screen.findByRole("heading", { name: "Origins of the guard" });

    rerender(<ForumPanel api={api} worldId="w2" canCreateThreads canViewPrivateThreads />);

    await waitFor(() => expect(screen.queryByRole("heading", { name: "Origins of the guard" })).not.toBeInTheDocument());
  });

  it("offers all visibility filters to editors", async () => {
    const user = userEvent.setup();
    const onList = vi.fn();
    render(<ForumPanel api={fakeApi({ onList })} worldId="w1" canCreateThreads canViewPrivateThreads />);
    await screen.findByText("Origins of the guard");

    await user.click(screen.getByRole("button", { name: "Filter discussions" }));
    expect(screen.getByRole("menuitem", { name: "All discussions" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Public" })).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Private" }));

    expect(onList).toHaveBeenLastCalledWith("", "private");
  });

  it("limits viewers to the public visibility filter", async () => {
    const user = userEvent.setup();
    const onList = vi.fn();
    render(<ForumPanel api={fakeApi({ onList })} worldId="w1" canCreateThreads canViewPrivateThreads={false} />);
    await screen.findByText("Origins of the guard");

    expect(onList).toHaveBeenCalledWith("", "public");
    await user.click(screen.getByRole("button", { name: "Filter discussions" }));
    expect(screen.getByRole("menuitem", { name: "Public" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Private" })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "All discussions" })).not.toBeInTheDocument();
  });
});
