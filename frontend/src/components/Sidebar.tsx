import { FormEvent } from "react";
import { BookOpen, LogOut, Plus } from "lucide-react";

import { navItems } from "../navigation";
import { View } from "../types";

type SidebarProps = {
  activeView: View;
  isSubmitting: boolean;
  unreadNotificationCount: number;
  onCreateWorld: (event: FormEvent<HTMLFormElement>) => void;
  onLogout: () => void;
  onSetActiveView: (view: View) => void;
};

export function Sidebar({
  activeView,
  isSubmitting,
  unreadNotificationCount,
  onCreateWorld,
  onLogout,
  onSetActiveView,
}: SidebarProps) {
  return (
    <aside>
      <div className="brand"><BookOpen aria-hidden="true" /> Worldforge</div>
      <nav className="primary-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} type="button" className={activeView === item.id ? "active" : ""} onClick={() => onSetActiveView(item.id)}>
              <Icon size={16} />
              <span className="nav-label">{item.label}</span>
              {item.id === "notifications" && unreadNotificationCount > 0 && (
                <span className="nav-badge">{unreadNotificationCount}</span>
              )}
            </button>
          );
        })}
      </nav>
      <form className="stack" onSubmit={onCreateWorld}>
        <input name="name" placeholder="New world name" required />
        <textarea name="description" placeholder="World premise" />
        <select name="visibility" defaultValue="private" aria-label="World visibility">
          <option value="private">Private world</option>
          <option value="public_view">Public View</option>
          <option value="public_collaborate">Public Collaborate</option>
        </select>
        <textarea name="viewer_emails" className="compact-textarea" placeholder="Viewer emails" />
        <textarea name="editor_emails" className="compact-textarea" placeholder="Editor emails" />
        <textarea name="co_owner_emails" className="compact-textarea" placeholder="Co-owner emails" />
        <button type="submit" disabled={isSubmitting}><Plus size={16} /> Create world</button>
      </form>
      <button type="button" className="ghost" onClick={onLogout}><LogOut size={16} /> Logout</button>
    </aside>
  );
}