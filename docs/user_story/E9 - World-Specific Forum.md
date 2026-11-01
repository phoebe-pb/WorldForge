# E9 — World-Specific Forum

Each world has its own discussion forum. Users can only access discussions belonging to a world they are permitted to view. Public discussions are visible to every user who can access the world, including Guests in a Public world. Private discussions are visible only to Owners, Co-owners, and Editors. Creating discussions and posting replies requires a signed-in account.

---

## US-E9-01 — Browse, search and filter a world’s discussions

**As a user, I want to browse, search and filter a world’s discussions, so that I can follow conversations relevant to that world.**

### Acceptance criteria

- [x] **AC-E9-01-01** — Given I can access a world, when I open its forum, then I can see discussions visible to me, including each discussion’s title, visibility, author, reply count and latest activity time.
- [x] **AC-E9-01-02** — Given I am a Guest or Viewer, when I browse the Forum, then I can view Public discussions only.
- [x] **AC-E9-01-03** — Given I am an Owner, Co-owner or Editor, when I browse the Forum, then I can filter All / Public / Private discussions.
- [x] **AC-E9-01-04** — Given I am on the Forum page and discussions exist, when I search discussion by keyword, then matching discussions are returned based on their Title, Opening post, or Reply content.
- [x] **AC-E9-01-05** — Given I can access a discussion, when I click it, then I can see its opening post and replies from newest to oldest.

---

## US-E9-02 — Start a new discussion

**As an Owner, Co-owner, Editor, or Viewer, I want to create a discussion post, so that I can participate in the world's forum.**

### Acceptance criteria

- [x] **AC-E9-02-01** — Given I am an Owner, Co-owner or Editor, when I click “Add Discussion”, enter a non-blank Title and Opening post content, choose Public or Private visibility, and click “Create discussion”, then the discussion is created with selected visibility.
- [x] **AC-E9-02-02** — Given I am a Viewer in a Public world with public discussions, click “Add Discussion”, enter a non-blank Title and Opening post content and click “Create discussion”, then the discussion is created with its visibility set to Public.
- [x] **AC-E9-02-03** — Given I am a Guest, when I select “Add Discussion” on the Forum page, then I am prompted to register an account or sign in before continuing, and no post is created.

---

## US-E9-03 — Reply to a discussion

**As an Owner, Co-owner, Editor, or Viewer with access to a visible forum thread, I want to submit a reply, so that I can participate in that world’s discussion.**

### Acceptance criteria

- [x] **AC-E9-03-01** — Given I am an Owner, Co-owner, Editor, or Viewer viewing a discussion, when I add a non-blank reply and click “Post reply”, then my reply is added to the discussion with my identity and submission time, and the displayed Reply count is updated.
- [x] **AC-E9-03-02** — Given I am a Guest viewing a Public discussion, when I attempt to reply, then I am prompted to register an account or sign in before continuing, and no reply is created.

---