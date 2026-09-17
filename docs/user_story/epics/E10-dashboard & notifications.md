# E10 — Dashboard, Navigation & Notifications

The dashboard brings together owned and collaborative worlds, requests, invitations, and important activity. Inside a world, navigation exposes the major areas described by the current functionality documentation.

Notifications are lightweight awareness of important collaboration events; a full advanced social-notification system is not required.

### Cross-cutting non-requirements

- A native mobile application.
- Multilingual support.
- A separate graph database.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E10-01 — Navigate the dashboard and a world

**Priority:** Must | **Source:** Functionality Alignment Checklist §19
**Status:** Completed

**As a registered user, I want to use a dashboard and consistent world navigation, so that I can reach my work, collaboration tasks, and major world areas.**

### Acceptance criteria

- [x] **AC-E10-01-01** — Given I open my dashboard, when data loads, then I can access worlds I own and worlds I collaborate on.
- [x] **AC-E10-01-02** — Given I have relevant Editor requests or Private Group invitations, when I open the dashboard, then I can access them from an appropriate area.
- [x] **AC-E10-01-03** — Given I enter a world, when I use its navigation, then I can reach the World Overview, Entities, AI Assistant, Forum, Pull Requests, and Settings areas that my role permits.
- [x] **AC-E10-01-04** — Given the World Overview contains a Knowledge Graph preview, when I choose to expand it, then I can open the full graph.
- [x] **AC-E10-01-05** — Given I open an entity detail, when I navigate its content, then I can reach its relationships/local graph and other permitted entity information.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E10-01-01 | `frontend/src/views/Dashboard.component.test.tsx`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`frontend/src/views/WorldWorkspace.component.test.tsx`<br>`frontend/src/components/EntityDetailCard.component.test.tsx`<br>`frontend/src/views/Notifications.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E10-01-02 | `frontend/src/views/Dashboard.component.test.tsx`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`frontend/src/views/WorldWorkspace.component.test.tsx`<br>`frontend/src/components/EntityDetailCard.component.test.tsx`<br>`frontend/src/views/Notifications.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E10-01-03 | `frontend/src/views/Dashboard.component.test.tsx`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`frontend/src/views/WorldWorkspace.component.test.tsx`<br>`frontend/src/components/EntityDetailCard.component.test.tsx`<br>`frontend/src/views/Notifications.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E10-01-04 | `frontend/src/views/Dashboard.component.test.tsx`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`frontend/src/views/WorldWorkspace.component.test.tsx`<br>`frontend/src/components/EntityDetailCard.component.test.tsx`<br>`frontend/src/views/Notifications.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E10-01-05 | `frontend/src/views/Dashboard.component.test.tsx`<br>`frontend/src/views/WorldManagement.component.test.tsx`<br>`frontend/src/views/WorldWorkspace.component.test.tsx`<br>`frontend/src/components/EntityDetailCard.component.test.tsx`<br>`frontend/src/views/Notifications.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |

---

## US-E10-02 — Receive important collaboration notifications

**Priority:** Should | **Source:** Functionality Alignment Checklist §20
**Status:** Completed

**As a registered world participant, I want to be informed about important collaboration events, so that I know when review, access, or conflict activity needs my attention.**

### Acceptance criteria

- [x] **AC-E10-02-01** — Given an Editor request is received, approved, or rejected, when notifications for that event are implemented, then the relevant user is informed.
- [x] **AC-E10-02-02** — Given a world invitation is sent, when notifications for invitations are implemented, then the invitee is informed and can reach the invitation.
- [x] **AC-E10-02-03** — Given a proposal is submitted, approved, or rejected, when notifications for that event are implemented, then the relevant proposer or reviewer is informed.
- [x] **AC-E10-02-04** — Given a merge conflict is detected, when notifications for conflicts are implemented, then an authorised reviewer can identify the affected proposal/entity.
- [x] **AC-E10-02-05** — Given accepted changes are saved, when notifications for accepted changes are implemented, then the relevant participants can identify the affected world content.
- [x] **AC-E10-02-06** — Given notifications are not implemented for an optional event, when the core workflow runs, then the absence of an advanced social-notification system does not block the underlying action.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E10-02-01 | `backend/tests/integration/test_editor_requests.py`<br>`backend/tests/integration/test_notifications.py`<br>`backend/tests/integration/test_entity_proposals.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`frontend/src/views/Notifications.component.test.tsx` | Passed |
| AC-E10-02-02 | `backend/tests/integration/test_editor_requests.py`<br>`backend/tests/integration/test_notifications.py`<br>`backend/tests/integration/test_entity_proposals.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`frontend/src/views/Notifications.component.test.tsx` | Passed |
| AC-E10-02-03 | `backend/tests/integration/test_editor_requests.py`<br>`backend/tests/integration/test_notifications.py`<br>`backend/tests/integration/test_entity_proposals.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`frontend/src/views/Notifications.component.test.tsx` | Passed |
| AC-E10-02-04 | `backend/tests/integration/test_editor_requests.py`<br>`backend/tests/integration/test_notifications.py`<br>`backend/tests/integration/test_entity_proposals.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`frontend/src/views/Notifications.component.test.tsx` | Passed |
| AC-E10-02-05 | `backend/tests/integration/test_editor_requests.py`<br>`backend/tests/integration/test_notifications.py`<br>`backend/tests/integration/test_entity_proposals.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`frontend/src/views/Notifications.component.test.tsx` | Passed |
| AC-E10-02-06 | `backend/tests/integration/test_editor_requests.py`<br>`backend/tests/integration/test_notifications.py`<br>`backend/tests/integration/test_entity_proposals.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`frontend/src/views/Notifications.component.test.tsx` | Passed |
