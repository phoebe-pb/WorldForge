import { FormEvent, useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";

import { PendingInvitation, UserSearchResult, World, WorldMember, WorldRole, WorldVisibility } from "../types";
import { formatRole, formatVisibility } from "../utils/format";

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
  const selectedEmails = useMemo(
    () => new Set([...editorEmails, ...coOwnerEmails]),
    [coOwnerEmails, editorEmails],
  );
  const unavailableEmails = useMemo(
    () =>
      new Set([
        ...members.map((member) => member.email),
        ...pendingInvitations.map((invitation) => invitation.email),
      ]),
    [members, pendingInvitations],
  );
  const candidates = inviteCandidates.filter(
    (user) => !selectedEmails.has(user.email) && !unavailableEmails.has(user.email),
  );

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal wide-modal" role="dialog" aria-modal="true" aria-labelledby="access-title" onMouseDown={(event) => event.stopPropagation()}>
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
          <label>
            Visibility
            <select value={visibility} onChange={(event) => onSetVisibility(event.target.value as WorldVisibility)}>
              <option value="private" disabled={world.role !== "owner"}>Private world</option>
              <option value="private_group">Private Group</option>
              <option value="public_view">Public View</option>
              <option value="public_collaborate">Public Collaborate</option>
            </select>
          </label>

          <section className="access-panel">
            <h3>Current access</h3>
            <div className="member-list">
              {(visibility === "public_view" || visibility === "public_collaborate") && (
                <div className="member-row">
                  <span>Everyone</span>
                  <small>viewer</small>
                </div>
              )}
              {members.map((member) => (
                <div key={`${member.email}-${member.role}`} className="member-row">
                  <span>{member.email}</span>
                  <small>{formatRole(member.role)}</small>
                </div>
              ))}
            </div>
          </section>

          {!!pendingInvitations.length && (
            <section className="access-panel">
              <h3>Pending invitations</h3>
              <div className="member-list">
                {pendingInvitations.map((invitation) => (
                  <div key={invitation.id} className="member-row">
                    <span>{invitation.email}</span>
                    <small>{formatRole(invitation.role)}</small>
                  </div>
                ))}
              </div>
            </section>
          )}

          {visibility === "private_group" ? (
            <section className="access-panel">
              <h3>Invite private-group collaborators</h3>
              <input value={inviteSearchQuery} onChange={(event) => onSetInviteSearchQuery(event.target.value)} placeholder="Search registered users by email or name" />
              <div className="invite-grid">
                <InvitePicker
                  candidates={candidates}
                  label="Invite editors"
                  role="editor"
                  selectedEmails={editorEmails}
                  onAddInviteEmail={onAddInviteEmail}
                  onRemoveInviteEmail={onRemoveInviteEmail}
                />
                <InvitePicker
                  candidates={candidates}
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
              <h3>{formatVisibility(visibility)}</h3>
              <p className="access-note">
                {visibility === "private"
                  ? "Only the original owner can access this world."
                  : visibility === "public_collaborate"
                    ? "Everyone can view this world. Registered viewers request editor access for contributions."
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
