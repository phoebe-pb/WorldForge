# E4 — Relationships & Knowledge Graph

Entities become a world when their connections can be recorded and explored. This epic covers directed relationships between entities and an interactive world-level graph.

## Confirmed scope decision (23/08)

A relationship is a directed edge with this shape:

```text
source entity → user-defined label → target entity
                              └── optional description
```

Relationship labels are entered when the edge is created. A world does **not** maintain a predefined list of relationship types, and the MVP does not need a `RelationshipType` table. This decision replaces the earlier 12/08 interpretation that owners would define relationship types before contributors could use them.

The API enforces these MVP rules:

- Source, target, and relationship must belong to the same world.
- An entity cannot connect to itself.
- An active edge with the same source, target, and case-insensitive label cannot be created twice.
- Direction matters: `A → friend of → B` does not automatically create `B → friend of → A`.
- Owners and co-owners can directly create, edit, and remove canonical relationships. Editor changes must use the proposal workflow.
- Removing an edge soft-deletes it and records a relationship version, leaving both entities untouched.

### Directed-edge behaviour

- `A → B` and `B → A` remain two directed relationship records, even when both use the same label.
- Matching opposite relationships with the same label render as two separate curved edges, each showing its own direction and retaining its underlying record.

### Visual encoding

- Node colour represents entity type. Predefined types use system colours; custom-type colour remains provisional visual metadata.
- Node shape remains consistent across entity types unless later usability testing supports another encoding.
- Edge text displays the user-defined relationship label.
- Arrowheads display relationship direction.
- The current graph implements type-based colours, consistent shapes, edge labels, and arrowheads. Custom colour selection and persistence are also implemented.

---

## US-E4-01 — Link one entity to another

**Priority:** Must | **Iteration:** 1 | **Source:** final scope 23/08 — user-defined relationship label
**Status:** Done

**As a** world contributor

**I want** to connect two entities with my own relationship label

**so that** the connection uses language appropriate to this world.

### Acceptance criteria

- [x] Given I own the world, when I choose a source, target, label, and optional description in the frontend, then the relationship is saved and the graph refetches.
- [x] Given I am an editor, when I submit a relationship change, then it creates a proposal instead of directly changing canonical data.
- [x] Given the source or target belongs to another world, when I submit, then the relationship is rejected.
- [x] Given source and target are the same entity, when I submit, then the relationship is rejected.
- [x] Given an active relationship has the same source, target, and label, when I submit it again, then it is rejected as a duplicate.
- [x] Given I omit a source, target, or label in the UI, when I submit, then browser/API validation identifies the missing value.

---

## US-E4-02 — See an entity's relationships

**Priority:** Must | **Iteration:** 1 | **Source:** inferred
**Status:** Partial — graph selection shows a count; full connections are available in the Entities tab and API.

**As a** world contributor

**I want** to see an entity's incoming and outgoing connections

**so that** I understand its place in the world.

### Acceptance criteria

- [ ] Given an entity has relationships, when I select its graph node, then its connections show the label, direction, and entity at the other end.
- [x] Given an entity has no relationships, when I select it, then the details panel shows a zero connection count.
- [x] Given an API client requests `/api/relationships/entity/{entity_id}`, then all active incoming and outgoing edges are returned.

---

## US-E4-03 — Edit or remove a relationship

**Priority:** Should | **Iteration:** 1 | **Source:** inferred
**Status:** Done — editor changes reach the graph after E7 approval; owners/co-owners change edges directly.

**As a** world contributor

**I want** to correct or remove a relationship

**so that** the graph stays accurate as the world changes.

### Acceptance criteria

- [x] Given I can edit the world, when I change an edge label or description, then the graph reloads with the updated relationship.
- [x] Given my update would duplicate another active edge, when I save it, then it is rejected.
- [x] Given I remove an edge in the frontend, when the graph reloads, then the edge is absent and both endpoint entities remain.
- [x] Given a relationship is created, updated, or removed, then a `RelationshipVersion` snapshot is recorded.

---

## US-E4-04 — View the world as a graph

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — demo: open the relationship graph
**Status:** Partial — directed and reciprocal edges render; labels require hover, selection or the display setting.

**As a** world contributor

**I want** to see my world's entities and relationships drawn as a graph

**so that** I can understand the setting at a glance.

### Acceptance criteria

- [x] Given I run the repeatable fixture and select Wizarding World, then its database entities and directed relationships are rendered.
- [x] Given a real world has entities and relationships, when I open Knowledge Graph in API mode, then its API data is the rendered source and request errors are shown rather than replaced with mock data.
- [ ] Given an edge is visible, then its user-defined label is visible.
- [x] Given a directed relationship is visible, then an arrowhead identifies its target.
- [x] Given matching opposite relationships have the same label, then they render as two separate curved edges with their own arrowheads, while remaining two stored records.
- [x] Given nodes belong to different entity types, then entity-type colours visually distinguish them.
- [x] Given nodes belong to different entity types, then their shape remains consistent in the current visual grammar.
- [x] Given an editable world has at least two entities but no relationships, then the integrated UI explains how to create the first edge.
- [x] Given the supplied graph data has no entities, then the reusable panel shows an empty state.

---

## US-E4-05 — Explore the graph

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — explore by following connections
**Status:** Partial — navigation works; graph selection lacks connection lists and edge-detail inspection.

**As a** world contributor

**I want** to move around the graph and inspect what I find

**so that** I can follow connections without reading a flat list.

### Acceptance criteria

- [x] Given the graph is open, when I pan, zoom, drag nodes, or fit the layout, then the graph responds interactively.
- [ ] Given I select a node, then I see its name, entity type, summary, and connections.
- [ ] Given I select an edge, then I see its source, target, label, and description.

---

## US-E4-06 — Filter the graph

**Priority:** Should | **Iteration:** 1 | **Source:** inferred
**Status:** Not started — the type legend and display controls do not filter nodes or relationship labels.

**As a** world contributor

**I want** to narrow the graph by entity type or relationship label

**so that** I can focus on one part of the world.

### Acceptance criteria

- [ ] Given I choose an entity type, then only nodes of that type and edges between visible nodes are shown.
- [ ] Given I choose a relationship label, then only edges with that label are shown.
- [ ] Given I select the all option, then the full graph returns.

---

## US-E4-07 — Save a graph arrangement

**Priority:** Could | **Iteration:** Later | **Source:** inferred
**Status:** Not started — node positions are not persisted.

**As a** world contributor

**I want** node positions to persist

**so that** the arrangement reflects how I think about the world.

### Acceptance criteria *(not implemented)*

- [ ] Given I move a node, when I return later, then its position is restored.

### Requires clarification

- Whether positions belong to each user or are shared by everyone in the world.
- How the graph should progressively load or cluster once a world contains hundreds of entities.
