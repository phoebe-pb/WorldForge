# E8 — AI Assistant

The AI assistant creates context-aware drafts for worldbuilding text and agreed illustrations/images. It uses only relevant, accessible information from the same world. AI output never changes canonical content automatically.

The latest three AI-generated draft results are retained. Automated contradiction detection, conversational Character.AI-style characters, and required 3D generation are outside scope.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E8-01 — Generate a worldbuilding draft

**Priority:** Must | **Source:** Functionality Alignment Checklist §16
**Status:** Completed

**As an authorised user, I want to generate worldbuilding content with the AI assistant, so that I can develop lore, characters, locations, descriptions, and related elements more efficiently.**

### Acceptance criteria

- [x] **AC-E8-01-01** — Given I have appropriate access, when I request a supported type of worldbuilding content, then the AI returns a draft rather than directly changing canonical content.
- [x] **AC-E8-01-02** — Given relevant canonical information exists in the active world, when generation runs, then that information may be used as context.
- [x] **AC-E8-01-03** — Given information belongs to another world, is unapproved, or is inaccessible to me, when generation runs, then it is not used as authoritative context.
- [x] **AC-E8-01-04** — Given generation fails, when the error is shown, then no failed or partial output is committed to world content.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E8-01-01 | `backend/tests/integration/test_ai_assistant.py`<br>`backend/tests/unit/test_ai_assistant_services.py`<br>`frontend/src/ai-assistant/AssistantPanel.component.test.tsx` | Passed |
| AC-E8-01-02 | `backend/tests/integration/test_ai_assistant.py`<br>`backend/tests/unit/test_ai_assistant_services.py`<br>`frontend/src/ai-assistant/AssistantPanel.component.test.tsx` | Passed |
| AC-E8-01-03 | `backend/tests/integration/test_ai_assistant.py`<br>`backend/tests/unit/test_ai_assistant_services.py`<br>`frontend/src/ai-assistant/AssistantPanel.component.test.tsx` | Passed |
| AC-E8-01-04 | `backend/tests/integration/test_ai_assistant.py`<br>`backend/tests/unit/test_ai_assistant_services.py`<br>`frontend/src/ai-assistant/AssistantPanel.component.test.tsx` | Passed |
---

## US-E8-02 — Generate an illustration or image draft

**Priority:** Must | **Source:** Functionality Alignment Checklist §16–17
**Status:** Not started

**As an authorised user, I want to generate an agreed illustration or image with the AI assistant, so that I can consider a visual resource for my world or entity.**

### Acceptance criteria

- [ ] **AC-E8-02-01** — Given I request an image for a world or entity, when generation runs, then relevant accessible context from the same world informs the request.
- [ ] **AC-E8-02-02** — Given image generation succeeds, when the result appears, then it is a preview/draft and is not automatically added to canonical resources.
- [ ] **AC-E8-02-03** — Given I reject the image, when the action completes, then canonical world and entity resources remain unchanged.
- [ ] **AC-E8-02-04** — Given I accept the image, when the normal permission workflow completes, then it can be stored in the applicable resource bank.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E8-02-01 | — | Not started |
| AC-E8-02-02 | — | Not started |
| AC-E8-02-03 | — | Not started |
| AC-E8-02-04 | — | Not started |

---

## US-E8-03 — Review, edit, accept, or reject an AI draft

**Priority:** Must | **Source:** Functionality Alignment Checklist §17
**Status:** Completed

**As an authorised user, I want to review and optionally edit an AI draft before deciding, so that I retain human control over generated content.**

### Acceptance criteria

- [x] **AC-E8-03-01** — Given generation succeeds, when I view the result, then I can preview it before any adoption action.
- [x] **AC-E8-03-02** — Given the draft is editable text, when I revise it, then my revised draft is the content considered for acceptance.
- [x] **AC-E8-03-03** — Given I reject a draft, when the action completes, then canonical world content remains unchanged.
- [x] **AC-E8-03-04** — Given I accept a draft, when I continue, then I must choose or confirm its destination before it enters the normal entity/version/proposal workflow.
- [x] **AC-E8-03-05** — Given I do not explicitly accept a draft, when I leave the assistant, then it is not automatically committed.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E8-03-01 | `backend/tests/integration/test_ai_assistant.py`<br>`frontend/src/ai-assistant/AssistantPanel.component.test.tsx`<br>`frontend/src/ai-assistant/api.test.mjs` | Passed |
| AC-E8-03-02 | `backend/tests/integration/test_ai_assistant.py`<br>`frontend/src/ai-assistant/AssistantPanel.component.test.tsx`<br>`frontend/src/ai-assistant/api.test.mjs` | Passed |
| AC-E8-03-03 | `backend/tests/integration/test_ai_assistant.py`<br>`frontend/src/ai-assistant/AssistantPanel.component.test.tsx`<br>`frontend/src/ai-assistant/api.test.mjs` | Passed |
| AC-E8-03-04 | `backend/tests/integration/test_ai_assistant.py`<br>`frontend/src/ai-assistant/AssistantPanel.component.test.tsx`<br>`frontend/src/ai-assistant/api.test.mjs` | Passed |
| AC-E8-03-05 | `backend/tests/integration/test_ai_assistant.py`<br>`frontend/src/ai-assistant/AssistantPanel.component.test.tsx`<br>`frontend/src/ai-assistant/api.test.mjs` | Passed |

---

## US-E8-04 — Retain the latest three AI results

**Priority:** Must | **Source:** Functionality Alignment Checklist §17
**Status:** Partial

**As an authorised user, I want to retain the latest three AI-generated results, so that I can compare or return to recent drafts without keeping an unlimited history.**

### Acceptance criteria

- [x] **AC-E8-04-01** — Given fewer than three results exist in the applicable draft history, when a new result is generated, then it is added to that history.
- [ ] **AC-E8-04-02** — Given three results already exist, when a fourth result is generated, then the retained history contains only the latest three results.
- [x] **AC-E8-04-03** — Given a retained result is still a draft, when I view it, then its presence in history does not imply canonical acceptance.
- [x] **AC-E8-04-04** — Given a draft belongs to one world, when another world is active, then the draft is not exposed as that other world's AI result.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E8-04-01 | `backend/tests/integration/test_ai_assistant.py` | Passed |
| AC-E8-04-02 | `backend/tests/integration/test_ai_assistant.py` | Met partial criteria |
| AC-E8-04-03 | `backend/tests/integration/test_ai_assistant.py`<br>`frontend/src/ai-assistant/AssistantPanel.component.test.tsx` | Passed |
| AC-E8-04-04 | `backend/tests/integration/test_ai_assistant.py` | Passed |

---

## US-E8-05 — Adopt AI output through normal permissions

**Priority:** Must | **Source:** Functionality Alignment Checklist §17
**Status:** Partial

**As an authorised world contributor, I want to adopt accepted AI output through the normal content workflow, so that AI-assisted changes receive the same versioning and review as human-written changes.**

### Acceptance criteria

- [x] **AC-E8-05-01** — Given I accept AI output as an Owner with direct-save permission, when I confirm the destination and save modified content, then the result is recorded through normal version control.
- [ ] **AC-E8-05-02** — Given I accept AI output as an Editor or collaborative Co-owner, when I confirm the destination, then a proposal is created and canonical content remains unchanged until approval.
- [x] **AC-E8-05-03** — Given an AI-assisted proposal conflicts with a newer entity version, when it is reviewed, then the normal base-version conflict workflow applies.
- [x] **AC-E8-05-04** — Given I lack permission to change the destination, when I attempt adoption, then the backend refuses it.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E8-05-01 | `backend/tests/integration/test_ai_assistant.py`<br>`backend/tests/integration/test_world_versions.py` | Passed |
| AC-E8-05-02 | `backend/tests/integration/test_ai_assistant.py`<br>`backend/tests/integration/test_entity_proposals.py` | Met partial criteria |
| AC-E8-05-03 | `backend/tests/integration/test_ai_assistant.py`<br>`backend/tests/integration/test_entity_proposals.py` | Passed |
| AC-E8-05-04 | `backend/tests/integration/test_ai_assistant.py` | Passed |

### Explicit non-requirements

- Automatic AI commits without human review.
- Automated contradiction detection.
- Conversational role-playing characters.
- Required 3D generation.
