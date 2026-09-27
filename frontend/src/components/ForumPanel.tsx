import { FormEvent, useEffect, useRef, useState } from "react";
import { MessageCircle, Plus, Search, X } from "lucide-react";

import { createForumReply, createForumThread, getForumThread, listForumThreads } from "../api/forums";
import { ApiClient, ForumThread, ForumThreadSummary } from "../types";

type Props = {
  api: ApiClient;
  worldId: string;
  canCreateThreads: boolean;
};

function formatForumDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function ForumPanel({ api, worldId, canCreateThreads }: Props) {
  const [threads, setThreads] = useState<ForumThreadSummary[]>([]);
  const [selectedThread, setSelectedThread] = useState<ForumThread | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const listRequestRef = useRef(0);
  const skipNextSearchLoadRef = useRef(true);

  async function loadThreads(query = searchQuery) {
    const requestId = ++listRequestRef.current;
    setIsLoading(true);
    try {
      const result = await listForumThreads(api, worldId, query);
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
    setSelectedThread(null);
    if (searchQuery) skipNextSearchLoadRef.current = true;
    setSearchQuery("");
    setShowCreateForm(false);
    void loadThreads("");
  }, [worldId]);

  useEffect(() => {
    if (skipNextSearchLoadRef.current) {
      skipNextSearchLoadRef.current = false;
      return;
    }
    const timeout = window.setTimeout(() => void loadThreads(searchQuery), 250);
    return () => window.clearTimeout(timeout);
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
    const form = event.currentTarget;
    const data = new FormData(form);
    setIsSubmitting(true);
    setMessage("");
    try {
      const created = await createForumThread(api, {
        world_id: worldId,
        title: String(data.get("title")),
        category: String(data.get("category")),
        content: String(data.get("content")),
      });
      setSelectedThread(created);
      setShowCreateForm(false);
      setSearchQuery("");
      form.reset();
      await loadThreads("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create the discussion.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    <section className="forum-page">
      <aside className="forum-list">
        <div className="forum-toolbar">
          <label><Search size={16}/><input type="search" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Search discussions..." aria-label="Search discussions"/></label>
          {canCreateThreads && <button className="world-primary-button" type="button" onClick={() => setShowCreateForm(true)}><Plus size={14}/>New</button>}
        </div>
        {message && <p className="forum-message" role="alert">{message}</p>}
        {showCreateForm && (
          <form className="forum-create-form" onSubmit={handleCreateThread}>
            <div><strong>New discussion</strong><button type="button" aria-label="Close new discussion form" onClick={() => setShowCreateForm(false)}><X size={15}/></button></div>
            <label>Title<input name="title" maxLength={255} required autoFocus/></label>
            <label>Category or tag<input name="category" maxLength={100} placeholder="e.g. Lore" required/></label>
            <label>Opening post<textarea name="content" maxLength={10000} required/></label>
            <button className="world-primary-button" type="submit" disabled={isSubmitting}>{isSubmitting ? "Creating..." : "Create discussion"}</button>
          </form>
        )}
        <div className="forum-thread-list">
          {isLoading ? <div className="world-empty-compact">Loading discussions...</div> : threads.length ? threads.map(thread => (
            <button key={thread.id} type="button" className={selectedThread?.id === thread.id ? "active" : ""} onClick={() => void openThread(thread.id)}>
              <span className="forum-category">{thread.category}</span>
              <strong>{thread.title}</strong>
              <small>By {thread.author_name} · {formatForumDate(thread.created_at)}</small>
              <small>{thread.reply_count} {thread.reply_count === 1 ? "reply" : "replies"}</small>
            </button>
          )) : <div className="world-empty-state small"><MessageCircle size={30}/><h3>No discussions found</h3><p>{searchQuery ? "Try a different search." : "Discussions for this world will appear here."}</p></div>}
        </div>
      </aside>
      <div className="forum-thread">
        {selectedThread ? (
          <>
            <header className="forum-thread-header"><span className="forum-category">{selectedThread.category}</span><h2>{selectedThread.title}</h2><p>Started by {selectedThread.author_name} · {formatForumDate(selectedThread.created_at)}</p></header>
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
          </>
        ) : <div className="world-empty-state"><MessageCircle size={38}/><h3>Select a discussion</h3><p>Choose a discussion on the left to read it and join the conversation.</p></div>}
      </div>
    </section>
  );
}
