# E2 — World Creation & Management & Visibility

A world is an independent workspace. Its entity types, entities, relationships, members, proposals, forum content, versions, resources, and AI context belong only to that world. Each world has two independent access settings:

- World Visibility determines who can discover and view a world. Public worlds can be discovered and accessed by registered users, while Private worlds are limited to the Owner and invited members.

- Collaboration determines whether users other than the Owner can contribute to the world. When Enabled, collaborators can be invited, and Viewers can request Editor access and participate in the Discussion Forum. When Disabled, collaborator invitations and Viewer Editor requests are closed, and Viewers cannot participate in the Discussion Forum.

---

## US-E2-01 — Create a world and set world Visibility and Collaboration

**As a registered user, I want to create a world and set world visibility, so that I have an independent workspace for my setting.**

### Acceptance criteria

- [x] **AC-E2-01-01** — Given I am signed in, when I click “Create New world”, enter a non-blank world Name, a Description and a cover image (optional), then the world is created, I become the world Owner, and the info I entered appears in my owned worlds.
- [x]  **AC-E2-01-02**— Given the world Name or Description are missing, when click “Create World”, then the world is not created and an error message is displayed.
- [x] **AC-E2-01-03** — Given I am on the “Create New World” page, then I (as the world Owner) can set World Visibility to either Public or Private.
- [x] **AC-E2-01-04** — Given I am on the “Create New World” page, then I (as the world Owner) can set Collaboration to either Enabled or Disabled.
---

## US-E2-02 — Manage world Visibility and Collaboration

**As a world Owner, I want to control who can view and contribute to my world, so that collaboration follows the intended rules for my world.**

### Acceptance criteria

- [x] **AC-E2-02-01** — Public world: Given I am the Owner, when I set World Visibility to Public, then any registered user can access and discover the world without an invitation.
- [x] **AC-E2-02-02** — Private world: Given I am the Owner, when I set World Visibility to Private, then only the Owner and invited members can access and discover the world.
- [x] **AC-E2-02-03** — Collaboration enabled: Given I am the Owner, when I enabled Collaboration, then I can invite Editor or Co-owner and Viewers can send Editor Requests to this world.
- [x] **AC-E2-02-04** — Collaboration disabled: Given I am the Owner, when I disabled Collaboration, then the invitation option is disabled, Viewers cannot send Editor requests.
---

## US-E2-03 — View my worlds

**As a world Owner, Co-owner or Editor, I want to view the worlds I own or collaborate on and my role, so that I can easily understand my access and responsibilities.**

### Acceptance criteria

- [x] **AC-E2-03-01** — Given I am the Owner or Co-owner of one or more worlds, when I open the World Management page, then each owned world is grouped under “Owned by me” and my role as Owner or Co-owner.
- [x] **AC-E2-03-02** — Given I am the Editor or Viewer of one or more worlds, when I open the World Management page, then each collaborative world is under “Collaborating” and my role as Editor or Viewer .
- [x] **AC-E2-03-03** — Given a world under “All worlds”, when I click its card, then that world's overview opens with visibility and collaboration settings, my role, Entities, Entity types and my Access; when I click “Open World”, then I am directed to the World Overview page.
- [x] **AC-E2-03-04** — Given my invitation to a world with Private visibility was removed, when I refresh the dashboard, then I cannot view and access that world.
---

## US-E2-04 — Explore public worlds

**As a Guest, I want to discover and view Public worlds, so that I can find worlds of interest and view their content.**

### Acceptance criteria

- [x] **AC-E2-04-01** — Given I am a Guest and on the log in / Register page, when I click “Explore words”, then I am directed to the Explore Worlds page, where available Public worlds are displayed with their world name and description.
- [x] **AC-E2-04-02** — Given I am a Guest and on the Explore Worlds page, when I click a world’s card, then that world's overview opens with visibility and collaboration settings, my role, Entities, Entity types and my Access; when I click “Open World”, then I am directed to the World Overview page.
---

## US-E2-05 — Manage world information and settings

**As a world Owner, I want to update or delete my world's information, so that the workspace can be updated or removed when it is no longer needed.**

### Acceptance criteria

- [x] **AC-E2-05-01** — Given I am the Owner, when I change the world's information (valid Name, Description and supported cover image) or world visibility / collaboration settings and select Save, then the new values / new settings are shown.
- [x] **AC-E2-05-02** — Given an existing world has a Name, when I replace it with an empty or whitespace-only value and select Save, then the update is rejected, a required-name error message is displayed, and the previous Name is retained.
- [x] **AC-E2-05-03** — Given I am the Owner, when I select “Delete world” then a confirmation window pops out, if I select Cancel or close it, then the world data remains unchanged; If I select “Delete world”, then the world disappear from all the world user’s dashboards.

---