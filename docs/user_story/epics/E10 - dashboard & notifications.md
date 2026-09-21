# E10 — Dashboard, Navigation & Notifications

The dashboard brings together owned and collaborative worlds, requests, invitations, and important activity. Inside a world, navigation exposes the major areas described by the current functionality documentation.

Notifications are lightweight awareness of important collaboration events; a full advanced social-notification system is not required.

### Cross-cutting non-requirements

- A native mobile application.
- Multilingual support.
- A separate graph database.

---

## US-E10-01 — Navigate the dashboard and a world

**Priority:** Must | **Source:** Functionality Alignment Checklist §19
**Status:** Completed

**As a registered user, I want to use the dashboard and world navigation, so that I can reach my worlds, collaboration tasks, and permitted world areas.**

### Acceptance criteria

- [x] **AC-E10-01-01** — Given a registered user opens the dashboard, when Dashboard loads, then owned and collaborative world cards show each world's Name, Description, access mode, and my world-specific role and can open that world.
- [x] **AC-E10-01-02** — Given I have a Pending Editor request or Pending world invitation, when the user opens Notifications from the dashboard sidebar, then the request or invitation can be viewed and acted on there.
- [x] **AC-E10-01-03** — Given I am an Owner/Co-owner of a world, when I enter that world, then I can reach World Overview, Entities, Relationships, AI Assistant, Forum, Pull Requests, Version Control and Settings.
- [x] **AC-E10-01-04** — Given the World Overview shows a Knowledge Graph preview, when I select Open Full Graph, then the full interactive graph opens for the same world rather than a different or example world.
- [x] **AC-E10-01-05** — Given I open an entity detail, when I navigate its content, then I can reach its Overview, Relationships, History and Resource information.
- [x] **AC-E10-01-06** — Given I am a Viewer, when I enter that world, then I can reach World Overview, Entities, Relationships and Forum, while controls forbidden to my role are hidden/disabled and still protected by the backend
- [x] **AC-E10-01-07** — Given I am a Editor, when I enter that world, then I can reach World Overview, Entities, Relationships, AI Assistant and Forum, while controls forbidden to my role are hidden/disabled and still protected by the backend

---

## US-E10-02 — Receive important collaboration notifications

**Priority:** Should | **Source:** Functionality Alignment Checklist §20
**Status:** Completed

**As a registered world participant, I want to be informed about important collaboration events, so that I know when review, access, or conflict activity needs my attention.**

### Acceptance criteria

- [x] **AC-E10-02-01** — Given a Viewer submits Request to Edit, when the request is created, then the world's Owner/Co-owners receive an notification and the Pending request shows information of the requester and world; when it is Approved/Rejected, the requester receives the decision.
- [x] **AC-E10-02-02** — Given a world invitation is sent, when it is created, then the invitee receives a Notification with information identifying the world, inviter, proposed role, and Accept/Reject actions.
- [x] **AC-E10-02-03** — Given an Editor or Co-owner submits a change / rollback, when the action becomes a Pending proposal, then the world’s Owner / other Co-owner receive a Notification and can identify the proposer, world, action, and target; when decided, the proposer receives Approved/Rejected status notification.
- [x] **AC-E10-02-04** — Given notifications are not implemented for an optional event, when the core workflow runs, then the absence of an advanced social-notification system does not block the underlying action.
