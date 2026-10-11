import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { BookOpen, ImagePlus, LogIn, LogOut, Plus, UserPlus, X } from "lucide-react";

import { navItems } from "../navigation";
import { UserSearchResult, View } from "../types";
import {
  WorldCollaborationSetting,
  WorldVisibilitySetting,
  toWorldAccessMode,
} from "../utils/format";
import { UserSearchCombobox } from "./UserSearchCombobox";
import { ImageCropModal } from "./ImageCropModal";
import { COVER_MAX_WIDTH } from "../utils/imageResize";

type CreateWorldInvites = {
  editorEmails: string[];
  coOwnerEmails: string[];
};

type InvitationRole = "editor" | "co_owner";

type SidebarProps = {
  activeView: View;
  isSubmitting: boolean;
  unreadNotificationCount: number;
  createWorldRequestKey: number;
  onCreateWorld: (
    event: FormEvent<HTMLFormElement>,
    invites: CreateWorldInvites,
    onCreated: () => void,
    coverImage?: File | null,
  ) => Promise<boolean>;
  onLogout: () => void;
  onSearchUsers: (query: string) => Promise<UserSearchResult[]>;
  onSetActiveView: (view: View) => void;
  isGuest?: boolean;
  onLogin?: () => void;
  onRegister?: () => void;
};

export function Sidebar({ activeView, isSubmitting, unreadNotificationCount, createWorldRequestKey, onCreateWorld, onLogout, onSearchUsers, onSetActiveView, isGuest = false, onLogin, onRegister }: SidebarProps) {
  const [showCreateWorld, setShowCreateWorld] = useState(false);
  const [worldVisibility, setWorldVisibility] = useState<WorldVisibilitySetting>("private");
  const [collaboration, setCollaboration] = useState<WorldCollaborationSetting>("disabled");
  const [invitationRole, setInvitationRole] = useState<InvitationRole>("editor");
  const [collaboratorEmails, setCollaboratorEmails] = useState<string[]>([]);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState("");
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [coverCropSource, setCoverCropSource] = useState<File | null>(null);
  const [coverError, setCoverError] = useState("");
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
  }, [coverPreviewUrl]);

  function handleCoverSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setCoverError("");
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setCoverError("Choose a PNG, JPG or WebP image.");
      return;
    }
    setCoverCropSource(file);
  }

  function clearCover() {
    if (coverInputRef.current) coverInputRef.current.value = "";
    setCoverImage(null);
    setCoverCropSource(null);
    setCoverError("");
    setCoverPreviewUrl("");
  }

  useEffect(() => { if (!showCreateWorld) setCoverCropSource(null); }, [showCreateWorld]);

  useEffect(() => {
    if (createWorldRequestKey > 0) setShowCreateWorld(true);
  }, [createWorldRequestKey]);

  async function handleCreateWorld(event: FormEvent<HTMLFormElement>) {
    if (coverCropSource) { event.preventDefault(); return; }
    const created = await onCreateWorld(event, {
      editorEmails: collaboration === "enabled" && invitationRole === "editor" ? collaboratorEmails : [],
      coOwnerEmails: collaboration === "enabled" && invitationRole === "co_owner" ? collaboratorEmails : [],
    }, () => {
      setWorldVisibility("private");
      setCollaboration("disabled");
      setInvitationRole("editor");
      setCollaboratorEmails([]);
      clearCover();
      setShowCreateWorld(false);
    }, coverImage);
    if (!created) return;
  }

  return (
    <>
      <aside className="worldforge-sidebar">
        <button className="worldforge-brand" type="button" onClick={() => onSetActiveView("home")}>
          <img src="/assets/logo.png" alt="WorldForge" className="worldforge-logo" />
        </button>
        <nav className="worldforge-nav">
          {(isGuest ? [{ id: "worlds" as View, label: "Explore Worlds", icon: BookOpen }] : navItems).map((item) => {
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
          {isGuest ? (
            <>
              <button className="create-world-button" type="button" onClick={onRegister}><UserPlus size={17} />Register</button>
              <button className="sidebar-logout" type="button" onClick={onLogin}><LogIn size={16} />Log in</button>
            </>
          ) : (
            <>
              <button className="create-world-button" type="button" onClick={() => setShowCreateWorld(true)}><Plus size={17} />Create New World</button>
              <button className="sidebar-logout" type="button" onClick={onLogout}><LogOut size={16} />Logout</button>
            </>
          )}
        </div>
      </aside>
      {!isGuest && showCreateWorld && (
        <div className="create-world-backdrop" onMouseDown={() => setShowCreateWorld(false)}>
          <div className="create-world-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="create-world-modal-header"><div><h2>Create New World</h2><p>Enter some basic information to start building your world.</p></div><button type="button" className="create-world-close" onClick={() => setShowCreateWorld(false)}><X size={18} /></button></div>
            <form className="create-world-form" onSubmit={handleCreateWorld}>
              <label>World Name<input type="text" name="name" placeholder="Enter world name" required /></label>
              <label>World Description<textarea name="description" placeholder="Describe your world..." required /></label>
              <div className="create-world-cover-field">
                <span>Cover Image <small>(optional)</small></span>
                <label className="create-world-cover-picker" style={coverPreviewUrl ? { backgroundImage: `url("${coverPreviewUrl}")` } : undefined}>
                  {!coverPreviewUrl && <><ImagePlus size={22} aria-hidden="true" /><strong>Upload a cover image</strong><small>PNG, JPG or WebP · Crop to 16:9</small></>}
                  <input ref={coverInputRef} type="file" name="cover_image" accept="image/png,image/jpeg,image/webp" aria-label="Cover image" onChange={handleCoverSelected} />
                </label>
                {coverPreviewUrl && (
                  <div className="create-world-cover-actions">
                    <button type="button" onClick={() => coverInputRef.current?.click()}>Change image</button>
                    <button type="button" onClick={clearCover}>Remove</button>
                  </div>
                )}
                {coverError && <p role="alert">{coverError}</p>}
              </div>
              <label>
                World Visibility
                <select value={worldVisibility} onChange={(event) => setWorldVisibility(event.target.value as WorldVisibilitySetting)}>
                  <option value="private">Private</option>
                  <option value="public">Public</option>
                </select>
              </label>
              <label>
                Collaboration
                <select
                  value={collaboration}
                  onChange={(event) => {
                    const nextCollaboration = event.target.value as WorldCollaborationSetting;
                    setCollaboration(nextCollaboration);
                    if (nextCollaboration === "disabled") setCollaboratorEmails([]);
                  }}
                >
                  <option value="disabled">Disabled</option>
                  <option value="enabled">Enabled</option>
                </select>
              </label>
              <label>
                Collaborator Invitation
                <select
                  value={invitationRole}
                  disabled={collaboration === "disabled"}
                  onChange={(event) => {
                    setInvitationRole(event.target.value as InvitationRole);
                    setCollaboratorEmails([]);
                  }}
                >
                  <option value="editor">Invite Editor</option>
                  <option value="co_owner">Invite Co-owner</option>
                </select>
              </label>
              {collaboration === "enabled" ? (
                <InviteField
                  excludedEmails={new Set(collaboratorEmails)}
                  label={invitationRole === "editor" ? "Invite editors" : "Invite co-owners"}
                  selectedEmails={collaboratorEmails}
                  onAdd={(email) => setCollaboratorEmails((current) => current.includes(email) ? current : [...current, email])}
                  onRemove={(email) => setCollaboratorEmails((current) => current.filter((item) => item !== email))}
                  onSearchUsers={onSearchUsers}
                />
              ) : (
                <p className="create-world-field-note">Enable collaboration to invite an editor or co-owner.</p>
              )}
              <input type="hidden" name="visibility" value={toWorldAccessMode(worldVisibility, collaboration)} />
              <div className="create-world-actions"><button type="button" className="create-world-cancel" onClick={() => setShowCreateWorld(false)}>Cancel</button><button type="submit" className="create-world-submit" disabled={isSubmitting || !!coverCropSource}>{isSubmitting ? "Creating..." : "Create World"}</button></div>
            </form>
          </div>
        </div>
      )}
      {!isGuest && showCreateWorld && coverCropSource && <ImageCropModal source={coverCropSource}
        title="Crop world cover" aspectRatio={16 / 9} outputSize={COVER_MAX_WIDTH}
        onCancel={() => setCoverCropSource(null)} onConfirm={image => {
          setCoverImage(new File([image], "cover.jpg", { type: image.type }));
          setCoverPreviewUrl(URL.createObjectURL(image));
          setCoverCropSource(null);
        }} />}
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
