# E7 — Version Control, Proposals & Conflict Resolution

Version control records committed changes at two scopes. **World Activity** provides a read-only audit timeline of changes across the world, while **each entity and relationship** maintains its own independent version history. Users can inspect and compare object versions and restore one entity or relationship without affecting other world content. Whole-world rollback is not supported. When a proposal is approved, its accepted result is recorded as a new version of the affected entity or relationship. Restoring an earlier or deleted object also creates a new version instead of rewriting existing history. Change proposals are displayed as Pull Requests in the user interface.

---

## US-E7-01 — Record committed object changes

**As a world contributor, I want committed changes to be recorded as versions of the affected entity or relationship, so that the evolution of each object remains traceable.**

### Acceptance criteria

- [x] **AC-E7-01-01** — Given an entity or relationship is successfully created, updated, deleted, or restored,  then a new version is recorded for the affected object with the next version number, while its earlier versions remain unchanged.
- [x] **AC-E7-01-02** — Given a committed change affects an entity or relationship, when the change becomes canonical, then a new version is added to that object’s own Version History, while unrelated objects do not receive new versions.
- [x] **AC-E7-01-03** — Given no stored field has changed, when the user attempts to save, then no duplicate object version or world activity entry is created.
---

## US-E7-02 — View world activity

**As a world user, I want to view a chronological record of committed changes across the world, so that I can understand how the world has evolved.**

### Acceptance criteria

- [x] **AC-E7-02-01** — Given the world contains committed changes, when I open the Version Control page, then World Activity lists the changes from newest to oldest, with each entry identifying the affected object, submitted user, and action taken.
- [x] **AC-E7-02-02** — Given I am on the world’s Version Control page, when I select a world version, then I can see its version details, including the version number, submitter, approver, commit time, version rule, and the changes made in that version.
- [x] **AC-E7-02-03** — Given I am on the world’s Version Control page, when I am viewing World Activities, then I cannot roll back the entire world.
---

## US-E7-03 — View and Compare an entity or relationship versions

**As a world user, I want to View and Compare an entity or relationship’s version history, so that I can understand changes and recover previous content.**

### Acceptance criteria

- [x] **AC-E7-03-01** — Given I am on an entity’s or relationship’s detail page, when I click “Version History”, then all recorded versions are listed from newest to oldest with their version number, action types, update time and authors, with a Roll back option displayed for each version.
- [x] **AC-E7-03-02** —  Given I am on an entity’s or relationship’s Version History page, when I select two versions to compare with, then I can see which field has been changed.
---

## US-E7-04 — Rollback an earlier version or Recover a deleted entity or relationship

**As a world Owner, Co-owner or Editor, I want to Rollback an earlier version or recover a deleted entity or relationship from its recorded history, so that accidental deletion does not permanently remove recoverable content**

### Acceptance criteria

- [x] **AC-E7-04-01** — Given I am the Owner or Co-owner and on an entity’s or relationship’s Version History page, when I select an earlier version and select “Roll back”, then only the selected entity or relationship is restored, and the restored content is recorded as the latest version.
- [x] **AC-E7-04-02** — Given I am the Editor and on an entity’s or relationship’s Version History page, when I select an earlier version and select “Roll back”, then this change will submit a proposal for review.
- [x] **AC-E7-04-03** — Given I am the Owner or Co-owner and an entity or relationship has been deleted, when I open the World Activity page and select “Restore”, then the entity / relationship reappears in the Entities / Relationship list and Knowledge Graph, and the restored content is recorded as the latest version.
- [x] **AC-E7-04-04** — Given I am the Editor and an entity or relationship has been deleted, when I open the World Activity page and select “Restore”, then this change will submit a proposal for review.
---

## US-E7-05 — Review, Approve or Reject a non-conflict proposal

**As a world Owner or Co-owner, I want to inspect and approve or reject a non-conflict proposed change, so that only reviewed contributions become part of the world.**

### Acceptance criteria

- [x] **AC-E7-05-01** — Given I am the Owner or Co-owner and a Pending proposals exist, when I open Pull Requests and select “Pending”, then I can see each proposal’s title, author, requested time and conflict status; when I select a proposal, then I can see its base version, action, status, changed fields and proposed field changes.
- [x] **AC-E7-05-02** — Given I am the Owner or Co-owner and another user has submitted a non-conflicting Pending proposal, when I select Approve, then the proposed changes become current, a new version is recorded for the affected entity or relationship, and the proposal moves from Pending to Merged.
- [x] **AC-E7-05-03** — Given I am a world Owner or Co-owner and another user has submitted a Pending proposal, when I select Reject, then the current entity or relationship and its version history remain unchanged, and the proposal moves from Pending to Declined.
---

## US-E7-06 — Resolve a conflicting change proposal

**As a world Owner or Co-owner, I want to compare and resolve conflicting changes in a proposal, so that approved contributions do not silently overwrite newer content. **

### Acceptance criteria

- [x] **AC-E7-06-01** — Given a pending proposal changes a field to one value and the current entity or relationship has changed the same field to a different value, when I view the proposal, then its Conflict status becomes “Has Conflicts”.
- [x] **AC-E7-06-02** — Given a pending proposal has conflicting fields, when I attempt to approve the change, then I am directed to a Conflict resolution page, where I can compare the base version, current world value, and proposed value for each conflicting field. Current fields remain unchanged.
- [x] **AC-E7-06-03** — Given a pending proposal has conflicting fields, when I choose Current value, Proposed value, or enter an allowed custom value for each conflicting field and select “Save resolution”, then my selected values are stored, the Conflict status becomes “No conflicts”, and the current entity or relationship remains unchanged until the resolved proposal is approved.
- [x] **AC-E7-06-04** — Given a proposal is in the Conflict or Resolved state, when I select Reject, then the current entity or relationship and its version history remain unchanged, and the proposal moves to Declined.

---
