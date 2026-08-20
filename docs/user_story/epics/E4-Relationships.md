# E4 — Relationships & Knowledge Graph
 
Entities on their own are a list. What makes a world a world is how its entities
connect: who rules where, which faction opposes which, where an event took place.
This epic covers recording those connections and exploring them as a graph.
 
---
 
## US-E4-01 — Define the relationship types a world uses
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "Pre-defined is easier to manage"
 
**As a** world owner
**I want** to set which kinds of relationship exist in my world, such as rules, belongs to, or allied with
**so that** contributors connect entities consistently instead of each inventing their own wording.
 
### Acceptance criteria
- [ ] Given I own the world, when I open its relationship types, then I see the ones the world already has.
- [ ] Given I own the world, when I add a relationship type with a name, then contributors can use it when linking entities.
- [ ] Given a relationship type name is already used in this world, when I add it, then it is rejected and I am told the name is taken.
- [ ] Given I rename a relationship type, when I save, then existing links using it show the new name.
### Requires clarification
- Whether a new world arrives with a default set of relationship types, and what they are.
- How far "pre-defined" goes. The client said relationships are pre-defined and follow the entity type hierarchy, which could mean the allowed relationships are derived from that hierarchy rather than listed separately. The team's current position going into the 21/08 meeting is that a relationship is a source, a target and a relationship name chosen from the world's list.
---
 
## US-E4-02 — Link one entity to another
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — knowledge graph manages connections between world entities
 
**As a** world contributor
**I want** to link an entity to another one using one of the world's relationship types
**so that** the connections in the setting are recorded rather than only implied in prose.
 
### Acceptance criteria
- [ ] Given I open an entity, when I add a relationship, then I choose the other entity and one of the world's relationship types, and the link is saved.
- [ ] Given I am choosing the other entity, when I search for it by name, then I can pick it from the results without leaving the form.
- [ ] Given I add a relationship without choosing a type or a target, when I confirm, then it is not created and I am told what is missing.
- [ ] Given a link already exists between the same two entities with the same type, when I add it again, then it is rejected and I am told the link already exists.
### Requires clarification
- Whether a relationship carries its own description as well as a type, for cases where the label alone does not capture the connection.
---
 
## US-E4-03 — See an entity's relationships
 
**Priority:** Must | **Iteration:** 1 | **Source:** inferred
 
**As a** world contributor
**I want** to see all the connections an entity has when I open it
**so that** I understand its place in the world without opening the graph.
 
### Acceptance criteria
- [ ] Given an entity has relationships, when I open it, then they are listed with the relationship type and the entity at the other end.
- [ ] Given an entity has no relationships, when I open it, then I am told so and shown how to add one.
- [ ] Given I select the entity at the other end of a relationship, when it opens, then I am on that entity's page.
### Requires clarification
- Whether relationships read the same from both ends. If A rules B, B's page shows the same link from the other direction, and it may need different wording to make sense.
---
 
## US-E4-04 — Edit or remove a relationship
 
**Priority:** Should | **Iteration:** 1 | **Source:** inferred
 
**As a** world contributor
**I want** to change or remove a relationship
**so that** the connections stay accurate as the setting changes.
 
### Acceptance criteria
- [ ] Given a relationship exists, when I change its type, then the change is shown on both entities involved.
- [ ] Given a relationship exists, when I remove it, then it no longer appears on either entity or in the graph, and both entities themselves are unaffected.
---
 
## US-E4-05 — View the world as a graph
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — demo: open the relationship graph
 
**As a** world contributor
**I want** to see my world's entities and their relationships drawn as a graph
**so that** I can take in the shape of the setting at a glance.
 
### Acceptance criteria
- [ ] Given a world has entities and relationships, when I open the graph, then each entity is shown as a node and each relationship as a link between nodes.
- [ ] Given the graph is open, when I look at a link, then I can tell which relationship type it represents.
- [ ] Given a world has no relationships yet, when I open the graph, then I am told so and shown how to add one.
### Requires clarification
- How the graph should behave once a world holds hundreds of entities. Showing everything at once stops being readable, so it may need to open on a chosen entity and expand outward instead.
---
 
## US-E4-06 — Explore the graph by following connections
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — demo: explore by following the connections
 
**As a** world contributor
**I want** to move around the graph and open the entities I find
**so that** I can discover how parts of the world connect rather than only reading them one at a time.
 
### Acceptance criteria
- [ ] Given the graph is open, when I pan and zoom, then I can reach any part of it.
- [ ] Given I select a node, when it responds, then I can see that entity's name and type without leaving the graph.
- [ ] Given I have selected a node, when I choose to open it, then I am taken to that entity's page.
---
 
## US-E4-07 — Filter the graph
 
**Priority:** Should | **Iteration:** 1 | **Source:** inferred
 
**As a** world contributor
**I want** to narrow the graph to certain entity types or relationship types
**so that** I can look at one layer of the world without the rest getting in the way.
 
### Acceptance criteria
- [ ] Given the graph is open, when I filter to one or more entity types, then only entities of those types are shown.
- [ ] Given a filter is applied, when relationships connect to a hidden entity, then those relationships are hidden too.
- [ ] Given a filter is applied, when I clear it, then the full graph returns.
---
 
## US-E4-08 — Arrange the graph
 
**Priority:** Could | **Iteration:** 1 | **Source:** inferred
 
**As a** world contributor
**I want** to move nodes around and keep the arrangement
**so that** the graph reflects how I think about the world rather than being rearranged every time I open it.
 
### Acceptance criteria *(provisional)*
- [ ] Given the graph is open, when I move a node, then it stays where I put it.
- [ ] Given I have arranged the graph, when I return to it later, then the arrangement is as I left it.
### Requires clarification
- Whether a saved arrangement belongs to the person who made it or to the world. If it belongs to the world, one contributor rearranging the graph changes it for everyone.