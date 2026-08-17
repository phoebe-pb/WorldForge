import { FormEvent } from "react";
import { Bot, BookOpen, LayoutDashboard, LogOut, Network, Plus, Users } from "lucide-react";

import { View } from "../types";

const navItems: Array<{ id: View; label: string; icon: typeof LayoutDashboard }> = [
  { id: "home", label: "Dashboard", icon: LayoutDashboard },
  { id: "worlds", label: "World Management", icon: BookOpen },
  { id: "agent", label: "AI Agent", icon: Bot },
  { id: "graph", label: "Knowledge Graph", icon: Network },
  { id: "collaboration", label: "Collaboration", icon: Users },
];

type SidebarProps = {
  activeView: View;
  workspaceMessage: string;
  isSubmitting: boolean;
  onViewChange: (view: View) => void;
  onCreateWorld: (event: FormEvent<HTMLFormElement>) => void;
  onLogout: () => void;
};

export function Sidebar({
  activeView,
  workspaceMessage,
  isSubmitting,
  onViewChange,
  onCreateWorld,
  onLogout,
}: SidebarProps) {
  return (
    <aside>
      <div className="brand"><BookOpen aria-hidden="true" /> Worldforge</div>
      <nav className="primary-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} className={activeView === item.id ? "active" : ""} onClick={() => onViewChange(item.id)}>
              <Icon size={16} /> {item.label}
            </button>
          );
        })}
      </nav>
      <form className="stack" onSubmit={onCreateWorld}>
        <input name="name" placeholder="New world name" required />
        <textarea name="description" placeholder="World premise" />
        <button type="submit" disabled={isSubmitting}><Plus size={16} /> Create world</button>
      </form>
      {workspaceMessage && <p className="sidebar-message">{workspaceMessage}</p>}
      <button className="ghost" onClick={onLogout}><LogOut size={16} /> Logout</button>
    </aside>
  );
}
