import { Bell, ChevronRight } from "lucide-react";
import { View } from "../types";

type Props = {
  unreadNotificationCount: number;
  onSetActiveView: (view: View) => void;
};

/** The bell + account strip shared by every top-level page. */
export function AppTopBar({ unreadNotificationCount, onSetActiveView }: Props) {
  return (
    <header className="dashboard-topbar">
      <div className="dashboard-user">
        <button
          className="dashboard-bell"
          type="button"
          aria-label={
            unreadNotificationCount ? `Notifications, ${unreadNotificationCount} unread` : "Notifications"
          }
          onClick={() => onSetActiveView("notifications")}
        >
          <Bell size={19} />
          {unreadNotificationCount > 0 && <span />}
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
  );
}
