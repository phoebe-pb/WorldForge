# Scope To Feature Plan

> Snapshot month: **2026-08 (August 2026)**.
> Source last updated: **2026-08-27 23:10:08+10:00** (Git author timestamp).
> Source version: [`cb5d479`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/cb5d479aa117869af3bf05399ed2efc32e9ac035/docs/scope-to-feature-plan.md); original path: `docs/scope-to-feature-plan.md`.
> Archived: **2026-10-13**.

> Archived development snapshot. Status, scope and measurements below describe the original iteration, not the current implementation. See the [current user stories](../../user_story/) and [current testing evidence](../../testing/README.md).

## Current Priority

The first build should make world management solid before expanding into AI and graph-heavy features.

Priority 1:

- User registration and login.
- Main dashboard with navigation to major feature areas.
- Create, search, filter, open, and delete worlds.
- Separate worlds by user role: owner/co-owner, editor, viewer.
- Manage predefined and limited custom entity types as a flat list for each world.
- Create and list entities inside a selected world.

Priority 2:

- Invite or assign members to a world.
- Store owner, co-owner, editor, and viewer permissions.
- Editor proposal workflow where edits wait for owner approval.
- Version history and rollback for entities.

Priority 3:

- AI agent chat panel.
- AI lore generation using existing world/entity context.
- User review before accepting AI output.

Knowledge Graph delivery:

- Completed: reusable Cytoscape graph component with API and injected-data modes.
- Completed: relationship CRUD and graph retrieval APIs.
- Completed: real world graph loading, entity-type colours, a public-view repeatable database fixture, explicit frontend demo mode, and owner-only relationship creation with refetch.
- Next: add relationship editing outside the low-level graph canvas if prioritised.
- Later: saved graph layouts, large-graph scaling, and search beyond basic keyword filtering.

## Current Scaffold Status

Implemented now:

- Dashboard shell.
- World Management page.
- Neon/PostgreSQL persistence through SQLAlchemy.
- Login/register/local password reset.
- Strong password and confirm password checks.
- Create world.
- Delete world for owner/co-owner roles.
- Search and role filter for worlds.
- Entity setup display.
- Create and list entities in the frontend; edit and delete endpoints exist in the backend.
- Owner-only direct relationship CRUD with free-form labels, optional descriptions, validation, and version snapshots. Editor and collaborative co-owner changes remain pending proposal workflow implementation.
- World graph and entity-relationship read APIs.
- Reusable data/API-backed Cytoscape graph with pan, zoom, node dragging, fit, selection, type colours, and full/preview/entity variants.
- Public-view repeatable Wizarding World database fixture with initial entity/relationship versions, explicit frontend demo mode, and minimal owner relationship creation UI with graph refresh.
- Frontend split into app shell, reusable components, views, API client, and shared types.
- Placeholder entry points for AI Agent and Collaboration Center.

Next and later work:

- Member invitation and role editing UI.
- Approval workflow.
- Entity rollback and version history UI.
- Persistent per-user or per-world graph layouts.
- Large-graph clustering or progressive expansion.
- Relationship editing and graph filters in the final frontend integration.
- Persist custom entity-type display colours only if that later metadata decision is approved; the current frontend uses a system palette.
- AI chatbot conversation history.

## Implementation Placement Guide

Use this guide when adding the next feature so the codebase does not collapse back into a single large frontend file or route file.

Frontend:

- Dashboard entry points go in `frontend/src/views/Dashboard.tsx`.
- World browsing, search/filter, world detail, entity create/list/edit/delete UI go in `frontend/src/views/WorldManagement.tsx`.
- Shared UI controls, dialogs, cards, and layout pieces go in `frontend/src/components/`.
- API request helpers and feature-specific API wrappers go in `frontend/src/api/`.
- Shared TypeScript types go in `frontend/src/types.ts` until it becomes large enough to split.
- `frontend/src/App.tsx` should only coordinate state, handlers, and which view is active.

Backend:

- API endpoints go in `backend/app/api/routes/`, split by feature area.
- Request and response models go in `backend/app/schemas.py`.
- Authentication and role checks go in `backend/app/api/deps.py`.
- Database models go in `backend/app/models.py`; larger persistence workflows can move into repository modules.
- LLM and other external service boundaries go in `backend/app/services/`.
- App config and security helpers go in `backend/app/core/`.
- `backend/app/main.py` should only register app middleware and routers.
