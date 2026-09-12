import { FormEvent, useEffect, useState } from "react";
import { LogOut, Plus, X } from "lucide-react";

import { navItems } from "../navigation";
import { UserSearchResult, View, WorldVisibility } from "../types";
import { UserSearchCombobox } from "./UserSearchCombobox";

type CreateWorldInvites = {
  editorEmails: string[];
  coOwnerEmails: string[];
};

type SidebarProps = {
  activeView: View;
  isSubmitting: boolean;
  unreadNotificationCount: number;
  createWorldRequestKey: number;
  onCreateWorld: (
    event: FormEvent<HTMLFormElement>,
    invites: CreateWorldInvites,
    onCreated: () => void,
  ) => Promise<boolean>;
  onLogout: () => void;
  onSearchUsers: (query: string) => Promise<UserSearchResult[]>;
  onSetActiveView: (view: View) => void;
};

export function Sidebar({ activeView, isSubmitting, unreadNotificationCount, createWorldRequestKey, onCreateWorld, onLogout, onSearchUsers, onSetActiveView }: SidebarProps) {
  const [showCreateWorld, setShowCreateWorld] = useState(false);
  const [visibility, setVisibility] = useState<WorldVisibility>("private");
  const [editorEmails, setEditorEmails] = useState<string[]>([]);
  const [coOwnerEmails, setCoOwnerEmails] = useState<string[]>([]);
  const selectedEmails = new Set([...editorEmails, ...coOwnerEmails]);

  function changeVisibility(nextVisibility: WorldVisibility) {
    setVisibility(nextVisibility);
    if (nextVisibility !== "private_group") setEditorEmails([]);
    if (!["private_group", "public_collaborate"].includes(nextVisibility)) setCoOwnerEmails([]);
  }

  useEffect(() => {
    if (createWorldRequestKey > 0) setShowCreateWorld(true);
  }, [createWorldRequestKey]);

  async function handleCreateWorld(event: FormEvent<HTMLFormElement>) {
    const created = await onCreateWorld(event, {
      editorEmails: visibility === "private_group" ? editorEmails : [],
      coOwnerEmails: ["private_group", "public_collaborate"].includes(visibility) ? coOwnerEmails : [],
    }, () => {
      setVisibility("private");
      setEditorEmails([]);
      setCoOwnerEmails([]);
      setShowCreateWorld(false);
      onSetActiveView("worlds");
    });
    if (!created) return;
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
                <select name="visibility" value={visibility} onChange={(event) => changeVisibility(event.target.value as WorldVisibility)}>
                  <option value="private">Private world</option>
                  <option value="private_group">Private Group</option>
                  <option value="public_view">Public View</option>
                  <option value="public_collaborate">Public Collaborate</option>
                </select>
              </label>
              {visibility === "private_group" && (
                <InviteField
                  excludedEmails={selectedEmails}
                  label="Invite editors"
                  selectedEmails={editorEmails}
                  onAdd={(email) => setEditorEmails((current) => current.includes(email) ? current : [...current, email])}
                  onRemove={(email) => setEditorEmails((current) => current.filter((item) => item !== email))}
                  onSearchUsers={onSearchUsers}
                />
              )}
              {(visibility === "private_group" || visibility === "public_collaborate") && (
                <InviteField
                  excludedEmails={selectedEmails}
                  label="Invite co-owners"
                  selectedEmails={coOwnerEmails}
                  onAdd={(email) => setCoOwnerEmails((current) => current.includes(email) ? current : [...current, email])}
                  onRemove={(email) => setCoOwnerEmails((current) => current.filter((item) => item !== email))}
                  onSearchUsers={onSearchUsers}
                />
              )}
              <div className="create-world-actions"><button type="button" className="create-world-cancel" onClick={() => setShowCreateWorld(false)}>Cancel</button><button type="submit" className="create-world-submit" disabled={isSubmitting}>{isSubmitting ? "Creating..." : "Create World"}</button></div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function InviteField({ excludedEmails, label, selectedEmails, onAdd, onRemove, onSearchUsers }: {
  excludedEmails: Set<string>;
  label: string;
  selectedEmails: string[];
  onAdd: (email: string) => void;
  onRemove: (email: string) => void;
  onSearchUsers: (query: string) => Promise<UserSearchResult[]>;
}) {
  return (
    <div className="create-world-invite-picker">
      <span className="create-world-invite-label">{label}</span>
      <UserSearchCombobox
        excludedEmails={excludedEmails}
        placeholder="Search registered users by name or email"
        searchUsers={onSearchUsers}
        onSelect={onAdd}
      />
      {!!selectedEmails.length && (
        <div className="invite-chip-list">
          {selectedEmails.map((email) => (
            <button key={email} type="button" className="invite-chip" onClick={() => onRemove(email)}>
              {email}<X size={14} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
