# E5 — Search & Content Discovery

Search helps users find accessible worlds or entities within a world by keyword. Search is permission-aware; advanced semantic and relationship search are not required.

---

## US-E5-01 — Search and sort accessible worlds

**As a user, I want to search and sort accessible worlds, so that I can find relevant content without browsing every world.**

### Acceptance criteria

- [x] **AC-E5-01-01** — Given one or more worlds accessible to me, when I search for a keyword contained in the world Name or Description, then only matching worlds are displayed.
- [x] **AC-E5-01-02** — Given no accessible world matches the search keywords, when search completes, then “No world found” is displayed.
- [x] **AC-E5-01-03** — Given I am on the My Worlds page, when I sort worlds by “Recently updated”, “Name A-Z” or “Name Z-A”, then the worlds are ordered by the corresponding order.

---

## US-E5-02 — Search and filter entities within a world

**As a user, I want to search, filter and sort Entities or Relationships within a world, so that I can quickly find the entity I need.**

### Acceptance criteria

- [x] **AC-E5-02-01** — Search by name: Given I am on the Entity page, when I enter a keyword in the search field, then only entities whose Name contains the keyword are displayed.
- [x] **AC-E5-02-02** — Filter by entity type / relationship label: Given I am on the Entity page, when I select a type in the entity Type filter, then only entities of the selected type are displayed.
- [x] **AC-E5-02-03** — Sort entities: Given I am on the Entity page, when I sort by “Recently updated”, “Name A-Z” or “Name Z-A”, then the entities are ordered by the corresponding order.

---

## US-E5-03 — Search and filter relationships within a world

**As a user, I want to search, filter and sort relationships within a world, so that I can quickly find the connection I need.**

### Acceptance criteria

- [x] **AC-E5-03-01** — Search relationships: Given I am on the Relationship page, when I enter a keyword in the search field, then only relationships whose Source Entity name, Relationship Label, or Target Entity name contains the keyword are displayed.
- [x] **AC-E5-03-02** — Filter by label: Given I am on the Relationship page, when I select a Relationship label filter, then only relationships with the selected label are displayed.
- [x] **AC-E5-03-03** — Sort relationships: Given I am on the page, when I sort by “Recently updated”, “Name A-Z” or “Name Z-A”, then the relationships are ordered by the corresponding order.

---