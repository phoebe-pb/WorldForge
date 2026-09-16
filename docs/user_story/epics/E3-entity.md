# E3 — Entity Types & Entities

Entity types categorise a world's entities. They form a flat list rather than a tree or hierarchy. All fields use free-text input; example values are helper text rather than dropdown options.

The predefined schemas are:

- **Character:** Name (required), Age, Gender, Species, Occupation / Role, Summary.
- **Location:** Name (required), Type, Region, Climate, Terrain, Summary.
- **Faction:** Name (required), Type, Ideology / Values, Goals / Agenda, Status, Summary.
- **Organisation:** Name (required), Type, Purpose / Function, Structure, Status, Summary.
- **Custom type:** Name (required), Summary.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E3-01 — Use predefined entity types

**Priority:** Must | **Source:** Functionality Alignment Checklist §7
**Status:** Target requirement — implementation verification pending

**As a world contributor, I want to use predefined entity types with relevant fields, so that common worldbuilding information can be recorded consistently.**

### Acceptance criteria

- [ ] Given I work with a Character, when its form opens, then it provides the Character fields defined above and requires only Name.
- [ ] Given I work with a Location, when its form opens, then it provides the Location fields defined above and requires only Name.
- [ ] Given I work with a Faction, when its form opens, then it provides the Faction fields defined above and requires only Name.
- [ ] Given I work with an Organisation, when its form opens, then it provides the Organisation fields defined above and requires only Name.
- [ ] Given an optional field is blank, when I save valid content through the applicable workflow, then the blank field does not prevent submission.
- [ ] Given an example is shown for a field, when I enter a different free-text value, then the system does not restrict me to the example values.

---

## US-E3-02 — Create a custom entity type

**Priority:** Must | **Source:** Functionality Alignment Checklist §7
**Status:** Target requirement — implementation verification pending

**As an authorised world manager, I want to create a limited custom entity type, so that I can categorise setting-specific entities without creating a complex schema.**

### Acceptance criteria

- [ ] Given I am authorised to manage entity types, when I create a custom type with a valid name, then it appears in that world's flat type list.
- [ ] Given an entity uses a custom type, when its form opens, then the only content fields are required Name and optional Summary.
- [ ] Given I omit the custom type name, when I submit the form, then creation is rejected and I am told the name is required.
- [ ] Given a custom type is created in World A, when World B is opened, then that type is not available in World B.

### To be confirmed

- Whether an MVP user chooses a custom entity type's graph colour from a constrained colour picker/palette, or the system assigns a colour from a predefined palette.

---

## US-E3-03 — Manage entity types

**Priority:** Must | **Source:** Functionality Alignment Checklist §4, §7
**Status:** Target requirement — implementation verification pending

**As an authorised world manager, I want to manage the entity types in my world, so that the available categories remain appropriate to the setting.**

### Acceptance criteria

- [ ] Given I am authorised, when I view entity types, then predefined and custom types are shown as a flat list with no parent-child nesting.
- [ ] Given I update supported metadata for a custom type, when I save, then the change applies only within the current world.
- [ ] Given I am not authorised to manage entity types, when I submit a management request, then the backend refuses it.
- [ ] Given a type management action could affect existing entities, when I initiate it, then the system explains the impact before applying it.

---

## US-E3-04 — Create an entity

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §11–12
**Status:** Target requirement — implementation verification pending

**As an authorised world contributor, I want to create an entity, so that I can add a character, place, group, or other concept to the world.**

### Acceptance criteria

- [ ] Given I choose an entity type and provide its required Name, when I submit the entity, then it enters the applicable direct-save or proposal workflow.
- [ ] Given I choose a predefined type, when I create the entity, then its type-specific fields are available.
- [ ] Given I choose a custom type, when I create the entity, then only Name and Summary are available.
- [ ] Given I omit Name, when I submit the form, then submission is rejected and I am told Name is required.
- [ ] Given I lack contribution permission, when I submit an entity creation request, then the backend refuses it.

---

## US-E3-05 — Browse and view entity details

**Priority:** Must | **Source:** Functionality Alignment Checklist §8
**Status:** Target requirement — implementation verification pending

**As a user with access to a world, I want to browse its entities and open their details, so that I can understand the world's content.**

### Acceptance criteria

- [ ] Given a world contains entities, when I open its entity area, then I can browse entities and identify their types.
- [ ] Given I select an entity, when its detail view opens, then I can see its Name, Summary, type-specific attributes, and relationships that I am allowed to view.
- [ ] Given version history or resources exist and I have access to them, when I open the relevant section, then they are associated with the selected entity.
- [ ] Given the world contains no entities, when I open its entity area, then I see an appropriate empty state.

---

## US-E3-06 — Edit an entity

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §10–14
**Status:** Target requirement — implementation verification pending

**As an authorised world contributor, I want to edit an entity, so that I can correct or expand the world's canonical information.**

### Acceptance criteria

- [ ] Given I am authorised to contribute, when I edit permitted fields and press Save, then the change enters the applicable direct-save or proposal workflow.
- [ ] Given pressing Save produces no modified information, when the request is processed, then no new entity version is created.
- [ ] Given I remove the required Name, when I submit the edit, then it is rejected and the canonical entity remains unchanged.
- [ ] Given I am not authorised to contribute, when I submit an edit request, then the backend refuses it.

---

## US-E3-07 — Remove an entity through version control

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §12
**Status:** Target requirement — implementation verification pending

**As an authorised world contributor, I want to remove an entity through the normal change workflow, so that obsolete content can be taken out without bypassing review and history.**

### Acceptance criteria

- [ ] Given I request entity removal, when I confirm the action, then it follows the direct-save or proposal rules for my role.
- [ ] Given a removal proposal is pending, when other users view the world, then the canonical entity remains unchanged.
- [ ] Given an authorised reviewer approves removal, when the change is saved, then the entity is removed from current canonical views and the change is represented in version history.
- [ ] Given removal is rejected, when the decision is recorded, then the canonical entity remains available.

---

## US-E3-08 — Manage an entity resource bank

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §16–17
**Status:** Target requirement — implementation verification pending

**As an authorised world contributor, I want to use an entity resource bank for uploaded and AI-generated images, so that its visual references stay with the entity.**

### Acceptance criteria

- [ ] Given I upload a supported image to an entity, when it is accepted, then it appears in that entity's resource bank.
- [ ] Given I accept an AI-generated image through the applicable workflow, when adoption completes, then it appears in the destination entity's resource bank.
- [ ] Given a resource belongs to Entity A, when Entity B is opened, then the resource is not presented as Entity B's resource.
- [ ] Given I lack permission to add or remove resources, when I submit the request, then the backend refuses it.
