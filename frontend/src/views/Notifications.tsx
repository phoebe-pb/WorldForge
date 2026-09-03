import { useMemo, useState } from "react";
import { Bell, Check, ChevronDown, ChevronRight, Mail, Search, X } from "lucide-react";
import { EditorAccessRequestStatus, InvitationStatus, Notification, View, WorldRole } from "../types";

type Props = {
  isSubmitting: boolean;
  notifications: Notification[];
  onMarkRead: (notification: Notification) => void;
  onRespondInvitation: (notification: Notification, decision: InvitationStatus) => void;
  onReviewEditorRequest: (notification: Notification, decision: EditorAccessRequestStatus) => void;
  onSetActiveView: (view: View) => void;
};

type Channel = "invitations" | "requests";
type RequestTab = "pending" | "approved" | "rejected" | "all";
type SortOrder = "newest" | "oldest";

const ROLE_LABELS: Record<WorldRole, string> = {
  owner: "an owner",
  co_owner: "a co-owner",
  editor: "an editor",
  viewer: "a viewer",
};

const relativeTime = (value: string) => {
  const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
};

const formatDate = (value: string, style: "medium" | "long" = "medium") =>
  new Intl.DateTimeFormat(undefined, { dateStyle: style }).format(new Date(value));

const byDate = (order: SortOrder) => (a: Notification, b: Notification) =>
  (new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) * (order === "newest" ? 1 : -1);

export function Notifications({
  isSubmitting,
  notifications,
  onMarkRead,
  onRespondInvitation,
  onReviewEditorRequest,
  onSetActiveView,
}: Props) {
  const [channel, setChannel] = useState<Channel>("requests");
  const [tab, setTab] = useState<RequestTab>("pending");
  const [sort, setSort] = useState<SortOrder>("newest");
  const [selected, setSelected] = useState<Notification | null>(null);

  const requests = useMemo(
    () => notifications.filter((item) => item.type === "editor_access_request" && item.editor_request_id),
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

  const visibleRequests = useMemo(() => {
    const list = tab === "all" ? requests : requests.filter((item) => item.request_status === tab);
    return [...list].sort(byDate(sort));
  }, [requests, sort, tab]);

  const visibleInvitations = useMemo(() => [...invitations].sort(byDate(sort)), [invitations, sort]);
  const visibleUpdates = useMemo(() => [...invitationUpdates].sort(byDate(sort)), [invitationUpdates, sort]);

  const unreadCount = notifications.filter((item) => !item.is_read).length;
  const pendingRequestCount = requests.filter((item) => item.request_status === "pending").length;
  const pendingInvitationCount = invitations.filter(
    (item) => (item.invitation_status ?? "pending") === "pending",
  ).length;

  const reviewRequest = (item: Notification, decision: EditorAccessRequestStatus) => {
    onReviewEditorRequest(item, decision);
    setSelected(null);
  };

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
      <header className="dashboard-topbar">
        <div className="dashboard-search">
          <Search size={18} />
          <input type="search" placeholder="Search worlds, users..." aria-label="Search worlds and users" />
        </div>
        <div className="dashboard-user">
          <button
            className="dashboard-bell"
            type="button"
            aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
            onClick={() => onSetActiveView("notifications")}
          >
            <Bell size={19} />
            {unreadCount > 0 && <span />}
          </button>
          <div className="dashboard-account">
            <button
              className="dashboard-avatar"
              type="button"
              aria-label="Open user profile"
              onClick={() => onSetActiveView("profile")}
            >
              C
            </button>
            <strong>Creator</strong>
            <ChevronRight size={15} className="dashboard-user-arrow" aria-hidden="true" />
          </div>
        </div>
      </header>

      <div className="notifications-content">
        <main className="notifications-main">
          <div className="notifications-heading">
            <h1>Notifications</h1>
            <p>
              {channel === "invitations"
                ? "Respond to invitations to collaborate on worlds other people own."
                : "Manage requests from users who want to join and edit your worlds."}
            </p>
          </div>

          <nav className="notification-channels" aria-label="Notification categories">
            {(
              [
                ["invitations", "Invitations", pendingInvitationCount],
                ["requests", "Editor Requests", pendingRequestCount],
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
                        </div>
                      ) : (
                        <span className={`request-status ${status === "accepted" ? "approved" : "rejected"}`}>
                          {status === "accepted" ? "Accepted" : "Declined"}
                        </span>
                      )}
                    </article>
                  );
                })}
                {!visibleInvitations.length && (
                  <div className="requests-empty">
                    <Mail size={28} />
                    <h2>No invitations</h2>
                    <p>Invitations to collaborate on private group worlds will appear here.</p>
                  </div>
                )}
              </section>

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
                    {id === "pending" && <span>{pendingRequestCount}</span>}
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
                    <div className="requester-avatar">
                      {item.requester_name?.charAt(0).toUpperCase() || "?"}
                    </div>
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
                      </div>
                    ) : (
                      <span className={`request-status ${item.request_status}`}>
                        {item.request_status === "approved" ? "Approved" : "Declined"}
                      </span>
                    )}
                  </article>
                ))}
                {!visibleRequests.length && (
                  <div className="requests-empty">
                    <Bell size={28} />
                    <h2>No {tab === "all" ? "editor requests" : `${tab} requests`}</h2>
                    <p>Database requests matching this filter will appear here.</p>
                  </div>
                )}
              </section>
            </>
          )}
        </main>

        {channel === "requests" && selected && (
          <aside className="request-details">
            <header>
              <h2>Request Details</h2>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close request details">
                <X size={19} />
              </button>
            </header>
            <div className="request-details-person">
              <div className="requester-avatar">{selected.requester_name?.charAt(0).toUpperCase() || "?"}</div>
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
      </div>
    </div>
  );
}
