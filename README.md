# AI-Assisted Collaborative Worldbuilding Platform

Initial scaffold for Project 27: a web-based platform for creating, managing, and collaboratively expanding fictional worlds with AI assistance.

## Current Scope

- User registration and login
- World workspaces with role-based membership
- Predefined entity types, entities, entity versions, and relationships
- Approval workflow placeholders for editor contributions
- AI lore generation endpoint with user review before persistence
- React frontend shell for login, world browsing, and entity creation
- Temporary local JSON persistence while the final database choice is still open
- PostgreSQL-ready architecture notes for the later database migration

## Architecture

See `docs/architecture.md` for the initial system design, database model, and comparison with the existing `ai-marking` project.

## Run Locally

Backend:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

During early prototyping, backend data is stored in ignored local file `backend/data/dev_store.json`. Use `backend/data/dev_store.example.json` as the empty template.

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Docker:

```bash
docker compose up --build
```

## Environment

Copy `.env.example` to `.env` and update the values.
