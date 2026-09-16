# E8 — AI Assistant

The AI assistant creates context-aware drafts for worldbuilding text and agreed illustrations/images. It uses only relevant, accessible information from the same world. AI output never changes canonical content automatically.

The latest three AI-generated draft results are retained. Automated contradiction detection, conversational Character.AI-style characters, and required 3D generation are outside scope.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E8-01 — Generate a worldbuilding draft

**Priority:** Must | **Source:** Functionality Alignment Checklist §16
**Status:** Target requirement — implementation verification pending

**As an authorised user, I want to generate worldbuilding content with the AI assistant, so that I can develop lore, characters, locations, descriptions, and related elements more efficiently.**

### Acceptance criteria

- [ ] Given I have appropriate access, when I request a supported type of worldbuilding content, then the AI returns a draft rather than directly changing canonical content.
- [ ] Given relevant canonical information exists in the active world, when generation runs, then that information may be used as context.
- [ ] Given information belongs to another world, is unapproved, or is inaccessible to me, when generation runs, then it is not used as authoritative context.
- [ ] Given generation fails, when the error is shown, then no failed or partial output is committed to world content.

---

## US-E8-02 — Generate an illustration or image draft

**Priority:** Must | **Source:** Functionality Alignment Checklist §16–17
**Status:** Target requirement — implementation verification pending

**As an authorised user, I want to generate an agreed illustration or image with the AI assistant, so that I can consider a visual resource for my world or entity.**

### Acceptance criteria

- [ ] Given I request an image for a world or entity, when generation runs, then relevant accessible context from the same world informs the request.
- [ ] Given image generation succeeds, when the result appears, then it is a preview/draft and is not automatically added to canonical resources.
- [ ] Given I reject the image, when the action completes, then canonical world and entity resources remain unchanged.
- [ ] Given I accept the image, when the normal permission workflow completes, then it can be stored in the applicable resource bank.

---

## US-E8-03 — Review, edit, accept, or reject an AI draft

**Priority:** Must | **Source:** Functionality Alignment Checklist §17
**Status:** Target requirement — implementation verification pending

**As an authorised user, I want to review and optionally edit an AI draft before deciding, so that I retain human control over generated content.**

### Acceptance criteria

- [ ] Given generation succeeds, when I view the result, then I can preview it before any adoption action.
- [ ] Given the draft is editable text, when I revise it, then my revised draft is the content considered for acceptance.
- [ ] Given I reject a draft, when the action completes, then canonical world content remains unchanged.
- [ ] Given I accept a draft, when I continue, then I must choose or confirm its destination before it enters the normal entity/version/proposal workflow.
- [ ] Given I do not explicitly accept a draft, when I leave the assistant, then it is not automatically committed.

---

## US-E8-04 — Retain the latest three AI results

**Priority:** Must | **Source:** Functionality Alignment Checklist §17
**Status:** Target requirement — implementation verification pending

**As an authorised user, I want to retain the latest three AI-generated results, so that I can compare or return to recent drafts without keeping an unlimited history.**

### Acceptance criteria

- [ ] Given fewer than three results exist in the applicable draft history, when a new result is generated, then it is added to that history.
- [ ] Given three results already exist, when a fourth result is generated, then the retained history contains only the latest three results.
- [ ] Given a retained result is still a draft, when I view it, then its presence in history does not imply canonical acceptance.
- [ ] Given a draft belongs to one world, when another world is active, then the draft is not exposed as that other world's AI result.

---

## US-E8-05 — Adopt AI output through normal permissions

**Priority:** Must | **Source:** Functionality Alignment Checklist §17
**Status:** Target requirement — implementation verification pending

**As an authorised world contributor, I want to adopt accepted AI output through the normal content workflow, so that AI-assisted changes receive the same versioning and review as human-written changes.**

### Acceptance criteria

- [ ] Given I accept AI output as an Owner with direct-save permission, when I confirm the destination and save modified content, then the result is recorded through normal version control.
- [ ] Given I accept AI output as an Editor or collaborative Co-owner, when I confirm the destination, then a proposal is created and canonical content remains unchanged until approval.
- [ ] Given an AI-assisted proposal conflicts with a newer entity version, when it is reviewed, then the normal base-version conflict workflow applies.
- [ ] Given I lack permission to change the destination, when I attempt adoption, then the backend refuses it.

### Explicit non-requirements

- Automatic AI commits without human review.
- Automated contradiction detection.
- Conversational role-playing characters.
- Required 3D generation.
