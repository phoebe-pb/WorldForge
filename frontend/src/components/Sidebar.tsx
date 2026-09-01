import { FormEvent, useEffect, useState } from "react";
import { LogOut, Plus, X } from "lucide-react";

import { navItems } from "../navigation";
import { View, WorldVisibility } from "../types";

type SidebarProps = {
  activeView: View;
  isSubmitting: boolean;
  unreadNotificationCount: number;
  createWorldRequestKey: number;
  onCreateWorld: (event: FormEvent<HTMLFormElement>) => void;
  onLogout: () => void;
  onSetActiveView: (view: View) => void;
};

export function Sidebar({ activeView, isSubmitting, unreadNotificationCount, createWorldRequestKey, onCreateWorld, onLogout, onSetActiveView }: SidebarProps) {
  const [showCreateWorld, setShowCreateWorld] = useState(false);
  const [visibility, setVisibility] = useState<WorldVisibility>("private");

  useEffect(() => {
    if (createWorldRequestKey > 0) setShowCreateWorld(true);
  }, [createWorldRequestKey]);

  function handleCreateWorld(event: FormEvent<HTMLFormElement>) {
    onCreateWorld(event);
    setShowCreateWorld(false);
    onSetActiveView("worlds");
  }

  return (
    <>
      <aside className="worldforge-sidebar">
        <button className="worldforge-brand" type="button" onClick={() => onSetActiveView("home")}>
          <img src="/assets/logo.png" alt="WorldForge" className="worldforge-logo" />
        </button>
        <nav className="worldforge-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.id} type="button" className={activeView === item.id ? "active" : ""} onClick={() => onSetActiveView(item.id)}>
                <Icon size={18} />
                <span>{item.label}</span>
                {item.id === "notifications" && unreadNotificationCount > 0 && (
                  <span className="nav-badge">{unreadNotificationCount}</span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="worldforge-sidebar-bottom">
          <button className="create-world-button" type="button" onClick={() => setShowCreateWorld(true)}><Plus size={17} />Create New World</button>
          <button className="sidebar-logout" type="button" onClick={onLogout}><LogOut size={16} />Logout</button>
        </div>
      </aside>
      {showCreateWorld && (
        <div className="create-world-backdrop" onMouseDown={() => setShowCreateWorld(false)}>
          <div className="create-world-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="create-world-modal-header"><div><h2>Create New World</h2><p>Enter some basic information to start building your world.</p></div><button type="button" className="create-world-close" onClick={() => setShowCreateWorld(false)}><X size={18} /></button></div>
            <form className="create-world-form" onSubmit={handleCreateWorld}>
              <label>World Name<input type="text" name="name" placeholder="Enter world name" required /></label>
              <label>World Description<textarea name="description" placeholder="Describe your world..." required /></label>
              <label>Cover image URL<input type="url" name="cover_page_image_url" placeholder="Optional cover image URL" /></label>
              <label>
                Visibility
                <select name="visibility" value={visibility} onChange={(event) => setVisibility(event.target.value as WorldVisibility)}>
                  <option value="private">Private world</option>
                  <option value="private_group">Private Group</option>
                  <option value="public_view">Public View</option>
                  <option value="public_collaborate">Public Collaborate</option>
                </select>
              </label>
              {visibility === "private_group" ? (
                <>
                  <label>Editor emails<textarea name="editor_emails" placeholder="Comma-separated emails" /></label>
                  <label>Co-owner emails<textarea name="co_owner_emails" placeholder="Comma-separated emails" /></label>
                  <input type="hidden" name="viewer_emails" value="" />
                </>
              ) : (
                <>
                  <input type="hidden" name="viewer_emails" value="" />
                  <input type="hidden" name="editor_emails" value="" />
                  <input type="hidden" name="co_owner_emails" value="" />
                </>
              )}
              <div className="create-world-actions"><button type="button" className="create-world-cancel" onClick={() => setShowCreateWorld(false)}>Cancel</button><button type="submit" className="create-world-submit" disabled={isSubmitting}>{isSubmitting ? "Creating..." : "Create World"}</button></div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
