# E6 — World Access, Roles & Collaboration

Roles are world-specific. The same registered user may be an Owner in one world, a Co-owner or Editor in another, and a Viewer in another. Backend permission checks use the user's role in the current world.

The four access modes are Public Editable, Public View-Only, Private Group, and Private. Editor access requests belong only to Public Editable worlds; invitations belong only to Private Group worlds.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E6-01 — Choose a world access mode

**Priority:** Must | **Source:** Functionality Alignment Checklist §3
**Status:** Target requirement — implementation verification pending

**As a world Owner, I want to choose one of four access modes, so that discovery, viewing, and collaboration follow the intended rules for my world.**

### Acceptance criteria

- [ ] Given I choose Public Editable, when the setting is active, then anyone can discover and view the world and signed-in Viewers can request Editor access.
- [ ] Given I choose Public View-Only, when the setting is active, then anyone can discover and view the world but external users cannot request Editor access or contribute changes.
- [ ] Given I choose Private Group, when the setting is active, then the world is not publicly discoverable and only the Owner and accepted invitees can access it.
- [ ] Given I choose Private, when the setting is active, then only the single Owner can discover, view, or edit it and collaboration controls are unavailable.
- [ ] Given I am not the Owner, when I attempt to change the access mode, then the backend refuses it.

---

## US-E6-02 — Explore a publicly viewable world as a Guest

**Priority:** Must | **Source:** Functionality Alignment Checklist §1, §3, §18
**Status:** Target requirement — implementation verification pending

**As a Guest, I want to discover and view publicly accessible worlds without logging in, so that I can explore WorldForge before creating an account.**

### Acceptance criteria

- [ ] Given a world is Public Editable or Public View-Only, when I browse as a Guest, then I can discover and view its permitted world content.
- [ ] Given I am a Guest, when I view a public world, then entity, relationship, settings, proposal, and membership changes are unavailable to me.
- [ ] Given I attempt an action that requires an account, when the interface responds, then I am prompted to sign up or log in.
- [ ] Given a world is Private Group or Private, when I browse as a Guest, then the world is not discoverable or viewable.

---

## US-E6-03 — Apply a separate role in each world

**Priority:** Must | **Source:** Functionality Alignment Checklist §1, §4
**Status:** Target requirement — implementation verification pending

**As a registered user, I want to have my role evaluated separately in each world, so that access in one world does not grant access in another.**

### Acceptance criteria

- [ ] Given I am Owner of World A and Viewer of World B, when I open World B, then only Viewer permissions apply there.
- [ ] Given I am Editor of World A, when I open World B where I have no membership and which is private, then my Editor role in World A grants no access.
- [ ] Given my role changes in one world, when I use another world, then my role there is unchanged.
- [ ] Given a protected request reaches the backend, when permission is evaluated, then it uses my current role and the request's world.

---

## US-E6-04 — Request Editor access to a Public Editable world

**Priority:** Must | **Source:** Functionality Alignment Checklist §3, §5
**Status:** Target requirement — implementation verification pending

**As a signed-in Viewer of a Public Editable world, I want to request Editor access, so that an Owner or Co-owner can consider allowing me to contribute.**

### Acceptance criteria

- [ ] Given I am a Viewer of a Public Editable world, when I send a Request to Edit, then a pending Editor request is created for review.
- [ ] Given my request is pending, when I attempt to submit an entity or relationship proposal, then I am still treated as a Viewer and the action is refused.
- [ ] Given the world is Public View-Only, Private Group, or Private, when I view it, then Request to Edit is unavailable and a direct request is refused.
- [ ] Given I already have a pending request or am already an Editor, when I request again, then a duplicate active request is not created.

---

## US-E6-05 — Review an Editor access request

**Priority:** Must | **Source:** Functionality Alignment Checklist §5
**Status:** Target requirement — implementation verification pending

**As an Owner or Co-owner of a Public Editable world, I want to approve or reject Editor requests, so that contribution access is granted deliberately.**

### Acceptance criteria

- [ ] Given a Viewer has a pending request, when I am authorised to review it, then I can see the requester and make an approval decision.
- [ ] Given I approve the request, when the decision is saved, then the requester becomes an Editor in that world.
- [ ] Given I reject the request, when the decision is saved, then the requester remains a Viewer.
- [ ] Given I am not an Owner or Co-owner of that world, when I submit a decision, then the backend refuses it.

---

## US-E6-06 — Invite a Private Group collaborator

**Priority:** Must | **Source:** Functionality Alignment Checklist §3, §6
**Status:** Target requirement — implementation verification pending

**As a Private Group world Owner, I want to invite a user as an Editor or Co-owner, so that selected people can collaborate in my private workspace.**

### Acceptance criteria

- [ ] Given the world is Private Group, when I invite a registered user, then I must assign either Editor or Co-owner to the invitation.
- [ ] Given the invitation is pending, when the invitee has not accepted it, then they are not yet an active world member.
- [ ] Given the invitee accepts, when acceptance completes, then they become a member with the invited role and can access the world.
- [ ] Given the invitee rejects or does not accept, when access is checked, then the invitation alone does not grant world membership.
- [ ] Given the world is Private or I am not its Owner, when I attempt to invite a collaborator, then the backend refuses it.

---

## US-E6-07 — Accept a Private Group invitation

**Priority:** Must | **Source:** Functionality Alignment Checklist §6, §19
**Status:** Target requirement — implementation verification pending

**As an invited registered user, I want to accept a Private Group invitation, so that I can join the world in the assigned role.**

### Acceptance criteria

- [ ] Given I have a pending invitation, when I view my relevant requests and invitations, then I can identify its world and proposed role.
- [ ] Given I accept a valid invitation, when the action completes, then the world appears among the worlds I collaborate on.
- [ ] Given I decline an invitation, when the action completes, then I do not receive access to the world.
- [ ] Given an invitation is not addressed to my account, when I attempt to accept it, then the backend refuses it.

---

## US-E6-08 — Manage world members

**Priority:** Must | **Source:** Functionality Alignment Checklist §2, §4
**Status:** Target requirement — implementation verification pending

**As a world Owner, I want to view and manage the world's members, so that collaboration access remains accurate.**

### Acceptance criteria

- [ ] Given the world has members and pending invitations, when I open member management, then each user's role or pending state is shown.
- [ ] Given a supported role change is allowed by the world's mode, when I confirm it, then subsequent backend requests use the new role.
- [ ] Given I remove a collaborator, when removal completes, then the user loses member access but their attributed historical contributions remain.
- [ ] Given the world is Private, when I open its settings, then no Editor or Co-owner membership can be added.
- [ ] Given I am not authorised to manage members, when I submit a member-management request, then the backend refuses it.

---

## US-E6-09 — Work within world-role permissions

**Priority:** Must | **Source:** Functionality Alignment Checklist §4, §11–13
**Status:** Target requirement — implementation verification pending

**As a world participant, I want to work within my current world-role permissions, so that canonical content and settings are protected.**

### Acceptance criteria

- [ ] Given I am an Owner, when I use the world, then I can manage settings, members, entity types, entities, relationships, proposals, version history, rollback, and applicable invitations.
- [ ] Given I am a Co-owner, when I contribute content, then collaborative changes use the proposal workflow and I may review eligible proposals from other users but not my own.
- [ ] Given I am an Editor, when I contribute content, then changes are proposals and I cannot approve my own proposals.
- [ ] Given I am a Viewer, when I use the world, then I can view permitted content and use forum functions allowed by E9 but cannot submit entity or relationship changes.
- [ ] Given my interface does not offer an action, when I call its backend operation directly without permission, then the backend still refuses it.

### Important distinction

An Editor access request changes a Viewer into an Editor if approved. It is not an entity change proposal and does not grant contribution permission while pending.
