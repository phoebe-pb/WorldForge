import { FormEvent, useMemo, useState } from "react";
import { Clock, Globe2, MoreHorizontal, ShieldCheck, Users, X } from "lucide-react";

import { PendingInvitation, UserSearchResult, World, WorldMember, WorldRole, WorldVisibility } from "../types";
import { UserSearchCombobox } from "./UserSearchCombobox";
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
  currentUserEmail: string;
  editorEmails: string[];
  viewerEmails: string[];
  isSubmitting: boolean;
  members: WorldMember[];
  invitations: PendingInvitation[];
  visibility: WorldVisibility;
  world: World;
  onAddInviteEmail: (role: WorldRole, email: string) => void;
  onClose: () => void;
  onRemoveInviteEmail: (role: WorldRole, email: string) => void;
  onSearchUsers: (query: string) => Promise<UserSearchResult[]>;
  onSetMemberRole: (email: string, role: WorldRole | "remove") => void;
  onSetVisibility: (value: WorldVisibility) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export function AccessModal({
  coOwnerEmails,
  currentUserEmail,
  editorEmails,
  viewerEmails,
  isSubmitting,
  members,
  invitations,
  visibility,
  world,
  onAddInviteEmail,
  onClose,
  onRemoveInviteEmail,
  onSearchUsers,
  onSetMemberRole,
  onSetVisibility,
  onSubmit,
}: AccessModalProps) {
  const [invitationRole, setInvitationRole] = useState<"editor" | "co_owner">("editor");
  const [openMemberMenuEmail, setOpenMemberMenuEmail] = useState<string | null>(null);
  const worldVisibility = getWorldVisibilitySetting(visibility);
  const collaboration = getWorldCollaborationSetting(visibility);
  const isOwner = world.role === "owner";
  const isCoOwner = world.role === "co_owner";
  const pendingInvitations = invitations.filter((invitation) => invitation.status === "pending");
  const memberEmails = useMemo(() => new Set(members.map((member) => member.email)), [members]);
  const memberRoles = useMemo(
    () => new Map(members.map((member) => [member.email.toLowerCase(), member.role])),
    [members],
  );

  function setWorldVisibility(value: WorldVisibilitySetting) {
    onSetVisibility(toWorldAccessMode(value, collaboration));
  }

  function setCollaboration(value: WorldCollaborationSetting) {
    onSetVisibility(toWorldAccessMode(worldVisibility, value));
  }

  function changeMemberRole(email: string, role: WorldRole | "remove") {
    onSetMemberRole(email, role);
    setOpenMemberMenuEmail(null);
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
    viewerEmails.forEach((email) => record(email, "viewer"));
    editorEmails.forEach((email) => record(email, "editor"));
    coOwnerEmails.forEach((email) => record(email, "co_owner"));
    return priorities;
  }, [members, pendingInvitations, viewerEmails, editorEmails, coOwnerEmails]);

  const invitationExcludedEmails = useMemo(() => {
    const minimumPriority = ROLE_PRIORITY[invitationRole];
    return new Set(
      Array.from(highestKnownPriority.entries())
        .filter(([, priority]) => priority >= minimumPriority)
        .map(([email]) => email),
    );
  }, [highestKnownPriority, invitationRole]);
  const invitationEmails = (invitationRole === "editor" ? editorEmails : coOwnerEmails)
    .filter((email) => !memberEmails.has(email));
  const queuedInvitationCount = [...editorEmails, ...coOwnerEmails]
    .filter((email) => !memberEmails.has(email)).length;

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
                <select disabled={!isOwner} value={worldVisibility} onChange={(event) => setWorldVisibility(event.target.value as WorldVisibilitySetting)}>
                  <option value="public">Public</option>
                  <option value="private" disabled={world.role !== "owner" && collaboration === "disabled"}>Private</option>
                </select>
                <small>{!isOwner ? "Only the owner can change visibility." : worldVisibility === "public" ? "Anyone on the platform can view this world." : "Only the owner and invited collaborators can view this world."}</small>
              </label>
              <label className="access-setting-field">
                <span><Users size={16} />Collaboration</span>
                <select disabled={!isOwner} value={collaboration} onChange={(event) => setCollaboration(event.target.value as WorldCollaborationSetting)}>
                  <option value="enabled">Enabled</option>
                  <option value="disabled" disabled={world.role !== "owner" && worldVisibility === "private"}>Disabled</option>
                </select>
                <small>{!isOwner ? "Only the owner can change collaboration settings." : collaboration === "enabled" ? "Editors and co-owners can contribute to this world." : "Contribution and collaborator invitations are closed."}</small>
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
                  <div className="member-access-summary">
                    <small className="member-role-badge">{formatRole(member.role)}</small>
                    {member.role !== "owner" &&
                      member.email.toLowerCase() !== currentUserEmail.toLowerCase() &&
                      (isOwner || (isCoOwner && (member.role === "editor" || member.role === "viewer"))) && (
                        <div className="member-role-actions">
                          <button
                            type="button"
                            className="member-actions-button"
                            aria-label={`Manage access for ${member.email}`}
                            aria-haspopup="menu"
                            aria-expanded={openMemberMenuEmail === member.email}
                            onClick={() => setOpenMemberMenuEmail((current) => current === member.email ? null : member.email)}
                          >
                            <MoreHorizontal size={18} />
                          </button>
                          {openMemberMenuEmail === member.email && (
                            <div className="member-actions-menu" role="menu" aria-label={`Access actions for ${member.email}`}>
                              {collaboration === "enabled" && member.role === "viewer" && (
                                <button type="button" role="menuitem" onClick={() => changeMemberRole(member.email, "editor")}>Upgrade to editor</button>
                              )}
                              {isOwner && collaboration === "enabled" && (member.role === "viewer" || member.role === "editor") && (
                                <button type="button" role="menuitem" onClick={() => changeMemberRole(member.email, "co_owner")}>Upgrade to co-owner</button>
                              )}
                              {isOwner && member.role === "co_owner" && (
                                <button type="button" role="menuitem" onClick={() => changeMemberRole(member.email, "editor")}>Downgrade to editor</button>
                              )}
                              {((isOwner && member.role !== "viewer") || (isCoOwner && member.role === "editor")) && (
                                <button type="button" role="menuitem" onClick={() => changeMemberRole(member.email, "viewer")}>Downgrade to viewer</button>
                              )}
                              {isOwner && <button type="button" role="menuitem" className="member-remove-action" onClick={() => changeMemberRole(member.email, "remove")}>Remove access</button>}
                            </div>
                          )}
                        </div>
                      )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {!!invitations.length && (
            <section className="access-panel">
              <div className="access-panel-heading">
                <h3>Invitation activity</h3>
                <span>{invitations.length}</span>
              </div>
              <div className="invitation-list">
                {invitations.map((invitation) => (
                  <div key={invitation.id} className="invitation-row">
                    <span className="invitation-recipient"><Clock size={15} />{invitation.email}</span>
                    <span className="invitation-sent-at">Sent {formatInvitationDate(invitation.created_at)}</span>
                    <small className={`invitation-status ${invitation.status}`}>{invitation.status}</small>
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
                <span>{queuedInvitationCount} queued</span>
              </div>
              <label className="access-setting-field access-invitation-role">
                <span>Invitation role</span>
                <select value={isOwner ? invitationRole : "editor"} onChange={(event) => setInvitationRole(event.target.value as "editor" | "co_owner")}>
                  <option value="editor">Invite Editor</option>
                  {isOwner && <option value="co_owner">Invite Co-owner</option>}
                </select>
                <small>{isOwner ? "Choose the permission level new collaborators receive after accepting." : "Co-owners can invite editors; only the owner can invite co-owners."}</small>
              </label>
              <div className="invite-grid invite-grid-single">
                <InvitePicker
                  excludedEmails={invitationExcludedEmails}
                  memberRoles={memberRoles}
                  label={invitationRole === "editor" ? "Invite editors" : "Invite co-owners"}
                  role={invitationRole}
                  searchUsers={onSearchUsers}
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

function formatInvitationDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function InvitePicker({
  excludedEmails,
  label,
  memberRoles,
  role,
  searchUsers,
  selectedEmails,
  onAddInviteEmail,
  onRemoveInviteEmail,
}: {
  excludedEmails: Set<string>;
  label: string;
  memberRoles: Map<string, WorldRole>;
  role: WorldRole;
  searchUsers: (query: string) => Promise<UserSearchResult[]>;
  selectedEmails: string[];
  onAddInviteEmail: (role: WorldRole, email: string) => void;
  onRemoveInviteEmail: (role: WorldRole, email: string) => void;
}) {
  return (
    <div className="invite-picker">
      <span className="invite-picker-label">{label}</span>
      <UserSearchCombobox
        ariaLabel={label}
        excludedEmails={excludedEmails}
        getCandidateBadge={(user) => {
          const currentRole = memberRoles.get(user.email.toLowerCase());
          if (!currentRole) return null;
          return {
            label: "Auto-approved",
            description: `${user.email} already has ${formatRole(currentRole)} access. Saving applies this role change immediately without sending an invitation.`,
          };
        }}
        placeholder="Search and select a registered user"
        searchUsers={searchUsers}
        onSelect={(email) => onAddInviteEmail(role, email)}
      />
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
