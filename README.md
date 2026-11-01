# AI-Assisted Collaborative Worldbuilding Platform

A web-based platform for creating, managing, and collaboratively expanding fictional worlds with AI assistance (Project 27).

## Features

- User registration and login
- World workspaces with role-based membership
- Predefined entity types, entities, and entity versions
- Directed relationship CRUD with user-defined labels and version history
- Interactive Cytoscape knowledge graph with full-world, preview and entity views
- Editor proposals, owner/co-owner review, conflict resolution, and object recovery
- AI lore generation endpoint with user review before persistence
- React frontend for dashboards, worlds, entities, the knowledge graph, discussions, and notifications
- Neon-hosted PostgreSQL persistence through SQLAlchemy

## User Stories

See the [user stories and acceptance criteria](docs/user_story/) for the E1–E10 requirements.

## Run Locally

### 1. Database Environment File (Required)

The backend now connects to the shared Neon PostgreSQL database. Before running the app, create a local `.env` file from `.env.example`:

On Windows (PowerShell):

```powershell
Copy-Item .env.example .env
```

On macOS/Linux:

```bash
cp .env.example .env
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

### 3. Start the frontend (Required)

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

### 4. Set up AI Assistant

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

3. For AI image generation:
The system uses OpenAI as the primary provider for AI image generation.

```env
OPENAI_API_KEY=your-openai-api-key
AI_IMAGE_PROVIDER=openai
AI_IMAGE_MODEL=gpt-image-2.5-flare
```

4. AI image generation fallback
If OpenAI image generation is unavailable, for example due to network or IP-related access restrictions, the system falls back to Cloudflare for image generation.

Configure the following environment variables:

```env
CLOUDFLARE_ACCOUNT_ID= your-cloudflare-account-id
CLOUDFLARE_API_TOKEN= your-cloudflare-api-token
```
You can obtain the Account ID and create a Workers AI API Token from the Cloudflare dashboard under Workers AI → Use REST API.

## Testing

- [Test Demonstrate — Final Report & Final Demo](docs/testing/README.md): user stories and acceptance criteria, normal/boundary/abnormal cases, preserved failing and passing execution reports, verified bug fixes, source coverage, and acceptance limitations.
- [Running tests](TESTING.md): test commands, environment setup, and execution reports.
