# E3 — Entity Types & Entities

Entity types categorise a world's entities. They form a flat list rather than a tree or hierarchy. All fields use free-text input; example values are helper text rather than dropdown options.

**R1 — Predefined schemas:**

- Character: Name (required); Age, Gender, Species, Occupation / Role, and Summary (optional).

- Location: Name (required); Type, Region, Climate, Terrain, and Summary (optional).

- Faction: Name (required); Type, Ideology / Values, Goals / Agenda, Status, and Summary (optional).

- Organisation: Name (required); Type, Purpose / Function, Structure, Status, and Summary (optional).

- Custom type: Name (required) and Summary (optional).

**R2 — Name validation**

During entity creation, entity type creation and entity edition, the field “Name” is required. A missing or whitespace-only name is treated as empty and is invalid. When an invalid Name is submitted, the operation is rejected and an error message is displayed.

---

## US-E3-01 — Create an entity using a pre-defined entity type

**As a world Owner, Co-owner, or Editor, I want to create entities using the predefined type schemas, so that each entity captures the information required for its type.**

### Acceptance criteria

- [x] **AC-E3-01-01** — Given I click “+New Entity” in the world’s Entities page, then it shows a “Create new entity” page,  guiding me to select Entity type, enter predefined attributes fields (detailed schema in R1), and upload image; If a custom Type is selected, then it shows required Name and optional Summary only.
- [x] **AC-E3-01-02** — Given I am the Owner or Co-owner and filled in a valid entity Name, when I click “Create Entity”, then the entity is added into the Entities list and Knowledge Graph.
- [x] **AC-E3-01-03** — Given I am the Editor and filled in a valid entity Name, when I click “Create Entity”, then this change will submit a proposal for review.
---

## US-E3-02 — Create a custom entity type

**As a world Owner or Co-owner, I want to create a custom entity type, so that I can categorise setting-specific entities.**

### Acceptance criteria

- [x] **AC-E3-02-01** — Given I am the Owner or Co-owner, when I click “+New Type” and enterType Name, Display colour and click “Create Type”, then it is saved to entity types.
- [x] **AC-E3-02-02** — Given I enter a Type name that duplicates an existing name ignoring case, when I click “Create Type”, then it is rejected and an error message is displayed.
---

## US-E3-03 — Browse and view entity details

**As a user, I want to browse world entities and open their details, so that I can understand the world's content.**

### Acceptance criteria

- [x] **AC-E3-03-01** — Given a world contains entities, when I open the Entities page, then a list of entities is displayed, with each entity showing its Name, Type, Last Updated Date, and available Actions.
- [x] **AC-E3-03-02** — Given no entities had been created, when the entities page opens, then the page shows “No entity found”.
- [x] **AC-E3-03-03** —Given an entity is selected, then a detailed entity panel opens, showing entity Overview (summary), existing Relationships, Version History and Resource.
- [x] **AC-E3-03-04** — Given an image is uploaded for an entity, when that entity is selected, then the image displayed in the entity header and Resource page.
---

## US-E3-04 — Edit or Remove an entity

**As a world Owner, Co-owner, or Editor, I want to edit or remove an entity, so that I can correct, expand or delete the world's information.**

### Acceptance criteria

- [x] **AC-E3-04-01**— Given I am an Owner or Co-owner and on an entity’s detail page, when I click “Edit”, enter valid changes and click “Save Changes”, then the entity details are updated.
- [x] **AC-E3-04-02** — Given I am an Owner or Co-owner and on an entity’s detail page, when I click “Remove” and select “Delete entity”, then the entity is deleted from the Entities list and Knowledge graph.
- [x] **AC-E3-04-03** — Given I am an Editor and on an entity’s detail page, when I click “Edit”, change at least one of the fields and click “Submit Proposal”, then this change will submit a proposal for review.
- [x] **AC-E3-04-04** — Given I am an Editor and on an entity’s detail page, when I click “Remove” and select “Submit request”,  then this change will submit a proposal for review.
- [x] **AC-E3-04-05** —  Given I am an Editor and on the Edit Entity page, when I leave every field unchanged and click “Submit Proposal”, then an error message is displayed and no proposal is submitted.
- [x] **AC-E3-04-06** — Given I am on the Edit Entity page or Delete entity page, when I click “Cancel”, then I am back to the entity detail page and no change is made.
---

## US-E3-05 — Attach or edit entity image

**As a world Owner, Co-owner, or Editor, I want to attach images to an entity or edit entity image, so that I can visually represent the entity and manage its associated image resource**

### Acceptance criteria

- [x] **AC-E3-05-01** — Given I am an Owner or Co-owner and on the Create new entity or Edit entity page, when I upload a non-empty PNG or JPEG image (up to 20 MB, inclusive) and click “Save Changes”, then the image is stored in the Resource page and displayed as entity profile image.
- [x] **AC-E3-05-02** — Given I am an Editor and on the Create new entity or Edit entity page, when I upload a non-empty PNG or JPEG image (up to 20 MB, inclusive) and click “Submit proposal”, then this change will submit a proposal for review.
- [x] **AC-E3-05-03** — Given I upload an image over 20 MB, then the file is rejected and an error message is displayed.

---
