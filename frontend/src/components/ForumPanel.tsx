import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowLeft, Filter, MessageCircle, Plus, Search, X } from "lucide-react";

import { createForumReply, createForumThread, getForumThread, listForumThreads } from "../api/forums";
import { ApiClient, ForumThread, ForumThreadSummary } from "../types";

type Props = {
  api: ApiClient;
  worldId: string;
  canCreateThreads: boolean;
  canViewPrivateThreads: boolean;
  isGuest?: boolean;
  onRequireRegistration?: (action: string) => void;
};

type VisibilityFilter = "all" | "public" | "private";

function formatForumDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function ForumPanel({ api, worldId, canCreateThreads, canViewPrivateThreads, isGuest = false, onRequireRegistration }: Props) {
  const [threads, setThreads] = useState<ForumThreadSummary[]>([]);
  const [selectedThread, setSelectedThread] = useState<ForumThread | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>(canViewPrivateThreads ? "all" : "public");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const listRequestRef = useRef(0);
  const skipNextSearchLoadRef = useRef(true);
  const searchTimeoutRef = useRef<number | null>(null);

  async function loadThreads(query = searchQuery, visibility = visibilityFilter) {
    const requestId = ++listRequestRef.current;
    setIsLoading(true);
    try {
      const result = await listForumThreads(api, worldId, query, visibility);
      if (requestId === listRequestRef.current) {
        setThreads(result);
        setMessage("");
        setSelectedThread(current => current && result.some(thread => thread.id === current.id) ? current : null);
      }
    } catch (error) {
      if (requestId === listRequestRef.current) {
        setMessage(error instanceof Error ? error.message : "Could not load forum threads.");
      }
    } finally {
      if (requestId === listRequestRef.current) setIsLoading(false);
    }
  }

  useEffect(() => {
    const initialVisibility = canViewPrivateThreads ? "all" : "public";
    if (searchTimeoutRef.current !== null) window.clearTimeout(searchTimeoutRef.current);
    setSelectedThread(null);
    if (searchQuery) skipNextSearchLoadRef.current = true;
    setSearchQuery("");
    setVisibilityFilter(initialVisibility);
    setShowFilterMenu(false);
    setShowCreateForm(false);
    void loadThreads("", initialVisibility);
  }, [worldId, canViewPrivateThreads]);

  useEffect(() => {
    if (skipNextSearchLoadRef.current) {
      skipNextSearchLoadRef.current = false;
      return;
    }
    searchTimeoutRef.current = window.setTimeout(() => void loadThreads(searchQuery), 250);
    return () => {
      if (searchTimeoutRef.current !== null) window.clearTimeout(searchTimeoutRef.current);
    };
  }, [searchQuery]);

  async function openThread(threadId: string) {
    setMessage("");
    try {
      setSelectedThread(await getForumThread(api, threadId));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not open the discussion.");
    }
  }

  async function handleCreateThread(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isGuest) {
      onRequireRegistration?.("start a forum discussion");
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    setIsSubmitting(true);
    setMessage("");
    try {
      const created = await createForumThread(api, {
        world_id: worldId,
        title: String(data.get("title")),
        content: String(data.get("content")),
        visibility: canViewPrivateThreads
          ? String(data.get("visibility")) as "public" | "private"
          : "public",
      });
      const nextVisibility = canViewPrivateThreads ? "all" : "public";
      setSelectedThread(created);
      setShowCreateForm(false);
      setSearchQuery("");
      setVisibilityFilter(nextVisibility);
      form.reset();
      await loadThreads("", nextVisibility);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create the discussion.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function selectVisibilityFilter(visibility: VisibilityFilter) {
    if (searchTimeoutRef.current !== null) window.clearTimeout(searchTimeoutRef.current);
    setVisibilityFilter(visibility);
    setShowFilterMenu(false);
    void loadThreads(searchQuery, visibility);
  }

  async function handleReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isGuest) {
      onRequireRegistration?.("reply to forum posts");
      return;
    }
    if (!selectedThread) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setIsSubmitting(true);
    setMessage("");
    try {
      const post = await createForumReply(api, selectedThread.id, String(data.get("content")));
      setSelectedThread(current => current ? {
        ...current,
        posts: [...current.posts, post],
        reply_count: current.reply_count + 1,
        updated_at: post.created_at,
      } : current);
      setThreads(current => current.map(thread => thread.id === selectedThread.id
        ? { ...thread, reply_count: thread.reply_count + 1, updated_at: post.created_at }
        : thread));
      form.reset();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not post the reply.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className={`forum-page ${selectedThread ? "forum-page--thread" : "forum-page--list"}`}>
      {!selectedThread ? <div className="forum-list">
        <div className="forum-toolbar">
          <label><Search size={16}/><input type="search" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Search discussions..." aria-label="Search discussions"/></label>
          <div className="forum-toolbar-actions">
            <div className="forum-filter">
              <button type="button" className="forum-filter-button" aria-label="Filter discussions" aria-expanded={showFilterMenu} onClick={() => setShowFilterMenu(current => !current)}><Filter size={15}/></button>
              {showFilterMenu && <div className="forum-filter-menu" role="menu">
                {canViewPrivateThreads && <button type="button" role="menuitem" className={visibilityFilter === "all" ? "active" : ""} onClick={() => selectVisibilityFilter("all")}>All discussions</button>}
                <button type="button" role="menuitem" className={visibilityFilter === "public" ? "active" : ""} onClick={() => selectVisibilityFilter("public")}>Public</button>
                {canViewPrivateThreads && <button type="button" role="menuitem" className={visibilityFilter === "private" ? "active" : ""} onClick={() => selectVisibilityFilter("private")}>Private</button>}
              </div>}
            </div>
            {canCreateThreads && <button className="world-primary-button" type="button" onClick={() => isGuest ? onRequireRegistration?.("start a forum discussion") : setShowCreateForm(true)}><Plus size={14}/>Add Discussion</button>}
          </div>
        </div>
        {message && <p className="forum-message" role="alert">{message}</p>}
        {showCreateForm && (
          <form className="forum-create-form" onSubmit={handleCreateThread}>
            <div><strong>New discussion</strong><button type="button" aria-label="Close new discussion form" onClick={() => setShowCreateForm(false)}><X size={15}/></button></div>
            <label>Title<input name="title" maxLength={255} required autoFocus/></label>
            {canViewPrivateThreads && <label>Visibility<select name="visibility" defaultValue="public"><option value="public">Public</option><option value="private">Private</option></select></label>}
            <label>Opening post<textarea name="content" maxLength={10000} required/></label>
            <button className="world-primary-button" type="submit" disabled={isSubmitting}>{isSubmitting ? "Creating..." : "Create discussion"}</button>
          </form>
        )}
        <div className="forum-list-summary">
          <span>Showing {threads.length} {threads.length === 1 ? "discussion" : "discussions"}</span>
        </div>
        <div className="forum-thread-list">
          {isLoading ? <div className="world-empty-compact">Loading discussions...</div> : threads.length ? threads.map(thread => (
            <button key={thread.id} type="button" onClick={() => void openThread(thread.id)}>
              <span className="forum-thread-card-heading"><strong>{thread.title}</strong><span className={`forum-visibility ${thread.visibility}`}>{thread.visibility}</span></span>
              <span className="forum-thread-card-meta"><span className="forum-avatar" aria-hidden="true">{thread.author_name.slice(0, 1).toUpperCase()}</span><small>by {thread.author_name}</small><span aria-hidden="true">·</span><small>{thread.reply_count} {thread.reply_count === 1 ? "reply" : "replies"}</small></span>
              <time className="forum-thread-time" dateTime={thread.updated_at}>{formatForumDate(thread.updated_at)}</time>
            </button>
          )) : <div className="world-empty-state small"><MessageCircle size={30}/><h3>No discussions found</h3><p>{searchQuery ? "Try a different search." : "Discussions for this world will appear here."}</p></div>}
        </div>
      </div> : (
        <div className="forum-thread">
            <button type="button" className="forum-back-button" onClick={() => setSelectedThread(null)}><ArrowLeft size={15}/>Back to discussions</button>
            <header className="forum-thread-header"><span className={`forum-visibility ${selectedThread.visibility}`}>{selectedThread.visibility}</span><h2>{selectedThread.title}</h2><p>Started by {selectedThread.author_name} · {formatForumDate(selectedThread.created_at)}</p></header>
            <div className="forum-posts">
              {selectedThread.posts.map((post, index) => <article className="forum-post" key={post.id}>
                <header><div className="forum-avatar" aria-hidden="true">{post.author_name.slice(0, 1).toUpperCase()}</div><div><strong>{post.author_name}</strong><time dateTime={post.created_at}>{formatForumDate(post.created_at)}</time></div><span>{index === 0 ? "Opening post" : `Reply ${index}`}</span></header>
                <p>{post.content}</p>
              </article>)}
            </div>
            <form className="forum-reply-form" onSubmit={handleReply}>
              <label htmlFor="forum-reply">Add a reply</label>
              <textarea id="forum-reply" name="content" maxLength={10000} placeholder="Share your thoughts..." required/>
              <button className="world-primary-button" type="submit" disabled={isSubmitting}>{isSubmitting ? "Posting..." : "Post reply"}</button>
            </form>
        </div>
      )}
    </section>
  );
}
