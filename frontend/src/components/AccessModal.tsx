import { FormEvent } from "react";
import { X } from "lucide-react";

import { PendingInvitation, World, WorldVisibility } from "../types";

type AccessModalProps = {
  coOwnerEmails: string;
  editorEmails: string;
  isSubmitting: boolean;
  pendingInvitations: PendingInvitation[];
  viewerEmails: string;
  visibility: WorldVisibility;
  world: World;
  onClose: () => void;
  onSetCoOwnerEmails: (value: string) => void;
  onSetEditorEmails: (value: string) => void;
  onSetViewerEmails: (value: string) => void;
  onSetVisibility: (value: WorldVisibility) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export function AccessModal({
  coOwnerEmails,
  editorEmails,
  isSubmitting,
  pendingInvitations,
  viewerEmails,
  visibility,
  world,
  onClose,
  onSetCoOwnerEmails,
  onSetEditorEmails,
  onSetViewerEmails,
  onSetVisibility,
  onSubmit,
}: AccessModalProps) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="access-title" onMouseDown={(event) => event.stopPropagation()}>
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
              <option value="private">Private world</option>
              <option value="public_view">Public View</option>
              <option value="public_collaborate">Public Collaborate</option>
            </select>
          </label>
          <label>
            Viewers
            <textarea value={viewerEmails} onChange={(event) => onSetViewerEmails(event.target.value)} placeholder="Invite viewer@example.com" />
          </label>
          <label>
            Editors
            <textarea value={editorEmails} onChange={(event) => onSetEditorEmails(event.target.value)} placeholder="Invite editor@example.com" />
          </label>
          <label>
            Co-owners
            <textarea value={coOwnerEmails} onChange={(event) => onSetCoOwnerEmails(event.target.value)} placeholder="Invite coowner@example.com" />
          </label>
          {!!pendingInvitations.length && (
            <section className="pending-invitations">
              <h3>Pending invitations</h3>
              {pendingInvitations.map((invitation) => (
                <div key={invitation.id}>
                  <span>{invitation.email}</span>
                  <small>{invitation.role.replace("_", " ")}</small>
                </div>
              ))}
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
