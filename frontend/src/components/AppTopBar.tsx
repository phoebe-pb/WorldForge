import { createContext, useContext } from "react";
import { Bell, ChevronRight } from "lucide-react";
import { CurrentUser, View } from "../types";

export const CurrentUserContext = createContext<CurrentUser | null>(null);

type Props = {
  unreadNotificationCount: number;
  onSetActiveView: (view: View) => void;
};

/** The bell + account strip shared by every top-level page. */
export function AppTopBar({ unreadNotificationCount, onSetActiveView }: Props) {
  const currentUser = useContext(CurrentUserContext);
  const displayName = currentUser?.display_name.trim() || "User";
  const initial = displayName.charAt(0).toUpperCase();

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
            {initial}
          </button>
          <strong>{displayName}</strong>
          <ChevronRight size={15} className="dashboard-user-arrow" aria-hidden="true" />
        </div>
      </div>
    </header>
  );
}
