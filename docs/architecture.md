# Initial System Architecture

## Source Interpretation

The attached project scope describes an AI-assisted collaborative worldbuilding platform for game design. The product is a centralized web application where registered users create independent fictional worlds, define or select entity layers, manage entities such as characters, locations, factions, histories, items, spells, nations, and events, collaborate through permissions and approvals, and use AI to generate lore and related content from existing world context.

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
  API --> DB[("PostgreSQL")]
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
- World workspace: entity tree, entity list, relationship view, search.
- Entity editor: structured fields, draft state, lock status, submit changes.
- Review queue: owners/co-owners approve or reject editor changes and AI drafts.
- AI panel: request lore generation from selected world/entity context, review before saving.

## Backend

Technology: FastAPI. The current scaffold uses a local JSON store for fast prototyping. The intended production path is SQLAlchemy + PostgreSQL once the team confirms the final database choice.

Main modules:

- `auth`: registration, login, JWT access token, current user dependency.
- `worlds`: create/list/update worlds, membership and role checks.
- `entities`: entity types, entity CRUD, version records, relationship management.
- `collaboration`: change proposals, approvals, locking, rollback.
- `ai`: build context from existing world data, call LLM, store generated drafts only after user acceptance.
- `search`: first iteration keyword and ID search over worlds/entities.

## Temporary Storage And Database Connection

Current scaffold:

- Runtime persistence uses `backend/data/dev_store.json`.
- This keeps registration, login, world creation, entity types, entity creation, and AI drafts usable before the team decides the final database.
- The JSON store is intentionally simple and should not be used as the final multi-user persistence layer.

Future database path:

The backend can later read `DATABASE_URL` from environment variables.

- Local default: `sqlite:///./worldbuilding.db` for quick development.
- Team/deployment default: `postgresql+psycopg://worldbuilder:worldbuilder@db:5432/worldbuilding`.

Before production, replace JSON persistence with proper database access and Alembic migrations.

## Initial Data Model

Core tables:

- `users`: account identity, password hash, timestamps.
- `worlds`: independent world workspaces.
- `world_members`: user access to each world with role: owner, co_owner, editor, viewer.
- `entity_types`: predefined or owner-selected layers/types inside a world.
- `entities`: structured world objects with title, summary, body, and JSON attributes.
- `entity_versions`: historical snapshots for rollback and review.
- `entity_relationships`: predefined relationship edges between entities.
- `change_proposals`: submitted edits waiting for owner/co-owner approval.
- `ai_generations`: generated lore drafts and accepted output tracking.
- `entity_locks`: edit locks to avoid concurrent conflicts.

## Permission Model

- Owner: full authority, manage world, members, entity types, approvals.
- Co-owner: equal authority for most MVP actions.
- Editor: create/edit via proposal workflow when approval is required.
- Viewer: read-only access.

## Search and Knowledge Graph

Iteration 1:

- Keyword search over world names, descriptions, entity names, summaries, and body text.
- Relationship data stored as edges in SQL.
- Frontend can visualize graph from `/entities/{id}/relationships` or world-level graph endpoint.

Later:

- Add PostgreSQL full-text indexes.
- Add graph layout library in frontend.
- Consider graph database only if relationship queries become too complex for SQL.

## AI Generation Flow

1. User chooses a world and optional entity.
2. Backend retrieves relevant world/entity context.
3. AI service sends context and prompt to LLM.
4. Backend returns a generated draft.
5. User reviews the output.
6. Accepted output is stored as a new entity, entity update, or associated generation record.

The first iteration should support text generation. Image generation and automated contradiction detection remain optional/future work.

## Comparison With `ai-marking`

Reusable ideas:

- FastAPI app structure, router registration, CORS configuration.
- Environment-based config using `.env`.
- LLM service wrapper pattern.
- Background or async workflow pattern for longer AI tasks.
- Docker Compose split between backend and frontend.
- Simple frontend API helper and form submission logic.

Reusable code with adaptation:

- `backend/config.py`: reuse the idea, but replace marking/upload settings with database, JWT, role, and LLM settings.
- `backend/services/llm_service.py`: reuse the service boundary, but rewrite prompts for worldbuilding context instead of homework marking.
- `docker-compose.yml` and `nginx.conf`: reuse deployment pattern, but add database and React/Vite build flow.
- Frontend styling ideas are usable, but the existing page is upload-centric and does not include login despite the expectation.

Not directly reusable:

- PDF upload endpoint and polling result workflow.
- PDF-to-Markdown, Markdown-to-PDF, and marking engine services.
- Homework-specific prompt and mark extraction.
- Upload storage layout.

Key architectural differences:

- This project is persistent and collaborative; it needs database-first design, permissions, version history, and approvals.
- `ai-marking` is mostly a single job-processing pipeline; this platform is a multi-user workspace product.
- This platform needs entity relationships and graph visualization; `ai-marking` does not.
- Login cannot be directly copied because `ai-marking` has no real auth page or auth backend.

## Open Decisions

- Whether entity types are fully predefined by the system or selectable per world from a controlled template list.
- Whether editors always require approval or only sub-editors require approval.
- Whether each world needs an actual Git repository or only Git-style version semantics in the database for MVP.
- Whether image generation is in semester scope or documented as future work after text generation.
- How advanced graph visualization needs to be for final demonstration.
