import { createContext, useContext } from "react";
import { ChevronRight } from "lucide-react";
import { CurrentUser, View } from "../types";

export const CurrentUserContext = createContext<CurrentUser | null>(null);

type Props = {
  unreadNotificationCount: number;
  onSetActiveView: (view: View) => void;
};

/** The bell + account strip shared by every top-level page. */
export function AppTopBar({ onSetActiveView }: Props) {
  const currentUser = useContext(CurrentUserContext);
  const displayName = currentUser?.display_name.trim() || "User";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <header className="dashboard-topbar">
      <div className="dashboard-user">
        <button
          className="dashboard-account"
          type="button"
          aria-label="Open user profile"
          onClick={() => onSetActiveView("profile")}
        >
          <span className="dashboard-avatar" aria-hidden="true">{initial}</span>
          <strong>{displayName}</strong>
          <ChevronRight size={15} className="dashboard-user-arrow" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
