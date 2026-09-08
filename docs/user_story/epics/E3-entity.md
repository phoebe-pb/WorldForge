# E3 — Entities

Everything a world contains is an entity: a character, location, faction, item, event, or a setting-specific category. Every entity belongs to one flat entity type.

## Confirmed scope decisions (21/08)

- Entity types are flat. There is no required parent-child hierarchy or nested type tree.
- Predefined entity types can provide richer, system-defined fields appropriate to that type.
- A custom entity type remains deliberately limited: entities of that type use the core name and description fields only.
- Owners/co-owners can permanently delete an entity after confirmation. Editor deletion requests require approval, then hide the entity and its relationships while retaining history. No restore action is currently implemented.

## Provisional visual metadata interpretation

The team discussed using colour, rather than different node shapes, to distinguish entity types in the Knowledge Graph. The working interpretation is that colour is display metadata, not part of a custom entity's content schema. This preserves the client decision that custom entities have name and description only.

- Predefined entity types use system-defined display colours.
- A custom entity type now allows its owner to choose a display colour.
- Colour changes graph presentation only; it does not create fields, hierarchy, or semantic rules.
- Colour persistence and graph rendering are implemented; this does not establish client approval of the provisional scope.

---

## US-E3-01 — A new world comes with default entity types

**Priority:** Must | **Iteration:** 1 | **Source:** latest client demo — default types confirmed by the team
**Status:** Done

**As a** world owner

**I want** a new world to include sensible predefined entity types

**so that** I can start creating structured world content immediately.

### Acceptance criteria

- [x] Given I create a world, when its workspace is initialised, then it includes Character, Location, Faction, and Organisation types.
- [x] Given I create an entity under a predefined type, when the form opens, then it offers the richer system-defined fields for that type.
- [x] Given I view the world's entity types, then they are presented as a flat list with no parent-child nesting.

---

## US-E3-02 — Add a custom entity type

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 and clarification 21/08
**Status:** Done — custom colour is persisted; its scope remains provisional above.

**As a** world owner

**I want** to add a flat custom entity type

**so that** the world's categories fit the setting without introducing custom schema complexity.

### Acceptance criteria

- [x] Given I own the world, when I add a type with a unique name, then it appears in the world's flat type list.
- [x] Given I add a custom type, when contributors create entities under it, then those entities use name and description only.
- [x] Given I add a type without a name, when I confirm, then it is rejected and I am told a name is required.
- [x] Given the name is already used in the world, when I confirm, then the type is rejected with a clear duplicate-name message.
- [x] Given custom type colour is approved as visual metadata, when I choose a colour, then it is used for that type's graph nodes without changing its content fields.

### Out of scope

- Parent entity types or nested type trees.
- User-authored fields or arbitrary attribute schemas for custom entity types.

---

## US-E3-03 — Rename an entity type

**Priority:** Should | **Iteration:** 1 | **Source:** client 12/08 — the owner can manage entity types
**Status:** Not started — no type-renaming endpoint or UI.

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
**Status:** Done

**As a** world contributor

**I want** predefined entity types to provide relevant structured fields

**so that** common worldbuilding details can be recorded consistently.

### Acceptance criteria

- [x] Given I create or edit an entity under a predefined type, then I see that type's system-defined fields.
- [x] Given a predefined field is optional, when I leave it blank, then the entity can still be saved.
- [x] Given the predefined field schema changes, then existing entity values are preserved wherever the field still exists.

### Out of scope

- Owners adding, renaming, or removing arbitrary fields.
- Custom entity types defining their own attribute schemas.

---

## US-E3-05 — Describe a custom entity

**Priority:** Must | **Iteration:** 1 | **Source:** client clarification 21/08 — custom type uses name and description only
**Status:** Done

**As a** world contributor

**I want** to give a custom entity a name and description

**so that** setting-specific concepts can be recorded without building a custom schema.

### Acceptance criteria

- [x] Given I create an entity under a custom type, then the form contains name and description without user-defined attribute fields.
- [x] Given I omit the name, when I save, then the entity is rejected and I am told a name is required.
- [x] Given I save a description, when I reopen the entity, then the description is unchanged.

---

## US-E3-06 — Create an entity

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — workflow includes Entity Design
**Status:** Done — editors submit through E7; owners/co-owners save directly.

**As a** world contributor

**I want** to create an entity under one of the world's flat entity types

**so that** the world starts to contain useful content.

### Acceptance criteria

- [x] Given a world has entity types, when I create an entity with a type and name, then it is saved.
- [x] Given I choose a predefined type, then I can complete its system-defined fields.
- [x] Given I choose a custom type, then I can complete only the core name and description fields.
- [x] Given I omit the entity name, when I confirm, then it is rejected and I am told a name is required.

---

## US-E3-07 — Browse and open entities

**Priority:** Must | **Iteration:** 1 | **Source:** inferred
**Status:** Partial — details work; the list omits summaries and has no dedicated type filter/grouping.

**As a** world contributor

**I want** to browse a world's entities by type

**so that** I can find the entity I want to read or edit.

### Acceptance criteria

- [ ] Given a world has entities, when I open it, then its entities are listed with their names and summaries.
- [ ] Given I filter or group by type, then entities of that flat type are shown without a hierarchy tree.
- [x] Given a world has no entities, then I am shown an empty state and a way to add one.
- [x] Given I select an entity, then I see its name, description, type, and applicable predefined fields.

---

## US-E3-08 — Write an entity's description

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — details entered manually
**Status:** Partial — plain-text descriptions are saved; rich-text editing is absent.

**As a** world contributor

**I want** to write a detailed description for an entity

**so that** the entity contains useful lore and context.

### Acceptance criteria

- [x] Given I edit an entity description, when I save and reopen it, then the content is unchanged.
- [ ] Given rich-text formatting is included in scope, when I use headings, bold text, or lists, then the formatting is preserved.
- [x] Given I am an owner/co-owner editing an entity, when I upload a valid PNG or JPG image up to 5 MB and save, then I can view it in the entity's resources.

### Requires clarification

- Whether rich text is required this semester. Manual PNG/JPG upload is implemented for owners/co-owners.

---

## US-E3-09 — Edit an entity

**Priority:** Must | **Iteration:** 1 | **Source:** inferred
**Status:** Done — editors submit through E7; owners/co-owners save directly.

**As a** world contributor

**I want** to edit an entity's permitted fields

**so that** the setting can be corrected and expanded.

### Acceptance criteria

- [x] Given I update an entity through the API, then the change is stored as a new entity version.
- [x] Given I edit an entity in the frontend, then predefined entities expose their supplied fields and custom entities remain limited to core fields.
- [x] Given I clear the entity name, when I save, then the change is rejected.

---

## US-E3-10 — Delete an entity

**Priority:** Should | **Iteration:** 1 | **Source:** latest confirmed workflow — direct deletion and approved editor requests
**Status:** Done

**As a** world contributor

**I want** to delete an entity that no longer belongs in the world

**so that** mistakes and abandoned ideas do not clutter the setting.

### Acceptance criteria

- [x] Given I am an owner/co-owner and choose delete in the frontend, then I am asked to confirm that the action cannot be undone.
- [x] Given an owner/co-owner confirms deletion through the API, then the entity is permanently removed and cannot be restored.
- [x] Given the entity participates in relationships, when an owner/co-owner permanently deletes it, then those relationships and their dependent records are removed.
- [x] Given I am an editor, when I confirm a deletion request, then it awaits owner review; approval hides the entity and its relationships while retaining their history.

---

## US-E3-11 — Keep private notes on an entity

**Priority:** Could | **Iteration:** Later | **Source:** inferred
**Status:** Not started — no separate private-note storage or UI.

**As a** world contributor

**I want** private notes to remain separate from an entity's shared description

**so that** unrevealed details are not published with the world.

### Acceptance criteria *(provisional)*

- [ ] Given I add a private note, then it is stored separately from the shared description.
- [ ] Given a viewer opens the entity, then contributor-only notes are not returned or displayed.

### Requires clarification

- Whether private notes are required in the semester scope.
