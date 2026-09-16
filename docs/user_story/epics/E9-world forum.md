# E9 — World-Specific Forum

A world's forum supports asynchronous discussion about proposed changes, entities, worldbuilding ideas, and collaboration decisions. Forum content belongs to one world and follows that world's access mode. A real-time chatroom is not required.

Following the detailed forum requirements in §18, a Guest may read normally visible posts in a public world but cannot create posts or replies.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E9-01 — View a world's forum

**Priority:** Must | **Source:** Functionality Alignment Checklist §18
**Status:** Target requirement — implementation verification pending

**As a user with view access to a world, I want to read its forum discussions, so that I can understand the conversations and decisions connected to that world.**

### Acceptance criteria

- [ ] Given I can view a world, when I open its forum, then I can see forum posts I am permitted to view.
- [ ] Given I am a Guest viewing a public world, when I open its forum, then I can read normally visible posts without being able to post or reply.
- [ ] Given a post belongs to World A, when I open World B's forum, then the post is not included.
- [ ] Given the world is private and I lack access, when I request its forum, then the backend refuses the request.
- [ ] Given a post is restricted to Owners, Co-owners, and Editors, when I am a Viewer or Guest, then that post is not listed or returned directly.

---

## US-E9-02 — Create a discussion post

**Priority:** Must | **Source:** Functionality Alignment Checklist §18
**Status:** Target requirement — implementation verification pending

**As a signed-in Viewer, Editor, Co-owner, or Owner, I want to create a discussion post in an accessible world, so that I can raise ideas and questions with its community.**

### Acceptance criteria

- [ ] Given I am signed in with any of the four roles and can access the world, when I submit a valid post, then it is created in that world's forum.
- [ ] Given I am a Viewer, when I create a normal forum post, then my Viewer role does not by itself prevent creation.
- [ ] Given I am a Guest, when I attempt to create a post, then creation is refused and I am prompted to sign up or log in.
- [ ] Given I cannot access the world, when I submit a post directly to the backend, then the request is refused.

---

## US-E9-03 — Reply to a discussion

**Priority:** Must | **Source:** Functionality Alignment Checklist §18
**Status:** Target requirement — implementation verification pending

**As a signed-in Viewer, Editor, Co-owner, or Owner, I want to reply to a discussion I can view, so that I can participate in the world's conversation.**

### Acceptance criteria

- [ ] Given I am signed in and can view a discussion, when I submit a valid reply, then it appears in that discussion.
- [ ] Given I am a Viewer, when I reply to a normal visible discussion, then my Viewer role does not by itself prevent the reply.
- [ ] Given I am a Guest, when I attempt to reply, then the action is refused and I am prompted to sign up or log in.
- [ ] Given I cannot view a discussion, when I submit a reply directly to the backend, then the request is refused.

---

## US-E9-04 — Restrict a discussion post to contributors

**Priority:** Should | **Source:** Functionality Alignment Checklist §18
**Status:** Optional target requirement — implementation verification pending

**As an Owner, Co-owner, or Editor, I want to make a discussion post visible only to contributor roles, so that internal collaboration can remain separate from public or Viewer discussion.**

### Acceptance criteria

- [ ] Given optional post visibility is implemented, when I create an eligible post, then I can choose normal visibility or contributor-only visibility.
- [ ] Given a post is contributor-only, when an Owner, Co-owner, or Editor with world access opens the forum, then the post can be viewed and replied to.
- [ ] Given a post is contributor-only, when a Viewer or Guest lists, searches, or directly requests it, then the post is not disclosed.
- [ ] Given I am a Viewer, when I create a post, then contributor-only visibility is not offered and cannot be set through a direct backend request.

### Explicit non-requirement

- A real-time chatroom.
