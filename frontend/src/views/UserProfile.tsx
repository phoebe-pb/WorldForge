import { ChangeEvent, FormEvent, useContext, useEffect, useRef, useState } from "react";
import { BookOpen, Camera, ChevronRight, FileText, Link2, LockKeyhole, MessageCircle, Pencil, Users, X } from "lucide-react";

import { changePassword, deleteAvatar, getUserProfile, updateUserProfile, uploadAvatar } from "../api/profile";
import { AppTopBar, CurrentUserContext } from "../components/AppTopBar";
import { CurrentUserAvatarContext, UserAvatar } from "../components/UserAvatar";
import { ImageCropModal } from "../components/ImageCropModal";
import { WorldCoverImage } from "../components/WorldCover";
import { ApiClient, CurrentUser, UserActivity, UserActivityKind, UserProfileSummary, View, World } from "../types";
import { relativeTime } from "../utils/format";

const profileCoverClasses = ["world-cover-one", "world-cover-two", "world-cover-three"];

const activityIcons: Record<UserActivityKind, typeof BookOpen> = {
  entity: BookOpen,
  relationship: Link2,
  proposal: FileText,
  forum_thread: MessageCircle,
  forum_post: MessageCircle,
};

const actionVerbs: Record<string, string> = {
  create: "created",
  update: "updated",
  delete: "deleted",
  rollback: "rolled back",
};

type Props = {
  api: ApiClient;
  unreadNotificationCount: number;
  worlds: World[];
  onCreateWorld: () => void;
  onOpenWorld: (world: World) => void;
  onSetActiveView: (view: View) => void;
  onUserUpdated: (user: CurrentUser) => void;
};

export function describeActivity({ kind, action, title, world_name }: UserActivity) {
  const verb = actionVerbs[action] ?? action;
  switch (kind) {
    case "entity":
      return `You ${verb} entity "${title}" in ${world_name}`;
    case "relationship":
      return `You ${verb} relationship "${title}" in ${world_name}`;
    case "proposal":
      return `You proposed to ${action === "rollback" ? "roll back" : action} "${title}" in ${world_name}`;
    case "forum_thread":
      return `You started the discussion "${title}" in ${world_name}`;
    case "forum_post":
      return `You replied to "${title}" in ${world_name}`;
  }
}

function formatMemberSince(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `Worldbuilder since ${date.toLocaleDateString(undefined, { month: "long", year: "numeric" })}`;
}

export function UserProfile({ api, unreadNotificationCount, worlds, onCreateWorld, onOpenWorld, onSetActiveView, onUserUpdated }: Props) {
  const currentUser = useContext(CurrentUserContext);
  const [profile, setProfile] = useState<UserProfileSummary | null>(null);
  const [loadError, setLoadError] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [notice, setNotice] = useState("");
  const [avatarError, setAvatarError] = useState("");
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const [cropSource, setCropSource] = useState<Blob | string | null>(null);
  const currentAvatarUrl = useContext(CurrentUserAvatarContext);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  // App recreates `api` on every render; load the summary once per visit.
  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => {
    let cancelled = false;
    getUserProfile(apiRef.current)
      .then((summary) => {
        if (!cancelled) setProfile(summary);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : "Could not load your profile");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const user = currentUser ?? profile?.user ?? null;
  const displayName = user?.display_name.trim() || "User";
  const bio = user?.bio?.trim() ?? "";
  const stats = profile?.stats;
  const formatStat = (value?: number) => (value === undefined ? "–" : value);

  function handleProfileSaved(updated: CurrentUser) {
    onUserUpdated(updated);
    setProfile((current) => (current ? { ...current, user: updated } : current));
    setIsEditing(false);
    setNotice("Profile updated.");
  }

  async function saveAvatar(change: () => Promise<CurrentUser>, successMessage: string, throwOnError = false) {
    setNotice("");
    setAvatarError("");
    setIsSavingAvatar(true);
    try {
      const updated = await change();
      onUserUpdated(updated);
      setProfile((current) => (current ? { ...current, user: updated } : current));
      setNotice(successMessage);
    } catch (error) {
      if (throwOnError) throw error;
      setAvatarError(error instanceof Error ? error.message : "Could not update your photo");
    } finally {
      setIsSavingAvatar(false);
    }
  }

  function handleAvatarSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setAvatarError("");
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setAvatarError("Choose a PNG, JPG or WebP image.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setAvatarError("Images must be 20 MB or smaller.");
      return;
    }
    setCropSource(file);
  }

  function handlePasswordChanged() {
    setIsChangingPassword(false);
    setNotice("Password changed.");
  }

  return (
    <div className="profile-page-shell">
      <AppTopBar unreadNotificationCount={unreadNotificationCount} onSetActiveView={onSetActiveView} />
      <div className="profile-page">
      <aside className="profile-card">
        <div className="profile-cover" />
        <button
          type="button"
          className="profile-avatar-button"
          onClick={() => avatarInputRef.current?.click()}
          disabled={!user || isSavingAvatar}
          aria-label={user?.avatar_updated_at ? "Change profile photo" : "Upload profile photo"}
        >
          <UserAvatar className="profile-avatar" />
          <span className="profile-avatar-overlay" aria-hidden="true">
            {isSavingAvatar ? "Saving…" : <Camera size={22} />}
          </span>
        </button>
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          data-testid="avatar-input"
          onChange={handleAvatarSelected}
        />
        {user?.avatar_updated_at && (
          <button type="button" className="profile-avatar-remove" disabled={isSavingAvatar || !currentAvatarUrl}
            onClick={() => { setAvatarError(""); setCropSource(currentAvatarUrl); }}>Adjust photo crop</button>
        )}
        {user?.avatar_updated_at && (
          <button
            type="button"
            className="profile-avatar-remove"
            onClick={() => void saveAvatar(() => deleteAvatar(api), "Photo removed.")}
            disabled={isSavingAvatar}
          >
            Remove photo
          </button>
        )}
        {avatarError && <p className="profile-form-error profile-avatar-error" role="alert">{avatarError}</p>}
        <div className="profile-identity"><h1>{displayName}</h1><p>{user?.email}</p><small>{formatMemberSince(user?.created_at)}</small></div>
        <div className="profile-counts"><div><strong>{formatStat(stats?.owned_worlds)}</strong><span>Worlds</span></div><div><strong>{formatStat(stats?.contributions)}</strong><span>Contributions</span></div></div>
        {isEditing && user ? (
          <EditProfileForm api={api} user={user} onCancel={() => setIsEditing(false)} onSaved={handleProfileSaved} />
        ) : (
          <section className="profile-bio">
            <h2>Bio</h2>
            <p className={bio ? undefined : "profile-bio-empty"}>{bio || "You haven't written a bio yet."}</p>
          </section>
        )}
        {notice && <p className="profile-notice" role="status">{notice}</p>}
        <div className="profile-card-actions">
          {!isEditing && (
            <button type="button" onClick={() => { setNotice(""); setIsEditing(true); }} disabled={!user}><Pencil size={16}/>Edit Profile</button>
          )}
          <button type="button" className="secondary" onClick={() => { setNotice(""); setIsChangingPassword(true); }}><LockKeyhole size={16}/>Change Password</button>
          <button type="button" className="secondary" onClick={() => onSetActiveView("settings")}>Settings</button>
          <button type="button" className="back" onClick={() => onSetActiveView("home")}>← Back to Dashboard</button>
        </div>
      </aside>

      <main className="profile-main">
        {loadError && <p className="profile-load-error" role="alert">{loadError}</p>}
        <section className="profile-stats">
          <article><Pencil size={23}/><div><strong>{formatStat(stats?.contributions)}</strong><h2>Contributions</h2><p>Entity and relationship changes, plus proposals</p></div></article>
          <article><Users size={23}/><div><strong>{formatStat(stats?.collaborations)}</strong><h2>Collaborations</h2><p>Worlds you edit or co-own</p></div></article>
          <article><MessageCircle size={23}/><div><strong>{formatStat(stats?.forum_posts)}</strong><h2>Forum Posts</h2><p>Discussions and replies</p></div></article>
          <article><FileText size={23}/><div><strong>{formatStat(stats?.proposals)}</strong><h2>Proposals</h2><p>Changes submitted for review</p></div></article>
        </section>

        <section className="profile-section profile-activity">
          <header><h2>Recent Activity</h2></header>
          <div>
            {!profile && !loadError && <p className="profile-activity-empty">Loading activity…</p>}
            {profile && profile.recent_activity.length === 0 && <p className="profile-activity-empty">No activity yet. Create an entity or join a discussion to get started.</p>}
            {profile?.recent_activity.map((item, index) => {
              const Icon = activityIcons[item.kind];
              return (
                <article key={`${item.kind}-${item.occurred_at}-${index}`}>
                  <Icon size={18}/>
                  <p>{describeActivity(item)}</p>
                  <time dateTime={item.occurred_at} title={new Date(item.occurred_at).toLocaleString()}>{relativeTime(item.occurred_at)}</time>
                </article>
              );
            })}
          </div>
        </section>

        <section className="profile-section profile-worlds-section">
          <header><h2>My Worlds</h2><button type="button" onClick={() => onSetActiveView("worlds")}>View all <ChevronRight size={14}/></button></header>
          <div className="profile-world-grid">
            {worlds.slice(0, 3).map((world, index) => <button type="button" className="profile-world-card" key={world.id} onClick={() => onOpenWorld(world)}><WorldCoverImage world={world} className={`profile-world-image ${profileCoverClasses[index % profileCoverClasses.length]}`} /><div><h3>{world.name}</h3><span>{world.role === "owner" || world.role === "co_owner" ? "Owner" : "Collaborator"}</span><small>Open world</small></div></button>)}
            <button type="button" className="profile-create-world" onClick={onCreateWorld}><strong>+</strong><span>Create New World</span></button>
          </div>
        </section>
      </main>
      </div>
      {isChangingPassword && (
        <ChangePasswordModal api={api} onClose={() => setIsChangingPassword(false)} onChanged={handlePasswordChanged} />
      )}
      {cropSource && <ImageCropModal source={cropSource} circular outputSize={256} confirmLabel="Save photo"
        onCancel={() => setCropSource(null)} onConfirm={async image => {
          await saveAvatar(() => uploadAvatar(api, image), "Photo updated.", true);
          setCropSource(null);
        }} />}
    </div>
  );
}

function EditProfileForm({ api, user, onCancel, onSaved }: {
  api: ApiClient;
  user: CurrentUser;
  onCancel: () => void;
  onSaved: (user: CurrentUser) => void;
}) {
  const [displayName, setDisplayName] = useState(user.display_name);
  const [bio, setBio] = useState(user.bio ?? "");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!displayName.trim()) {
      setError("Display name cannot be empty.");
      return;
    }
    setIsSaving(true);
    setError("");
    try {
      onSaved(await updateUserProfile(api, { display_name: displayName.trim(), bio: bio.trim() }));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your profile");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="profile-edit-form" onSubmit={handleSubmit} aria-label="Edit profile">
      <label>
        Display name
        <input value={displayName} maxLength={100} onChange={(event) => setDisplayName(event.target.value)} required autoFocus />
      </label>
      <label>
        Bio
        <textarea value={bio} maxLength={1000} rows={4} onChange={(event) => setBio(event.target.value)} placeholder="Tell collaborators about yourself" />
      </label>
      <small>{bio.length}/1000</small>
      {error && <p className="profile-form-error" role="alert">{error}</p>}
      <div className="profile-edit-actions">
        <button type="button" className="secondary" onClick={onCancel} disabled={isSaving}>Cancel</button>
        <button type="submit" disabled={isSaving}>{isSaving ? "Saving..." : "Save"}</button>
      </div>
    </form>
  );
}

function ChangePasswordModal({ api, onClose, onChanged }: {
  api: ApiClient;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const currentPassword = String(data.get("current_password"));
    const newPassword = String(data.get("new_password"));
    if (newPassword !== String(data.get("confirm_password"))) {
      setError("New passwords do not match.");
      return;
    }
    setIsSaving(true);
    setError("");
    try {
      await changePassword(api, { current_password: currentPassword, new_password: newPassword });
      onChanged();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not change your password");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal profile-password-modal" role="dialog" aria-modal="true" aria-labelledby="change-password-title" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-heading">
          <h2 id="change-password-title">Change password</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close change password">
            <X size={18} />
          </button>
        </div>
        <form className="stack" onSubmit={handleSubmit}>
          <label>
            Current password
            <input name="current_password" type="password" autoComplete="current-password" required />
          </label>
          <label>
            New password
            <input name="new_password" type="password" autoComplete="new-password" minLength={8} required />
          </label>
          <label>
            Confirm new password
            <input name="confirm_password" type="password" autoComplete="new-password" minLength={8} required />
          </label>
          <p className="profile-password-rule">At least 8 characters, with an uppercase letter, a lowercase letter and a number.</p>
          {error && <p className="profile-form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="secondary-action" onClick={onClose} disabled={isSaving}>Cancel</button>
            <button type="submit" disabled={isSaving}>{isSaving ? "Saving..." : "Change password"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
