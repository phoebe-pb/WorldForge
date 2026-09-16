import { FormEvent, useEffect, useMemo, useState } from "react";
import { Clock, Globe2, Lock, Mail, Plus, ShieldCheck, UserCheck, Users, X } from "lucide-react";

import { PendingInvitation, UserSearchResult, World, WorldMember, WorldRole, WorldVisibility } from "../types";
import { ROLE_PRIORITY, formatRole, formatVisibility } from "../utils/format";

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
  const visibilityOptions: { value: WorldVisibility; title: string; description: string; icon: typeof Lock; disabled?: boolean }[] = [
    {
      value: "private",
      title: "Private",
      description: "Only the original owner can access this world.",
      icon: Lock,
      disabled: world.role !== "owner",
    },
    {
      value: "private_group",
      title: "Private Group",
      description: "Invite editors and co-owners by registered email.",
      icon: Users,
    },
    {
      value: "public_view",
      title: "Public View",
      description: "Everyone can view. Contributions stay closed.",
      icon: Globe2,
    },
    {
      value: "public_collaborate",
      title: "Public Collaborate",
      description: "Everyone can view. Viewers may request editor access; co-owners can be invited.",
      icon: UserCheck,
    },
  ];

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
              <strong>{formatVisibility(visibility)}</strong>
              <span>{members.length} direct member{members.length === 1 ? "" : "s"} · {pendingInvitations.length} pending invitation{pendingInvitations.length === 1 ? "" : "s"}</span>
            </div>
          </div>

          <section className="access-panel access-visibility-panel">
            <div className="access-panel-heading">
              <h3>Visibility</h3>
              <span>{formatVisibility(visibility)}</span>
            </div>
            <div className="access-visibility-grid">
              {visibilityOptions.map((option) => {
                const Icon = option.icon;
                const isActive = visibility === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className={`access-visibility-option${isActive ? " active" : ""}`}
                    disabled={option.disabled}
                    onClick={() => onSetVisibility(option.value)}
                  >
                    <Icon size={18} />
                    <strong>{option.title}</strong>
                    <span>{option.description}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="access-panel">
            <div className="access-panel-heading">
              <h3>Current access</h3>
              <span>{visibility === "public_view" || visibility === "public_collaborate" ? "Public viewers included" : "Direct members"}</span>
            </div>
            <div className="member-list">
              {(visibility === "public_view" || visibility === "public_collaborate") && (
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

          {visibility === "private_group" || visibility === "public_collaborate" ? (
            <section className="access-panel">
              <div className="access-panel-heading">
                <h3>Invite collaborators</h3>
                <span>{visibility === "private_group" ? "Editors and co-owners" : "Co-owners"}</span>
              </div>
              {visibility === "public_collaborate" && (
                <p className="access-note">Viewers request editor access themselves. Owners and co-owners can directly invite new co-owners.</p>
              )}
              <label className="access-search-field">
                <Mail size={16} />
                <input value={inviteSearchQuery} onChange={(event) => onSetInviteSearchQuery(event.target.value)} placeholder="Search registered users by email or name" />
              </label>
              <div className={`invite-grid${visibility === "public_collaborate" ? " invite-grid-single" : ""}`}>
                {visibility === "private_group" && (
                  <InvitePicker
                    candidates={editorCandidates}
                    label="Invite editors"
                    role="editor"
                    selectedEmails={editorEmails}
                    onAddInviteEmail={onAddInviteEmail}
                    onRemoveInviteEmail={onRemoveInviteEmail}
                  />
                )}
                <InvitePicker
                  candidates={coOwnerCandidates}
                  label="Invite co-owners"
                  role="co_owner"
                  selectedEmails={coOwnerEmails}
                  onAddInviteEmail={onAddInviteEmail}
                  onRemoveInviteEmail={onRemoveInviteEmail}
                />
              </div>
            </section>
          ) : (
            <section className="access-panel">
              <div className="access-panel-heading">
                <h3>{formatVisibility(visibility)}</h3>
                <span>Access rule</span>
              </div>
              <p className="access-note">
                {visibility === "private"
                  ? "Only the original owner can access this world."
                  : "Everyone can view this world, but contribution requests are disabled."}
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
