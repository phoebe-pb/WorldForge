# E4 — Relationships & Knowledge Graph

The knowledge graph is the required visual model for connections between entities. A relationship is directed and contains a source entity, a different target entity, a predefined or custom label, and an optional description. Both entities must belong to the current world.
---

## US-E4-01 — Create a relationship between entities using a predefined or custom relationship label

**As a world Owner, Co-owner, or Editor, I want to create a relationship between entities using a predefined or custom relationship label, so that I can represent connections within the world.**

### Acceptance criteria

- [x] **AC-E4-01-01** — Given I am an Owner or Co-owner and on the Relationships page, when I click “+ New Relationship”，select a valid Source Entity and Target Entity, choose or customize a relationship label, optionally enter a Description, and click “Create Relationship”, then the relationship is created and appears in the relationship list and Knowledge Graph.
- [x] **AC-E4-01-02** — Given I am an Editor and on the Relationships page, when I click “+ New Relationship, select a valid Source Entity and Target Entity, choose or customize a relationship label, optionally enter a Description, and click “Submit proposal”,  then this change will submit a proposal for review.
- [x] **AC-E4-01-03** — Given I select the same entity as both the source and target, when I try to create the relationship, then an error message “A relationship cannot connect an entity to itself” is displayed and no relationship is created.

---

## US-E4-02 — View an entity's relationships

**As a user, I want to view an entity’s incoming and outgoing relationships, so that I can understand how it is connected to other entities.**

### Acceptance criteria

- [x] **AC-E4-02-01** — Given I am on the Relationships page, then a list of entities’ relationships is displayed, with each showing Source entity, Relationship label, Target entity and last updated time.
- [x] **AC-E4-02-02** — Given I am on the Relationships page, when I select a relationship from the list, then a detailed Relationship panel opens, showing a visual representation of the relationship, Overview and Version History.
- [x] **AC-E4-02-03** — Given two entities have relationships to each other using the same relationship label, when I open either relationship in the Relationship detail panel, then the relationship is identified as Reciprocal and the visual representation displays arrows in both directions between the two entities.
- [x] **AC-E4-02-04** — Given I open an entity with no relationships, when I view its Relationships page, then I see an empty list with “No relationships connect to this entity yet” message.

---

## US-E4-03 — Edit or remove a relationship

**As a world Owner, Co-owner, or Editor, I want to edit or remove a relationship, so that incorrect or outdated connections can be corrected.**

### Acceptance criteria

- [x] **AC-E4-03-01**— Given I am an Owner or Co-owner and on a Relationship detail page, when I click “Edit”, enter valid changes and click “Save Changes”, then the relationship details are updated.
- [x] **AC-E4-03-02** — Given I am an Owner or Co-owner and on a Relationship detail page, when I click “Remove” and select “Remove relationship”, then the relationship is deleted from the relationship list and knowledge graph.
- [x] **AC-E4-03-03** — Given I am an Editor and on a Relationship detail page, when I click “Edit”, change at least one of the fields and click “Submit Proposal”, then this change will submit a proposal for review.
- [x] **AC-E4-03-04** — Given I am an Editor and on an Relationship detail page, when I click “Remove” and select “Submit request”,  then this change will submit a proposal for review.
- [x] **AC-E4-03-05** —  Given I am an Editor and on the Edit Relationship page, when I leave every field unchanged and click “Submit Proposal”, then an error message is displayed and no proposal is submitted.
- [x] **AC-E4-03-06** — Given I am on the Edit Relationship page or Delete relationship page, when I click “Cancel”, then I am back to the relationship detail panel and no change is made.

---

## US-E4-04 — Explore the world knowledge graph

**As a user, I want to explore its knowledge graph, so that I can understand its entities and connections visually.**

### Acceptance criteria

- [x] **AC-E4-04-01** — Given I am on the World Overview page, when the world contains existing entities and relationships, then I can see a Knowledge Graph where entities are displayed as nodes and relationships as labelled arrows. By default, node sizes are grouped by connection count.
- [x] **AC-E4-04-02** — Given I am viewing the Knowledge Graph, when I select a relationship or selecting or hovering over a connected node, then relationship labels appear. I can enable “Always show relationship labels” in graph settings.
- [x] **AC-E4-04-03** — Given I am on the World Overview page, when I select an entity in the Knowledge graph, then a detailed entity panel opens, showing Entity-related information, entity Overview (summary), existing Relationships, Version History and Resource.
- [x] **AC-E4-04-04** — Given I am on the World Overview page, when I select an arrow in the Knowledge graph,  then I can see its source entity, target entity, label, and available description.
- [x] **AC-E4-04-05** —Given I am on the World Overview page, when I pan or zoom the Knowledge graph, then the graph view adjusts accordingly.

---
