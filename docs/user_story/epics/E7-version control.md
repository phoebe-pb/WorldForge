# E7 — Version Control
 
A world with several contributors needs a way to keep changes accountable: an owner
reviews what editors submit, every change leaves a trail, and a bad edit can be
undone. This epic covers review, history and concurrent editing.
 
---
 
## US-E7-01 — Submit a change for approval
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "Sub-editor needs approval from Owner"
**Status:** Partial — submissions appear in Pull Requests, but entity details have no awaiting-review indicator.
 
**As an** editor
**I want** my changes to go to the owner for review
**so that** the owner keeps final say over the world.
 
### Acceptance criteria
- [x] Given I am an editor, when I save a change to an entity, then it is recorded as pending and the entity still shows its current content to everyone else.
- [ ] Given I have submitted a change, when I look at the entity, then I can see my own submission is awaiting review.
- [x] Given I am an owner, when I save a change, then it takes effect immediately without review.
---
 
## US-E7-02 — See changes waiting for review
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "Review in process"
**Status:** Done
 
**As a** world owner
**I want** to see everything waiting for my review in one place
**so that** nothing sits unnoticed.
 
### Acceptance criteria
- [x] Given changes are pending, when I open the review queue, then each is listed with the entity, who submitted it and when.
- [x] Given nothing is pending, when I open the review queue, then I am told it is empty.
- [x] Given I open a pending change, when it loads, then I can see what it would change before deciding.
---
 
## US-E7-03 — Approve or reject a change
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "Sub-editor needs approval from Owner"
**Status:** Done
 
**As a** world owner
**I want** to approve or reject each submitted change
**so that** only what belongs in the world becomes part of it.
 
### Acceptance criteria
- [x] Given a change is pending, when I approve it, then it takes effect and appears in the entity's history.
- [x] Given a change is pending, when I reject it, then the entity is unchanged and the submitter is told.
- [x] Given a change has been approved or rejected, when I return to the review queue, then it is no longer waiting there.
### Requires clarification
- Whether an owner can edit a submitted change before approving it, rather than only accepting or rejecting it as it stands.
---
 
## US-E7-04 — See an entity's history
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "Github repo for each world"
**Status:** Partial — explicit saves/approved changes snapshot each entity; history shows authors, dates and summaries, but cannot open a complete snapshot.
 
**As a** world contributor
**I want** to see how an entity has changed over time
**so that** I can tell who changed what, and when.
 
### Acceptance criteria
- [x] Given an entity has been edited, when I open its history, then each version is listed with who saved it and when.
- [ ] Given I select a version, when it opens, then I can read the entity as it stood at that point.
- [x] Given an entity has never been edited since creation, when I open its history, then only its creation is listed.
- [x] Given an entity has more than three saved versions, when I open its history, then only the latest three versions are retained (client reply).

---
 
## US-E7-05 — Compare a version with the current one
 
**Priority:** Should | **Iteration:** 1 | **Source:** inferred
**Status:** Not started — proposal comparisons exist, but historical-version comparisons do not.
 
**As a** world contributor
**I want** to see what is different between an old version and the current one
**so that** I can tell what a change actually did.
 
### Acceptance criteria
- [ ] Given I select a version from the history, when I compare it with the current one, then the fields that differ are shown side by side.
- [ ] Given nothing differs between the two, when I compare them, then I am told they are identical.
---
 
## US-E7-06 — Restore an earlier version
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — demo: owner rolls back a mistake
**Status:** Not started — no restore endpoint or history action.
 
**As a** world owner
**I want** to restore an entity to an earlier version
**so that** a bad edit can be undone.
 
### Acceptance criteria
- [ ] Given I open a version from the history, when I restore it, then the entity returns to that content.
- [ ] Given I have restored a version, when I open the history, then the restore is recorded as a new entry rather than erasing what came after it.
- [ ] Given I am an editor rather than an owner, when I open the history, then restoring is not offered to me.
### Requires clarification
- Whether restoring is limited to owners, or whether an editor can propose a restore that goes to the review queue like any other change.
---
 
## US-E7-07 — Not have my edit silently overwritten
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "Lock"
**Status:** Partial — proposals have merge-conflict handling; direct entity saves lack stale-version checks and comparison UI.
 
**As a** world contributor
**I want** to be told when someone else has changed an entity while I was editing it
**so that** no one's work is lost without anyone noticing.
 
### Acceptance criteria
- [ ] Given someone else has saved the entity since I opened it, when I save, then my save is refused and I am told the entity has changed.
- [ ] Given my save was refused, when I look at the entity, then I can see the current content alongside what I wrote.
- [x] Given nobody else has changed the entity since I opened it, when I save, then it saves normally.
### Requires clarification
- The client asked for editing to be locked. The criteria above take the opposite approach: nobody is blocked from opening an entity, and a clash is caught at the moment of saving instead. This avoids an entity staying locked because someone left a tab open, and it is far cheaper to build than locking with timeouts and release rules. Worth confirming with the client that this meets what they had in mind.