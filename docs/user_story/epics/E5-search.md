# E5 — Search & Content Discovery

Search helps users find accessible worlds and entities by keyword or supported identifier. Search is permission-aware; advanced semantic and relationship search are not required.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E5-01 — Search accessible content by keyword

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §15
**Status:** Partial

**As a user, I want to search accessible worlds and entities by keyword, so that I can find relevant content without browsing every workspace.**

### Acceptance criteria

- [ ] **AC-E5-01-01** — Given accessible content matches my keyword, when search completes, then matching worlds and/or entities are listed with enough context to distinguish them.
- [x] **AC-E5-01-02** — Given I select a world result, when it opens, then I am taken to that world subject to its access rules.
- [ ] **AC-E5-01-03** — Given I select an entity result, when it opens, then I am taken to that entity in its world subject to its access rules.
- [x] **AC-E5-01-04** — Given nothing accessible matches, when search completes, then I see a clear no-results state.
- [x] **AC-E5-01-05** — Given content exists only in a world I cannot access, when I search for its exact text, then that content and the private world's existence are not revealed.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E5-01-01 | `frontend/src/views/WorldManagement.component.test.tsx`<br>`backend/tests/integration/test_entities_edge_cases.py` | Met partial criteria |
| AC-E5-01-02 | `frontend/src/views/WorldManagement.component.test.tsx`<br>`backend/tests/integration/test_worlds_permissions.py` | Passed |
| AC-E5-01-03 | — | Not started |
| AC-E5-01-04 | `frontend/src/views/WorldManagement.component.test.tsx`<br>`backend/tests/integration/test_entities_edge_cases.py` | Passed |
| AC-E5-01-05 | `backend/tests/integration/test_worlds_permissions.py`<br>`backend/tests/integration/test_entities_edge_cases.py` | Passed |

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

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E5-02-01 | — | Not started |
| AC-E5-02-02 | — | Not started |
| AC-E5-02-03 | `backend/tests/integration/test_worlds_permissions.py`<br>`backend/tests/integration/test_entities_edge_cases.py` | Met partial criteria |
| AC-E5-02-04 | `backend/tests/integration/test_worlds_permissions.py` | Met partial criteria |

---

## US-E5-03 — Search and filter entities within a world

**Priority:** Must | **Source:** Functionality Alignment Checklist §8, §15
**Status:** Partial

**As a user with access to a world, I want to search and filter that world's entities, so that I can narrow a large collection to the content I need.**

### Acceptance criteria

- [x] **AC-E5-03-01** — Given I search from within a world, when results are returned, then they contain only entities from that world.
- [ ] **AC-E5-03-02** — Given I filter by a supported entity property such as type, when the filter is applied, then only matching entities are shown.
- [x] **AC-E5-03-03** — Given I clear the search and filters, when the list refreshes, then all entities I can view in the current world return.
- [x] **AC-E5-03-04** — Given an entity has been removed from canonical content, when I search, then it is not returned as an active entity.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E5-03-01 | `backend/tests/integration/test_entities_edge_cases.py`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |
| AC-E5-03-02 | `backend/tests/integration/test_entities_edge_cases.py`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Met partial criteria |
| AC-E5-03-03 | `backend/tests/integration/test_entities_edge_cases.py`<br>`frontend/src/views/WorldWorkspace.component.test.tsx` | Passed |
| AC-E5-03-04 | `backend/tests/integration/test_relationships.py`<br>`backend/tests/integration/test_entities_edge_cases.py` | Passed |

### Out of scope

- Advanced semantic search.
- Search that infers results by traversing relationships.
