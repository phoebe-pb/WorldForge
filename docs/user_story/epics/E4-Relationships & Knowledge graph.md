# E4 — Relationships & Knowledge Graph

The knowledge graph is the required visual model for connections between entities. Entity types are not represented as a tree or hierarchy.

A relationship is directed and contains a source entity, a different target entity, a predefined or custom label, and an optional description. Both entities must belong to the current world.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E4-01 — Create a directed relationship

**Priority:** Must | **Source:** Functionality Alignment Checklist §9, §12
**Status:** Target requirement — implementation verification pending

**As an authorised world contributor, I want to create a labelled relationship between two entities, so that the world records how those entities are connected.**

### Acceptance criteria

- [ ] Given I create a relationship, when I select a source and target, then both choices are entities from the current world.
- [ ] Given I select the same entity as source and target, when I submit the relationship, then it is rejected.
- [ ] Given I create a relationship, when I choose a predefined label or enter a valid custom label, then that label is stored on the directed edge.
- [ ] Given I provide an optional relationship description, when the change is accepted, then the description is stored with the relationship.
- [ ] Given my role requires review, when I submit the relationship, then canonical graph data remains unchanged until the proposal is approved.

---

## US-E4-02 — View an entity's relationships

**Priority:** Must | **Source:** Functionality Alignment Checklist §8–9
**Status:** Target requirement — implementation verification pending

**As a user with access to a world, I want to view an entity's incoming and outgoing relationships, so that I can understand its connections from both directions.**

### Acceptance criteria

- [ ] Given an entity has outgoing relationships, when I view its connections, then each target, direction, label, and available description is shown.
- [ ] Given an entity has incoming relationships, when I view its connections, then each source, direction, label, and available description is shown.
- [ ] Given an entity has no relationships, when I view its connections, then I see a clear empty state.
- [ ] Given a relationship belongs to another world, when I view the entity, then that relationship is not included.

---

## US-E4-03 — Edit or remove a relationship

**Priority:** Must | **Source:** Functionality Alignment Checklist §9, §12
**Status:** Target requirement — implementation verification pending

**As an authorised world contributor, I want to correct or remove a relationship, so that the graph remains accurate as the world changes.**

### Acceptance criteria

- [ ] Given I edit a relationship's label or description, when I submit it, then it follows the direct-save or proposal workflow for my role.
- [ ] Given I request relationship removal, when I submit it, then it follows the direct-save or proposal workflow for my role.
- [ ] Given a relationship change proposal is pending, when users view the canonical graph, then the existing canonical relationship remains unchanged.
- [ ] Given the relationship change is approved and saved, when the graph reloads, then it shows the accepted result and the change is included in version history where applicable.

---

## US-E4-04 — Explore the world knowledge graph

**Priority:** Must | **Source:** Functionality Alignment Checklist §9, §19
**Status:** Target requirement — implementation verification pending

**As a user with access to a world, I want to explore an interactive knowledge graph, so that I can understand entities and connections visually.**

### Acceptance criteria

- [ ] Given the graph is open, when it renders, then entities appear as nodes and relationships appear as labelled edges with arrowheads.
- [ ] Given nodes belong to different entity types, when they render, then colour primarily distinguishes their types and node shape remains consistent.
- [ ] Given one entity has more relationships than another, when both render, then the more connected entity has a relatively larger node.
- [ ] Given I interact with the graph, when I pan, zoom, or select content, then I can explore the world without a required tree/hierarchy view.
- [ ] Given I select a node or edge, when details are available, then I can identify the represented entity or relationship.

---

## US-E4-05 — Represent reciprocal relationships

**Priority:** Must | **Source:** Functionality Alignment Checklist §9
**Status:** Target requirement — implementation verification pending

**As a graph viewer, I want to see reciprocal relationships represented without inventing them, so that direction and mutuality remain accurate.**

### Acceptance criteria

- [ ] Given only `A —label→ B` exists, when the graph renders, then no reverse relationship is created automatically.
- [ ] Given `A —label X→ B` and `B —label Y→ A` use different labels, when the graph renders, then their distinct meanings and directions remain visible.
- [ ] Given `A —label X→ B` and `B —label X→ A` both exist, when the graph renders, then the two matching directions are visually combined into one double-arrow relationship.
- [ ] Given reciprocal relationships are visually combined, when their underlying data is inspected or edited, then both directional relationship records remain independently meaningful.

### To be confirmed

- Whether custom entity-type colours are selected by a user or automatically assigned in the MVP. Colour is visual metadata only and does not change entity semantics.
