# E8 — AI Assistant

The AI Assistant helps users create text drafts for new entities or improve existing entities, AI assistant can also be used for generating an image for entity. Owners save directly, while Editors and collaborative Co-owners submit a proposal for review under E7.

---

## US-E8-01 —  Create an entity with an AI draft 

**Priority:** Must | **Source:** Functionality Alignment Checklist §16-17
**Status:** Completed

**As a world collaborator , I want the AI Assistant to draft content for a new entity , so that I can develop the entity before creating it.**

### Acceptance criteria

- [x] **AC-E8-01-01** — Given I enter a prompt for a new entity, when the AI generates the content successfully, then I receive an editable draft.
- [x] **AC-E8-01-02** — Given I select entities from the current world as references, when the AI generates the draft, then it uses those selected entities as context.
- [x] **AC-E8-01-03** — Given I edit the draft’s Name or Summary, when I use the draft to create an entity, then my edited values are used for the draft.
- [x] **AC-E8-01-04** — Given I discard the draft, when the action completes, then no entity is created.

---

## US-E8-02 — Improve an existing entity with an AI draft 

**Priority:** Must | **Source:** Functionality Alignment Checklist §16-17 
**Status:** Completed

**As a world collaborator, I want the AI Assistant to suggest improvements for an existing entity,  so that I can refine its content before changing it.**

### Acceptance criteria

- [x] **AC-E8-02-01** — Given I select an entity and enter an improvement request, when the AI generates the draft, then I receive an editable draft.
- [x] **AC-E8-02-02** — Given I request improvements for an entity, when the AI generates the draft, then it uses the selected entity and accessible context from the current world.
- [x] **AC-E8-02-03** — Given I change the draft’s Name, Summary, or other supported fields, when I apply the draft,  then my edited values are retained.
- [x] **AC-E8-02-04** — Given I have AI drafts in the current world, when I discard it, then the entity for improvement remains unchanged.

---

## US-E8-03 — Use AI assistant to generate a image draft

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §16-17
**Status:** Not started

**As a world collaborator,  I want  the AI Assistant to generate an image for an entity , so that I can review it before adding it to the entity’s Resources.**

### Acceptance criteria

- [ ] **AC-E8-03-01** — Given I request an image for an entity, when the AI generates it, then it uses only accessible context from the current world.
- [ ] **AC-E8-03-02** — Given the AI generates an image successfully, when the result appears, then I can preview it before deciding whether to keep it.
- [ ] **AC-E8-03-03** — Given an image preview is available, when I discard it, then it is not added to the entity’s Resources.
- [ ] **AC-E8-03-04** —Given an image preview is available, when I accept and save it, then it is added to the selected entity’s Resources.

---

## US-E8-04 — View and manage my AI drafts

**Priority:** Must | **Source:** Functionality Alignment Checklist §16-17
**Status:** Partial

**As a world collaborator, I want to access my previous AI drafts for the active world, so that I can review or continue working on them.**

### Acceptance criteria

- [x] **AC-E8-04-01** — Given I have AI drafts in the current world, when I open My Drafts, then I can see my available drafts and whether each one has been adopted. 
- [x] **AC-E8-04-02** — Given a draft belongs to another world or another user, when I open My Drafts, then I do not see that draft. 
- [x] **AC-E8-04-03** — Given a retained draft has not been adopted, when it is opened, then it is identified as a draft and does not imply canonical acceptance.
- [x] **AC-E8-04-04** — Given I no longer need a draft, when I discard it, then it is removed without changing any saved entity or relationship. 
- [ ] **AC-E8-04-05** — Given I am reviewing the draft, when I open the Relationship section, then I can manually choose the related entity, relationship label, and direction. 
- [ ] **AC-E8-04-06** — Given I do not select any relationships, when I create the entity, then no relationships are added automatically.

---

## US-E8-05 — Adopt AI output through normal permissions

**Priority:** Must | **Source:** Functionality Alignment Checklist §12-13, §17
**Status:** Partial

**As a world collaborator, I want to apply a reviewed AI draft, so that its content enters the normal entity save or proposal workflow according to my role.**

### Acceptance criteria
- [x] **AC-E8-05-01** — Given I am the Owner and apply a valid new-entity draft, when I save it, then one new entity is created with the draft values and a version record is saved.
- [ ] **AC-E8-05-02** — Given I am an Editor or collaborative Co-owner and apply a valid new-entity draft, when I submit it, then an entity-creation proposal is created and no entity is created until the proposal is approved.
- [x] **AC-E8-05-03** — Given I am the Owner and apply a draft to an existing entity, when I save it, then the selected entity is updated with the draft values, a new version is saved, and no second entity is created.
- [ ] **AC-E8-05-04** — Given I am an Editor or collaborative Co-owner and apply a draft to an existing entity, when I submit it, then an entity-update proposal is created and the selected entity remains unchanged until the proposal is approved.
- [ ] **AC-E8-05-05** — Given an Editor or collaborative Co-owner’s AI-draft proposal is pending, when an eligible Owner or Co-owner other than the proposer approves it under the E7 workflow, then the proposed entity change is applied and the corresponding version is recorded.
- [ ] **AC-E8-05-06** — Given an Editor or collaborative Co-owner’s AI-draft proposal is pending, when an eligible Owner or Co-owner other than the proposer rejects it under the E7 workflow, then the proposal is marked rejected and canonical entity content remains unchanged.

### Explicit non-requirements

- Automatic AI commits without human review.
- Automated contradiction detection.
- Conversational role-playing characters.
- Required 3D generation.
