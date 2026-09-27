import { FormEvent, useEffect, useMemo, useState } from "react";
import { Clock, Globe2, Mail, Plus, ShieldCheck, Users, X } from "lucide-react";

import { PendingInvitation, UserSearchResult, World, WorldMember, WorldRole, WorldVisibility } from "../types";
import {
  ROLE_PRIORITY,
  WorldCollaborationSetting,
  WorldVisibilitySetting,
  formatRole,
  formatVisibility,
  getWorldCollaborationSetting,
  getWorldVisibilitySetting,
  isWorldPublic,
  toWorldAccessMode,
} from "../utils/format";

type AccessModalProps = {
  coOwnerEmails: string[];
  editorEmails: string[];
  inviteCandidates: UserSearchResult[];
  inviteSearchQuery: string;
  isSubmitting: boolean;
  members: WorldMember[];
  pendingInvitations: PendingInvitation[];
  visibility: WorldVisibility;
  world: World;
  onAddInviteEmail: (role: WorldRole, email: string) => void;
  onClose: () => void;
  onRemoveInviteEmail: (role: WorldRole, email: string) => void;
  onSetInviteSearchQuery: (value: string) => void;
  onSetVisibility: (value: WorldVisibility) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export function AccessModal({
  coOwnerEmails,
  editorEmails,
  inviteCandidates,
  inviteSearchQuery,
  isSubmitting,
  members,
  pendingInvitations,
  visibility,
  world,
  onAddInviteEmail,
  onClose,
  onRemoveInviteEmail,
  onSetInviteSearchQuery,
  onSetVisibility,
  onSubmit,
}: AccessModalProps) {
  const [invitationRole, setInvitationRole] = useState<"editor" | "co_owner">("editor");
  const worldVisibility = getWorldVisibilitySetting(visibility);
  const collaboration = getWorldCollaborationSetting(visibility);

  function setWorldVisibility(value: WorldVisibilitySetting) {
    onSetVisibility(toWorldAccessMode(value, collaboration));
  }

  function setCollaboration(value: WorldCollaborationSetting) {
    onSetVisibility(toWorldAccessMode(worldVisibility, value));
  }

  // A user already at or above a given role (as a current member, a pending
  // invitee, or already queued in this form) is not a useful candidate for
  // that role's picker: inviting them again would be a no-op, mirroring the
  // backend's invite_user_to_world ROLE_PRIORITY guard. Someone below that
  // role - an existing editor, say, for the co-owner picker - is a
  // legitimate promotion candidate and must still appear, so each picker
  // gets its own role-aware candidate list rather than one shared exclusion
  // set that hid every existing member from every picker.
  const highestKnownPriority = useMemo(() => {
    const priorities = new Map<string, number>();
    const record = (email: string, role: WorldRole) => {
      priorities.set(email, Math.max(priorities.get(email) ?? 0, ROLE_PRIORITY[role]));
    };
    members.forEach((member) => record(member.email, member.role));
    pendingInvitations.forEach((invitation) => record(invitation.email, invitation.role));
    editorEmails.forEach((email) => record(email, "editor"));
    coOwnerEmails.forEach((email) => record(email, "co_owner"));
    return priorities;
  }, [members, pendingInvitations, editorEmails, coOwnerEmails]);

  const editorCandidates = useMemo(
    () => inviteCandidates.filter((user) => (highestKnownPriority.get(user.email) ?? 0) < ROLE_PRIORITY.editor),
    [inviteCandidates, highestKnownPriority],
  );
  const coOwnerCandidates = useMemo(
    () => inviteCandidates.filter((user) => (highestKnownPriority.get(user.email) ?? 0) < ROLE_PRIORITY.co_owner),
    [inviteCandidates, highestKnownPriority],
  );
  const invitationCandidates = invitationRole === "editor" ? editorCandidates : coOwnerCandidates;
  const invitationEmails = invitationRole === "editor" ? editorEmails : coOwnerEmails;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal wide-modal access-modal" role="dialog" aria-modal="true" aria-labelledby="access-title" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <h2 id="access-title">World access</h2>
            <p>{world.name}</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close access settings">
            <X size={18} />
          </button>
        </div>
        <form className="access-form" onSubmit={onSubmit}>
          <div className="access-hero">
            <div className="access-hero-icon"><ShieldCheck size={22} /></div>
            <div>
              <strong>{formatVisibility(visibility)} · Collaboration {collaboration}</strong>
              <span>{members.length} direct member{members.length === 1 ? "" : "s"} · {pendingInvitations.length} pending invitation{pendingInvitations.length === 1 ? "" : "s"}</span>
            </div>
          </div>

          <section className="access-panel access-visibility-panel">
            <div className="access-panel-heading">
              <h3>Access settings</h3>
              <span>Configured independently</span>
            </div>
            <div className="access-setting-grid">
              <label className="access-setting-field">
                <span><Globe2 size={16} />World Visibility</span>
                <select value={worldVisibility} onChange={(event) => setWorldVisibility(event.target.value as WorldVisibilitySetting)}>
                  <option value="public">Public</option>
                  <option value="private" disabled={world.role !== "owner" && collaboration === "disabled"}>Private</option>
                </select>
                <small>{worldVisibility === "public" ? "Anyone on the platform can view this world." : "Only the owner and invited collaborators can view this world."}</small>
              </label>
              <label className="access-setting-field">
                <span><Users size={16} />Collaboration</span>
                <select value={collaboration} onChange={(event) => setCollaboration(event.target.value as WorldCollaborationSetting)}>
                  <option value="enabled">Enabled</option>
                  <option value="disabled" disabled={world.role !== "owner" && worldVisibility === "private"}>Disabled</option>
                </select>
                <small>{collaboration === "enabled" ? "Editors and co-owners can contribute to this world." : "Contribution and collaborator invitations are closed."}</small>
              </label>
            </div>
          </section>

          <section className="access-panel">
            <div className="access-panel-heading">
              <h3>Current access</h3>
              <span>{isWorldPublic(visibility) ? "Public viewers included" : "Direct members"}</span>
            </div>
            <div className="member-list">
              {isWorldPublic(visibility) && (
                <div className="member-row">
                  <span><Globe2 size={15} />Everyone</span>
                  <small>viewer</small>
                </div>
              )}
              {members.map((member) => (
                <div key={`${member.email}-${member.role}`} className="member-row">
                  <span><Users size={15} />{member.email}</span>
                  <small>{formatRole(member.role)}</small>
                </div>
              ))}
            </div>
          </section>

          {!!pendingInvitations.length && (
            <section className="access-panel">
              <div className="access-panel-heading">
                <h3>Pending invitations</h3>
                <span>{pendingInvitations.length}</span>
              </div>
              <div className="member-list">
                {pendingInvitations.map((invitation) => (
                  <div key={invitation.id} className="member-row">
                    <span><Clock size={15} />{invitation.email}</span>
                    <small>{formatRole(invitation.role)}</small>
                  </div>
                ))}
              </div>
            </section>
          )}

          {collaboration === "enabled" ? (
            <section className="access-panel">
              <div className="access-panel-heading">
                <h3>Collaborator invitation</h3>
                <span>{editorEmails.length + coOwnerEmails.length} queued</span>
              </div>
              <label className="access-setting-field access-invitation-role">
                <span>Invitation role</span>
                <select value={invitationRole} onChange={(event) => setInvitationRole(event.target.value as "editor" | "co_owner")}>
                  <option value="editor">Invite Editor</option>
                  <option value="co_owner">Invite Co-owner</option>
                </select>
                <small>Choose the permission level new collaborators receive after accepting.</small>
              </label>
              <label className="access-search-field">
                <Mail size={16} />
                <input value={inviteSearchQuery} onChange={(event) => onSetInviteSearchQuery(event.target.value)} placeholder="Search registered users by email or name" />
              </label>
              <div className="invite-grid invite-grid-single">
                <InvitePicker
                  candidates={invitationCandidates}
                  label={invitationRole === "editor" ? "Invite editors" : "Invite co-owners"}
                  role={invitationRole}
                  selectedEmails={invitationEmails}
                  onAddInviteEmail={onAddInviteEmail}
                  onRemoveInviteEmail={onRemoveInviteEmail}
                />
              </div>
            </section>
          ) : (
            <section className="access-panel">
              <div className="access-panel-heading">
                <h3>Collaboration disabled</h3>
                <span>Invitations closed</span>
              </div>
              <p className="access-note">
                Enable collaboration to invite an editor or co-owner. {worldVisibility === "public"
                  ? "Anyone can still view this world."
                  : "Only the original owner can currently access it."}
              </p>
            </section>
          )}

          <div className="modal-actions">
            <button type="button" className="secondary-action" onClick={onClose}>Cancel</button>
            <button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save access"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function InvitePicker({
  candidates,
  label,
  role,
  selectedEmails,
  onAddInviteEmail,
  onRemoveInviteEmail,
}: {
  candidates: UserSearchResult[];
  label: string;
  role: WorldRole;
  selectedEmails: string[];
  onAddInviteEmail: (role: WorldRole, email: string) => void;
  onRemoveInviteEmail: (role: WorldRole, email: string) => void;
}) {
  const [selectedEmail, setSelectedEmail] = useState("");

  useEffect(() => {
    if (selectedEmail && !candidates.some((candidate) => candidate.email === selectedEmail)) {
      setSelectedEmail("");
    }
  }, [candidates, selectedEmail]);

  return (
    <div className="invite-picker">
      <label>
        {label}
        <span className="invite-control">
          <select value={selectedEmail} onChange={(event) => setSelectedEmail(event.target.value)}>
            <option value="" disabled>
              {candidates.length ? "Select a registered user" : "No matching users"}
            </option>
            {candidates.map((user) => (
              <option key={user.id} value={user.email}>
                {user.email}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => selectedEmail && onAddInviteEmail(role, selectedEmail)} disabled={!selectedEmail}>
            <Plus size={16} /> Add
          </button>
        </span>
      </label>
      {!!selectedEmails.length && (
        <div className="invite-chip-list">
          {selectedEmails.map((email) => (
            <button key={email} type="button" className="invite-chip" onClick={() => onRemoveInviteEmail(role, email)}>
              {email}
              <X size={14} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
