# E7 — Version Control, Proposals & Conflict Resolution

Canonical world content changes through explicit saves. A saved entity version represents the modified information at the moment Save is pressed; saving without any modification does not create a version. At most the latest three versions of an entity are retained in the database.

There is no long-lived entity locking and no real-time Google-Docs-style co-editing. Concurrent work is managed through proposals, recorded base versions, version comparison, and conflict resolution.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E7-01 — Save an Owner's direct edit

**Priority:** Must | **Source:** Functionality Alignment Checklist §10–11
**Status:** Target requirement — implementation verification pending

**As a world Owner, I want to save my authorised entity edits directly, so that I do not have to approve my own work.**

### Acceptance criteria

- [ ] Given I am the Owner and modify an entity, when I press Save, then the canonical entity is updated and a new version is created without a self-proposal.
- [ ] Given the world has a single Owner and no collaborative ownership, when that Owner edits, then no proposal workflow is required.
- [ ] Given I press Save without modifying entity information, when the request is processed, then no new version is created.
- [ ] Given a new version is created, when history retention is applied, then no more than the latest three entity versions remain stored.

---

## US-E7-02 — Submit a collaborative change proposal

**Priority:** Must | **Source:** Functionality Alignment Checklist §12
**Status:** Target requirement — implementation verification pending

**As an Editor or collaborative Co-owner, I want to submit my change as a proposal, so that another authorised person reviews it before canonical content changes.**

### Acceptance criteria

- [ ] Given I create, update, or delete an entity, when my role requires review, then the action is stored as a pending proposal.
- [ ] Given I create, update, or remove a relationship, when my role requires review, then the action is stored as a pending proposal.
- [ ] Given I propose a rollback where that action is supported, when I submit it, then the rollback remains pending until reviewed.
- [ ] Given a proposal is pending, when users view canonical content, then the proposal has not replaced that content.
- [ ] Given a proposal is created, when it is stored, then it records the entity version on which the proposal was based.

---

## US-E7-03 — Review and decide a proposal

**Priority:** Must | **Source:** Functionality Alignment Checklist §12–13
**Status:** Target requirement — implementation verification pending

**As an authorised Owner or Co-owner, I want to approve or reject an eligible proposal, so that only reviewed changes enter the canonical world.**

### Acceptance criteria

- [ ] Given a proposal is pending, when I open it, then I can see its proposer, target content, base version, and proposed changes before deciding.
- [ ] Given someone else submitted the proposal and I am authorised, when I approve and save it, then the accepted change enters canonical content and version history.
- [ ] Given I reject a proposal, when the decision is saved, then canonical content remains unchanged and the proposal is no longer pending.
- [ ] Given I submitted the proposal, when I attempt to approve it myself, then the backend refuses the approval.
- [ ] Given I am not an Owner or eligible Co-owner in the proposal's world, when I attempt a decision, then the backend refuses it.

---

## US-E7-04 — Merge multiple proposals for one entity

**Priority:** Must | **Source:** Functionality Alignment Checklist §13
**Status:** Target requirement — implementation verification pending

**As an authorised proposal reviewer, I want to review and merge multiple proposals for the same entity together, so that compatible contributions can become one deliberate version.**

### Acceptance criteria

- [ ] Given an entity has multiple proposals, when I open its review workspace, then a split layout shows all proposals in the left panel and the entity information in the right panel.
- [ ] Given several compatible proposals are available, when I approve and merge selected changes, then I can include as many of them as appropriate before saving.
- [ ] Given I finish merging selected proposals, when I press Save, then one new canonical entity version is created from the resulting information.
- [ ] Given I do not select a proposal for merge, when I save other accepted changes, then the unselected proposal is not silently treated as approved.
- [ ] Given one of the proposals is my own, when I review the entity, then I cannot approve my own proposal even if I may review other eligible proposals.

---

## US-E7-05 — Resolve a merge conflict

**Priority:** Must | **Source:** Functionality Alignment Checklist §14
**Status:** Target requirement — implementation verification pending

**As an authorised proposal reviewer, I want to resolve proposals based on an outdated entity version, so that concurrent edits are not silently overwritten.**

### Acceptance criteria

- [ ] Given a proposal's base version equals the entity's current version, when I merge it, then it can follow the normal merge path.
- [ ] Given a proposal's base version differs from the entity's current version, when I attempt to merge it, then the system identifies a merge conflict.
- [ ] Given a merge conflict exists, when I review it, then I can compare the original/base version, current version, and proposed changes.
- [ ] Given I resolve a conflict and press Save, when the action completes, then the resolved result becomes a new version rather than overwriting history invisibly.
- [ ] Given multiple people open the same entity for editing, when they work, then neither user is blocked by a long-lived entity lock.

---

## US-E7-06 — View entity version history

**Priority:** Must | **Source:** Functionality Alignment Checklist §10
**Status:** Target requirement — implementation verification pending

**As a user with version-history permission, I want to inspect an entity's previous versions, so that I can understand what changed and who was responsible.**

### Acceptance criteria

- [ ] Given an entity has saved versions, when I open its history, then I can view the retained versions in order.
- [ ] Given I open a retained version, when its details load, then I can understand how it differs from the relevant later/current version.
- [ ] Given attribution is available, when I inspect a change, then I can see who made and/or approved it.
- [ ] Given more than three versions have been saved over time, when I inspect storage-backed history, then only the latest three entity versions are retained.

---

## US-E7-07 — Restore an earlier version

**Priority:** Must | **Source:** Functionality Alignment Checklist §10, §12
**Status:** Target requirement — implementation verification pending

**As a user with rollback permission, I want to restore an earlier entity version, so that I can recover from an unwanted change without erasing history.**

### Acceptance criteria

- [ ] Given I select a retained earlier version, when I initiate rollback, then I can preview the content that would be restored.
- [ ] Given my role permits direct rollback, when I confirm it, then the restored content is saved as a new current version.
- [ ] Given my role requires proposal review for rollback, when I submit it, then canonical content remains unchanged until approval.
- [ ] Given rollback completes, when I inspect history, then later work was not retroactively deleted; the rollback is represented as a subsequent version subject to the three-version retention limit.

### Explicit non-requirements

- Long-lived entity locking.
- Real-time collaborative editing.
