# E6 — Collaborators & Permissions

A world starts as one person's. This epic covers letting other people in: who can
open a world, what each of them is allowed to do, and what it means for a world to
be public.

Roles are owner, editor and viewer. A world can have more than one owner, and owners
hold equal authority. 

---

## US-E6-01 — Set a world's visibility

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "Creators can choose to allow community contributions"

**As a** world owner
**I want** to choose whether my world is private or public
**so that** I decide when the setting is ready to be seen.

### Acceptance criteria
- [ ] Given I own the world, when I set it to private, then only people with a role in it can open it.
- [ ] Given I own the world, when I set it to public, then anyone can open and read it.
- [ ] Given a world is public, when someone without a role in it opens it, then they can read but not change anything.
- [ ] Given a world was public, when I set it back to private, then people without a role in it can no longer open or find it.

### Out of scope
- Setting visibility on individual entities. Anything an owner wants to keep unpublished goes in an entity's private notes (US-E3-11).
- Making a world public for editing. Public means readable; changing a world always requires a role in it.

---

## US-E6-02 — Read a public world without an account

**Priority:** Should | **Iteration:** 1 | **Source:** inferred

**As a** reader without an account
**I want** to read a world that has been made public
**so that** a setting can be shared with anyone.

### Acceptance criteria
- [ ] Given a world is public, when I open it while logged out, then I can read its entities and graph.
- [ ] Given I am logged out, when I look at a public world, then nothing that changes it is offered to me.
- [ ] Given a world is private, when I open it while logged out, then I am refused access rather than shown that it exists.

---

## US-E6-03 — Discover public worlds

**Priority:** Could | **Iteration:** 1 | **Source:** client 12/08 — third-party creators who "use ideas of creators"

**As a** reader
**I want** to find worlds other people have made public
**so that** I can read settings without being sent a link.

### Acceptance criteria
- [ ] Given worlds have been made public, when I browse them, then they are listed with their name and description.
- [ ] Given I search public worlds by keyword, when results come back, then only public worlds are included.
- [ ] Given I select a public world, when it opens, then I can read it without an account.

---

## US-E6-04 — Invite someone to a world

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — creators have "right to edit repositories, worlds, entities"

**As a** world owner
**I want** to invite someone to my world as an editor or a viewer
**so that** other people can work on the setting with me.

### Acceptance criteria
- [ ] Given I own the world, when I invite someone and choose a role, then they gain that role once they accept.
- [ ] Given I have invited someone, when they accept, then the world appears in their worlds list marked as shared.
- [ ] Given someone already has a role in the world, when I invite them again, then it is rejected and I am told they are already a member.
- [ ] Given I am an editor or a viewer, when I open the world, then inviting people is not offered to me.

---

## US-E6-05 — See who has access to a world

**Priority:** Must | **Iteration:** 1 | **Source:** inferred

**As a** world owner
**I want** to see everyone with a role in my world
**so that** I know who can change the setting.

### Acceptance criteria
- [ ] Given a world has members, when I open its member list, then each is shown with their display name and role.
- [ ] Given invitations are outstanding, when I open the member list, then those not yet accepted are shown as pending.

---

## US-E6-06 — Change a collaborator's role

**Priority:** Should | **Iteration:** 1 | **Source:** inferred

**As a** world owner
**I want** to change what role someone holds
**so that** access matches what each person is doing.

### Acceptance criteria
- [ ] Given someone is a viewer, when I make them an editor, then they can create and edit entities.
- [ ] Given someone is an editor, when I make them a viewer, then they can no longer change anything.
- [ ] Given I am an editor or a viewer, when I open the member list, then changing roles is not offered to me.

---

## US-E6-07 — Remove a collaborator

**Priority:** Should | **Iteration:** 1 | **Source:** inferred

**As a** world owner
**I want** to remove someone from my world
**so that** access ends when someone leaves the project.

### Acceptance criteria
- [ ] Given someone has a role in the world, when I remove them, then they can no longer open it and it disappears from their worlds list.
- [ ] Given someone is removed, when I look at what they created, then their work stays in the world and is still attributed to them.

---

## US-E6-08 — Work within my role

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "Sub-editor needs approval from Owner"

**As a** world contributor
**I want** the world to only offer me what my role allows
**so that** I never attempt a change I am not permitted to make.

### Acceptance criteria
- [ ] Given I am a viewer, when I open any part of the world, then nothing that changes it is offered to me.
- [ ] Given I am an editor, when I open an entity, then I can create and edit content but not manage members or settings.
- [ ] Given I am an owner, when I open the world, then everything in it is available to me.
- [ ] Given I do not have the role for an action, when the request reaches the server anyway, then it is refused rather than relying on the interface hiding it.

---

## US-E6-09 — Share ownership of a world

**Priority:** Should | **Iteration:** 1 | **Source:** client 12/08 — "Multiple owners = Equal authority"

**As a** world owner
**I want** to make someone else an owner too
**so that** the world does not depend on one person.

### Acceptance criteria
- [ ] Given I own the world, when I make another member an owner, then they hold the same authority as me.
- [ ] Given a world has more than one owner, when any of them acts, then no owner outranks another.