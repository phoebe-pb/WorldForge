# E5 — Search & Content Discovery

Search helps users find accessible worlds and entities by keyword or supported identifier. Search is permission-aware; advanced semantic and relationship search are not required.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E5-01 — Search accessible content by keyword

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §15
**Status:** Target requirement — implementation verification pending

**As a user, I want to search accessible worlds and entities by keyword, so that I can find relevant content without browsing every workspace.**

### Acceptance criteria

- [ ] Given accessible content matches my keyword, when search completes, then matching worlds and/or entities are listed with enough context to distinguish them.
- [ ] Given I select a world result, when it opens, then I am taken to that world subject to its access rules.
- [ ] Given I select an entity result, when it opens, then I am taken to that entity in its world subject to its access rules.
- [ ] Given nothing accessible matches, when search completes, then I see a clear no-results state.
- [ ] Given content exists only in a world I cannot access, when I search for its exact text, then that content and the private world's existence are not revealed.

---

## US-E5-02 — Find content by identifier

**Priority:** Must | **Source:** Functionality Alignment Checklist §15
**Status:** Target requirement — implementation verification pending

**As a user, I want to find a world or entity using a supported identifier, so that I can navigate directly to known content.**

### Acceptance criteria

- [ ] Given I enter a valid supported world identifier, when I have access, then the matching world can be opened.
- [ ] Given I enter a valid supported entity identifier, when I have access to its world, then the matching entity can be opened.
- [ ] Given an identifier is invalid or does not resolve to accessible content, when I search, then no protected information is disclosed.
- [ ] Given an identifier resolves to a private world I cannot access, when I use it, then the access rules are enforced in the same way as direct navigation.

---

## US-E5-03 — Search and filter entities within a world

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §15
**Status:** Target requirement — implementation verification pending

**As a user with access to a world, I want to search and filter that world's entities, so that I can narrow a large collection to the content I need.**

### Acceptance criteria

- [ ] Given I search from within a world, when results are returned, then they contain only entities from that world.
- [ ] Given I filter by a supported entity property such as type, when the filter is applied, then only matching entities are shown.
- [ ] Given I clear the search and filters, when the list refreshes, then all entities I can view in the current world return.
- [ ] Given an entity has been removed from canonical content, when I search, then it is not returned as an active entity.

### Out of scope

- Advanced semantic search.
- Search that infers results by traversing relationships.
