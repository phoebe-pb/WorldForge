# E4 — Relationships & Knowledge Graph

The knowledge graph is the required visual model for connections between entities. Entity types are not represented as a tree or hierarchy. A relationship is directed and contains a source entity, a different target entity, a predefined or custom label, and an optional description. Both entities must belong to the current world.

---

## US-E4-01 — Create a directed relationship

**Priority:** Must | **Source:** Functionality Alignment Checklist §9, §12
**Status:** Completed

**As an authorised world contributor, I want to create a labelled relationship between two entities, so that the world records how those entities are connected.**

### Acceptance criteria

- [x] **AC-E4-01-01** — Given I select two different entities from the current world and provide a label, when I save the relationship successfully, then it appears from the source entity to the target entity.
- [x] **AC-E4-01-02** — Given I select the same entity as both the source and target, when I try to create the relationship, then no relationship is created and an error is shown.
- [x] **AC-E4-01-03** —  Given I open the relationship label dropdown, when I choose a label, then I can select a predefined label or enter a custom label.
- [x] **AC-E4-01-04** —Given I leave a custom label blank or enter only spaces, when I try to create the relationship, then no relationship is created and a label error is shown.
- [x] **AC-E4-01-05** —Given I enter an optional description, when the relationship is saved successfully, then the description appears with the relationship.
- [x] **AC-E4-01-06** — Given I am creating a relationship in a world, when I choose its source and target, then only entities from that world are available.

---

## US-E4-02 — View an entity's relationships

**Priority:** Must | **Source:** Functionality Alignment Checklist §8–9
**Status:** Completed

**As a user with access to a world, I want to view an entity’s incoming and outgoing relationships, so that I can understand how it is connected to other entities.**

### Acceptance criteria

- [x] **AC-E4-02-01** — Given I open an entity with outgoing relationships, when I view its Relationships section, then I can see each target entity, direction, label, and available description.
- [x] **AC-E4-02-02** — Given I open an entity with incoming relationships, when I view its Relationships section, then I can see each source entity, direction, label, and available description.
- [x] **AC-E4-02-03** — Given I open an entity with no relationships, when I view its Relationships section, then I see an empty-state message.
- [x] **AC-E4-02-04** — Given I open an entity in the current world, when I view its relationships, then I do not see relationships from other worlds.

---

## US-E4-03 — Edit or remove a relationship

**Priority:** Must | **Source:** Functionality Alignment Checklist §9, §12
**Status:** Completed

**As an Owner, Co-owner, or Editor, I want to edit or remove a relationship, so that incorrect or outdated connections can be corrected.**

### Acceptance criteria

- [x] **AC-E4-03-01** —Given I change an existing relationship’s label or description, when the changes are saved successfully, then I can see the updated relationship details.
- [x] **AC-E4-03-02** — Given I leave a custom label blank or enter only spaces, when I try to save the changes, then the relationship remains unchanged and a label error is shown.
- [x] **AC-E4-03-03** —Given I choose to delete a relationship, when the confirmation opens, then I can see its source entity, target entity, and label.
- [x] **AC-E4-03-04** — Given I have opened the deletion confirmation, when I cancel it, then the relationship remains unchanged.
- [x] **AC-E4-03-05** — Given I confirm the deletion, when the relationship is deleted successfully, then I can no longer see it on the entities or in the knowledge graph.

---

## US-E4-04 — Explore the world knowledge graph

**Priority:** Must | **Source:** Functionality Alignment Checklist §9, §19
**Status:** Completed

**As a user with access to a world, I want to explore an interactive knowledge graph, so that I can understand entities and connections visually.**

### Acceptance criteria

- [x] **AC-E4-04-01** — Given I open a world’s knowledge graph, when the graph loads, then I see entities as nodes and relationships as labelled arrows. 
- [x] **AC-E4-04-02** — Given I view entities of different Types, when the graph loads, then I can distinguish their Types by node colour while the node shape remains consistent. 
- [x] **AC-E4-04-03** — Given I view entities with different numbers of relationships, when the graph loads, then entities with more relationships appear as larger nodes. 
- [x] **AC-E4-04-04** —Given I have opened the graph, when I pan or zoom, then the visible graph area moves or resizes accordingly. 
- [x] **AC-E4-04-05** — Given I have opened the graph, when I select a node, then I can see which entity it represents. 
- [x] **AC-E4-04-06** — Given I have opened the graph, when I select an arrow, then I can see its source entity, target entity, label, and available description.

---

## US-E4-05 — Display relationships in both directions

**Priority:** Must | **Source:** Functionality Alignment Checklist §9
**Status:** Complete

**As a graph viewer, I want to see reciprocal relationships represented without inventing them, so that direction and mutuality remain accurate.**

### Acceptance criteria

- [x] **AC-E4-05-01** — Given two entities have a one-way relationship, when I open the graph, then I see one arrow pointing from the source entity to the target entity.
- [x] **AC-E4-05-02** — Given I view two opposite relationships with different labels, when the graph loads, then I see both directions and both labels.
- [x] **AC-E4-05-03** — Given I view two opposite relationships with the same label, when the graph loads, then I see one double-arrow connection.
- [x] **AC-E4-05-04** —Given I select a double-arrow connection, when I inspect or edit it, then I can identify the two individual relationships it represents.

### To be confirmed

- Whether custom entity-type colours are selected by a user or automatically assigned in the MVP. Colour is visual metadata only and does not change entity semantics.
