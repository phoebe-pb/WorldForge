# E5 — Search & Content Discovery

Search helps users find accessible worlds and entities by keyword or supported identifier. Search is permission-aware; advanced semantic and relationship search are not required.

---

## US-E5-01 — Search accessible content by keyword

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §15
**Status:** Partial

**As a user, I want to search accessible worlds and entities by keyword, so that I can find relevant content without browsing every workspace.**

### Acceptance criteria

- [ ] **AC-E5-01-01** — Given an accessible world with Name/Description or entity with Name/Summary, when I search for keywords contained in those fields, then matching world and entity results are grouped or labelled with their content type and world context.
- [x] **AC-E5-01-02** — Given I select a world result, when it opens, then I am taken to that world subject to its Visibility.
- [ ] **AC-E5-01-03**— Given I select an entity result, when it opens, then I am taken to that entity in its world subject to its Visibility.
- [x] **AC-E5-01-04** — Given nothing accessible matches, when search completes, then I see a clear no-results state.
- [x] **AC-E5-01-05** — Given content exists only in a Private world, when I search for it and its content, then they are not revealed.

---

## US-E5-02 — Find content by identifier

**Priority:** Must | **Source:** Functionality Alignment Checklist §15
**Status:** Not started

**As a user, I want to find a world or entity using a supported identifier, so that I can navigate directly to known content.**

### Acceptance criteria

- [ ] **AC-E5-02-01** — Given I enter a valid supported world identifier, when I have access, then the matching world can be opened.
- [ ] **AC-E5-02-02** — Given I enter a valid supported entity identifier, when I have access to its world, then the matching entity can be opened.
- [ ] **AC-E5-02-03** — Given an identifier is invalid or does not resolve to accessible content, when I search, then no protected information is disclosed.
- [ ] **AC-E5-02-04** — Given an identifier resolves to a private world I cannot access, when I use it, then the access rules are enforced in the same way as direct navigation.

---

## US-E5-03 — Search and filter entities within a world

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §15
**Status:** Complete

**As a user with access to a world, I want to search and filter that world's entities and relationships, so that I can narrow a large collection to the content I need.**

### Acceptance criteria

- [x] **AC-E5-03-01** — Given I search contents from within world A, when results are returned, then the results contain only contents from world A.
- [x] **AC-E5-03-02** — Given I search by a supported entity or relationship’s name or property such as type and label, when the search is applied, then only matching entities and/or relationships are shown.
- [x] **AC-E5-03-03** — Given a keyword and/or property search is active, when I clear the search box and reset the filter, then all active entities and relationships I may view in the current world are shown again.
- [x] **AC-E5-03-04** — Given an entity or relationship has been removed from the world, when I search, then it is not returned as an active content.

### Out of scope

- Advanced semantic search.
- Search that infers results by traversing relationships.
