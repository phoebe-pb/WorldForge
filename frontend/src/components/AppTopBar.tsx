import { createContext, useContext } from "react";
import { ChevronRight } from "lucide-react";
import { CurrentUser, View } from "../types";
import { UserAvatar } from "./UserAvatar";

export const CurrentUserContext = createContext<CurrentUser | null>(null);
export const GuestModeContext = createContext(false);

type Props = {
  unreadNotificationCount: number;
  onSetActiveView: (view: View) => void;
};

/** The bell + account strip shared by every top-level page. */
export function AppTopBar({ onSetActiveView }: Props) {
  const currentUser = useContext(CurrentUserContext);
  const isGuest = useContext(GuestModeContext);
  const displayName = isGuest ? "Guest" : currentUser?.display_name.trim() || "User";

  return (
    <header className="dashboard-topbar">
      <div className="dashboard-user">
        <button
          className="dashboard-account"
          type="button"
          aria-label={isGuest ? "Guest account" : "Open user profile"}
          disabled={isGuest}
          onClick={() => !isGuest && onSetActiveView("profile")}
        >
          <UserAvatar className="dashboard-avatar" />
          <strong>{displayName}</strong>
          <ChevronRight size={15} className="dashboard-user-arrow" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
