# E6 — Collaborators & Permissions

A world starts as one person's. This epic covers letting other people in: who can
open a world, what each of them is allowed to do, and what it means for a world to
be public.

It also covers world-specific forum discussions and replies (FR21; report Section 2.1.4).

Roles are owner, co-owner, editor and viewer. Owners and co-owners share management
permissions, except that only the original owner can make a world fully private.

---

## US-E6-01 — Set a world's visibility

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "Creators can choose to allow community contributions"
**Status:** Done

**As a** world owner
**I want** to choose whether my world is private or public
**so that** I decide when the setting is ready to be seen.

### Acceptance criteria
- [x] Given I own the world, when I set it to private, then only people with a role in it can open it.
- [x] Given I own the world, when I set it to public, then signed-in users can open and read it.
- [x] Given a world is public, when a signed-in user without a role in it opens it, then they can read and reply in the forum but cannot change entities, relationships or world settings.
- [x] Given a world was public, when I set it back to private, then people without a role in it can no longer open or find it.

### Out of scope
- Setting visibility on individual entities. Private notes are covered separately in US-E3-11 and are not implemented.
- Unrestricted public editing. Public readers can reply in the forum; editing entities or relationships requires an editor or owner role.

---

## US-E6-02 — Read a public world without an account

**Priority:** Should | **Iteration:** 1 | **Source:** inferred
**Status:** Partial — private access is refused; public reading still requires login.

**As a** reader without an account
**I want** to read a world that has been made public
**so that** a setting can be shared with anyone.

### Acceptance criteria
- [ ] Given a world is public, when I open it while logged out, then I can read its entities and graph.
- [ ] Given I am logged out, when I look at a public world, then nothing that changes it is offered to me.
- [x] Given a world is private, when I open it while logged out, then I am refused access rather than shown that it exists.

---

## US-E6-03 — Discover public worlds

**Priority:** Could | **Iteration:** 1 | **Source:** client 12/08 — third-party creators who "use ideas of creators"
**Status:** Partial — signed-in users can browse/search public worlds; anonymous access is absent.

**As a** reader
**I want** to find worlds other people have made public
**so that** I can read settings without being sent a link.

### Acceptance criteria
- [x] Given worlds have been made public, when I browse them, then they are listed with their name and description.
- [x] Given I search public worlds by keyword, when results come back, then only public worlds are included.
- [ ] Given I select a public world, when it opens, then I can read it without an account.

---

## US-E6-04 — Invite someone to a world

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — creators have "right to edit repositories, worlds, entities"
**Status:** Partial — private-group editor/co-owner invitations work; viewer invitations and duplicate-member errors do not.

**As a** world owner
**I want** to invite someone to my world as an editor or a viewer
**so that** other people can work on the setting with me.

### Acceptance criteria
- [ ] Given I own the world, when I invite someone and choose a role, then they gain that role once they accept.
- [x] Given I have invited someone, when they accept, then the world appears in their worlds list marked as shared.
- [ ] Given someone already has a role in the world, when I invite them again, then it is rejected and I am told they are already a member.
- [x] Given I am an editor or a viewer, when I open the world, then inviting people is not offered to me.

---

## US-E6-05 — See who has access to a world

**Priority:** Must | **Iteration:** 1 | **Source:** inferred
**Status:** Partial — pending invitations are shown; members are identified by email rather than display name.

**As a** world owner
**I want** to see everyone with a role in my world
**so that** I know who can change the setting.

### Acceptance criteria
- [ ] Given a world has members, when I open its member list, then each is shown with their display name and role.
- [x] Given invitations are outstanding, when I open the member list, then those not yet accepted are shown as pending.

---

## US-E6-06 — Change a collaborator's role

**Priority:** Should | **Iteration:** 1 | **Source:** inferred
**Status:** Partial — member management is owner-only; there is no general role-change control.

**As a** world owner
**I want** to change what role someone holds
**so that** access matches what each person is doing.

### Acceptance criteria
- [ ] Given someone is a viewer, when I make them an editor, then they can create and edit entities.
- [ ] Given someone is an editor, when I make them a viewer, then they can no longer change anything.
- [x] Given I am an editor or a viewer, when I open the member list, then changing roles is not offered to me.

---

## US-E6-07 — Remove a collaborator

**Priority:** Should | **Iteration:** 1 | **Source:** inferred
**Status:** Not started — no individual member-removal endpoint or UI.

**As a** world owner
**I want** to remove someone from my world
**so that** access ends when someone leaves the project.

### Acceptance criteria
- [ ] Given someone has a role in the world, when I remove them, then they can no longer open it and it disappears from their worlds list.
- [ ] Given someone is removed, when I look at what they created, then their work stays in the world and is still attributed to them.

---

## US-E6-08 — Work within my role

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "Sub-editor needs approval from Owner"
**Status:** Partial — role-based controls work, but pending-proposal edits do not recheck the author's current world role.

**As a** world contributor
**I want** the world to only offer me what my role allows
**so that** I never attempt a change I am not permitted to make.

### Acceptance criteria
- [x] Given I am a viewer, when I open the world, then I can read and reply in the forum, but cannot create threads or change entities, relationships, members or settings.
- [x] Given I am an editor, when I open an entity, then I can create and edit content but not manage members or settings.
- [x] Given I am an owner, when I open the world, then everything in it is available to me.
- [ ] Given I do not have the role for an action, when the request reaches the server anyway, then it is refused rather than relying on the interface hiding it.

---

## US-E6-09 — Share ownership of a world

**Priority:** Should | **Iteration:** 1 | **Source:** latest client demo — co-owner permissions confirmed by the team
**Status:** Done

**As a** world owner
**I want** to make someone else a co-owner
**so that** the world does not depend on one person.

### Acceptance criteria
- [x] Given I own the world, when someone accepts my co-owner invitation, then they can manage world content, invitations and reviews.
- [x] Given a world has an owner and co-owners, when someone switches it to fully private, then only the original owner may do so.

---

## US-E6-10 — View and create world forum discussions

**Requirements:** FR21 | **Report:** 2.1.4 Discuss world content in the Forum
**Status:** Done

**As a** signed-in user with access to a world
**I want** to view its forum discussions and create discussions when my role permits
**so that** ideas and feedback remain connected to that world.

### Acceptance criteria
- [x] Given I have access to a world, when I open its forum, then discussions belonging to that world are displayed.
- [x] Given I am an owner, co-owner or editor, when I create a valid discussion, then the discussion and its initial post are stored in that world.
- [x] Given I am a viewer, when I attempt to create a discussion, then the request is refused.

---

## US-E6-11 — Reply to a world forum discussion

**Requirements:** FR21 | **Report:** 2.1.4 Discuss world content in the Forum
**Status:** Done

**As a** signed-in user with access to a world
**I want** to reply to a forum discussion
**so that** I can participate in world-specific conversations.

### Acceptance criteria
- [x] Given I have access to a discussion, including as a viewer, when I submit a valid reply, then it is stored and displayed in the same discussion.
- [x] Given I do not have access to the world, when I attempt to view a discussion or submit a reply, then the request is refused.

---

## US-E6-12 — Respect public and restricted discussion access

**Source:** team clarification — public feedback and internal discussions
**Status:** Partial — world-level forum permissions are implemented; separate public/restricted discussions within the same world are not.

**As a** world participant
**I want** public and restricted discussions to respect the agreed access rules
**so that** audience feedback and internal discussions reach the appropriate people.

### Acceptance criteria
- [x] Given I do not have access to a world, when I request its forum discussions or submit a reply, then the backend refuses access.
- [ ] Given I am authorised to create a discussion, when I choose its public or restricted audience, then that access setting is stored with the discussion.
- [ ] Given a discussion is public, when a signed-in user within its permitted audience opens it or submits a valid reply, then the action succeeds under the agreed access rules.
- [ ] Given a discussion is restricted, when a user outside its permitted audience searches or lists discussions, then that discussion is not included.
- [ ] Given a discussion is restricted, when a user outside its permitted audience requests it directly or attempts to reply, then the backend refuses access.

### Implementation gap
Current discussions inherit access from their world. The discussion model and creation form have no separate audience setting, and category labels do not enforce permissions. The permitted audience for restricted discussions must be agreed before implementation.
