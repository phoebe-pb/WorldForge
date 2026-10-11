import { UserAvatar } from "./UserAvatar";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Filter, MessageCircle, Plus, Search, X } from "lucide-react";

import { createForumReply, createForumThread, getForumThread, listForumThreads } from "../api/forums";
import { ApiClient, ForumPost, ForumThread, ForumThreadSummary } from "../types";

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

type ReplyItemProps = {
  post: ForumPost;
  childrenByParent: Map<string, ForumPost[]>;
  parentName?: string;
  depth?: number;
  isSubmitting: boolean;
  onReply: (content: string, parentPostId: string) => Promise<boolean>;
  onStartReply: () => boolean;
};

function ForumReplyItem({ post, childrenByParent, parentName, depth = 0, isSubmitting, onReply, onStartReply }: ReplyItemProps) {
  const [isReplying, setIsReplying] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const children = childrenByParent.get(post.id) ?? [];

  async function submitReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await onReply(String(new FormData(form).get("content")), post.id)) {
      form.reset();
      setIsReplying(false);
      setIsExpanded(true);
    }
  }

  return <div className={`forum-reply-branch ${children.length ? "forum-reply-branch--parent" : ""}`} data-post-id={post.id} data-parent-post-id={post.parent_post_id ?? undefined}>
    <article className="forum-post" aria-label={`Reply by ${post.author_name}`}>
      <header><UserAvatar className="forum-avatar" user={{ display_name: post.author_name, avatar_url: post.author_avatar_url }}/><div><strong>{post.author_name}</strong><time dateTime={post.created_at}>{formatForumDate(post.created_at)}</time></div></header>
      {parentName && <span className="forum-reply-context"><span aria-hidden="true">↳ </span>Replying to {parentName}</span>}
      <p>{post.content}</p>
      <div className="forum-reply-actions">
        <button type="button" aria-expanded={isReplying} onClick={() => { if (onStartReply()) setIsReplying(current => !current); }}>Reply</button>
        {children.length > 0 && <button type="button" aria-expanded={isExpanded} aria-controls={`forum-children-${post.id}`} onClick={() => setIsExpanded(current => !current)}>{isExpanded ? "Hide" : "Show"} {children.length} {children.length === 1 ? "reply" : "replies"}</button>}
      </div>
      {isReplying && <form className="forum-inline-reply" onSubmit={submitReply}>
        <div className="forum-inline-reply-context"><label htmlFor={`forum-reply-${post.id}`}>Replying to {post.author_name}</label><button type="button" aria-label={`Cancel reply to ${post.author_name}`} disabled={isSubmitting} onClick={() => setIsReplying(false)}><X size={14}/></button></div>
        <textarea id={`forum-reply-${post.id}`} aria-label={`Reply to ${post.author_name}`} name="content" placeholder="Write a reply..." maxLength={10000} required autoFocus/>
        <div><button type="button" disabled={isSubmitting} onClick={() => setIsReplying(false)}>Cancel</button><button className="world-primary-button" type="submit" disabled={isSubmitting}>{isSubmitting ? "Posting..." : "Send reply"}</button></div>
      </form>}
    </article>
    {children.length > 0 && <div id={`forum-children-${post.id}`} hidden={!isExpanded} className={`forum-reply-children ${depth >= 2 ? "forum-reply-children--flat" : ""}`}>
      {children.map(child => <ForumReplyItem key={child.id} post={child} parentName={post.author_name} childrenByParent={childrenByParent} depth={depth + 1} isSubmitting={isSubmitting} onReply={onReply} onStartReply={onStartReply}/>)}
    </div>}
  </div>;
}

export function ForumPanel({ api, worldId, canCreateThreads, canViewPrivateThreads, isGuest = false, onRequireRegistration }: Props) {
  const [threads, setThreads] = useState<ForumThreadSummary[]>([]);
  const [selectedThread, setSelectedThread] = useState<ForumThread | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const listRequestRef = useRef(0);
  const detailRequestRef = useRef(0);
  const [isLoadingThread, setIsLoadingThread] = useState(false);
  const skipNextSearchLoadRef = useRef(true);
  const searchTimeoutRef = useRef<number | null>(null);

  async function loadThreads(query = searchQuery, visibility = visibilityFilter) {
    const requestId = ++listRequestRef.current;
    setIsLoading(true);
    ++detailRequestRef.current;
    setIsLoadingThread(false);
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
    const initialVisibility: VisibilityFilter = "all";
    if (searchTimeoutRef.current !== null) window.clearTimeout(searchTimeoutRef.current);
    ++detailRequestRef.current;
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
    const requestId = ++detailRequestRef.current;
    setMessage("");
    setSelectedThread(null);
    setIsLoadingThread(true);
    try {
      const thread = await getForumThread(api, threadId);
      if (requestId === detailRequestRef.current) setSelectedThread(thread);
    } catch (error) {
      if (requestId === detailRequestRef.current) setMessage(error instanceof Error ? error.message : "Could not open the discussion.");
    } finally {
      if (requestId === detailRequestRef.current) setIsLoadingThread(false);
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
      const nextVisibility: VisibilityFilter = "all";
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

  function canStartReply() {
    if (isGuest) {
      onRequireRegistration?.("reply to forum posts");
      return false;
    }
    return true;
  }

  async function submitReply(content: string, parentPostId?: string) {
    if (!canStartReply() || !selectedThread || isSubmitting) return false;
    const threadId = selectedThread.id;
    setIsSubmitting(true);
    setMessage("");
    try {
      const post = await createForumReply(api, threadId, content, parentPostId);
      setSelectedThread(current => current?.id === threadId ? {
        ...current,
        posts: [...current.posts, post],
        reply_count: current.reply_count + 1,
        updated_at: post.created_at,
      } : current);
      setThreads(current => current.map(thread => thread.id === threadId
        ? { ...thread, reply_count: thread.reply_count + 1, updated_at: post.created_at }
        : thread));
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not post the reply.");
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await submitReply(String(new FormData(form).get("content")))) form.reset();
  }

  const replies = selectedThread?.posts.slice(1).reverse() ?? [];
  const replyIds = new Set(replies.map(post => post.id));
  const childrenByParent = new Map<string, ForumPost[]>();
  const topLevelReplies: ForumPost[] = [];
  for (const post of replies) {
    if (post.parent_post_id && replyIds.has(post.parent_post_id)) {
      const children = childrenByParent.get(post.parent_post_id) ?? [];
      children.push(post);
      childrenByParent.set(post.parent_post_id, children);
    } else {
      topLevelReplies.push(post);
    }
  }

  return (
    <section className="forum-page" aria-label="World forum">
      <div className="forum-list">
        <div className="forum-toolbar">
          <label><Search size={16}/><input type="search" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Search discussions..." aria-label="Search discussions"/></label>
          <div className="forum-toolbar-actions">
            <div className="forum-filter">
              <button type="button" className="forum-filter-button" aria-label="Filter discussions" aria-expanded={showFilterMenu} onClick={() => setShowFilterMenu(current => !current)}><Filter size={15}/>{visibilityFilter === "all" ? "All" : visibilityFilter === "public" ? "Public" : "Private"}</button>
              {showFilterMenu && <div className="forum-filter-menu" role="menu">
                <button type="button" role="menuitem" className={visibilityFilter === "all" ? "active" : ""} onClick={() => selectVisibilityFilter("all")}>All discussions</button>
                <button type="button" role="menuitem" className={visibilityFilter === "public" ? "active" : ""} onClick={() => selectVisibilityFilter("public")}>Public</button>
                <button type="button" role="menuitem" disabled={!canViewPrivateThreads} title={!canViewPrivateThreads ? "Private discussions are restricted to world editors and owners." : undefined} className={visibilityFilter === "private" ? "active" : ""} onClick={() => selectVisibilityFilter("private")}>Private</button>
              </div>}
            </div>
            {canCreateThreads && <button className="world-primary-button" type="button" onClick={() => isGuest ? onRequireRegistration?.("start a forum discussion") : setShowCreateForm(true)}><Plus size={14}/>New Post</button>}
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
            <button key={thread.id} type="button" className={selectedThread?.id === thread.id ? "active" : ""} aria-pressed={selectedThread?.id === thread.id} onClick={() => void openThread(thread.id)}>
              <span className="forum-thread-card-heading"><strong>{thread.title}</strong><span className={`forum-visibility ${thread.visibility}`}>{thread.visibility}</span></span>
              <span className="forum-thread-card-meta"><UserAvatar className="forum-avatar" user={{ display_name: thread.author_name, avatar_url: thread.author_avatar_url }}/><small>by {thread.author_name}</small><span aria-hidden="true">·</span><small>{thread.reply_count} {thread.reply_count === 1 ? "reply" : "replies"}</small></span>
              {thread.category && <span className="forum-category">{thread.category}</span>}
              <time className="forum-thread-time" dateTime={thread.created_at}>{formatForumDate(thread.created_at)}</time>
            </button>
          )) : <div className="world-empty-state small"><MessageCircle size={30}/><h3>No discussions found</h3><p>{searchQuery ? "Try a different search." : "Discussions for this world will appear here."}</p></div>}
        </div>
      </div>
      <div className="forum-thread" aria-label="Selected discussion" aria-busy={isLoadingThread}>
        {isLoadingThread ? <div className="world-empty-compact" role="status">Loading discussion...</div> : selectedThread ? <>
          <div className="forum-discussion-scroll" key={selectedThread.id}>
            <header className="forum-thread-header">
              <h2>{selectedThread.title}</h2>
              <div className="forum-opening-author"><UserAvatar className="forum-avatar" user={{ display_name: selectedThread.author_name, avatar_url: selectedThread.author_avatar_url }}/><strong>{selectedThread.author_name}</strong></div>
              <div className="forum-opening-meta"><time dateTime={selectedThread.created_at}>{formatForumDate(selectedThread.created_at)}</time><span className={`forum-visibility ${selectedThread.visibility}`}>{selectedThread.visibility}</span>{selectedThread.category && <span className="forum-category">{selectedThread.category}</span>}<span>{selectedThread.reply_count} {selectedThread.reply_count === 1 ? "reply" : "replies"}</span></div>
              <div className="forum-opening-content">{selectedThread.posts[0]?.content}</div>
            </header>
            <h3 className="forum-replies-heading">Replies</h3>
            <div className="forum-posts">
              {topLevelReplies.map(post => <ForumReplyItem key={post.id} post={post} childrenByParent={childrenByParent} isSubmitting={isSubmitting} onReply={submitReply} onStartReply={canStartReply}/>)}
              {selectedThread.posts.length <= 1 && <p className="forum-no-replies">No replies yet. Start the conversation.</p>}
            </div>
          </div>
          <form key={selectedThread.id} className="forum-reply-form" onSubmit={handleReply}>
            <label htmlFor="forum-reply">Add a reply</label>
            <textarea id="forum-reply" name="content" maxLength={10000} placeholder="Write a reply..." required/>
            <button className="world-primary-button" type="submit" disabled={isSubmitting}>{isSubmitting ? "Posting..." : "Send"}</button>
          </form>
        </> : <div className="world-empty-state small"><MessageCircle size={30}/><h3>Select a discussion to view it.</h3><p>Choose a post from the list to join the conversation.</p></div>}
      </div>
    </section>
  );
}
