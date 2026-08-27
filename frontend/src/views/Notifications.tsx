import { Bell, Check, X } from "lucide-react";

import { EditorAccessRequestStatus, InvitationStatus, Notification } from "../types";

type NotificationsProps = {
  isSubmitting: boolean;
  notifications: Notification[];
  onMarkRead: (notification: Notification) => void;
  onRespondInvitation: (notification: Notification, decision: InvitationStatus) => void;
  onReviewEditorRequest: (notification: Notification, decision: EditorAccessRequestStatus) => void;
};

export function Notifications({
  isSubmitting,
  notifications,
  onMarkRead,
  onRespondInvitation,
  onReviewEditorRequest,
}: NotificationsProps) {
  return (
    <>
      <header className="workspace-header compact-header">
        <div>
          <h1>Notifications</h1>
          <p>Review world invitations, editor requests, and collaboration updates.</p>
        </div>
      </header>
      <section className="notification-list">
        {notifications.map((notification) => (
          <article key={notification.id} className={notification.is_read ? "notification-card" : "notification-card unread"}>
            <div>
              <span className="notification-type">{notification.type.replace(/_/g, " ")}</span>
              <h2>{notification.title}</h2>
              <p>{notification.body}</p>
            </div>
            <div className="notification-actions">
              {notification.type === "world_invitation" && notification.invitation_id && !notification.is_read && (
                <>
                  <button type="button" onClick={() => onRespondInvitation(notification, "accepted")} disabled={isSubmitting}>
                    <Check size={16} /> Accept
                  </button>
                  <button type="button" className="secondary-action" onClick={() => onRespondInvitation(notification, "rejected")} disabled={isSubmitting}>
                    <X size={16} /> Reject
                  </button>
                </>
              )}
              {notification.type === "editor_access_request" && notification.editor_request_id && !notification.is_read && (
                <>
                  <button type="button" onClick={() => onReviewEditorRequest(notification, "approved")} disabled={isSubmitting}>
                    <Check size={16} /> Approve
                  </button>
                  <button type="button" className="secondary-action" onClick={() => onReviewEditorRequest(notification, "rejected")} disabled={isSubmitting}>
                    <X size={16} /> Reject
                  </button>
                </>
              )}
              {!notification.is_read && (
                <button type="button" className="secondary-action" onClick={() => onMarkRead(notification)} disabled={isSubmitting}>
                  Mark read
                </button>
              )}
            </div>
          </article>
        ))}
        {!notifications.length && (
          <div className="empty">
            <Bell aria-hidden="true" />
            No notifications yet.
          </div>
        )}
      </section>
    </>
  );
}
