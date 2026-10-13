# AI-Assisted Collaborative Worldbuilding Platform

A web-based platform for creating, managing, and collaboratively expanding fictional worlds with AI assistance (Project 27).

## Current Scope

- User registration and login
- World workspaces with role-based membership
- Predefined entity types, entities, and entity versions
- Directed relationship CRUD with user-defined labels and version history
- Reusable Cytoscape knowledge graph backed by PostgreSQL data, with a demo-only mock fallback and full/preview/entity variants
- Minimal directed relationship creation flow with graph refresh
- Editor proposals, owner/co-owner review, conflict resolution, and object recovery
- AI lore generation endpoint with user review before persistence
- React frontend for dashboards, worlds, entities, the knowledge graph, discussions, and notifications
- Neon-hosted PostgreSQL persistence through SQLAlchemy

## User Stories

See the [user stories and acceptance criteria on GitHub](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/tree/main/docs/user_story) for the E1–E10 requirements.

## Architecture

The [initial system design](docs/archive/initial-design/architecture.md) and [initial feature plan](docs/archive/initial-design/scope-to-feature-plan.md) are archived design history, rather than descriptions of the current implementation. See the [AI technical notes](docs/ai-assistant/) for retrieval, providers, drafts, and image workflows.

## Run Locally

### 1. Database Environment File (Required)

The backend now connects to the shared Neon PostgreSQL database. Before running the app, create a local `.env` file from `.env.example`:

```bash
copy .env.example .env
```
At minimum, local development needs:

- `DATABASE_URL`: the Neon PostgreSQL connection string
- `FRONTEND_ORIGIN`: usually `http://localhost:5173`

Do not commit `.env`.

Ask a teammate with Neon access for the real `DATABASE_URL` value and paste it into `.env`. This file is intentionally not committed to GitHub because it contains the database connection string and password.

If you need to work directly in the Neon console, send your email to the project owner so they can add you to the Neon project.

The backend reads `.env` from the repository root or from `backend/.env`, so either location works. Keeping it in the repository root is recommended.

### 2. Start the backend (Required)

Backend:

Requires python 3.12
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

On macOS/Linux, activate the virtual environment with:
```bash
source .venv/bin/activate
```
Non-default python 3.12 environment start:
```bash
py -3.12 -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

On startup, the backend connects to the configured Neon database and creates any missing SQLAlchemy tables. It does not reset existing data during normal startup. On Windows, prefer the non-reload command above when using the shared Neon database so the server process keeps the same network permissions.

The backend runs at `http://127.0.0.1:8000`, and the health check is available at `http://127.0.0.1:8000/api/health`.

### 3. Seed the Knowledge Graph demo (Optional)

Register an account first, then run this command from `backend/` with the same `DATABASE_URL` configuration used by the app:

```bash
python -m app.db.seed_wizarding_world --owner-email you@example.com
```

The fixture creates a public-view `Wizarding World` owned by that account with 10 typed entities and 14 directed relationships, including a reciprocal `friend of` pair between Harry and Ron. It is repeatable: running it again updates/reactivates the same fixture records instead of duplicating them. Every registered user can discover the world as a viewer; only its owner can modify it. Refresh the frontend after seeding, select `Wizarding World` in World Management, then open Knowledge Graph.

### 4. Start the frontend (Required)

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

### 5. Set up AI Assistant

1. Install [Ollama](https://ollama.com/download), download the embedding model, and keep Ollama running:

```bash
ollama pull embeddinggemma
ollama serve
```

2. Create a [Gemini API key](https://aistudio.google.com/app/apikey) and add these settings to the root `.env`:

```env
AI_PROVIDER=gemini
AI_GEMINI_MODEL=gemini-3.1-flash-lite
AI_GEMINI_API_KEY=your-gemini-api-key
```

3. For image generation:

```env
OPENAI_API_KEY=your-openai-api-key
AI_IMAGE_PROVIDER=openai
AI_IMAGE_MODEL=gpt-image-2.5-flare
```

## Test Account
testuser1@gmail.com     Testuser1
testuser2@gmail.com     Testuser2

Registration is enabled for creating new demo account.

## Testing

- [Test Demonstrate — Final Report & Final Demo](docs/testing/README.md): user stories and acceptance criteria, normal/boundary/abnormal cases, preserved failing and passing execution reports, verified bug fixes, source coverage, and acceptance limitations.
- [Running tests](TESTING.md): test commands, environment setup, generated report locations, and evidence regeneration.
