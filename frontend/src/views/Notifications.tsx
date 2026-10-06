import { UserAvatar } from "../components/UserAvatar";
import { useEffect, useMemo, useState } from "react";
import { Bell, Check, ChevronDown, ChevronRight, Mail, X } from "lucide-react";
import { EditorAccessRequestStatus, InvitationStatus, Notification, View, WorldRole } from "../types";
import { AppTopBar } from "../components/AppTopBar";
import { relativeTime } from "../utils/format";

type Props = {
  initialNotification?: Notification | null;
  isSubmitting: boolean;
  notifications: Notification[];
  onMarkRead: (notification: Notification) => void;
  onOpenPullRequests: (notification: Notification) => void;
  onRespondInvitation: (notification: Notification, decision: InvitationStatus) => void;
  onReviewEditorRequest: (notification: Notification, decision: EditorAccessRequestStatus) => void;
  onSetActiveView: (view: View) => void;
};

type Channel = "invitations" | "access" | "pullRequests";
type RequestTab = "pending" | "approved" | "rejected" | "all";
type SortOrder = "newest" | "oldest";
type TabCountMap = Record<RequestTab, number>;

const ROLE_LABELS: Record<WorldRole, string> = {
  owner: "an owner",
  co_owner: "a co-owner",
  editor: "an editor",
  viewer: "a viewer",
};

const formatDate = (value: string, style: "medium" | "long" = "medium") =>
  new Intl.DateTimeFormat(undefined, { dateStyle: style }).format(new Date(value));

const byDate = (order: SortOrder) => (a: Notification, b: Notification) =>
  (new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) * (order === "newest" ? 1 : -1);

export function Notifications({
  initialNotification,
  isSubmitting,
  notifications,
  onMarkRead,
  onOpenPullRequests,
  onRespondInvitation,
  onReviewEditorRequest,
  onSetActiveView,
}: Props) {
  const [channel, setChannel] = useState<Channel>("pullRequests");
  const [tab, setTab] = useState<RequestTab>("pending");
  const [sort, setSort] = useState<SortOrder>("newest");
  const [selected, setSelected] = useState<Notification | null>(null);

  useEffect(() => {
    if (!initialNotification) return;
    setChannel(initialNotification.invitation_id ? "invitations" : initialNotification.editor_request_id ? "access" : "pullRequests");
    setTab("all");
    setSelected(initialNotification);
  }, [initialNotification]);

  useEffect(() => {
    if (!selected) return;
    setSelected(notifications.find((item) => item.id === selected.id) ?? null);
  }, [notifications, selected?.id]);

  const accessRequests = useMemo(
    () => notifications.filter((item) => item.editor_request_id),
    [notifications],
  );
  const pullRequests = useMemo(
    () => notifications.filter((item) => item.entity_proposal_id || item.relationship_proposal_id),
    [notifications],
  );
  const invitations = useMemo(
    () => notifications.filter((item) => item.type === "world_invitation" && item.invitation_id),
    [notifications],
  );
  const invitationUpdates = useMemo(
    () => notifications.filter((item) => item.type === "world_invitation_response"),
    [notifications],
  );
  const accessUpdates = useMemo(
    () => notifications.filter((item) => item.type === "world_access_changed"),
    [notifications],
  );

  const visibleRequests = useMemo(() => {
    const list = tab === "all" ? accessRequests : accessRequests.filter((item) => item.request_status === tab);
    return [...list].sort(byDate(sort));
  }, [accessRequests, sort, tab]);

  const visiblePullRequests = useMemo(() => {
    const list = tab === "all"
      ? pullRequests
      : pullRequests.filter((item) => {
        const status = item.proposal_status ?? "pending";
        if (tab === "pending") return status === "pending" || status === "conflict" || status === "resolved";
        return status === tab;
      });
    return [...list].sort(byDate(sort));
  }, [pullRequests, sort, tab]);

  const visibleInvitations = useMemo(() => [...invitations].sort(byDate(sort)), [invitations, sort]);
  const visibleUpdates = useMemo(() => [...invitationUpdates].sort(byDate(sort)), [invitationUpdates, sort]);
  const visibleAccessUpdates = useMemo(() => [...accessUpdates].sort(byDate(sort)), [accessUpdates, sort]);

  const unreadCount = notifications.filter((item) => !item.is_read).length;
  const invitationUnreadCount = notifications.filter(
    (item) => !item.is_read && (
      item.type === "world_invitation" ||
      item.type === "world_invitation_response" ||
      item.type === "world_access_changed"
    ),
  ).length;
  const accessUnreadCount = accessRequests.filter((item) => !item.is_read).length;
  const pullRequestUnreadCount = pullRequests.filter((item) => !item.is_read).length;
  const accessTabCounts = accessRequests.reduce<TabCountMap>((counts, item) => {
    if (item.is_read) return counts;
    const status = item.request_status ?? "pending";
    counts.all += 1;
    if (status === "pending" || status === "approved" || status === "rejected") counts[status] += 1;
    return counts;
  }, { pending: 0, approved: 0, rejected: 0, all: 0 });
  const pullRequestTabCounts = pullRequests.reduce<TabCountMap>((counts, item) => {
    if (item.is_read) return counts;
    const status = item.proposal_status ?? "pending";
    counts.all += 1;
    if (status === "approved" || status === "rejected") counts[status] += 1;
    else counts.pending += 1;
    return counts;
  }, { pending: 0, approved: 0, rejected: 0, all: 0 });

  const reviewRequest = (item: Notification, decision: EditorAccessRequestStatus) => {
    onReviewEditorRequest(item, decision);
    setSelected(null);
  };

  const markReadButton = (item: Notification) => !item.is_read && (
    <button
      type="button"
      disabled={isSubmitting}
      onClick={(event) => {
        event.stopPropagation();
        onMarkRead(item);
      }}
    >
      Mark Read
    </button>
  );

  const joined = (item: Notification) =>
    item.requester_joined_at
      ? `Member since ${new Intl.DateTimeFormat(undefined, { month: "short", year: "numeric" }).format(new Date(item.requester_joined_at))}`
      : "";

  const sortControl = (
    <label className="request-sort">
      Sort:
      <select value={sort} onChange={(event) => setSort(event.target.value as SortOrder)}>
        <option value="newest">Newest</option>
        <option value="oldest">Oldest</option>
      </select>
      <ChevronDown size={14} />
    </label>
  );

  return (
    <div className="notifications-page">
      <AppTopBar unreadNotificationCount={unreadCount} onSetActiveView={onSetActiveView} />

      <div className="notifications-content">
        <main className="notifications-main">
          <div className="notifications-heading">
            <h1>Notifications</h1>
            <p>
              {channel === "invitations"
                ? "Respond to invitations to collaborate on worlds other people own."
                : channel === "access"
                  ? "Manage access requests from users who want to join and edit your worlds."
                  : "Keep track of proposed entity and relationship changes that need review."}
            </p>
          </div>

          <nav className="notification-channels" aria-label="Notification categories">
            {(
              [
                ["invitations", "Invitations", invitationUnreadCount],
                ["access", "Access Requests", accessUnreadCount],
                ["pullRequests", "Pull Requests", pullRequestUnreadCount],
              ] as [Channel, string, number][]
            ).map(([id, label, count]) => (
              <button
                key={id}
                type="button"
                className={channel === id ? "active" : ""}
                aria-current={channel === id}
                onClick={() => {
                  setChannel(id);
                  setSelected(null);
                }}
              >
                {label}
                {count > 0 && <span>{count}</span>}
              </button>
            ))}
          </nav>

          {channel === "invitations" ? (
            <>
              {sortControl}
              <section className="request-list-hi-fi">
                {visibleInvitations.map((item) => {
                  const status = item.invitation_status ?? "pending";
                  return (
                    <article key={item.id} className="invitation-card">
                      <div className="requester-avatar">
                        <Mail size={19} />
                      </div>
                      <div className="requester-info">
                        <h2>{item.world_name || "A world"}</h2>
                        <p>{item.inviter_name ? `Invited by ${item.inviter_name}` : "You were invited"}</p>
                        <small>Join as {ROLE_LABELS[item.invitation_role ?? "editor"]}</small>
                      </div>
                      <div className="request-summary">
                        <p>Invitation to collaborate</p>
                        <strong>{item.world_name || "World"}</strong>
                        <span>{item.body}</span>
                      </div>
                      <div className="request-date">
                        <strong>{relativeTime(item.created_at)}</strong>
                        <span>{formatDate(item.created_at)}</span>
                      </div>
                      {status === "pending" ? (
                        <div className="request-actions">
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => onRespondInvitation(item, "accepted")}
                          >
                            <Check size={16} />
                            Accept
                          </button>
                          <button
                            type="button"
                            className="decline"
                            disabled={isSubmitting}
                            onClick={() => onRespondInvitation(item, "rejected")}
                          >
                            <X size={16} />
                            Decline
                          </button>
                          {markReadButton(item)}
                        </div>
                      ) : (
                        <div className="request-actions">
                          <span className={`request-status ${status === "accepted" ? "approved" : "rejected"}`}>
                            {status === "accepted" ? "Accepted" : "Declined"}
                          </span>
                          {markReadButton(item)}
                        </div>
                      )}
                    </article>
                  );
                })}
                {!visibleInvitations.length && !visibleAccessUpdates.length && (
                  <div className="requests-empty">
                    <Mail size={28} />
                    <h2>No invitations</h2>
                    <p>Invitations to collaborate on worlds will appear here.</p>
                  </div>
                )}
              </section>

              {!!visibleAccessUpdates.length && (
                <>
                  <h2 className="notification-subhead">Access updates</h2>
                  <section className="notification-updates">
                    {visibleAccessUpdates.map((item) => (
                      <article key={item.id} className={item.is_read ? "" : "unread"}>
                        <div>
                          <strong>{item.title}</strong>
                          <p>{item.body}</p>
                          {item.world_name && <small>{item.world_name}</small>}
                        </div>
                        <span>{relativeTime(item.created_at)} · {formatDate(item.created_at)}</span>
                        {!item.is_read && (
                          <button type="button" disabled={isSubmitting} onClick={() => onMarkRead(item)}>
                            Mark read
                          </button>
                        )}
                      </article>
                    ))}
                  </section>
                </>
              )}

              {!!visibleUpdates.length && (
                <>
                  <h2 className="notification-subhead">Replies to invitations you sent</h2>
                  <section className="notification-updates">
                    {visibleUpdates.map((item) => (
                      <article key={item.id} className={item.is_read ? "" : "unread"}>
                        <div>
                          <strong>{item.title}</strong>
                          <p>{item.body}</p>
                        </div>
                        <span>{relativeTime(item.created_at)}</span>
                        {!item.is_read && (
                          <button type="button" disabled={isSubmitting} onClick={() => onMarkRead(item)}>
                            Mark read
                          </button>
                        )}
                      </article>
                    ))}
                  </section>
                </>
              )}
            </>
          ) : channel === "access" ? (
            <>
              <nav className="request-tabs-hi-fi">
                {(
                  [
                    ["pending", "Pending"],
                    ["approved", "Approved"],
                    ["rejected", "Declined"],
                    ["all", "All Requests"],
                  ] as [RequestTab, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={tab === id ? "active" : ""}
                    onClick={() => setTab(id)}
                  >
                    {label}
                    {accessTabCounts[id] > 0 && <span>{accessTabCounts[id]}</span>}
                  </button>
                ))}
              </nav>

              {sortControl}

              <section className="request-list-hi-fi">
                {visibleRequests.map((item) => (
                  <article
                    key={item.id}
                    className={selected?.id === item.id ? "selected" : ""}
                    onClick={() => setSelected(item)}
                  >
                    <UserAvatar className="requester-avatar" user={{ display_name: item.requester_name || "Unknown user", avatar_url: item.requester_avatar_url }}/>
                    <div className="requester-info">
                      <h2>{item.requester_name || "Unknown user"}</h2>
                      <p>{item.requester_email}</p>
                      <small>{joined(item)}</small>
                    </div>
                    <div className="request-summary">
                      <p>Requested to join and edit</p>
                      <strong>{item.world_name || "World"}</strong>
                      <small>Message:</small>
                      <span>{item.request_message || "No message provided."}</span>
                    </div>
                    <div className="request-date">
                      <strong>{relativeTime(item.created_at)}</strong>
                      <span>{formatDate(item.created_at)}</span>
                    </div>
                    {item.request_status === "pending" ? (
                      <div className="request-actions">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={(event) => {
                            event.stopPropagation();
                            reviewRequest(item, "approved");
                          }}
                        >
                          <Check size={16} />
                          Accept
                        </button>
                        <button
                          type="button"
                          className="decline"
                          disabled={isSubmitting}
                          onClick={(event) => {
                            event.stopPropagation();
                            reviewRequest(item, "rejected");
                          }}
                        >
                          <X size={16} />
                          Decline
                        </button>
                        {markReadButton(item)}
                      </div>
                    ) : (
                      <div className="request-actions">
                        <span className={`request-status ${item.request_status}`}>
                          {item.request_status === "approved" ? "Approved" : "Declined"}
                        </span>
                        {markReadButton(item)}
                      </div>
                    )}
                  </article>
                ))}
                {!visibleRequests.length && (
                  <div className="requests-empty">
                    <Bell size={28} />
                    <h2>No {tab === "all" ? "access requests" : `${tab} access requests`}</h2>
                    <p>Requests to become an editor will appear here.</p>
                  </div>
                )}
              </section>
            </>
          ) : (
            <>
              <nav className="request-tabs-hi-fi">
                {(
                  [
                    ["pending", "Pending"],
                    ["approved", "Approved"],
                    ["rejected", "Declined"],
                    ["all", "All Requests"],
                  ] as [RequestTab, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={tab === id ? "active" : ""}
                    onClick={() => setTab(id)}
                  >
                    {label}
                    {pullRequestTabCounts[id] > 0 && <span>{pullRequestTabCounts[id]}</span>}
                  </button>
                ))}
              </nav>

              {sortControl}

              <section className="request-list-hi-fi">
                {visiblePullRequests.map((item) => {
                  const status = item.proposal_status ?? "pending";
                  return (
                    <article
                      key={item.id}
                      className={selected?.id === item.id ? "selected" : ""}
                      onClick={() => setSelected(item)}
                    >
                      <div className="requester-avatar">
                        {(item.proposal_target_type ?? "P").charAt(0).toUpperCase()}
                      </div>
                      <div className="requester-info">
                        <h2>{item.proposal_target_name || item.title}</h2>
                        <p>{item.proposal_target_type ?? "proposal"}</p>
                        <small>{item.proposal_action ? `${item.proposal_action} proposal` : "Change proposal"}</small>
                      </div>
                      <div className="request-summary">
                        <p>Proposed content change</p>
                        <strong>{item.world_name || "World"}</strong>
                        <span>{item.body}</span>
                      </div>
                      <div className="request-date">
                        <strong>{relativeTime(item.created_at)}</strong>
                        <span>{formatDate(item.created_at)}</span>
                      </div>
                      <div className="request-actions">
                        <span className={`request-status ${status === "conflict" || status === "resolved" ? "pending" : status}`}>
                          {status === "approved" ? "Approved" : status === "rejected" ? "Declined" : status}
                        </span>
                        {markReadButton(item)}
                      </div>
                    </article>
                  );
                })}
                {!visiblePullRequests.length && (
                  <div className="requests-empty">
                    <Bell size={28} />
                    <h2>No {tab === "all" ? "pull requests" : `${tab} pull requests`}</h2>
                    <p>Entity and relationship proposals matching this filter will appear here.</p>
                  </div>
                )}
              </section>
            </>
          )}
        </main>

        {channel === "access" && selected && (
          <aside className="request-details">
            <header>
              <h2>Request Details</h2>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close request details">
                <X size={19} />
              </button>
            </header>
            <div className="request-details-person">
              <UserAvatar className="requester-avatar" user={{ display_name: selected.requester_name || "Unknown user", avatar_url: selected.requester_avatar_url }}/>
              <div>
                <h3>{selected.requester_name}</h3>
                <p>{selected.requester_email}</p>
                <small>{joined(selected)}</small>
              </div>
            </div>
            <section>
              <p>Requested to join and edit</p>
              <strong>{selected.world_name}</strong>
              <dl>
                <div>
                  <dt>Requested</dt>
                  <dd>{formatDate(selected.created_at, "long")}</dd>
                </div>
              </dl>
            </section>
            <section>
              <h3>Message:</h3>
              <p className="request-message-box">{selected.request_message || "No message provided."}</p>
            </section>
            <section>
              <h3>About {selected.requester_name}</h3>
              <p>Created {selected.requester_world_count ?? 0} worlds</p>
              <p>Contributes to {selected.requester_collaboration_count ?? 0} worlds</p>
            </section>
            {selected.request_status === "pending" && (
              <div className="request-details-actions">
                <button type="button" disabled={isSubmitting} onClick={() => reviewRequest(selected, "approved")}>
                  <Check size={16} />
                  Accept
                </button>
                <button
                  type="button"
                  className="decline"
                  disabled={isSubmitting}
                  onClick={() => reviewRequest(selected, "rejected")}
                >
                  <X size={16} />
                  Decline
                </button>
              </div>
            )}
          </aside>
        )}
        {channel === "pullRequests" && selected && (
          <aside className="request-details">
            <header>
              <h2>Pull Request</h2>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close pull request details">
                <X size={19} />
              </button>
            </header>
            <div className="request-details-person">
              <div className="requester-avatar">{(selected.proposal_target_type ?? "P").charAt(0).toUpperCase()}</div>
              <div>
                <h3>{selected.proposal_target_name || selected.title}</h3>
                <p>{selected.proposal_target_type ?? "Change proposal"}</p>
                <small>{selected.proposal_action ? `${selected.proposal_action} request` : "Proposal request"}</small>
              </div>
            </div>
            <section>
              <p>Proposed content change</p>
              <strong>{selected.world_name || "World"}</strong>
              <dl>
                <div>
                  <dt>Status</dt>
                  <dd>{selected.proposal_status ?? "pending"}</dd>
                </div>
                <div>
                  <dt>Requested</dt>
                  <dd>{formatDate(selected.created_at, "long")}</dd>
                </div>
              </dl>
            </section>
            <section>
              <h3>Summary:</h3>
              <p className="request-message-box">{selected.body || "Open the world pull request tab to review the field changes."}</p>
            </section>
            <div className="request-details-actions">
              <button type="button" disabled={isSubmitting} onClick={() => onOpenPullRequests(selected)}>
                <ChevronRight size={16} />
                Open Pull Request
              </button>
              {!selected.is_read && (
                <button type="button" className="decline" disabled={isSubmitting} onClick={() => onMarkRead(selected)}>
                  Mark read
                </button>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
