# E3 — Entity Types & Entities

Entity types categorise a world's entities. They form a flat list rather than a tree or hierarchy. All fields use free-text input; example values are helper text rather than dropdown options.

The predefined schemas are:

- **Character:** Name (required); Age, Gender, Species, Occupation / Role, and Summary (optional).
- **Location:** Name (required); Type, Region, Climate, Terrain, and Summary (optional).
- **Faction:** Name (required); Type, Ideology / Values, Goals / Agenda, Status, and Summary (optional).
- **Organisation:** Name (required); Type, Purpose / Function, Structure, Status, and Summary (optional).
- **Custom type:** Name (required) and Summary (optional).

The completed stories in this epic describe the present frontend and backend implementation.

---

## US-E3-01 — Use predefined entity types

**Priority:** Must | **Source:** Functionality Alignment Checklist §7
**Status:** Completed

**As an Owner, Co-owner, or Editor, I want to create entities using the predefined type schemas, so that each entity captures the information required for its type.**

### Acceptance criteria

- [x] **AC-E3-01-01** —Given Character is selected, when the form opens, then it shows required Name and optional Age, Gender, Species, Occupation / Role, and Summary.
- [x] **AC-E3-01-02** — Given Location is selected, when the form opens, then it shows required Name and optional Type, Region, Climate, Terrain, and Summary.
- [x] **AC-E3-01-03** — Given Faction is selected, when the form opens, then it shows required Name and optional Type, Ideology / Values, Goals / Agenda, Status, and Summary.
- [x] **AC-E3-01-04** — Given Organisation is selected, when the form opens, then it shows required Name and optional Type, Purpose / Function, Structure, Status, and Summary.
- [x] **AC-E3-01-05** — Given Name is blank or whitespace-only, when an entity or proposal is submitted, then it is rejected and nothing is created.
- [x] **AC-E3-01-06** —  Given a predefined Type is selected, when I enter a custom text value, then the value is accepted.
- [x] **AC-E3-01-07** — Given a predefined entity payload contains an attribute not declared for its selected type, or contains a non-text attribute value, when it is submitted, then the backend rejects the request.

---

## US-E3-02 — Create a custom entity type

**Priority:** Must | **Source:** Functionality Alignment Checklist §7
**Status:** Completed

**As an Owner or Co-owner, I want to create a custom entity type with its graph appearance, so that I can categorise setting-specific entities and recognise them in the knowledge graph.**

### Acceptance criteria

- [x] **AC-E3-02-01** —Given an Owner or Co-owner enters a Name, hex colour, when they create the Type, then it is saved in the current world.
- [x] **AC-E3-02-02** — Given a custom Type is selected, when the entity form opens, then it shows required Name and optional Summary only.
- [x] **AC-E3-02-03** — Given the Type name is blank or whitespace-only, when it is submitted, then it is rejected.
- [x] **AC-E3-02-04** — Given a custom Type belongs to World A, when World B loads its Types, then that Type is not returned.
- [x] **AC-E3-02-05** — Given a Type name duplicates an existing name ignoring case, when it is submitted, then it is rejected.

---

## US-E3-03 — View available entity types

**Priority:** Must | **Source:** Functionality Alignment Checklist §4, §7
**Status:** Completed

**As a signed-in user who can access a world, I want to view that world's predefined and custom entity types, so that I can identify how its entities are categorised.**

### Acceptance criteria

- [x] **AC-E3-03-01** — Given I am an Owner, Co-owner, Editor, Viewer, or signed-in public-world visitor, when I load a world I can access, then its predefined and custom entity types are returned as one flat list.

---

## US-E3-04 — Create an entity

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §11–12
**Status:** Completed

**As an Owner, Co-owner, or Editor, I want to submit a new entity using one of the current world's entity types, so that it is either added directly or reviewed as a proposal according to my role.**

### Acceptance criteria

- [x] **AC-E3-04-01** — Given a current-world Entity Type and non-empty Name, when I attempt to create an entity, then the entity is created and saved in world content.
- [x] **AC-E3-04-02** — Given an Editor submits a valid entity, when submission succeeds, then a pending proposal is created and owner or co-owner review is reported.
- [x] **AC-E3-04-03** —  Given Owner or Co-owner approves the proposal, when approval completes, then the entity is created and appears in the entity list.
- [x] **AC-E3-04-04** — Given Name is missing, blank, or whitespace-only, when creation is submitted, then it is rejected, nothing is created and an error message appears.
- [x] **AC-E3-04-05** — Given a Viewer or Guest, when entity or proposal creation is requested, then the backend refuses it. 
- [x] **AC-E3-04-06** — Given I attempt to set the Entity Type to one that’s not in the current world, when creation is submitted, then the action is rejected and nothing is created.

---

## US-E3-05 — Browse and view entity details

**Priority:** Must | **Source:** Functionality Alignment Checklist §8
**Status:** Completed

**As a  Owner, Co-owner, or Editor, I want to browse its entities and open their details, so that I can understand the world's content.**

### Acceptance criteria

- [x] **AC-E3-05-01** — Given a world contains entities, when I open its Entities page, then each entity shows its Name, Type, and available actions.
- [x] **AC-E3-05-02** —Given an entity is selected, when Overview opens, then it shows its metadata, Summary or empty state, and stored attributes.
- [x] **AC-E3-05-03** — Given the world contains no entities, when I open its entity area, then I see an appropriate empty state.
- [x] **AC-E3-05-04** — Given Resource opens, when images exist, then only this entity's images support preview and download; otherwise the empty message appears 
- [x] **AC-E3-05-06** — Given no entities had been created, when the entities page opens, then the page shows “No entity found”. 

---

## US-E3-06 — Edit an entity

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §10–14
**Status:** Partial

**As an  Owner, Co-owner, or Editor, I want to edit an entity, so that I can correct or expand the world's canonical information.**

### Acceptance criteria

- [x] **AC-E3-06-01** — Given I am an Owner and submit valid changes, when the edit succeeds, then the updated details are shown for the entity. 
- [ ] **AC-E3-06-02** — Given an Editor or collaborative Co-owner submits a valid edit, when it succeeds, then a pending proposal is created and the entity stays unchanged until approval.
- [x] **AC-E3-06-03** —  Given Name is missing, blank, or whitespace-only, when the user attempts to save the changes, then an error message is displayed and the entity remains unchanged. 
- [x] **AC-E3-06-04** — Given a Viewer or Guest, when they attempt to edit an entity, then the system denies the request and the entity remains unchanged.
- [x] **AC-E3-06-05** — Given a proposal matches the current Name, Summary, Type, and attributes, when submitted, then it is rejected as unchanged. 

---

## US-E3-07 —  Remove an entity through version control

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §12
**Status:** Partial

**As an Owner, Co-owner, or Editor, I want to remove an obsolete entity, so that Owners and Co-owners can delete directly while Editors request deletion for review.**

### Acceptance criteria

- [ ] **AC-E3-07-01** — Given an Owner, Co-owner, or Editor selects the remove icon for an entity, when the confirmation dialog appears, then it displays the entity name and shows “Delete entity” for Owners/Co-owners or “Submit request” for Editors.
- [x] **AC-E3-07-02** — Given the deletion confirmation is open, when it is cancelled, then no deletion or proposal is submitted and the entity remains available.
- [x] **AC-E3-07-03** — Given I am an Owner, when I confirm deletion, then the entity and its relationships are permanently removed.
- [x] **AC-E3-07-04** — Given an Editor, when deletion is confirmed, then a pending delete proposal is created and the canonical entity and its relationships remain unchanged.
- [ ] **AC-E3-07-05** — Given a pending delete proposal, when an Owner or Co-owner other than the proposer approves it, then the entity and its relationships are removed.
- [ ] **AC-E3-07-06** — Given a pending delete proposal, when an Owner or Co-owner other than the proposer rejects it, then the proposal is no longer pending and the canonical entity and its relationships remain available. 

---

## US-E3-08 —  Manage an entity resource bank

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §16–17
**Status:** Completed

**As an Owner or Co-owner, I want to attach images to an entity as visual references.**

### Acceptance criteria

- [x] **AC-E3-08-01** — Given an Owner or Co-owner selects a non-empty PNG/JPEG up to 5 MB, when create/edit succeeds, then it becomes the titled profile image in Resource.
- [x] **AC-E3-08-02** — Given an entity already has a profile image, when a new profile image is uploaded, then the new image becomes the profile image while the previous image remains in the resource bank.
- [x] **AC-E3-08-03** —  Given an image belongs to one entity, when another entity’s resource bank is viewed, then that image is not displayed.
- [x] **AC-E3-08-04** — Given a user does not have permission to upload images, when they attempt to upload an image to an entity’s resource bank, then the request is rejected and no image is added.
- [x] **AC-E3-08-05** — Given a file is empty, non-PNG/JPEG, or content-type-spoofed, when the user attempts to upload it, then the file is rejected and no image is added. 
- [x] **AC-E3-08-06** — Given an image exceeds 5 MB, when it is unloaded, then the upload is rejected and an error message indicates that images must be 5 MB or smaller.
- [x] **AC-E3-08-07** — Given an entity is successfully saved but its image upload fails, when the operation is completed, then the entity remains saved and an error message is displayed for the failed image upload.
