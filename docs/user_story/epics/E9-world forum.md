# E9 — World-Specific Forum

Forum access requires authentication. Members with Owner, Co-owner, Editor, or Viewer access can use the forum according to their role. A Guest can read normally visible discussions in an accessible public world. Creating posts or replies requires sign-in. Signed-in users can participate according to their role and each post's visibility.

---

## US-E9-01 — View a world's forum

**Priority:** Must | **Source:** Functionality Alignment Checklist §18
**Status:** Completed

**As a guest or signed-in user with access to the world, I want to read that world’s forum, so that I can follow that world’s discussions.**

### Acceptance criteria

- [x] **AC-E9-01-01** — Given I can access a world, when its forum opens, then threads and replies visible to my role are returned.
- [x] **AC-E9-01-02** — Given I am a Guest viewing a public world, when its forum opens, then I can read Public discussions.
- [x] **AC-E9-01-03** — Given a thread belongs to World A, when World B's forum opens, then that thread is not returned.

---

## US-E9-02 — Create a discussion post

**Priority:** Must | **Source:** Functionality Alignment Checklist §18
**Status:** Partial

**As a signed-in Viewer, Editor, Co-owner, or Owner, I want to create a discussion post, so that I can participate in the world's forum.**

### Acceptance criteria

- [x] **AC-E9-02-01** — Given an Owner, Co-owner, or Editor submits a valid post, when they choose Public or Editor Visible Only, then the post is created with that visibility.
- [ ] **AC-E9-02-02** — Given a Viewer submits a valid post, when creation succeeds, then the post is created as Public.
- [x] **AC-E9-02-03** — Given a Viewer attempts to set Editor Visible Only, when the request is submitted, then the backend refuses that visibility.
- [x] **AC-E9-02-04** — Given a Guest attempts to create a post, when the action is selected, then no post is created and sign-up or login is requested.
- [x] **AC-E9-02-05** — Given a user cannot access the world, when post creation is requested, then the backend refuses it.

---

## US-E9-03 — Reply to a discussion

**Priority:** Must | **Source:** Functionality Alignment Checklist §18
**Status:** Partial

**As a signed-in Owner, Co-owner, Editor, or Viewer with access to a visible forum thread, I want to submit a reply, so that I can participate in that world’s discussion.**

### Acceptance criteria

- [x] **AC-E9-03-01** — Given a signed-in Owner, Co-owner, Editor, or Viewer can view a discussion thread, when a non-blank reply is submitted, then the reply is added to that thread.
- [x] **AC-E9-03-02** — Given a signed-in Viewer can view a normal forum thread, when the Viewer submits a non-blank reply, then the reply is accepted.
- [ ] **AC-E9-03-03** — Given a signed-in user cannot view a discussion thread, when the user submits a reply directly to the backend, then the request is rejected and the thread is unchanged.
- [ ] **AC-E9-03-04** — Given a Guest attempts to reply, when the action is selected, then no reply is created and sign-up or login is requested.
- [ ] **AC-E9-03-05** — Given a Viewer cannot view an Editor Visible Only post, when the Viewer submits a reply directly, then the backend refuses it.

---

### Explicit non-requirement

- A real-time chatroom.
