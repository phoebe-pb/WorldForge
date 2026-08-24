# AI-Assisted Collaborative Worldbuilding Platform

Initial scaffold for Project 27: a web-based platform for creating, managing, and collaboratively expanding fictional worlds with AI assistance.

## Current Scope

- User registration and login
- World workspaces with role-based membership
- Predefined entity types, entities, entity versions, and relationships
- Approval workflow placeholders for editor contributions
- AI lore generation endpoint with user review before persistence
- React frontend shell for login, world browsing, and entity creation
- Neon-hosted PostgreSQL persistence through SQLAlchemy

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

Set `DATABASE_URL` to your Neon PostgreSQL connection string before starting the backend. On startup, the backend creates the SQLAlchemy tables in the configured database if they do not already exist.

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
