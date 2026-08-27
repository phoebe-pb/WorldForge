import { FormEvent, useState } from "react";
import { BookOpen, LogOut, Plus } from "lucide-react";

import { navItems } from "../navigation";
import { View, WorldVisibility } from "../types";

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
  const [visibility, setVisibility] = useState<WorldVisibility>("private");

  return (
    <aside>
      <div className="brand"><BookOpen aria-hidden="true" /> Worldforge</div>
      <nav className="primary-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} className={activeView === item.id ? "active" : ""} onClick={() => onSetActiveView(item.id)}>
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
        <input name="cover_page_image_url" placeholder="Optional world cover image URL" />
        <select
          name="visibility"
          value={visibility}
          aria-label="World visibility"
          onChange={(event) => setVisibility(event.target.value as WorldVisibility)}
        >
          <option value="private">Private world</option>
          <option value="private_group">Private Group</option>
          <option value="public_view">Public View</option>
          <option value="public_collaborate">Public Collaborate</option>
        </select>
        {visibility === "private_group" && (
          <>
            <textarea name="editor_emails" className="compact-textarea" placeholder="Editor emails" />
            <textarea name="co_owner_emails" className="compact-textarea" placeholder="Co-owner emails" />
          </>
        )}
        <button type="submit" disabled={isSubmitting}><Plus size={16} /> Create world</button>
      </form>
      <button className="ghost" onClick={onLogout}><LogOut size={16} /> Logout</button>
    </aside>
  );
}
