# E3 — Entities

Everything a world contains is an entity: a character, location, faction, item, event, or a setting-specific category. Every entity belongs to one flat entity type.

## Confirmed scope decisions (21/08)

- Entity types are flat. There is no required parent-child hierarchy or nested type tree.
- Predefined entity types can provide richer, system-defined fields appropriate to that type.
- A custom entity type remains deliberately limited: entities of that type use the core name and description fields only.
- Contributors can permanently delete an entity after confirmation. There is no restore option in the current scope.

## Provisional visual metadata interpretation

The team discussed using colour, rather than different node shapes, to distinguish entity types in the Knowledge Graph. The working interpretation is that colour is display metadata, not part of a custom entity's content schema. This preserves the client decision that custom entities have name and description only.

- Predefined entity types use system-defined display colours.
- A custom entity type may later allow its owner to choose a display colour.
- Colour changes graph presentation only; it does not create fields, hierarchy, or semantic rules.
- Until colour persistence is approved and implemented, the frontend may use a stable palette without claiming the colour is saved.

---

## US-E3-01 — A new world comes with default entity types

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 and clarification 21/08

**As a** world owner

**I want** a new world to include sensible predefined entity types

**so that** I can start creating structured world content immediately.

### Acceptance criteria

- [x] Given I create a world, when its workspace is initialised, then it includes Character, Location, Faction, Item, and Event types.
- [ ] Given I create an entity under a predefined type, when the form opens, then it offers the richer system-defined fields for that type.
- [x] Given I view the world's entity types, then they are presented as a flat list with no parent-child nesting.

### Requires clarification

- The final field set for each predefined type. Candidate examples include character status/species/age, location region, faction leader, event date, and item owner.

---

## US-E3-02 — Add a custom entity type

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 and clarification 21/08

**As a** world owner

**I want** to add a flat custom entity type

**so that** the world's categories fit the setting without introducing custom schema complexity.

### Acceptance criteria

- [x] Given I own the world, when I add a type with a unique name, then it appears in the world's flat type list.
- [ ] Given I add a custom type, when contributors create entities under it, then those entities use name and description only.
- [ ] Given I add a type without a name, when I confirm, then it is rejected and I am told a name is required.
- [ ] Given the name is already used in the world, when I confirm, then the type is rejected with a clear duplicate-name message.
- [ ] Given custom type colour is approved as visual metadata, when I choose a colour, then it is used for that type's graph nodes without changing its content fields.

### Out of scope

- Parent entity types or nested type trees.
- User-authored fields or arbitrary attribute schemas for custom entity types.

---

## US-E3-03 — Rename an entity type

**Priority:** Should | **Iteration:** 1 | **Source:** client 12/08 — the owner can manage entity types

**As a** world owner

**I want** to rename an entity type

**so that** the categories match the language of my setting.

### Acceptance criteria

- [ ] Given a type exists, when I rename it, then its new name is shown everywhere and its entities are unaffected.
- [ ] Given the new name is already used in the world, when I confirm, then the rename is rejected.

### Out of scope

- Deleting an entity type. A type may contain substantial work, so types can be added and renamed but not removed in the current scope.

---

## US-E3-04 — Use fields supplied by a predefined entity type

**Priority:** Must | **Iteration:** 1 | **Source:** client clarification 21/08

**As a** world contributor

**I want** predefined entity types to provide relevant structured fields

**so that** common worldbuilding details can be recorded consistently.

### Acceptance criteria

- [ ] Given I create or edit an entity under a predefined type, then I see that type's system-defined fields.
- [ ] Given a predefined field is optional, when I leave it blank, then the entity can still be saved.
- [ ] Given the predefined field schema changes, then existing entity values are preserved wherever the field still exists.

### Out of scope

- Owners adding, renaming, or removing arbitrary fields.
- Custom entity types defining their own attribute schemas.

---

## US-E3-05 — Describe a custom entity

**Priority:** Must | **Iteration:** 1 | **Source:** client clarification 21/08 — custom type uses name and description only

**As a** world contributor

**I want** to give a custom entity a name and description

**so that** setting-specific concepts can be recorded without building a custom schema.

### Acceptance criteria

- [ ] Given I create an entity under a custom type, then the form contains name and description without user-defined attribute fields.
- [ ] Given I omit the name, when I save, then the entity is rejected and I am told a name is required.
- [ ] Given I save a description, when I reopen the entity, then the description is unchanged.

---

## US-E3-06 — Create an entity

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — workflow includes Entity Design

**As a** world contributor

**I want** to create an entity under one of the world's flat entity types

**so that** the world starts to contain useful content.

### Acceptance criteria

- [x] Given a world has entity types, when I create an entity with a type and name, then it is saved.
- [ ] Given I choose a predefined type, then I can complete its system-defined fields.
- [ ] Given I choose a custom type, then I can complete only the core name and description fields.
- [ ] Given I omit the entity name, when I confirm, then it is rejected and I am told a name is required.

---

## US-E3-07 — Browse and open entities

**Priority:** Must | **Iteration:** 1 | **Source:** inferred

**As a** world contributor

**I want** to browse a world's entities by type

**so that** I can find the entity I want to read or edit.

### Acceptance criteria

- [x] Given a world has entities, when I open it, then its entities are listed with their names and summaries.
- [ ] Given I filter or group by type, then entities of that flat type are shown without a hierarchy tree.
- [x] Given a world has no entities, then I am shown an empty state and a way to add one.
- [ ] Given I select an entity, then I see its name, description, type, and applicable predefined fields.

---

## US-E3-08 — Write an entity's description

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — details entered manually

**As a** world contributor

**I want** to write a detailed description for an entity

**so that** the entity contains useful lore and context.

### Acceptance criteria

- [ ] Given I edit an entity description, when I save and reopen it, then the content is unchanged.
- [ ] Given rich-text formatting is included in scope, when I use headings, bold text, or lists, then the formatting is preserved.

### Requires clarification

- Whether rich text and manual image upload are required this semester.

---

## US-E3-09 — Edit an entity

**Priority:** Must | **Iteration:** 1 | **Source:** inferred

**As a** world contributor

**I want** to edit an entity's permitted fields

**so that** the setting can be corrected and expanded.

### Acceptance criteria

- [x] Given I update an entity through the API, then the change is stored as a new entity version.
- [ ] Given I edit an entity in the frontend, then predefined entities expose their supplied fields and custom entities remain limited to core fields.
- [ ] Given I clear the entity name, when I save, then the change is rejected.

---

## US-E3-10 — Permanently delete an entity

**Priority:** Should | **Iteration:** 1 | **Source:** client clarification 21/08 — permanent deletion with no restore

**As a** world contributor

**I want** to permanently delete an entity that no longer belongs in the world

**so that** mistakes and abandoned ideas do not clutter the setting.

### Acceptance criteria

- [ ] Given I choose delete in the frontend, then I am asked to confirm that the action cannot be undone.
- [x] Given deletion is confirmed through the API, then the entity is permanently removed and cannot be restored.
- [x] Given the entity participates in relationships, when it is deleted, then those relationships and their dependent records are removed.

---

## US-E3-11 — Keep private notes on an entity

**Priority:** Could | **Iteration:** Later | **Source:** inferred

**As a** world contributor

**I want** private notes to remain separate from an entity's shared description

**so that** unrevealed details are not published with the world.

### Acceptance criteria *(provisional)*

- [ ] Given I add a private note, then it is stored separately from the shared description.
- [ ] Given a viewer opens the entity, then contributor-only notes are not returned or displayed.

### Requires clarification

- Whether private notes are required in the semester scope.
