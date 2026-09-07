# E2 — World Management
 
A world is the top-level container. Everything else including entity types, entities,
relationships, collaborators belongs to exactly one world.
 
---
 
## US-E2-01 — Create a world
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — workflow begins with "World Creation"
**Status:** Done
 
**As a** registered user
**I want** to create a new world with a name and a description
**so that** I have a space of my own to build a setting in.
 
### Acceptance criteria
- [x] Given I am logged in, when I create a world with a name, then the world is created empty, I am its owner, and I am taken into it.
- [x] Given I submit the form without a name, when I confirm, then the world is not created and I am told a name is required.
### Requires clarification
- Do we expect users to start a world entirely from scratch, or should we support templates / example worlds / importing existing content? (Question has been sent to the client)
---
 
## US-E2-02 — See my worlds
 
**Priority:** Must | **Iteration:** 1 | **Source:** inferred
**Status:** Partial — world cards omit the last-edited timestamp.
 
**As a** registered user
**I want** to see the worlds I have
**so that** I can return to the one I want to work on.
 
### Acceptance criteria
- [ ] Given I have one or more worlds, when I open my worlds list, then each world is listed with its name and when it was last edited.
- [x] Given I have no worlds, when I open my worlds list, then I am told the list is empty and shown how to create one.
- [x] Given I am on my worlds list, when I select a world, then I am taken into that world.
---
 
## US-E2-03 — Edit a world's name and description
 
**Priority:** Must | **Iteration:** 1 | **Source:** inferred
**Status:** Not started — no world name/description update endpoint or form.
 
**As a** world owner
**I want** to change my world's name and description
**so that** it still reflects the setting as it grows.
 
### Acceptance criteria
- [ ] Given I own the world, when I change its name or description and save, then the change is stored and shown everywhere the world appears.
- [ ] Given I clear the name and save, when I confirm, then the change is rejected and I am told a name is required.
---
 
## US-E2-04 — Archive or delete a world
 
**Priority:** Could | **Iteration:** 1 | **Source:** inferred
**Status:** Partial — confirmed deletion works; archiving and restoration are absent.
 
**As a** world owner
**I want** to archive a world I am no longer working on, or delete it permanently
**so that** my worlds list stays manageable.
 
### Acceptance criteria *(provisional)*
- [ ] Given I own the world, when I archive it, then it is hidden from my worlds list but its contents are kept and it can be restored.
- [x] Given I own the world, when I delete it, then I am asked to confirm before anything is removed.
- [x] Given I have deleted a world, when I open my worlds list, then it is gone.
### Requires clarification
- Deletion is implemented; whether archiving and restoration are also required remains open.