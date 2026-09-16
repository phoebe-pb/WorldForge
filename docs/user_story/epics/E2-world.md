# E2 — World Creation & Management

A world is an independent workspace. Its entity types, entities, relationships, members, proposals, forum content, versions, resources, and AI context belong only to that world.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E2-01 — Create a world

**Priority:** Must | **Source:** Functionality Alignment Checklist §2–3
**Status:** Target requirement — implementation verification pending

**As a registered user, I want to create a fictional world, so that I have an independent workspace for my setting.**

### Acceptance criteria

- [ ] Given I am signed in, when I create a world with a valid name, then the world is created and I become its Owner.
- [ ] Given I create a world, when I provide a description, then it is stored with the world.
- [ ] Given world cover/image support is available, when I provide a supported image, then it is stored and displayed with the world.
- [ ] Given I create a world, when I choose an access mode, then exactly one of Public Editable, Public View-Only, Private Group, or Private is saved.
- [ ] Given the required world name is missing, when I submit the form, then the world is not created and I am told that a name is required.

---

## US-E2-02 — View worlds I own or collaborate on

**Priority:** Must | **Source:** Functionality Alignment Checklist §2, §19
**Status:** Target requirement — implementation verification pending

**As a registered user, I want to see the worlds I own or collaborate on, so that I can return to the correct workspace.**

### Acceptance criteria

- [ ] Given I own one or more worlds, when I open my dashboard, then those worlds are listed.
- [ ] Given I am a Co-owner or Editor in other worlds, when I open my dashboard, then those collaborative worlds are also listed.
- [ ] Given a world is listed, when I select it, then I am taken to that world subject to my current role.
- [ ] Given I no longer have access to a world, when I refresh my dashboard, then it is no longer listed as an accessible world.

---

## US-E2-03 — Edit world information and settings

**Priority:** Must | **Source:** Functionality Alignment Checklist §2–4
**Status:** Target requirement — implementation verification pending

**As a world Owner, I want to edit my world's information and settings, so that the workspace continues to match how the world should be presented and governed.**

### Acceptance criteria

- [ ] Given I am the Owner, when I update the world's name, description, supported cover/image, or settings and save, then the changes are stored and shown wherever applicable.
- [ ] Given I remove the required world name, when I save, then the update is rejected and the previous name is retained.
- [ ] Given I change the access mode, when I save, then the access and collaboration rules for the selected mode take effect.
- [ ] Given I am not authorised to manage world settings, when I submit a settings update, then the backend refuses it.

---

## US-E2-04 — Delete a world

**Priority:** Must | **Source:** Functionality Alignment Checklist §2
**Status:** Target requirement — implementation verification pending

**As a world Owner, I want to delete a world I control, so that I can remove a workspace that is no longer needed.**

### Acceptance criteria

- [ ] Given I am the Owner, when I choose to delete the world, then I am shown a clear confirmation before deletion proceeds.
- [ ] Given I cancel the confirmation, when I return to the world, then the world and all of its content remain unchanged.
- [ ] Given I confirm deletion, when it completes, then the world is no longer accessible or discoverable.
- [ ] Given I am not the Owner, when I submit a delete request, then the backend refuses it.

---

## US-E2-05 — Keep world data isolated

**Priority:** Must | **Source:** Functionality Alignment Checklist §2, §15–18
**Status:** Target requirement — implementation verification pending

**As a world participant, I want to keep each world's content isolated, so that information and actions from one world cannot leak into another.**

### Acceptance criteria

- [ ] Given an entity, relationship, member, proposal, forum post, version, resource, or AI draft belongs to World A, when World B is loaded, then that record is not included as World B content.
- [ ] Given a request combines identifiers from different worlds, when the backend validates it, then the request is rejected.
- [ ] Given I cannot access a world, when I search or use AI elsewhere, then that world's private information is not returned or used as context.
