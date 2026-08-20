# E3 — Entities
 
Everything a world contains is an entity: a character, a location, a faction, an
event. Every entity belongs to a type, and a world's types are what decide which
kinds of thing that world can hold.
 
---
 
## US-E3-01 — A new world comes with default entity types
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — types are predefined, and the owner can manage them
 
**As a** world owner
**I want** my new world to already have a sensible set of entity types, each with the attributes that kind of thing usually needs
**so that** I can start writing content immediately instead of designing categories and fields first.
 
### Acceptance criteria
- [ ] Given I have just created a world, when I open it, then it already contains a default set of entity types.
- [ ] Given I create an entity under a default type, when the form opens, then it already offers the attributes that type comes with.
- [ ] Given a world has its default types, when I open one, then I can rename it and change its attributes as if I had added it myself.
### Requires clarification
- Which types make up the default set, and which attributes each one carries. Proposed: Character (summary, status, species, age, role), Location (summary, type, region), Faction (summary, leader, headquarters), Event (summary, date), Item (summary, owner). Flat, with no parent-child nesting between them.
---
 
## US-E3-02 — Add an entity type
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "owner of repo decides layers of entities"
 
**As a** world owner
**I want** to add a new entity type to my world, optionally under an existing one
**so that** the world's categories fit the setting I am building.
 
### Acceptance criteria
- [ ] Given I own the world, when I add a type with a name, then it appears in that world's list of types and entities can be created under it.
- [ ] Given I add a type without a name, when I confirm, then it is not created and I am told a name is required.
- [ ] Given I give the type a name already used in this world, when I confirm, then it is rejected and I am told the name is taken.
- [ ] Given I choose an existing type as the parent, when I add the new type, then it is shown nested under that parent.
---
 
## US-E3-03 — Rename an entity type
 
**Priority:** Should | **Iteration:** 1 | **Source:** client 12/08 — the owner can manage the predefined types
 
**As a** world owner
**I want** to rename an entity type
**so that** the categories keep matching the language of my setting as it develops.
 
### Acceptance criteria
- [ ] Given a type exists, when I rename it, then the new name is shown everywhere that type appears, and its entities are unaffected.
- [ ] Given I rename it to a name already used in this world, when I confirm, then it is rejected and I am told the name is taken.
### Out of scope
- Deleting an entity type. A type may hold a large amount of work, so for this semester types can be added and renamed but not removed.
---
 
## US-E3-04 — Add attributes to an entity type
 
**Priority:** Must | **Iteration:** 1 | **Source:** inferred
 
**As a** world owner
**I want** to add attributes to an entity type, such as allegiance for a character
**so that** every entity of that type captures the same kinds of detail.
 
### Acceptance criteria
- [ ] Given I own the world, when I add an attribute to a type with a name, then that attribute appears on every entity of that type as an empty field.
- [ ] Given I add an attribute without a name, when I confirm, then it is not created and I am told a name is required.
- [ ] Given the type already has an attribute with that name, when I confirm, then it is rejected and I am told the name is taken.
### Out of scope
- Attribute data types and validation. Every attribute accepts free text this semester.
- Predefined value sets, where an attribute is chosen from a fixed list rather than typed freely.
- Filtering or sorting entities by attribute value.
---
 
## US-E3-05 — Rename or remove an attribute
 
**Priority:** Should | **Iteration:** 1 | **Source:** inferred
 
**As a** world owner
**I want** to rename or remove an attribute on a type
**so that** I can correct the structure as I work out what the setting actually needs.
 
### Acceptance criteria *(provisional)*
- [ ] Given a type has an attribute, when I rename it, then the new name is shown on every entity of that type and the values already recorded are unaffected.
- [ ] Given entities hold values against an attribute, when I remove it, then I am told how many entities are affected before anything is removed.
- [ ] Given I confirm the removal, when it completes, then the attribute no longer appears on any entity of that type.
### Requires clarification
- What happens to values already recorded against a removed attribute. The criteria above warn first and then discard them. The alternative is to keep the values hidden so the attribute can be restored, which is safer but leaves orphaned data.
---
 
## US-E3-06 — Create an entity
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — workflow includes "Entity Design"
 
**As a** world contributor
**I want** to create an entity under one of my world's types, with a name, a short summary and its attributes
**so that** the setting starts to have actual content in it.
 
### Acceptance criteria
- [ ] Given a world has entity types, when I create an entity under a type with a name, then it is saved and I am taken to it.
- [ ] Given the type has attributes, when I create the entity, then I can fill in a value for each of them, and leave any of them blank.
- [ ] Given I create the entity without a name, when I confirm, then it is not created and I am told a name is required.
---
 
## US-E3-07 — Browse and open entities
 
**Priority:** Must | **Iteration:** 1 | **Source:** inferred
 
**As a** world contributor
**I want** to see a world's entities grouped by type
**so that** I can find the one I want to read or work on.
 
### Acceptance criteria
- [ ] Given a world has entities, when I open a type, then its entities are listed, each showing enough to tell them apart without opening them.
- [ ] Given a type has no entities yet, when I open it, then I am told it is empty and shown how to add one.
- [ ] Given I select an entity from the list, when it opens, then I see its name, summary, description and attribute values.
---
 
## US-E3-08 — Write an entity's description
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "Details manually needs effort"; the description is the material AI generation later builds on
 
**As a** world contributor
**I want** to write a longer description on an entity, with formatting and images
**so that** the entity holds the actual detail of the setting rather than a one-line summary.
 
### Acceptance criteria
- [ ] Given I open an entity, when I write its description, then I can use basic formatting such as headings, bold and lists.
- [ ] Given I am writing a description, when I add an image, then it is stored with the entity and shown in the description.
- [ ] Given I have written a description, when I save and reopen the entity, then the content and its formatting are unchanged.
### Requires clarification
- Whether images are needed this semester. They matter for the world's presentation, but AI image generation is already planned for iteration 2, so manual uploads may be redundant.
---
 
## US-E3-09 — Edit an entity
 
**Priority:** Must | **Iteration:** 1 | **Source:** inferred
 
**As a** world contributor
**I want** to edit an entity's name, summary and attribute values
**so that** the setting can be corrected and expanded as it develops.
 
### Acceptance criteria
- [ ] Given I open an entity, when I change its summary or an attribute value and save, then the change is stored and shown when the entity is next opened.
- [ ] Given I clear the entity's name and save, when I confirm, then the change is rejected and I am told a name is required.
---
 
## US-E3-10 — Delete an entity
 
**Priority:** Should | **Iteration:** 1 | **Source:** inferred
 
**As a** world contributor
**I want** to delete an entity that no longer belongs in the world
**so that** mistakes and abandoned ideas do not clutter the setting.
 
### Acceptance criteria *(provisional)*
- [ ] Given I open an entity, when I delete it, then I am asked to confirm before anything is removed.
- [ ] Given I confirm, when the deletion completes, then the entity no longer appears in its type's list.
### Requires clarification
- Whether entities can be deleted at all. Entity types cannot be, and the client thinks of a world as a repository where history is kept, so deletion may belong with version history in E7 rather than as a plain removal here.
---
 
## US-E3-11 — Keep private notes on an entity
 
**Priority:** Could | **Iteration:** 1 | **Source:** inferred
 
**As a** world contributor
**I want** to keep notes and unrevealed details on an entity, separate from its description
**so that** I can record plot secrets and working ideas without publishing them with the rest of the world.
 
### Acceptance criteria *(provisional)*
- [ ] Given I open an entity, when I write in its notes, then they are saved and shown in a section distinct from the description.
- [ ] Given an entity has notes, when the entity is shown to anyone outside the world's contributors, then the notes are not included.
### Requires clarification
- Whether this is wanted at all. 