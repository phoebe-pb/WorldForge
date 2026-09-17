# E2 — World Creation & Management

A world is an independent workspace. Its entity types, entities, relationships, members, proposals, forum content, versions, resources, and AI context belong only to that world.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E2-01 — Create a world

**Priority:** Must | **Source:** Functionality Alignment Checklist §2–3
**Status:** Partial

**As a registered user, I want to create a fictional world, so that I have an independent workspace for my setting.**

### Acceptance criteria

- [x] **AC-E2-01-01** — Given I am signed in, when I create a world with a valid name, then the world is created and I become its Owner.
- [x] **AC-E2-01-02** — Given I create a world, when I provide a description, then it is stored with the world.
- [ ] **AC-E2-01-03** — Given world cover/image support is available, when I provide a supported image, then it is stored and displayed with the world.
- [x] **AC-E2-01-04** — Given I create a world, when I choose an access mode, then exactly one of Public Editable, Public View-Only, Private Group, or Private is saved.
- [x] **AC-E2-01-05** — Given the required world name is missing, when I submit the form, then the world is not created and I am told that a name is required.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E2-01-01 | `frontend/src/components/Sidebar.component.test.tsx`<br>`frontend/src/App.component.test.tsx`<br>`backend/tests/integration/test_world_access.py` | Passed |
| AC-E2-01-02 | `frontend/src/components/Sidebar.component.test.tsx`<br>`frontend/src/App.component.test.tsx`<br>`backend/tests/integration/test_world_access.py` | Passed |
| AC-E2-01-03 | `frontend/src/components/Sidebar.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Met partial criteria |
| AC-E2-01-04 | `frontend/src/components/Sidebar.component.test.tsx`<br>`frontend/src/App.component.test.tsx`<br>`backend/tests/integration/test_world_access.py` | Passed |
| AC-E2-01-05 | `frontend/src/components/Sidebar.component.test.tsx`<br>`frontend/src/App.component.test.tsx`<br>`backend/tests/integration/test_world_access.py` | Passed |

---

## US-E2-02 — View worlds I own or collaborate on

**Priority:** Must | **Source:** Functionality Alignment Checklist §2, §19
**Status:** Partial

**As a registered user, I want to see the worlds I own or collaborate on, so that I can return to the correct workspace.**

### Acceptance criteria

- [x] **AC-E2-02-01** — Given I own one or more worlds, when I open my dashboard, then those worlds are listed.
- [ ] **AC-E2-02-02** — Given I am a Co-owner or Editor in other worlds, when I open my dashboard, then those collaborative worlds are also listed.
- [x] **AC-E2-02-03** — Given a world is listed, when I select it, then I am taken to that world subject to my current role.
- [x] **AC-E2-02-04** — Given I no longer have access to a world, when I refresh my dashboard, then it is no longer listed as an accessible world.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E2-02-01 | `frontend/src/views/Dashboard.component.test.tsx`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`backend/tests/integration/test_worlds_permissions.py` | Passed |
| AC-E2-02-02 | `frontend/src/views/Dashboard.component.test.tsx`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`backend/tests/integration/test_worlds_permissions.py` | Met partial criteria |
| AC-E2-02-03 | `frontend/src/views/Dashboard.component.test.tsx`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`backend/tests/integration/test_worlds_permissions.py` | Passed |
| AC-E2-02-04 | `frontend/src/views/Dashboard.component.test.tsx`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`backend/tests/integration/test_worlds_permissions.py` | Passed |

---

## US-E2-03 — Edit world information and settings

**Priority:** Must | **Source:** Functionality Alignment Checklist §2–4
**Status:** Partial

**As a world Owner, I want to edit my world's information and settings, so that the workspace continues to match how the world should be presented and governed.**

### Acceptance criteria

- [ ] **AC-E2-03-01** — Given I am the Owner, when I update the world's name, description, supported cover/image, or settings and save, then the changes are stored and shown wherever applicable.
- [ ] **AC-E2-03-02** — Given I remove the required world name, when I save, then the update is rejected and the previous name is retained.
- [x] **AC-E2-03-03** — Given I change the access mode, when I save, then the access and collaboration rules for the selected mode take effect.
- [x] **AC-E2-03-04** — Given I am not authorised to manage world settings, when I submit a settings update, then the backend refuses it.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E2-03-01 | `backend/tests/integration/test_world_access.py`<br>`frontend/src/components/AccessModal.component.test.tsx` | Met partial criteria |
| AC-E2-03-02 | — | Not started |
| AC-E2-03-03 | `backend/tests/integration/test_world_access.py`<br>`frontend/src/components/AccessModal.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E2-03-04 | `backend/tests/integration/test_world_access.py`<br>`backend/tests/integration/test_worlds_permissions.py` | Passed |

---

## US-E2-04 — Delete a world

**Priority:** Must | **Source:** Functionality Alignment Checklist §2
**Status:** Partial

**As a world Owner, I want to delete a world I control, so that I can remove a workspace that is no longer needed.**

### Acceptance criteria

- [x] **AC-E2-04-01** — Given I am the Owner, when I choose to delete the world, then I am shown a clear confirmation before deletion proceeds.
- [x] **AC-E2-04-02** — Given I cancel the confirmation, when I return to the world, then the world and all of its content remain unchanged.
- [x] **AC-E2-04-03** — Given I confirm deletion, when it completes, then the world is no longer accessible or discoverable.
- [ ] **AC-E2-04-04** — Given I am not the Owner, when I submit a delete request, then the backend refuses it.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E2-04-01 | `frontend/src/App.component.test.tsx`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`backend/tests/integration/test_worlds_permissions.py`<br>`backend/tests/integration/test_world_access.py` | Passed |
| AC-E2-04-02 | `frontend/src/App.component.test.tsx`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`backend/tests/integration/test_worlds_permissions.py`<br>`backend/tests/integration/test_world_access.py` | Passed |
| AC-E2-04-03 | `frontend/src/App.component.test.tsx`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`backend/tests/integration/test_worlds_permissions.py`<br>`backend/tests/integration/test_world_access.py` | Passed |
| AC-E2-04-04 | `frontend/src/App.component.test.tsx`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`backend/tests/integration/test_worlds_permissions.py`<br>`backend/tests/integration/test_world_access.py` | Met partial criteria |

---

## US-E2-05 — Keep world data isolated

**Priority:** Must | **Source:** Functionality Alignment Checklist §2, §15–18
**Status:** Completed

**As a world participant, I want to keep each world's content isolated, so that information and actions from one world cannot leak into another.**

### Acceptance criteria

- [x] **AC-E2-05-01** — Given an entity, relationship, member, proposal, forum post, version, resource, or AI draft belongs to World A, when World B is loaded, then that record is not included as World B content.
- [x] **AC-E2-05-02** — Given a request combines identifiers from different worlds, when the backend validates it, then the request is rejected.
- [x] **AC-E2-05-03** — Given I cannot access a world, when I search or use AI elsewhere, then that world's private information is not returned or used as context.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E2-05-01 | `backend/tests/integration/test_editor_requests.py`<br>`backend/tests/integration/test_entities_edge_cases.py`<br>`backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_forums.py`<br>`backend/tests/integration/test_ai_assistant.py` | Passed |
| AC-E2-05-02 | `backend/tests/integration/test_editor_requests.py`<br>`backend/tests/integration/test_entities_edge_cases.py`<br>`backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_forums.py`<br>`backend/tests/integration/test_ai_assistant.py` | Passed |
| AC-E2-05-03 | `backend/tests/integration/test_editor_requests.py`<br>`backend/tests/integration/test_entities_edge_cases.py`<br>`backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_forums.py`<br>`backend/tests/integration/test_ai_assistant.py` | Passed |