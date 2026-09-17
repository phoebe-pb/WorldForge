# E4 — Relationships & Knowledge Graph

The knowledge graph is the required visual model for connections between entities. Entity types are not represented as a tree or hierarchy.

A relationship is directed and contains a source entity, a different target entity, a predefined or custom label, and an optional description. Both entities must belong to the current world.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E4-01 — Create a directed relationship

**Priority:** Must | **Source:** Functionality Alignment Checklist §9, §12
**Status:** Completed

**As an authorised world contributor, I want to create a labelled relationship between two entities, so that the world records how those entities are connected.**

### Acceptance criteria

- [x] **AC-E4-01-01** — Given I create a relationship, when I select a source and target, then both choices are entities from the current world.
- [x] **AC-E4-01-02** — Given I select the same entity as source and target, when I submit the relationship, then it is rejected.
- [x] **AC-E4-01-03** — Given I create a relationship, when I choose a predefined label or enter a valid custom label, then that label is stored on the directed edge.
- [x] **AC-E4-01-04** — Given I provide an optional relationship description, when the change is accepted, then the description is stored with the relationship.
- [x] **AC-E4-01-05** — Given my role requires review, when I submit the relationship, then canonical graph data remains unchanged until the proposal is approved.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E4-01-01 | `backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |
| AC-E4-01-02 | `backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |
| AC-E4-01-03 | `backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |
| AC-E4-01-04 | `backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |
| AC-E4-01-05 | `backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |

---

## US-E4-02 — View an entity's relationships

**Priority:** Must | **Source:** Functionality Alignment Checklist §8–9
**Status:** Completed

**As a user with access to a world, I want to view an entity's incoming and outgoing relationships, so that I can understand its connections from both directions.**

### Acceptance criteria

- [x] **AC-E4-02-01** — Given an entity has outgoing relationships, when I view its connections, then each target, direction, label, and available description is shown.
- [x] **AC-E4-02-02** — Given an entity has incoming relationships, when I view its connections, then each source, direction, label, and available description is shown.
- [x] **AC-E4-02-03** — Given an entity has no relationships, when I view its connections, then I see a clear empty state.
- [x] **AC-E4-02-04** — Given a relationship belongs to another world, when I view the entity, then that relationship is not included.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E4-02-01 | `backend/tests/integration/test_relationships.py`<br>`frontend/src/components/EntityDetailCard.component.test.tsx`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |
| AC-E4-02-02 | `backend/tests/integration/test_relationships.py`<br>`frontend/src/components/EntityDetailCard.component.test.tsx`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |
| AC-E4-02-03 | `backend/tests/integration/test_relationships.py`<br>`frontend/src/components/EntityDetailCard.component.test.tsx`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |
| AC-E4-02-04 | `backend/tests/integration/test_relationships.py`<br>`frontend/src/components/EntityDetailCard.component.test.tsx`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |

---

## US-E4-03 — Edit or remove a relationship

**Priority:** Must | **Source:** Functionality Alignment Checklist §9, §12
**Status:** Completed

**As an authorised world contributor, I want to correct or remove a relationship, so that the graph remains accurate as the world changes.**

### Acceptance criteria

- [x] **AC-E4-03-01** — Given I edit a relationship's label or description, when I submit it, then it follows the direct-save or proposal workflow for my role.
- [x] **AC-E4-03-02** — Given I request relationship removal, when I submit it, then it follows the direct-save or proposal workflow for my role.
- [x] **AC-E4-03-03** — Given a relationship change proposal is pending, when users view the canonical graph, then the existing canonical relationship remains unchanged.
- [x] **AC-E4-03-04** — Given the relationship change is approved and saved, when the graph reloads, then it shows the accepted result and the change is included in version history where applicable.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E4-03-01 | `backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`backend/tests/integration/test_knowledge_graph.py`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |
| AC-E4-03-02 | `backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`backend/tests/integration/test_knowledge_graph.py`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |
| AC-E4-03-03 | `backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`backend/tests/integration/test_knowledge_graph.py`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |
| AC-E4-03-04 | `backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_relationship_proposals.py`<br>`backend/tests/integration/test_knowledge_graph.py`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |

---

## US-E4-04 — Explore the world knowledge graph

**Priority:** Must | **Source:** Functionality Alignment Checklist §9, §19
**Status:** Completed

**As a user with access to a world, I want to explore an interactive knowledge graph, so that I can understand entities and connections visually.**

### Acceptance criteria

- [x] **AC-E4-04-01** — Given the graph is open, when it renders, then entities appear as nodes and relationships appear as labelled edges with arrowheads.
- [x] **AC-E4-04-02** — Given nodes belong to different entity types, when they render, then colour primarily distinguishes their types and node shape remains consistent.
- [x] **AC-E4-04-03** — Given one entity has more relationships than another, when both render, then the more connected entity has a relatively larger node.
- [x] **AC-E4-04-04** — Given I interact with the graph, when I pan, zoom, or select content, then I can explore the world without a required tree/hierarchy view.
- [x] **AC-E4-04-05** — Given I select a node or edge, when details are available, then I can identify the represented entity or relationship.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E4-04-01 | `backend/tests/integration/test_knowledge_graph.py`<br>`frontend/src/views/KnowledgeGraph.component.test.tsx`<br>`frontend/src/components/knowledge-graph/KnowledgeGraphPanel.component.test.tsx`<br>`frontend/src/components/knowledge-graph/entityTypeColors.test.mjs` | Passed |
| AC-E4-04-02 | `backend/tests/integration/test_knowledge_graph.py`<br>`frontend/src/views/KnowledgeGraph.component.test.tsx`<br>`frontend/src/components/knowledge-graph/KnowledgeGraphPanel.component.test.tsx`<br>`frontend/src/components/knowledge-graph/entityTypeColors.test.mjs` | Passed |
| AC-E4-04-03 | `backend/tests/integration/test_knowledge_graph.py`<br>`frontend/src/views/KnowledgeGraph.component.test.tsx`<br>`frontend/src/components/knowledge-graph/KnowledgeGraphPanel.component.test.tsx`<br>`frontend/src/components/knowledge-graph/entityTypeColors.test.mjs` | Passed |
| AC-E4-04-04 | `backend/tests/integration/test_knowledge_graph.py`<br>`frontend/src/views/KnowledgeGraph.component.test.tsx`<br>`frontend/src/components/knowledge-graph/KnowledgeGraphPanel.component.test.tsx`<br>`frontend/src/components/knowledge-graph/entityTypeColors.test.mjs` | Passed |
| AC-E4-04-05 | `backend/tests/integration/test_knowledge_graph.py`<br>`frontend/src/views/KnowledgeGraph.component.test.tsx`<br>`frontend/src/components/knowledge-graph/KnowledgeGraphPanel.component.test.tsx`<br>`frontend/src/components/knowledge-graph/entityTypeColors.test.mjs` | Passed |

---

## US-E4-05 — Represent reciprocal relationships

**Priority:** Must | **Source:** Functionality Alignment Checklist §9
**Status:** Partial

**As a graph viewer, I want to see reciprocal relationships represented without inventing them, so that direction and mutuality remain accurate.**

### Acceptance criteria

- [x] **AC-E4-05-01** — Given only `A —label→ B` exists, when the graph renders, then no reverse relationship is created automatically.
- [x] **AC-E4-05-02** — Given `A —label X→ B` and `B —label Y→ A` use different labels, when the graph renders, then their distinct meanings and directions remain visible.
- [ ] **AC-E4-05-03** — Given `A —label X→ B` and `B —label X→ A` both exist, when the graph renders, then the two matching directions are visually combined into one double-arrow relationship.
- [x] **AC-E4-05-04** — Given reciprocal relationships are visually combined, when their underlying data is inspected or edited, then both directional relationship records remain independently meaningful.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E4-05-01 | `backend/tests/integration/test_knowledge_graph.py`<br>`frontend/src/components/knowledge-graph/relationshipVisuals.test.mjs` | Passed |
| AC-E4-05-02 | `backend/tests/integration/test_knowledge_graph.py`<br>`frontend/src/components/knowledge-graph/relationshipVisuals.test.mjs` | Passed |
| AC-E4-05-03 | `backend/tests/integration/test_knowledge_graph.py`<br>`frontend/src/components/knowledge-graph/relationshipVisuals.test.mjs`<br>`frontend/src/components/knowledge-graph/KnowledgeGraphPanel.component.test.tsx` | Met partial criteria |
| AC-E4-05-04 | `backend/tests/integration/test_knowledge_graph.py`<br>`frontend/src/components/knowledge-graph/relationshipVisuals.test.mjs` | Passed |

### To be confirmed

- Whether custom entity-type colours are selected by a user or automatically assigned in the MVP. Colour is visual metadata only and does not change entity semantics.
