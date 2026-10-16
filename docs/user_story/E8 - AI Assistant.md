# E8 — AI Assistant

The AI Assistant enables world Owners, Co-owners, and Editors to generate world-aware summary drafts for new entities or improve current summary for existing entities. Users can review, edit, save, regenerate, discard, or adopt their own drafts. Owners and Co-owners apply reviewed drafts directly to the world, while Editors submit them to the existing E7 Pull Requests workflow.

The AI Assistant also supports context-aware image illustration for world covers and existing entities. Users can customise the generation with prompts, art styles, aspect ratios and reference entities, then review and apply the generated image drafts to the world.
---

## US-E8-01 — Generate a world context-aware summary draft

**As a world Owner, Co-owner, or Editor, I want the AI Assistant to generate a context-aware Entity summary draft, so that I can create a new entity or improve an existing entity without starting from scratch.**

### Acceptance criteria

- [x] **AC-E8-01-01** — Given I select “Create a new entity”, when I enter a Entity Name, select Entity type, optionally add reference entities and enter a non-empty prompt and click “Generate draft”, then I can see the generated proposed summary when generation completes.
- [x] **AC-E8-01-02** — Given I select “Improve an existing entity”, when I select an existing entity, optionally add reference entities and enter a non-empty prompt and click “Generate draft”, then I can see the generated proposed summary when generation completes.
- [x] **AC-E8-01-03** —Given I optionally select reference entities from the current world, when the draft is generated, then the selected entities are prioritised as context together with other relevant accessible information from the current world.
- [x] **AC-E8-01-04** — Given I click “Generate draft”, when the draft generation is in progress, then I can see the current progress and view the context sources under “Settings used for this draft”.
- [x] **AC-E8-01-05** — Given the draft generation is in process, when I click “Stop generation”, then editing and saving is not available.

---

## US-E8-02 — Control the intended AI entity summary draft length

**As a world Owner, Co-owner, or Editor, I want to set a target word count for AI-generated content, so that I can control how much detail is included in the draft and tailor it to my needs.**

### Acceptance criteria

- [x] **AC-E8-02-01** — Given I select “Create a new entity” and enter a positive whole number in the “Desired summary [] words” field, when the generation completes, then the generated summary is approximately the requested total word count.
- [x] **AC-E8-02-02** — Given I select “Improve an existing entity” and enter a whole positive number in the “Additional words to generate []” field, when the generation completes, then the generated summary draft is approximately the current summary word count plus the requested additional words.
- [x] **AC-E8-02-03** — Given I leave the word-count field empty and my prompt does not specify a word count, when I generate a draft, then the generated draft is approximately 100–150 words for a new Summary, or approximately 100–150 additional words when improving an existing Summary.
- [x] **AC-E8-02-04** — Given the word count I entered in the field conflicts with the word count in my prompt, when the draft is generated, then the generated draft follows the word count I entered in the field.
- [x] **AC-E8-02-05** — Given I enter a value that is not a positive whole number in the word-count field, when I attempt to generate a draft, then the invalid value is rejected and an error message is displayed.

---

## US-E8-03 — Use AI assistant to generate a image draft

**As a world Owner, Co-owner, or Editor, I want the AI Assistant to generate a context-aware image draft for a world cover or an existing entity, so that I can visualise my world.**

### Acceptance criteria

- [x] **AC-E8-03-01** — Given I select “Image Illustration” and then click “World cover”, optionally choose artstyle (painterly illustration by default) and reference entities and enter a non-empty prompt, when I click “Generate image”, then I can see the 16:9 image draft when generation completes.
- [x] **AC-E8-03-02** —Given I select “Image Illustration” and then click “Existing entity”, choose an existing entity, optionally choose artstyle (painterly illustration by default) and aspect ratio (1:1 by default), optionally choose reference entities and enter a non-empty prompt, when I click “Generate image”, then I can see the generated entity image draft when generation completes.
- [x] **AC-E8-03-03** — Given I optionally select reference entities from the current world, when the draft is generated, then the selected entities are prioritised as context together with other relevant accessible information from the current world.
- [x] **AC-E8-03-04** —  Given the draft generation is in process, when I click “Stop generation”, then editing and saving is not available.

---

## US-E8-04 — Review, Refine and Manage the AI generated drafts

**As a world Owner, Co-owner, or Editor, I want to review, refine and manage my AI generated draft, so that only content I have checked enters the world.**

### Acceptance criteria

- [x] **AC-E8-04-01** — Given I am not satisfied with a draft, when I revise the prompt, optionally add reference entities or word settings and click “Generate another draft”, then a new draft is generated while the previous draft remains in “Your drafts”.
- [x] **AC-E8-04-02** — Given I am reviewing a draft, when I open “Settings used for this draft”, then I can see all the sources used to generate the draft, with each source marked as one of “World settings”, “Selected”, “Selected relationship”,or “Automatically retrieved”.
- [x] **AC-E8-04-03** — Given the AI has completed a draft, or I open an unsubmitted draft from “Your drafts”, when I edit the proposed summary and click “Save draft”, then my changes are saved and the updated draft remains available in “Your drafts” without being submitted.
- [x] **AC-E8-04-04** — Given I am an Owner or Co-owner and reviewing an entity summary draft, when I select “Create entity” or “Update entity”, then the entity is created or updated in the world using the draft Summary.
- [x] **AC-E8-04-05** — Given I am an Owner or Co-owner and reviewing a world cover / entity image draft, when I select “Create entity” or “Update entity”, then the generated image is applied as the selected world cover or existing entity image.
- [x] **AC-E8-04-06** — Given I am an Editor and reviewing a draft, when I select “Submit Proposal”, then this change will submit a proposal for review.
- [x] **AC-E8-04-07**— Given I am reviewing an unsubmitted draft, when I select “Discard draft”, then the draft is deleted without changing the world.
- [x] **AC-E8-04-08** — Given I am reviewing a new-entity summary draft, when I open “Add relationship”, choose a Related entity, provide a Relationship label, and select a Direction, then the entity and relationship is added to the Entities & Relationship list and Knowledge Graph once the change is committed directly or approved through a proposal, depending on my role.

---
