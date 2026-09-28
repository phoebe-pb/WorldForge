# E7 — Version Control, Proposals & Conflict Resolution

Canonical world content changes through explicit saves. A saved entity or relationship version represents the modified information at the moment Save is pressed. Object histories are retained independently so an owner can compare or roll back one object without restoring the whole world. Whole-world rollback is retired: the world timeline is an audit view, while recovery starts from an entity or relationship's Version History.

There is no long-lived entity locking and no real-time Google-Docs-style co-editing. Concurrent work is managed through proposals, recorded base versions, version comparison, and conflict resolution.

---

## US-E7-01 — Save an Owner's direct edit

**Priority:** Must | **Source:** Functionality Alignment Checklist §10–11
**Status:** Partial

**As a world Owner, I want to save my authorised entity edits directly, so that I do not have to approve my own work.**

### Acceptance criteria

- [x] **AC-E7-01-01** — Given I am the Owner and modify an entity, when I press Save, then the canonical entity is updated and a new version is created without a self-proposal.
- [x] **AC-E7-01-02** — Given the world has a single Owner and no Co-owner(s), when that Owner edits, then no proposal workflow is required.
- [x] **AC-E7-01-03** — Given I open an entity and make no field changes, when I select Save changes, then the entity remains unchanged and no new version with duplicate snapshot is stored.
- [x] **AC-E7-01-04** — Given an entity already retains Versions 1, 2, and 3, when a modified save creates Version 4, then all four object versions remain available for comparison and rollback.

---

## US-E7-02 — Submit a collaborative change proposal

**Priority:** Must | **Source:** Functionality Alignment Checklist §12
**Status:** Partial

**As an Editor or collaborative Co-owner, I want to submit my change as a proposal, so that another authorised person reviews it before canonical content changes.**

### Acceptance criteria

- [x] **AC-E7-02-01** — Given I am an Editor or Co-owner, when I submit an entity content update action, then a Pending proposal records the action, target entity/type, proposed fields, the based entity version number and my identity instead of changing canonical entities.
- [x] **AC-E7-02-02** — Given I am an Editor or Co-owner, when I submit a relationship content update action, then a Pending proposal records its Source, Target, Label, Description, the based entity version number and my identity instead of changing canonical relationships.
- [ ] **AC-E7-02-03** — Given I am a Co-owner, when I submit a rollback of entity or relationship, a Pending rollback proposal is created recording the based entity version number and the current canonical version remains active.
- [x] **AC-E7-02-04** — Given a proposal is pending, when users view canonical content, then the proposal has not replaced that content.
- [x] **AC-E7-02-05** — Given a Pending proposal is created, when it is stored, then the proposal records the entity/relationship version number on which the change was based on.

---

## US-E7-03 — Review and decide a proposal

**Priority:** Must | **Source:** Functionality Alignment Checklist §12–13
**Status:** Completed

**As an authorised Owner or Co-owner, I want to approve or reject an eligible proposal, so that only reviewed changes enter the canonical world.**

### Acceptance criteria

- [x] **AC-E7-03-01** — Given a proposal is Pending, when I open it, then the review shows proposer, action type, entity/relationship name, base version, current canonical values, proposed values, and changed fields before Approve/Reject.
- [x] **AC-E7-03-02** — Given another user submitted a non-conflicting Pending proposal, when I select Approve and Save, then the accepted values become canonical, one new retained object version is created, and the Pending proposal becomes Approved.
- [x] **AC-E7-03-03** — Given I select Reject for another user's Pending proposal, when the decision is saved, then canonical content is unchanged and the proposal becomes Rejected and leaves the Pending queue.
- [x] **AC-E7-03-04** — Given I submitted a proposal as an Editor or Co-owner, when I attempt to approve my own proposal through the interface or backend, then approval is refused and the proposal remains Pending.
- [x] **AC-E7-03-05** — Given I am not an Owner or eligible Co-owner in the proposal's world, when I attempt a decision, then the backend rejects the decision and does not change canonical content.

---

## US-E7-04 — Merge multiple proposals for one entity

**Priority:** Must | **Source:** Functionality Alignment Checklist §13
**Status:** Partial

**As an authorised proposal reviewer, I want to review and merge multiple proposals for the same entity together, so that compatible contributions can become one deliberate version.**

### Acceptance criteria

- [ ] **AC-E7-04-01** — Given an entity has multiple proposals, when I open its review workspace, then a split layout shows all proposals related to this entity in the left panel and the entity information in the right panel.
- [ ] **AC-E7-04-02** — Given several proposals changing different fields of an entity / relationship based on the same base version, when I approve and merge selected changes, then they are considered automatically compatible and I can include as many of them as appropriate before saving.
- [ ] **AC-E7-04-03** — Given I have selected and merged one or more eligible proposals successfully, when I select Save once, then one new canonical entity version contains the final combined values rather than one version per selected proposal.
- [x] **AC-E7-04-04** — Given I do not select a proposal for merge, when I save other accepted changes, then the unselected proposal is not silently treated as approved.
- [x] **AC-E7-04-05** — Given one of the proposals is my own, when I review the entity, then I cannot approve my own proposal even if I may review other eligible proposals.
- [x] **AC-E7-04-06** — Given several proposals changing a same field of an entity / relationship, when I attempt to approve and merge all those proposals, then they enter the merge conflict workflow.

---

## US-E7-05 — Resolve a merge conflict

**Priority:** Must | **Source:** Functionality Alignment Checklist §14
**Status:** Partial

**As an authorised proposal reviewer, I want to resolve proposals based on an outdated entity version, so that concurrent edits are not silently overwritten.**

### Acceptance criteria

- [x] **AC-E7-05-01** — Given a proposal's base version equals the entity's current version, when I merge it, then it can follow the normal merge path.
- [x] **AC-E7-05-02** — Given a proposal's base version differs from the entity's current version, when I attempt to merge it, then the system identifies overlapping field conflicts while non-overlapping changes auto-merge.
- [x] **AC-E7-05-03** — Given a Merge Conflict is detected, when I open conflict resolution, then I can compare the original/base version, current version, and proposed changes with word-level red/green differences.
- [x] **AC-E7-05-04** — Given I manually choose / edit the final field values of an entity/relationship during conflict resolution when I press Save, then resolved values become a new version and the earlier versions/proposal decision remain traceable.
- [x] **AC-E7-05-05** — Given two contributors open the same entity at the same time, when both continue editing, then neither receives a long-lived lock; any out-of-date proposal is handled later by base-version comparison.

---

## US-E7-06 — View entity/relationship version history

**Priority:** Must | **Source:** Functionality Alignment Checklist §10
**Status:** Partial

**As a user with version-history permission, I want to inspect an entity or relationship's previous versions, so that I can understand what changed and who was responsible.**

### Acceptance criteria

- [x] **AC-E7-06-01** — Given an entity/relationship has saved versions, when I open its History tab, then those versions are listed newest-to-oldest or oldest-to-newest with clear version numbers and save times.
- [x] **AC-E7-06-02** — Given I open a retained version, when its details load, then I can compare it with the current object or any other retained version and see word-level differences.
- [ ] **AC-E7-06-03** — Given a version came from an Owner save or an approved Editor/Co-owner proposal, when I inspect it, then the history identifies who submitted/saved the change and who approved it where approval applied.
- [x] **AC-E7-06-04** — Given an entity or relationship has produced four or more versions, when I open its History, then every recorded object snapshot remains available for comparison and object-scoped rollback.

---

## US-E7-07 — Restore an earlier version

**Priority:** Must | **Source:** Functionality Alignment Checklist §10, §12
**Status:** Partial

**As a user with rollback permission, I want to restore an earlier entity version, so that I can recover from an unwanted change without erasing history.**

### Acceptance criteria

- [x] **AC-E7-07-01** — Given I select a retained earlier version, when I initiate rollback, then I can preview the content that would be restored.
- [x] **AC-E7-07-02** — Given I am an Owner with direct rollback permission, when I confirm restoration of earlier version, then the restored content is saved as a new current version with version number incremented by 1 rather than fall back to smaller number.
- [ ] **AC-E7-07-03** — Given I am an Editor or Co-owner, when I request rollback, then a Pending proposal is created and the current canonical content remains unchanged until approval. Editor rollback proposals are implemented; Co-owner policy remains direct-write.
- [x] **AC-E7-07-04** — Given rollback completes, when I inspect History, then later work was not retroactively deleted; the rollback is represented as a subsequent new retained version.

## Implemented workflow

Owners and Co-owners open an entity or relationship, select **Version History**, compare any two retained versions, and restore the selected version as a new version. Editors use the same history view, but the action creates a rollback proposal for review. Deleted objects remain listed under **Version Control → Deleted objects** and can be restored from their last active object version.

The pull-request list shows a live green **No conflicts** or red **Has conflicts** indicator by comparing each pending proposal's base and proposed snapshots with the latest object state in the database, as well as other pending changes for the same object and field. Reviewers handle each proposal individually. When an approval is no longer compatible with the current object version, it enters the three-way conflict workspace. The reviewer compares Base, Current world, and Proposal values, chooses or edits the final value, saves the resolution, and then approves it.

### Explicit non-requirements

- Long-lived entity locking.
- Real-time collaborative editing.
