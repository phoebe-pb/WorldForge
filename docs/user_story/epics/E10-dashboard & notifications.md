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
**Status:** Target requirement — implementation verification pending

**As a registered user, I want to use a dashboard and consistent world navigation, so that I can reach my work, collaboration tasks, and major world areas.**

### Acceptance criteria

- [ ] Given I open my dashboard, when data loads, then I can access worlds I own and worlds I collaborate on.
- [ ] Given I have relevant Editor requests or Private Group invitations, when I open the dashboard, then I can access them from an appropriate area.
- [ ] Given I enter a world, when I use its navigation, then I can reach the World Overview, Entities, AI Assistant, Forum, Pull Requests, and Settings areas that my role permits.
- [ ] Given the World Overview contains a Knowledge Graph preview, when I choose to expand it, then I can open the full graph.
- [ ] Given I open an entity detail, when I navigate its content, then I can reach its relationships/local graph and other permitted entity information.

---

## US-E10-02 — Receive important collaboration notifications

**Priority:** Should | **Source:** Functionality Alignment Checklist §20
**Status:** Where implemented — implementation verification pending

**As a registered world participant, I want to be informed about important collaboration events, so that I know when review, access, or conflict activity needs my attention.**

### Acceptance criteria

- [ ] Given an Editor request is received, approved, or rejected, when notifications for that event are implemented, then the relevant user is informed.
- [ ] Given a world invitation is sent, when notifications for invitations are implemented, then the invitee is informed and can reach the invitation.
- [ ] Given a proposal is submitted, approved, or rejected, when notifications for that event are implemented, then the relevant proposer or reviewer is informed.
- [ ] Given a merge conflict is detected, when notifications for conflicts are implemented, then an authorised reviewer can identify the affected proposal/entity.
- [ ] Given accepted changes are saved, when notifications for accepted changes are implemented, then the relevant participants can identify the affected world content.
- [ ] Given notifications are not implemented for an optional event, when the core workflow runs, then the absence of an advanced social-notification system does not block the underlying action.
