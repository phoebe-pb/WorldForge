# E6 — World Access, Roles & Collaboration

Roles are world-specific. The same registered user may be an Owner in one world, a Co-owner or Editor in another, and a Viewer in another. Backend permission checks use the user's role in the current world.

The four access modes are Public Editable, Public View-Only, Private Group, and Private. Editor access requests belong only to Public Editable worlds; invitations belong only to Private Group worlds.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E6-01 — Choose a world access mode

**Priority:** Must | **Source:** Functionality Alignment Checklist §3
**Status:** Partial

**As a world Owner, I want to choose one of four access modes, so that discovery, viewing, and collaboration follow the intended rules for my world.**

### Acceptance criteria

- [ ] **AC-E6-01-01** — Given I choose Public Editable, when the setting is active, then anyone can discover and view the world and signed-in Viewers can request Editor access.
- [ ] **AC-E6-01-02** — Given I choose Public View-Only, when the setting is active, then anyone can discover and view the world but external users cannot request Editor access or contribute changes.
- [x] **AC-E6-01-03** — Given I choose Private Group, when the setting is active, then the world is not publicly discoverable and only the Owner and accepted invitees can access it.
- [x] **AC-E6-01-04** — Given I choose Private, when the setting is active, then only the single Owner can discover, view, or edit it and collaboration controls are unavailable.
- [ ] **AC-E6-01-05** — Given I am not the Owner, when I attempt to change the access mode, then the backend refuses it.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E6-01-01 | `backend/tests/integration/test_world_access.py`<br>`backend/tests/integration/test_editor_requests.py` | Met partial criteria |
| AC-E6-01-02 | `backend/tests/integration/test_world_access.py`<br>`backend/tests/integration/test_worlds_permissions.py` | Met partial criteria |
| AC-E6-01-03 | `backend/tests/integration/test_world_access.py`<br>`backend/tests/integration/test_worlds_permissions.py` | Passed |
| AC-E6-01-04 | `backend/tests/integration/test_world_access.py` | Passed |
| AC-E6-01-05 | `backend/tests/integration/test_world_access.py` | Met partial criteria |

---

## US-E6-02 — Explore a publicly viewable world as a Guest

**Priority:** Must | **Source:** Functionality Alignment Checklist §1, §3, §18
**Status:** Partial

**As a Guest, I want to discover and view publicly accessible worlds without logging in, so that I can explore WorldForge before creating an account.**

### Acceptance criteria

- [ ] **AC-E6-02-01** — Given a world is Public Editable or Public View-Only, when I browse as a Guest, then I can discover and view its permitted world content.
- [ ] **AC-E6-02-02** — Given I am a Guest, when I view a public world, then entity, relationship, settings, proposal, and membership changes are unavailable to me.
- [ ] **AC-E6-02-03** — Given I attempt an action that requires an account, when the interface responds, then I am prompted to sign up or log in.
- [x] **AC-E6-02-04** — Given a world is Private Group or Private, when I browse as a Guest, then the world is not discoverable or viewable.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E6-02-01 | `backend/tests/integration/test_worlds_permissions.py`<br>`backend/tests/integration/test_world_access.py` | Met partial criteria |
| AC-E6-02-02 | `backend/tests/integration/test_worlds_permissions.py` | Code in progress |
| AC-E6-02-03 | `frontend/src/App.component.test.tsx` | Code in progress |
| AC-E6-02-04 | `backend/tests/integration/test_worlds_permissions.py` | Passed |

---

## US-E6-03 — Apply a separate role in each world

**Priority:** Must | **Source:** Functionality Alignment Checklist §1, §4
**Status:** Completed

**As a registered user, I want to have my role evaluated separately in each world, so that access in one world does not grant access in another.**

### Acceptance criteria

- [x] **AC-E6-03-01** — Given I am Owner of World A and Viewer of World B, when I open World B, then only Viewer permissions apply there.
- [x] **AC-E6-03-02** — Given I am Editor of World A, when I open World B where I have no membership and which is private, then my Editor role in World A grants no access.
- [x] **AC-E6-03-03** — Given my role changes in one world, when I use another world, then my role there is unchanged.
- [x] **AC-E6-03-04** — Given a protected request reaches the backend, when permission is evaluated, then it uses my current role and the request's world.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E6-03-01 | `backend/tests/unit/test_permissions.py`<br>`backend/tests/integration/test_worlds_permissions.py`<br>`backend/tests/integration/test_world_access.py` | Passed |
| AC-E6-03-02 | `backend/tests/unit/test_permissions.py`<br>`backend/tests/integration/test_worlds_permissions.py`<br>`backend/tests/integration/test_world_access.py` | Passed |
| AC-E6-03-03 | `backend/tests/unit/test_permissions.py`<br>`backend/tests/integration/test_worlds_permissions.py`<br>`backend/tests/integration/test_world_access.py` | Passed |
| AC-E6-03-04 | `backend/tests/unit/test_permissions.py`<br>`backend/tests/integration/test_worlds_permissions.py`<br>`backend/tests/integration/test_world_access.py` | Passed |

---

## US-E6-04 — Request Editor access to a Public Editable world

**Priority:** Must | **Source:** Functionality Alignment Checklist §3, §5
**Status:** Completed

**As a signed-in Viewer of a Public Editable world, I want to request Editor access, so that an Owner or Co-owner can consider allowing me to contribute.**

### Acceptance criteria

- [x] **AC-E6-04-01** — Given I am a Viewer of a Public Editable world, when I send a Request to Edit, then a pending Editor request is created for review.
- [x] **AC-E6-04-02** — Given my request is pending, when I attempt to submit an entity or relationship proposal, then I am still treated as a Viewer and the action is refused.
- [x] **AC-E6-04-03** — Given the world is Public View-Only, Private Group, or Private, when I view it, then Request to Edit is unavailable and a direct request is refused.
- [x] **AC-E6-04-04** — Given I already have a pending request or am already an Editor, when I request again, then a duplicate active request is not created.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E6-04-01 | `backend/tests/integration/test_editor_requests.py`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E6-04-02 | `backend/tests/integration/test_editor_requests.py`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E6-04-03 | `backend/tests/integration/test_editor_requests.py`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E6-04-04 | `backend/tests/integration/test_editor_requests.py`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |

---

## US-E6-05 — Review an Editor access request

**Priority:** Must | **Source:** Functionality Alignment Checklist §5
**Status:** Completed

**As an Owner or Co-owner of a Public Editable world, I want to approve or reject Editor requests, so that contribution access is granted deliberately.**

### Acceptance criteria

- [x] **AC-E6-05-01** — Given a Viewer has a pending request, when I am authorised to review it, then I can see the requester and make an approval decision.
- [x] **AC-E6-05-02** — Given I approve the request, when the decision is saved, then the requester becomes an Editor in that world.
- [x] **AC-E6-05-03** — Given I reject the request, when the decision is saved, then the requester remains a Viewer.
- [x] **AC-E6-05-04** — Given I am not an Owner or Co-owner of that world, when I submit a decision, then the backend refuses it.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E6-05-01 | `backend/tests/integration/test_editor_requests.py`<br>`frontend/src/views/Notifications.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E6-05-02 | `backend/tests/integration/test_editor_requests.py`<br>`frontend/src/views/Notifications.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E6-05-03 | `backend/tests/integration/test_editor_requests.py`<br>`frontend/src/views/Notifications.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E6-05-04 | `backend/tests/integration/test_editor_requests.py`<br>`frontend/src/views/Notifications.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |

---

## US-E6-06 — Invite a Private Group collaborator

**Priority:** Must | **Source:** Functionality Alignment Checklist §3, §6
**Status:** Partial

**As a Private Group world Owner, I want to invite a user as an Editor or Co-owner, so that selected people can collaborate in my private workspace.**

### Acceptance criteria

- [x] **AC-E6-06-01** — Given the world is Private Group, when I invite a registered user, then I must assign either Editor or Co-owner to the invitation.
- [x] **AC-E6-06-02** — Given the invitation is pending, when the invitee has not accepted it, then they are not yet an active world member.
- [x] **AC-E6-06-03** — Given the invitee accepts, when acceptance completes, then they become a member with the invited role and can access the world.
- [x] **AC-E6-06-04** — Given the invitee rejects or does not accept, when access is checked, then the invitation alone does not grant world membership.
- [ ] **AC-E6-06-05** — Given the world is Private or I am not its Owner, when I attempt to invite a collaborator, then the backend refuses it.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E6-06-01 | `backend/tests/integration/test_world_access.py`<br>`backend/tests/integration/test_notifications.py`<br>`frontend/src/components/AccessModal.component.test.tsx` | Passed |
| AC-E6-06-02 | `backend/tests/integration/test_world_access.py`<br>`backend/tests/integration/test_notifications.py` | Passed |
| AC-E6-06-03 | `backend/tests/integration/test_notifications.py` | Passed |
| AC-E6-06-04 | `backend/tests/integration/test_notifications.py` | Passed |
| AC-E6-06-05 | `backend/tests/integration/test_world_access.py` | Met partial criteria |

---

## US-E6-07 — Accept a Private Group invitation

**Priority:** Must | **Source:** Functionality Alignment Checklist §6, §19
**Status:** Completed

**As an invited registered user, I want to accept a Private Group invitation, so that I can join the world in the assigned role.**

### Acceptance criteria

- [x] **AC-E6-07-01** — Given I have a pending invitation, when I view my relevant requests and invitations, then I can identify its world and proposed role.
- [x] **AC-E6-07-02** — Given I accept a valid invitation, when the action completes, then the world appears among the worlds I collaborate on.
- [x] **AC-E6-07-03** — Given I decline an invitation, when the action completes, then I do not receive access to the world.
- [x] **AC-E6-07-04** — Given an invitation is not addressed to my account, when I attempt to accept it, then the backend refuses it.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E6-07-01 | `backend/tests/integration/test_notifications.py`<br>`frontend/src/views/Notifications.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E6-07-02 | `backend/tests/integration/test_notifications.py`<br>`frontend/src/views/Notifications.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E6-07-03 | `backend/tests/integration/test_notifications.py`<br>`frontend/src/views/Notifications.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E6-07-04 | `backend/tests/integration/test_notifications.py`<br>`frontend/src/views/Notifications.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
---

## US-E6-08 — Manage world members

**Priority:** Must | **Source:** Functionality Alignment Checklist §2, §4
**Status:** Partial

**As a world Owner, I want to view and manage the world's members, so that collaboration access remains accurate.**

### Acceptance criteria

- [x] **AC-E6-08-01** — Given the world has members and pending invitations, when I open member management, then each user's role or pending state is shown.
- [x] **AC-E6-08-02** — Given a supported role change is allowed by the world's mode, when I confirm it, then subsequent backend requests use the new role.
- [ ] **AC-E6-08-03** — Given I remove a collaborator, when removal completes, then the user loses member access but their attributed historical contributions remain.
- [x] **AC-E6-08-04** — Given the world is Private, when I open its settings, then no Editor or Co-owner membership can be added.
- [x] **AC-E6-08-05** — Given I am not authorised to manage members, when I submit a member-management request, then the backend refuses it.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E6-08-01 | `backend/tests/integration/test_world_access.py`<br>`frontend/src/components/AccessModal.component.test.tsx` | Passed |
| AC-E6-08-02 | `backend/tests/integration/test_world_access.py`<br>`frontend/src/components/AccessModal.component.test.tsx` | Passed |
| AC-E6-08-03 | `backend/tests/integration/test_world_access.py`<br>`frontend/src/components/AccessModal.component.test.tsx` | Met partial criteria |
| AC-E6-08-04 | `backend/tests/integration/test_world_access.py`<br>`frontend/src/components/AccessModal.component.test.tsx` | Passed |
| AC-E6-08-05 | `backend/tests/integration/test_world_access.py`<br>`backend/tests/integration/test_worlds_permissions.py` | Passed |

---

## US-E6-09 — Work within world-role permissions

**Priority:** Must | **Source:** Functionality Alignment Checklist §4, §11–13
**Status:** Partial

**As a world participant, I want to work within my current world-role permissions, so that canonical content and settings are protected.**

### Acceptance criteria

- [x] **AC-E6-09-01** — Given I am an Owner, when I use the world, then I can manage settings, members, entity types, entities, relationships, proposals, version history, rollback, and applicable invitations.
- [ ] **AC-E6-09-02** — Given I am a Co-owner, when I contribute content, then collaborative changes use the proposal workflow and I may review eligible proposals from other users but not my own.
- [x] **AC-E6-09-03** — Given I am an Editor, when I contribute content, then changes are proposals and I cannot approve my own proposals.
- [ ] **AC-E6-09-04** — Given I am a Viewer, when I use the world, then I can view permitted content and use forum functions allowed by E9 but cannot submit entity or relationship changes.
- [x] **AC-E6-09-05** — Given my interface does not offer an action, when I call its backend operation directly without permission, then the backend still refuses it.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E6-09-01 | `backend/tests/unit/test_permissions.py`<br>`frontend/src/views/WorldWorkspace.component.test.tsx`<br>`backend/tests/integration/test_world_versions.py` | Passed |
| AC-E6-09-02 | `backend/tests/integration/test_entities.py`<br>`backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_entity_proposals.py` | Met partial criteria |
| AC-E6-09-03 | `backend/tests/integration/test_entity_proposals.py`<br>`backend/tests/integration/test_relationship_proposals.py` | Passed |
| AC-E6-09-04 | `backend/tests/integration/test_forums.py`<br>`backend/tests/integration/test_entities.py`<br>`backend/tests/integration/test_relationships.py` | Met partial criteria |
| AC-E6-09-05 | `backend/tests/unit/test_permissions.py`<br>`backend/tests/integration/test_entities.py`<br>`backend/tests/integration/test_relationships.py` | Passed |

### Important distinction

An Editor access request changes a Viewer into an Editor if approved. It is not an entity change proposal and does not grant contribution permission while pending.
