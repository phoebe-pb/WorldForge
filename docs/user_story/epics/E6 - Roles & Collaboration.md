# E6 — Roles & Collaboration

Roles are world-specific. The same registered user may be an Owner in one world, a Co-owner or Editor in another, and a Viewer in another. Backend permission checks use the user's role in the current world.

---

## US-E6-01 — Explore a publicly viewable world as a Guest

**Priority:** Must | **Source:** Functionality Alignment Checklist §1, §3
**Status:** Not started

**As a Guest, I want to discover and view publicly accessible worlds without logging in, so that I can explore WorldForge before creating an account.**

### Acceptance criteria

- [ ] **AC-E6-01-01** — Given a world is Public, when I browse as a Guest, then I can discover and view its permitted world content with Viewer permission.
- [ ] **AC-E6-01-02** — Given I attempt to create Post or reply to a Post in Discussion Forum, when the interface responds, then I am prompted to sign up or log in.
- [ ] **AC-E6-01-03** — Given a world is Private, when I browse as a Guest, then the world is not discoverable or viewable.

---

## US-E6-02 — Apply a separate role in each world

**Priority:** Must | **Source:** Functionality Alignment Checklist §1, §4
**Status:** Completed

**As a registered user, I want to have my role evaluated separately in each world, so that access in one world does not grant access in another.**

### Acceptance criteria

- [x] **AC-E6-02-01** — Given I am Owner/Co-Owner/Editor of World A and Viewer of World B, when I open World B, then only Viewer permissions apply there.
- [x] **AC-E6-02-02** — Given I am Owner/Co-Owner/Editor of World A but have no membership in Private World B, when I open World B or call its endpoints, then my World A role grants no access to World B. 
- [x] **AC-E6-02-03** — Given my role changes in one world, when I use another world, then my role there is unchanged.
- [x] **AC-E6-02-04** — Given a protected request reaches the backend, when permission is evaluated, then it uses my current role and the request's world.

---

## US-E6-03 — Request Editor access to a Public world with enabled  Collaboration

**Priority:** Must | **Source:** Functionality Alignment Checklist §3，§5
**Status:** Completed

**As a signed-in Viewer of a Public world enabled for Collaboration, I want to request Editor access, so that an Owner or Co-owner can consider allowing me to contribute.**

### Acceptance criteria

- [x] **AC-E6-03-01** — Given I am a Viewer of a Public world with enabled Collaboration, when I send a Request to Edit, then a pending Editor Request is created with my account, the world, and submission time for review from Owner/Co-Owner.
- [x] **AC-E6-03-02** — Given my Editor request is pending, when I attempt to submit any world content change proposal, then I am still treated as a Viewer and the action is refused.
- [x] **AC-E6-03-03** — Given I already have a pending Editor Request or am already an Editor, when I request again, then a duplicate active request is not created.

---

## US-E6-04 — Review an Editor access request

**Priority:** Must | **Source:** Functionality Alignment Checklist §3，§5
**Status:** Completed

**As an Owner or Co-owner of a Public Collaborate world, I want to approve or reject Editor requests, so that contribution access is granted deliberately.**

### Acceptance criteria

- [x] **AC-E6-04-01** — Given a Viewer has a pending request, when I am the Owner/Co-owner to review it, then the request shows the requester's display name/email, world, current status, and Approve/Reject options.
- [x] **AC-E6-04-02** — Given I am an Owner or Co-owner and Approve for a Pending request, when the decision is saved, then the requester becomes an Editor in that world only and the requester is informed of the decision.
- [x] **AC-E6-04-03** — Given  I am an Owner or Co-owner and Reject for a Pending request, when the decision is saved, then the requester remains a Viewer and the requester is informed of the decision.
- [x] **AC-E6-04-04** — Given I am not an Owner or Co-owner of that world, when I attempt to approve or reject the request, then the backend refuses it and the request remains Pending.

---

## US-E6-05 — Invite a collaborator

**Priority:** Must | **Source:** Functionality Alignment Checklist §4，§6
**Status:** Partial

**As a Private Group/Public Collaborate world Owner/Co-owner, I want to invite a user as an Editor or Co-owner, so that selected people can collaborate in my workspace.**

### Acceptance criteria

- [ ] **AC-E6-05-01** — Given the world has Enabled Collaboration, when I search a registered user by email and wish to invite them, then I must add them as either an Editor or a Co-owner before saving access.
- [x] **AC-E6-05-02** — Given an Editor or Co-owner invitation has been sent but not accepted, when the invitee or another user opens the world, then the invitation is shown as Pending and does not yet create active membership.
- [x] **AC-E6-05-03** — Given the invitee accept invitation, when the response is saved, then the invitee becomes a member with the invited role as Editor/Co-owner and can access the world.
- [x] **AC-E6-05-04** — Given the invitee selects Reject or leaves the invitation Pending, when access is checked, then the invitee cannot access the world with that role permission through the invitation alone.
- [x] **AC-E6-05-05** — Given I am not the world’s Owner/Co-owner, when I attempt to send the invitation, then no invitation is created and backend refuses it.
- [x] **AC-E6-05-06** — Given I try to search a registered user by email to invite them, when the email doesn’t match, then I cannot find such user and cannot send invitation. 
- [x] **AC-E6-05-07** — Given I am the Owner of a world, when I invite another user to be the Co-owner of the world, then I become a Co-owner as well. 
1
---

## US-E6-06 — Accept an invitation

**Priority:** Must | **Source:** Functionality Alignment Checklist §6
**Status:** Completed

**As an invited registered user, I want to accept an invitation to become an Editor/Co-owner of a world, so that I can join the world in the assigned role.**

### Acceptance criteria

- [x] **AC-E6-06-01** — Given my account has a Pending invitation, when I open Notifications/Invitations, then I can see the world Name, inviter, assigned Editor or Co-owner role, and Accept/Reject actions.
- [x] **AC-E6-06-02** — Given the invitation is Pending and addressed to my account, when I select Accept, then its status becomes Accepted and the world appears under the worlds I collaborate on with the assigned role.
- [x] **AC-E6-06-03** — Given the invitation is Pending and addressed to my account, when I select Reject, then its status becomes Rejected and the world is not added to my accessible worlds.
- [x] **AC-E6-06-04** — Given the invitation is addressed to another email or has already been Accepted/Rejected, when I attempt to respond to it, then the backend rejects the response and does not change my memberships.

---

## US-E6-07 — Manage world members

**Priority:** Must | **Source:** Functionality Alignment Checklist §4，§6
**Status:** Partial

**As a world Owner/Co-owner, I want to view and manage the world's members, so that collaboration access remains accurate.**

### Acceptance criteria

- [x] **AC-E6-07-01** — Given the world has members and Pending invitations, when the Owner/Co-owner opens World access, then each active member shows their display name/email and role and each invitation shows its email, intended role, and Pending status.
- [ ] **AC-E6-07-02** — Given the world Enabled Collaboration and the Owner/Co-owner changes a member from Editor to Co-owner or from Co-owner to Editor, when the change is saved (either via direct change by Owner or approved proposal by other Co-owner), then the new role controls that member's next backend request.
- [ ] **AC-E6-07-03** — Given the Owner/Co-owner removes an Editor / Co-owner, when removal completes (via direct change by Owner or approved proposal by other Co-owner), then the user loses Editor permission to a world while their earlier entities, proposals, forum posts, and version attribution remain.
- [x] **AC-E6-07-04** —  Given I am not an Owner / Co-owner, when I attempt to change Settings, then the backend rejects it and membership remains unchanged 

---

## US-E6-08 — Work within world-role permissions

**Priority:** Must | **Source:** Functionality Alignment Checklist §4, §11-13
**Status:** Partial

**As a world participant, I want to work within my current world-role permissions, so that canonical content and settings are protected.**

### Acceptance criteria

- [x] **AC-E6-08-01** — Given I am the Owner, when I open the world, then I can perform all world-specific action directly.
- [ ] **AC-E6-08-02** — Given I am a Co-owner, when I open the world, then I can perform all the world-specific action that the Owner can perform, but actions that can change the world content and/or settings (except for Discussion Forum) will become a Pending proposal for review by other Co-owner(s). 
- [ ] **AC-E6-08-03** — Given I am a Co-owner, when  a Pending proposal by Editor / Co-owner is made, then I may review those proposals but not my own. 
- [x] **AC-E6-08-04** — Given I am an Editor, when I create, update, or delete an entity or relationship, then WorldForge creates a proposal instead of changing canonical content and does not allow me to approve it.
- [ ] **AC-E6-08-05** — Given I am a Viewer, when I use the world, then I can view permitted world content and use forum functions allowed by E9 but cannot submit entity or relationship changes.
- [x] **AC-E6-08-06** — Given a role-restricted button is hidden or disabled in the interface, when I call the corresponding endpoint directly without the required world role, then the backend rejects it and no world data changes.