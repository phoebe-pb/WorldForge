# AI-Assisted Collaborative Worldbuilding Platform

Initial scaffold for Project 27: a web-based platform for creating, managing, and collaboratively expanding fictional worlds with AI assistance.

## Current Scope

- User registration and login
- World workspaces with role-based membership
- Predefined entity types, entities, and entity versions
- Directed relationship CRUD with user-defined labels and version history
- Reusable Cytoscape knowledge graph prototype with mock data and full/preview/entity variants
- Approval workflow placeholders for editor contributions
- AI lore generation endpoint with user review before persistence
- React frontend for login, world browsing, entity creation, and a temporary knowledge graph demo
- Neon-hosted PostgreSQL persistence through SQLAlchemy

## Architecture

See `docs/architecture.md` for the initial system design, database model, and comparison with the existing `ai-marking` project.

## Run Locally

### 1. Create the environment file

The backend now connects to the shared Neon PostgreSQL database. Before running the app, create a local `.env` file from `.env.example`:

```bash
copy .env.example .env
```

Ask a teammate with Neon access for the real `DATABASE_URL` value and paste it into `.env`. This file is intentionally not committed to GitHub because it contains the database connection string and password.

If you need to work directly in the Neon console, send your email to the project owner so they can add you to the Neon project.

The backend reads `.env` from the repository root or from `backend/.env`, so either location works. Keeping it in the repository root is recommended.

### 2. Start the backend

Backend:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

On macOS/Linux, activate the virtual environment with:

```bash
source .venv/bin/activate
```

On startup, the backend connects to the configured Neon database and creates any missing SQLAlchemy tables. It does not reset existing data during normal startup.

The backend runs at `http://127.0.0.1:8000`, and the health check is available at `http://127.0.0.1:8000/api/health`.

### 3. Start the frontend

Frontend:

```bash
cd frontend
pnpm install
pnpm run dev
```

The frontend runs at `http://localhost:5173`.

The frontend uses pnpm because `frontend/pnpm-lock.yaml` is committed for reproducible installs.

Docker:

```bash
docker compose up --build
```

## Environment

Copy `.env.example` to `.env` and update the values. At minimum, local development needs:

- `DATABASE_URL`: the Neon PostgreSQL connection string
- `SECRET_KEY`: any local development secret string
- `FRONTEND_ORIGIN`: usually `http://localhost:5173`

Do not commit `.env`.
