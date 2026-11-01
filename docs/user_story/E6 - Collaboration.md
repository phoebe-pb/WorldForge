# E6 — Collaboration

Collaboration controls how users contribute to a world through role-based access. When Collaboration is enabled, Viewers can request Editor access, Owners and Co-owners can invite and manage collaborators, and invited users can accept or decline assigned roles. Access changes apply only to the relevant world.

---

## US-E6-01 — Request Editor access to a Public world with enabled  Collaboration

**As a Viewer of a Public world enabled for Collaboration, I want to request Editor access, so that an Owner or Co-owner can consider allowing me to contribute.**

### Acceptance criteria

- [x] **AC-E6-01-01** — Given I am a Viewer of a Public world with enabled Collaboration, when I send a Request to Edit, then a pending Editor Request is created with my account, the world, and submission time for review from Owner/Co-Owner.
- [x] **AC-E6-01-02** — Given my Editor request is pending, when I access the world, then I remain a Viewer and Editor-only content actions are unavailable.
- [x] **AC-E6-01-03** — Given I already have a pending Editor Request, when I request again, then a duplicate active request is not created.

---

## US-E6-02 — Review an Editor’s access request

**As an Owner or Co-owner of a Public world enabled for Collaboration, I want to approve or reject Editor requests, so that contribution access is granted.**

### Acceptance criteria

- [x] **AC-E6-02-01** — Given I am an Owner or Co-owner and a Viewer has a pending request, when I open the “Access Request” tab on the notification page, then I can view the requester's name, email, world for request, and Accept / Decline options.
- [x] **AC-E6-02-02** — Given I am an Owner or Co-owner and Approve for a Pending request, when the decision is saved, then the requester becomes an Editor in that world only and the requester is informed of the decision.
- [x] **AC-E6-02-03** — Given  I am an Owner or Co-owner and Reject for a Pending request, when the decision is saved, then the requester remains a Viewer and the requester is informed of the decision.

---

## US-E6-03 — Invite a collaborator

**As a Collaboration-enabled world Owner/Co-owner, I want to invite a user as an Co-owner or Editor, so that selected people can collaborate in my workspace.**

### Acceptance criteria

- [x] **AC-E6-03-01** — Given the world has Enabled Collaboration and I am an Owner, then I can invite either a Co-owner or Editor and search for a registered user by email or by user name.
- [x] **AC-E6-03-02** — Given the world has Enabled Collaboration and I am a Co-owner, then I can invite a Editor and search for a registered user by email or by user name.
- [x] **AC-E6-03-03** — Given I try to search a registered user to invite them, when the email doesn’t match, then I cannot find such a user and cannot send an invitation.
- [x] **AC-E6-03-04** — Given a Co-owner or Editor invitation has been sent but not been accepted, when the invitee or another user opens the world, then the invitation is shown as Pending and does not yet create active membership.

---

## US-E6-04 — Accept or Reject an invitation

**As an invited registered user, I want to accept an invitation to become an Editor/Co-owner of a world, so that I can join the world in the assigned role.**

### Acceptance criteria

- [x] **AC-E6-04-01** — Given my account has a Pending invitation, when I open Notifications page and click the “Invitations” tab, then I can see the world Name, inviter, invited role, and Accept/Decline actions.
- [x] **AC-E6-04-02** — Given my account has a Pending invitation, when I select Accept, then its status becomes Accepted and the world appears under the worlds I collaborate on with the assigned role.
- [x] **AC-E6-04-03** — Given my account has a Pending invitation, when I select Reject, then its status becomes Rejected and the world is not added to the world I collaborate on.

---

## US-E6-05 — Manage existing collaborator access

**As a world Owner/Co-owner, I want to view and manage (upgrade / down the world's members, so that collaboration access remains accurate.**

### Acceptance criteria

- [x] **AC-E6-05-01** — Given I am an Owner / Co-owner of a collaboration enabled world, when I click “Manage Access”, then I can see each collaborator’s name/email and current role.
- [x] **AC-E6-05-02** — Given I am an Owner of a collaboration enabled world, when I Downgrade a member to Editor / Viewer or Upgrade a member to Co-owner and click “Save access”, then the collaborator receives the permissions of the new role.
- [x] **AC-E6-05-03** — Given I am a Co-owner of a collaboration enabled world, when I Downgrade an Editor to Viewer and click “Save access”, then the collaborator receives the permissions of the new role.
- [x] **AC-E6-05-04** — Given I am an Owner / Co-owner of a collaboration enabled world, when I click “Manage Access” and Remove access of a member, then the user loses collaborative permission to a world while their contributions to the world remains.

---
