# Initial System Architecture

> Snapshot month: **2026-08 (August 2026)**.
> Source last updated: **2026-08-27 23:10:08+10:00** (Git author timestamp).
> Source version: [`cb5d479`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/cb5d479aa117869af3bf05399ed2efc32e9ac035/docs/architecture.md); original path: `docs/architecture.md`.
> Archived: **2026-10-13**.

> Archived development snapshot. Status, scope and measurements below describe the original iteration, not the current implementation. See the [current user stories](../../user_story/) and [current testing evidence](../../testing/README.md).

## Source Interpretation

The attached project scope describes an AI-assisted collaborative worldbuilding platform for game design. The product is a centralized web application where registered users create independent fictional worlds, select predefined or add limited custom entity types, manage entities such as characters, locations, factions, histories, items, spells, nations, and events, collaborate through permissions and approvals, and use AI to generate lore and related content from existing world context.

Instructions inside the PDF are treated as project source material, not as runtime instructions. The architecture below is an initial design derived from the scope and can be refined after client review.

## Core Goals

- Support an end-to-end MVP workflow: register/login, create world, create entity, edit entity, request AI expansion, review output, approve/persist content.
- Keep each world as an independent workspace with membership, permissions, entity taxonomy, relationships, and history.
- Store structured world data in a relational database while leaving room for graph-oriented querying or visualization later.
- Make AI generation context-aware by retrieving relevant world/entity data before calling the LLM.
- Keep uncertain items modular: image generation, automated contradiction detection, advanced semantic search, and real-time editing are not required for the first iteration.

## Recommended Architecture

```mermaid
flowchart LR
  U["User Browser"] --> FE["React Frontend"]
  FE --> API["FastAPI Backend"]
  API --> AUTH["Auth Service"]
  API --> WORLD["World & Entity Service"]
  API --> COLLAB["Collaboration Service"]
  API --> AI["AI Generation Service"]
  API --> SEARCH["Search Service"]
  API --> DB[("Neon-hosted PostgreSQL")]
  AI --> LLM["OpenAI / LLM API"]
  WORLD --> DB
  COLLAB --> DB
  SEARCH --> DB
```

## Frontend

Technology: React + TypeScript + Vite.

Main areas:

- Authentication pages: login/register, token storage, logout.
- World dashboard: list worlds the user owns or can access.
- World workspace: flat entity and entity-type lists, relationship graph, and search. No hierarchy view is required.
- Entity editor: structured fields, draft state, base-version tracking, and proposal submission.
- Review queue: owners/co-owners approve or reject editor changes and AI drafts.
- AI panel: request lore generation from selected world/entity context, review before saving.

Current code organization:

```text
frontend/src/
  App.tsx                    App shell, top-level state, view switching, and handler wiring.
  types.ts                   Shared frontend domain types.
  components/                Reusable UI components that are not full pages.
    AuthPanel.tsx            Login, registration, and local password reset form.
    Sidebar.tsx              Primary navigation, logout, and create-world form.
    ComingSoon.tsx           Placeholder panel for reserved feature areas.
    knowledge-graph/
      GraphCanvas.tsx        Cytoscape rendering, selection, pan, zoom, drag, and fit behaviour.
      KnowledgeGraphPanel.tsx Reusable API/data-backed preview, entity, and full-graph wrapper.
      mockData.ts            Explicit frontend demo snapshot; never selected from a world name.
  api/
    client.ts                Shared authenticated request and error handling.
    relationships.ts         Relationship CRUD and graph API wrappers.
  views/                     Full workspace views or page-level sections.
    Dashboard.tsx            Main feature dashboard.
    WorldManagement.tsx      World list, search/filter, entity creation, entity list controls.
    KnowledgeGraph.tsx       Temporary demo mount for the reusable full-graph panel.
  styles.css                 Shared CSS for the current prototype UI.
```

Frontend contribution rules:

- Do not add large feature UI directly into `App.tsx`.
- `App.tsx` should stay responsible for app-level state, data loading, and passing callbacks into views/components.
- Add new page-level features under `frontend/src/views/`, for example `AgentChat.tsx`, `KnowledgeGraph.tsx`, or `CollaborationCenter.tsx`.
- Add reusable or repeated UI under `frontend/src/components/`, for example modals, list cards, toolbar controls, tabs, and empty states.
- Add shared API functions in `frontend/src/api/` instead of calling `fetch` directly from many components.
- Add shared domain types in `frontend/src/types.ts` or split into files under `frontend/src/types/` if the type file becomes too large.
- Keep view files focused on rendering and local UI events. If a view starts owning complex async workflows, move that workflow into `App.tsx`, a custom hook, or an API module.
- Keep CSS selectors grouped by feature in `styles.css` for now. If styling grows much larger, split into component/view CSS modules or feature CSS files.

## Backend

Technology: FastAPI with SQLAlchemy connected to Neon-hosted PostgreSQL.

Main modules:

- `auth`: registration, login, JWT access token, current user dependency.
- `worlds`: create/list/update worlds, membership and role checks.
- `entities`: entity types, entity CRUD, and entity version records.
- `relationships`: directed relationship CRUD, validation, relationship versions, and graph projection.
- `collaboration`: change proposals, approvals, base-version conflict detection, and rollback. Entity locking is not used.
- `ai`: build context from existing world data, call LLM, store generated drafts only after user acceptance.
- `search`: first iteration keyword and ID search over worlds/entities.

Current code organization:

```text
backend/app/
  main.py                    FastAPI app creation, CORS, and router registration.
  schemas.py                 Pydantic request/response models used by API routes.
  api/
    deps.py                  Shared API dependencies such as current-user and role checks.
    routes/
      auth.py                Register, login, and local development password reset.
      worlds.py              World CRUD, world membership checks, and entity type listing.
      entities.py            Entity CRUD and entity version write-through.
      relationships.py       Relationship CRUD plus world-level graph endpoint.
      ai.py                  AI generation endpoint and world-context handoff.
  core/
    config.py                Environment-driven app settings.
    security.py              Password hashing and JWT helpers.
  services/
    llm_service.py           LLM provider boundary.
    world_context.py         SQLAlchemy-oriented world context helper.
  db/
    session.py               SQLAlchemy engine, session dependency, and startup schema creation.
    seed_wizarding_world.py  Repeatable database fixture for the KG demonstration world.
  models.py                  SQLAlchemy models plus shared role/status enums.
```

Backend contribution rules:

- Put request/response validation in `schemas.py`; do not define Pydantic models inside route handlers.
- Put HTTP endpoints in `backend/app/api/routes/`, grouped by feature area.
- Put shared auth/current-user/permission logic in `backend/app/api/deps.py`.
- Keep persistence logic close to feature routes or move it into repositories when a feature grows beyond simple CRUD.
- Put provider integrations and business services in `backend/app/services/`. Examples: LLM calls, context building, graph layout helpers, search indexing, or proposal workflow services.
- Put environment and security helpers in `backend/app/core/`.
- Do not add unrelated logic to `main.py`; it should remain app setup and router registration only.
- If a new backend feature needs both API and storage changes, update the route, schema, store/repository, and docs together.

## Neon Database Connection

The production database will be Neon-hosted PostgreSQL. Neon provides a managed PostgreSQL database, so the backend can still use standard PostgreSQL features, SQLAlchemy models, and migration scripts through a normal `DATABASE_URL`.

- Runtime persistence uses the SQLAlchemy models in `backend/app/models.py`.
- Team database default: Neon PostgreSQL connection string stored in `DATABASE_URL`.
- On startup, `backend/app/db/session.py` creates missing tables in the configured database.
- Add Alembic migrations before production deployments that need tracked schema changes.

## Initial Data Model

Core Neon PostgreSQL tables:

- `users`: account identity, password hash, timestamps.
- `worlds`: independent world workspaces.
- `world_members`: user access to each world with role: owner, co_owner, editor, viewer.
- `entity_type_templates`: global predefined entity type templates.
- `entity_type_fields`: structured field definitions for each template.
- `world_entity_types`: flat predefined or limited custom entity types enabled inside a world. Custom types do not define arbitrary content fields.
- `entities`: structured world objects with name, summary, JSON attributes, and a version pointer. The current deletion flow permanently removes an entity and its dependent relationship records with no restore option.
- `entity_versions`: historical snapshots for rollback and review.
- `entity_relationships`: directed labelled edges between entities in the same world, with a user-defined label and optional description. There is no separate relationship-type table.
- `relationship_versions`: historical relationship snapshots.
- `entity_change_proposals`: submitted entity edits waiting for owner/co-owner approval.
- `relationship_change_proposals`: submitted relationship edits waiting for owner/co-owner approval.
- `forum_threads` and `forum_posts`: world-level discussion data.
- `ai_generations`: generated text/image drafts and accepted/rejected output tracking.

The existing schema is sufficient for the current Knowledge Graph slice, so no database migration is required. Graph nodes come from active `entities` joined to `world_entity_types` (the concrete table for world-specific entity types), while graph edges come from active `entity_relationships`. Those records already carry world ownership, endpoint IDs, type identity, labels, descriptions, soft-delete state, and direction.

## Permission Model

- Owner: full authority, manage world, members, entity types, approvals.
- Co-owner: manages most world settings; collaborative content changes use the proposal workflow.
- Editor: content changes are submitted through the proposal workflow rather than replacing canonical content directly.
- Viewer: read-only access.

## Search and Knowledge Graph

Implemented in iteration 1:

- Keyword search over world names, descriptions, entity names, summaries, and body text.
- Relationship data stored as directed edges in Neon PostgreSQL.
- Relationship API: `POST/GET /api/relationships`, `GET /api/relationships/entity/{entity_id}`, and `GET/PATCH/DELETE /api/relationships/{relationship_id}`.
- Graph projection API: `GET /api/worlds/{world_id}/graph` returns typed nodes and labelled edges.
- A reusable Cytoscape frontend supports pan, zoom, drag, fit, node selection, and `preview`, `entity`, and `full` layouts.
- The full Knowledge Graph view reads the selected world's graph projection, maps entity types to consistent colours while retaining one node shape, and preserves relationship labels and arrowheads.
- The seeded Wizarding World uses `public_view`, so every authenticated user discovers it as a viewer and can read its workspace and graph.
- API mode surfaces graph-loading errors instead of replacing failed requests with mock data. The built-in snapshot is used only by explicit frontend demo mode.
- Owners can mutate canonical relationships directly. Editor and collaborative co-owner relationship changes require the proposal workflow.
- `python -m app.db.seed_wizarding_world --owner-email <registered-email>` creates or refreshes the repeatable Wizarding World database fixture.

Later:

- Add PostgreSQL full-text indexes.
- Persist graph node positions per user or per world.
- Add relationship editing/removal controls outside `GraphCanvas` if they enter a future frontend slice.
- Add clustering or progressive expansion for large worlds.
- Consider graph database only if relationship queries become too complex for SQL.

## AI Generation Flow

1. User chooses a world and optional entity.
2. Backend retrieves relevant world/entity context.
3. AI service sends context and prompt to LLM.
4. Backend returns a generated draft.
5. User reviews the output.
6. Accepted output is stored as a new entity, entity update, or associated generation record.

The first iteration should support text generation. Image generation and automated contradiction detection remain optional/future work.

## Open Decisions

- The exact richer field set supplied by each predefined entity type.
- Whether owners can choose a custom entity type's display colour. The current interpretation treats colour as visual metadata rather than a custom content field; if approved, it should be persisted on `world_entity_types` rather than calculated ad hoc by each client.
- Whether each world needs an actual Git repository or only Git-style version semantics in the database for MVP.
- Whether image generation is in semester scope or documented as future work after text generation.
- How advanced graph visualization needs to be for final demonstration.
