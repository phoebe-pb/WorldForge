import { render, screen, waitFor, within } from "@testing-library/react";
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
    await user.click(screen.getByRole("button", { name: /New Post/ }));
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
    expect(screen.getByText("Alice", { selector: ".forum-opening-author strong" })).toBeInTheDocument();
    expect(screen.getByLabelText("Search discussions")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Origins of the guard/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText("Lore")).toHaveLength(2);
  });

  it("creates a new thread and selects it", async () => {
    const user = userEvent.setup();
    const created: ForumThread = { ...detail, id: "t2", title: "A brand new topic", posts: [] };
    const api = fakeApi({ onCreateThread: () => created });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);
    await screen.findByText("Origins of the guard");

    await user.click(screen.getByRole("button", { name: /New Post/ }));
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
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Great question!")).toBeInTheDocument();
    expect(screen.getAllByText(/2 replies/)).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "Origins of the guard" })).toBeInTheDocument();
    expect(screen.getByLabelText("Add a reply")).toHaveValue("");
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
    await user.click(screen.getByRole("button", { name: "Send" }));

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

  it("lets viewers show all authorised discussions and disables private filtering", async () => {
    const user = userEvent.setup();
    const onList = vi.fn();
    render(<ForumPanel api={fakeApi({ onList })} worldId="w1" canCreateThreads canViewPrivateThreads={false} />);
    await screen.findByText("Origins of the guard");

    expect(onList).toHaveBeenCalledWith("", "all");
    await user.click(screen.getByRole("button", { name: "Filter discussions" }));
    expect(screen.getByRole("menuitem", { name: "Public" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Private" })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: "All discussions" })).toBeInTheDocument();
  });
  it("combines the visibility filter with search", async () => {
    const user = userEvent.setup();
    const onList = vi.fn();
    render(<ForumPanel api={fakeApi({ onList })} worldId="w1" canCreateThreads canViewPrivateThreads />);
    await screen.findByText("Origins of the guard");
    await user.click(screen.getByRole("button", { name: "Filter discussions" }));
    await user.click(screen.getByRole("menuitem", { name: "Private" }));
    await user.type(screen.getByLabelText("Search discussions"), "character");
    await waitFor(() => expect(onList).toHaveBeenLastCalledWith("character", "private"));
    await user.click(screen.getByRole("button", { name: "Filter discussions" }));
    await user.click(screen.getByRole("menuitem", { name: "Public" }));
    await waitFor(() => expect(onList).toHaveBeenLastCalledWith("character", "public"));
  });

  it("ignores an older detail response after another discussion is selected", async () => {
    const user = userEvent.setup();
    let resolveFirst!: (thread: ForumThread) => void;
    const first = new Promise<ForumThread>(resolve => { resolveFirst = resolve; });
    const second = { ...detail, id: "t2", title: "Second discussion" };
    const api = vi.fn(async (path: string) => {
      if (path.includes("?")) return [summary, second];
      if (path.endsWith("t1")) return first;
      return second;
    }) as unknown as ApiClient;
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);
    await user.click(await screen.findByText("Origins of the guard"));
    expect(screen.getByText("Loading discussion...")).toBeInTheDocument();
    await user.click(screen.getByText("Second discussion"));
    await screen.findByRole("heading", { name: "Second discussion" });
    resolveFirst(detail);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Second discussion" })).toBeInTheDocument());
    expect(screen.queryByRole("heading", { name: "Origins of the guard" })).not.toBeInTheDocument();
  });

  it("submits message replies with their parent and keeps top-level replies separate", async () => {
    const user = userEvent.setup();
    const parent: ForumPost = { ...openingPost, id: "p2", author_name: "Bob", content: "An answer" };
    const child: ForumPost = { ...openingPost, id: "p3", author_name: "Alice", content: "A follow-up", parent_post_id: "p2" };
    const api = fakeApi({ detail: { ...detail, posts: [openingPost, parent] }, onReply: () => child });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);
    await user.click(await screen.findByText("Origins of the guard"));
    const response = await screen.findByRole("article", { name: "Reply by Bob" });
    await user.click(within(response).getByRole("button", { name: "Reply", exact: true }));
    await user.type(screen.getByLabelText("Reply to Bob"), "A follow-up");
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    expect(api).toHaveBeenCalledWith("/forums/threads/t1/posts", expect.objectContaining({ body: JSON.stringify({ content: "A follow-up", parent_post_id: "p2" }) }));
    expect(await screen.findByText("A follow-up")).toBeVisible();
    expect(screen.getByText("Replying to Bob")).toBeVisible();
    expect(screen.queryByLabelText("Reply to Bob")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Hide 1 reply" }));
    expect(screen.getByText("A follow-up")).not.toBeVisible();
    await user.click(screen.getByRole("button", { name: "Show 1 reply" }));
    expect(screen.getByText("A follow-up")).toBeVisible();
    await user.type(screen.getByLabelText("Add a reply"), "Separate response");
    await user.click(screen.getByRole("button", { name: "Send", exact: true }));
    expect(api).toHaveBeenLastCalledWith("/forums/threads/t1/posts", expect.objectContaining({ body: JSON.stringify({ content: "Separate response" }) }));
  });

  it("keeps an inline draft when submission fails and allows cancelling", async () => {
    const user = userEvent.setup();
    const parent = { ...openingPost, id: "p2", author_name: "Bob", content: "An answer" };
    const baseApi = fakeApi({ detail: { ...detail, posts: [openingPost, parent] } });
    const api: ApiClient = (path, options) => options?.method === "POST" ? Promise.reject(new Error("Reply failed")) : baseApi(path, options);
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);
    await user.click(await screen.findByText("Origins of the guard"));
    await user.click(within(await screen.findByRole("article", { name: "Reply by Bob" })).getByRole("button", { name: "Reply", exact: true }));
    await user.type(screen.getByLabelText("Reply to Bob"), "Keep this draft");
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Reply failed");
    expect(screen.getByLabelText("Reply to Bob")).toHaveValue("Keep this draft");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("Reply to Bob")).not.toBeInTheDocument();
  });

  it("requires guest registration before opening a message reply composer", async () => {
    const user = userEvent.setup();
    const onRequireRegistration = vi.fn();
    const parent = { ...openingPost, id: "p2", author_name: "Bob", content: "An answer" };
    render(<ForumPanel api={fakeApi({ detail: { ...detail, posts: [openingPost, parent] } })} worldId="w1" canCreateThreads canViewPrivateThreads={false} isGuest onRequireRegistration={onRequireRegistration}/>);
    await user.click(await screen.findByText("Origins of the guard"));
    await user.click(within(await screen.findByRole("article", { name: "Reply by Bob" })).getByRole("button", { name: "Reply", exact: true }));
    expect(onRequireRegistration).toHaveBeenCalledWith("reply to forum posts");
    expect(screen.queryByLabelText("Reply to Bob")).not.toBeInTheDocument();
  });

  it("groups saved child replies immediately beneath their parent after reopening", async () => {
    const user = userEvent.setup();
    const parent: ForumPost = { ...openingPost, id: "parent", author_name: "User 1", content: "Test reply" };
    const other: ForumPost = { ...openingPost, id: "other", author_name: "Other user", content: "Independent answer" };
    const child: ForumPost = { ...openingPost, id: "child", author_name: "Test5", content: "okay sure", parent_post_id: "parent" };
    const api = fakeApi({ detail: { ...detail, posts: [openingPost, parent, other, child] } });
    render(<ForumPanel api={api} worldId="w1" canCreateThreads canViewPrivateThreads />);
    for (let attempt = 0; attempt < 2; attempt++) {
      await user.click(await screen.findByRole("button", { name: /Origins of the guard/ }));
      const childArticle = await screen.findByRole("article", { name: "Reply by Test5" });
      const childBranch = childArticle.closest("[data-post-id]");
      expect(childBranch).toHaveAttribute("data-parent-post-id", "parent");
      expect(childBranch?.parentElement).toHaveClass("forum-reply-children");
      expect(childBranch?.parentElement?.parentElement).toHaveAttribute("data-post-id", "parent");
      expect(within(childArticle).getByText(/Replying to User 1/)).toBeVisible();
      const roots = childBranch?.closest(".forum-posts");
      expect(Array.from(roots?.children ?? []).map(el => el.getAttribute("data-post-id"))).toEqual(["parent", "other"]);
    }
    await user.click(within(screen.getByRole("article", { name: "Reply by User 1" })).getByRole("button", { name: "Reply", exact: true }));
    expect(screen.getByText("Replying to User 1", { selector: "label" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cancel reply to User 1" }));
    expect(screen.queryByLabelText("Reply to User 1")).not.toBeInTheDocument();
  });

});
