# E8 — AI Assistant

The assistant produces context-aware drafts that contributors review before adoption. [Technical design](../../ai-assistant/chunking-and-retrieval.md).

- Retrieval and human review support consistency; guarantees, contradiction detection and role-playing characters are out of scope.
- Owner/co-owner may save explicitly; editor uses E7 approval; viewer cannot generate.

---

## US-E8-01 — Generate content using the world setting

**Priority:** Must | **Iteration:** AI text | **Source:** proposal O5
**Status:** Done

**As a** world contributor
**I want** to generate lore from relevant existing world information
**so that** new ideas fit the setting.

### Acceptance criteria

- [x] Given I can contribute, when I request content, then the active world is explicit.
- [x] Given I select an entity, then its fields and relevant directed relationships inform generation.
- [x] Given records are foreign, deleted or unapproved, then they are excluded as canonical facts.
- [x] Given generation succeeds, then an editable draft appears without changing the world.
- [x] Given generation fails, then my request remains available and no error text is adoptable.
- [x] Given generation is in progress, when text arrives, then I can read a streaming preview that cannot be adopted until generation completes.

---

## US-E8-02 — Review and refine a draft

**Priority:** Must | **Iteration:** AI text | **Source:** proposal section 2.3
**Status:** Partial — editing, references and discard work; suggestion labelling and agreed-scenario consistency still need model-output evaluation.

**As a** world contributor
**I want** to inspect and edit or discard generated content
**so that** I control what is used.

### Acceptance criteria

- [x] Given a draft exists, then I can read its supplied references and edit the proposed text.
- [ ] Given information is unspecified, then invented details are presented as suggestions.
- [x] Given I request another draft, then it does not automatically replace canonical content.
- [x] Given I discard a draft, then it cannot subsequently be adopted.
- [ ] Given an agreed scenario has explicit constraints, then human review checks their preservation.

---

## US-E8-03 — Adopt content through normal permissions

**Priority:** Must | **Iteration:** AI text | **Source:** proposal O5/O8; E3/E7
**Status:** Done

**As a** world contributor
**I want** to apply chosen content to a new or selected entity
**so that** useful ideas become structured contributions.

### Acceptance criteria

- [x] Given I adopt content, then I review the destination, name and summary before confirming.
- [x] Given an entity exists, then its other fields and relationships are preserved.
- [x] Given a type is custom, then adoption supports only Name and Summary.
- [x] Given I am owner/co-owner, then explicit confirmation saves a versioned change.
- [x] Given I am an editor, then confirmation creates a normal pending proposal.
- [x] Given a proposal is reviewed, then its status follows general approval and notifications.
- [x] Given adoption succeeds, then its AI origin is traceable and retries do not duplicate it.
- [x] Given my role changes, then adoption checks my current permission.

---

## US-E8-04 — Avoid using an outdated setting

**Priority:** Must | **Iteration:** AI text | **Source:** inferred safeguard for O5
**Status:** Done

**As a** world contributor
**I want** to know when a draft's references change
**so that** I can regenerate before applying outdated content.

### Acceptance criteria

- [x] Given generation occurs, then source records and generation-time values are retained.
- [x] Given a referenced record changes or disappears, then adoption requires regeneration.
- [x] Given I regenerate, then retrieval uses current canonical records.
- [x] Given a proposal is submitted, then subsequent edits use E7's existing merge rules.

---

## US-E8-05 — Generate an entity illustration

**Priority:** Must, agreed scope | **Iteration:** AI image | **Source:** proposal M10
**Status:** Not started — the integrated assistant supports text only.

**As a** world contributor
**I want** to preview an illustration based on my entity
**so that** I can choose a suitable visual.

### Acceptance criteria

- [ ] Given I request an image, then relevant entity and world context inform generation.
- [ ] Given generation succeeds, then I preview the image before adoption; rejection changes nothing.
- [ ] Given I am an editor, then image adoption requires the agreed resource approval path.

### Requires clarification

- Image provider/budget and resource review need agreement; entity proposals alone do not review attachments.
- Persistent chat history and richer multi-field generation are later extensions.
