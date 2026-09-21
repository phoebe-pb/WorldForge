# E2 — World Creation & Management

A world is an independent workspace. Its entity types, entities, relationships, members, proposals, forum content, versions, resources, and AI context belong only to that world.
---

## US-E2-01 — Create a world

**Priority:** Must | **Source:** Functionality Alignment Checklist §2–3
**Status:** Partial

**As a registered user, I want to create a fictional world, so that I have an independent workspace for my setting.**

### Acceptance criteria
- [x] **AC-E2-01-01** — Given I am signed in, when I submit a non-blank world Name, a Description and set Visibility, then the world is created, I become its Owner, and it appears in my owned worlds.
- [ ] **AC-E2-01-02** — Given cover/image support is available and I select a supported image, when I create the world, then the image is stored as that world's cover and displayed on its world card or overview.
- [ ] **AC-E2-01-03** — Given I create a world, when I choose a Visibility, then I can select Public or Private, and it will be saved.
- [x] **AC-E2-01-04** — Given the required world Name or Description are missing, when I submit the form, then the world is not created and corresponding error messages are displayed.

---

## US-E2-02 — World Visibility


**Priority:** Must | **Source:** Functionality Alignment Checklist §3
**Status:** Partial

**As a registered user, I want to see the worlds I own or collaborate on, so that I can return to the correct workspace.**

### Acceptance criteria

- [x] **AC-E2-02-01** — Given I am the Owner, when I set the world to Public, this world will be visible to other users in World Management under All Worlds and they can browse through world content as Viewer or Guest.
- [x] **AC-E2-02-02** — Given I am the Owner, when I set the world to Private, this world will not be displayed in World Management under All Worlds, not accessible to other users for browsing content. 
- [ ] **AC-E2-02-03** — Given I am the Co-owner, when I set the world to Public, then this change will submit a Pending Proposal to other Co-owner for Review before the world becomes Public. 
- [ ] **AC-E2-02-04** — Given I am the Co-owner, when I set the world to Private, then this change will submit a Pending Proposal to other Co-owner for Review before the world becomes Private. 
- [x] **AC-E2-02-05** — Given I am not the Owner/Co-owner, when I attempt to change the Visibility, then the backend refuses it.

---

## US-E2-03 — World Collaboration Option

**Priority:** Must | **Source:** Functionality Alignment Checklist §3，§5
**Status:** Not started

**As a world Owner/Co-owner, I want to choose enable or disable Viewers to send Editor Request, so that collaboration follow the intended rules for my world.**

### Acceptance criteria

- [ ] **AC-E2-03-01** — Given I am the Owner, when I set the world Collaboration to Enabled, then the Viewer can send Editor Request to this world and participate in Discussion Forum. 
- [ ] **AC-E2-03-02** — Given I am the Owner, when I set the world Collaboration to Disabled, then Viewer cannot send Editor Request to this world nor participate in Discussion Forum. 
- [ ] **AC-E2-03-03** — Given I am the Co-owner, when I set the world Collaboration to Enabled, then this change will submit a Pending Proposal to other Co-owner for Review before the world Collaboration is Enabled. 
- [ ] **AC-E2-03-04** — Given I am the Co-owner, when I set the world Collaboration to Disabled, then this change will submit a Pending Proposal to other Co-owner for Review before the world Collaboration is Disabled. 
- [ ] **AC-E2-03-05** — Given I am not the Owner/Co-owner, when I attempt to change the world Collaboration, then the backend refuses it.

---

## US-E2-04 — View worlds I own or collaborate on

**Priority:** Must | **Source:** Functionality Alignment Checklist §2-4
**Status:** Partial

**As a registered user, I want to see the worlds I own or collaborate on and my role in each according to settings, so that I can browse worlds correctly and return to the correct workspace.**

### Acceptance criteria

- [x] **AC-E2-04-01** — Given I own one or more worlds, when I open World Management, then each owned world is grouped under “Owned by me”, displaying its Name, Description, Visibility, and my role as Owner.
- [x] **AC-E2-04-02** — Given I accepted an invitation as a Co-owner or Editor, when I open World Management, then each collaborative world is grouped under “Collaborating”, displaying its Name, Description, Visibility  and my assigned role.
- [x] **AC-E2-04-03** — Given an owned or collaborative world is visible, when I select its card or Open World action, then that world's overview opens with controls limited to my current role.
- [ ] **AC-E2-04-04** — Given my membership of a Private world was removed or a pending invitation was never accepted, when I refresh the dashboard, then the Private world is not listed as one I can access.

---

## US-E2-05 — Edit world information and settings

**Priority:** Must | **Source:** Functionality Alignment Checklist §2
**Status:** Partial

**As a world Owner/Co-owner, I want to edit my world's information, so that the workspace continues to match how the world should be presented.**

### Acceptance criteria

- [x] **AC-E2-05-01** — Given I am the Owner, when I change the world's Name, Description, supported cover image, and/or settings and select Save, then the new values are shown on the world card, overview, and settings page.
- [x] **AC-E2-05-02** — Given I am the Co-owner, when I change the world's Name, Description, supported cover image, and/or settings and select Save, then the changes will submit a Pending Proposal to other Co-owner for Review.
- [ ] **AC-E2-05-03** — Given an existing world has a Name, when I replace it with an empty or whitespace-only value and select Save, then the update is rejected, a required-name error message is displayed, and the previous Name is retained. 
- [x] **AC-E2-05-04** — Given I am not the Owner/Co-owner, when I bypass interface and submit a settings update, then the backend rejects it.

---

## US-E2-06 — Delete a world

**Priority:** Must | **Source:** Functionality Alignment Checklist §2，§4
**Status:** Partial

**As a world Owner/Co-owner, I want to delete a world I control, so that I can remove a workspace that is no longer needed.**

### Acceptance criteria

- [x] **AC-E2-06-01** — Given I am the Owner and select Delete world, when the confirmation appears, then it clearly identifies the world and warns that deletion removes its workspace content.
- [x] **AC-E2-06-02** — Given the delete confirmation is open, when I select Cancel or close it, then the world data remains unchanged.
- [x] **AC-E2-06-03** — Given I confirm deletion, when the operation completes, then the world disappears from dashboards and discovery results and its URL can no longer be opened.
- [ ] **AC-E2-06-04** — Given I am not the only Owner, when I submit a delete-world request directly, then the backend rejects it and the world remains available to authorised users.
- [ ] **AC-E2-06-05** — Given I am the Co-owner, when I go through the above Delete world procedure and confirm deletion, then a Pending Proposal will be submitted to other Co-owners for Review. 

--- 

## US-E2-07 — Keep world data isolated

**Priority:** Must | **Source:** Functionality Alignment Checklist §2，§9, §15–16
**Status:** Complete

**As a world participant, I want to keep each world's content isolated, so that information and actions from one world cannot leak into another.**

- [x] **AC-E2-07-01** — Given contents belonging to World A, when I open World B, then none of those World A records appear in World B.
- [x] **AC-E2-07-02** — Given I am editing content inside World A, when I attempt to link between content of World B and World A, then the backend validates it and the request is rejected without changing either world. 
- [x] **AC-E2-07-03** — Given I cannot access a Private or Private Group world, when I search from another world or ask its AI assistant for related content, then the inaccessible world's content are not returned or used.
