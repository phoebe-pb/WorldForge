# E5 — Search
 
A world with a few dozen entities can be browsed. A world with several hundred
cannot, and finding a specific character or place by clicking through types becomes
the slowest part of using the platform. This epic covers finding things directly.
 
Browsing entities by type is covered in E3. This epic is about search on top of it.
 
---
 
## US-E5-01 — Search a world by keyword
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "1st version: Keyword search"
**Status:** Done
 
**As a** world contributor
**I want** to search my world by keyword
**so that** I can find an entity without hunting through the types.
 
### Acceptance criteria
- [x] Given a world has entities, when I search a keyword, then entities whose name, type, summary or attribute values match are listed.
- [x] Given results are listed, when I look at one, then I can tell which type it belongs to.
- [x] Given I select a result, when it opens, then I am on that entity's page.
- [x] Given nothing matches the keyword, when the search completes, then I am told there are no results.
- [x] Given I search from inside a world, when results come back, then they only include entities from that world.
### Out of scope
- Semantic search, and searching by following relationships.
- Searching across several worlds at once.
---
 
## US-E5-02 — Sort and filter a list of entities
 
**Priority:** Should | **Iteration:** 1 | **Source:** inferred
**Status:** Partial — text search includes attributes; entities load by latest update, but there is no sort control.
 
**As a** world contributor
**I want** to sort and narrow a list of entities
**so that** a long list stays usable.
 
### Acceptance criteria
- [ ] Given a type has many entities, when I sort the list, then I can order it alphabetically or by when each entity was last edited.
- [x] Given a list is sorted, when I return to it later, then it opens in a predictable order rather than at random.
---
 
## US-E5-03 — Open a world by its identifier
 
**Priority:** Should | **Iteration:** 1 | **Source:** client 12/08 — "1st version: Keyword search, ID of world"
**Status:** Partial — UUIDs and world lookup/404 responses exist in the API; shareable links are not wired into the frontend.
 
**As a** reader with a world's identifier
**I want** to open that world directly
**so that** worlds can be shared by link.
 
### Acceptance criteria
- [x] Given a world is created, when its identifier is generated, then it is unique across all worlds.
- [ ] Given I have a world's identifier, when I open it, then I am taken to that world.
- [ ] Given the identifier does not match any world, when I try to open it, then I am told the world was not found.