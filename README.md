# AI-Assisted Collaborative Worldbuilding Platform

Initial scaffold for Project 27: a web-based platform for creating, managing, and collaboratively expanding fictional worlds with AI assistance.

## Current Scope

- User registration and login
- World workspaces with role-based membership
- Predefined entity types, entities, and entity versions
- Directed relationship CRUD with user-defined labels and version history
- Reusable Cytoscape knowledge graph backed by PostgreSQL data, with a demo-only mock fallback and full/preview/entity variants
- Minimal directed relationship creation flow with graph refresh
- Approval workflow placeholders for editor contributions
- AI lore generation endpoint with user review before persistence
- React frontend for login, world browsing, entity creation, and a temporary knowledge graph demo
- Neon-hosted PostgreSQL persistence through SQLAlchemy

## Architecture

See `docs/architecture.md` for the initial system design, database model, and comparison with the existing `ai-marking` project.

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

### 5. Set up AI Assistant (Required for AI generation)

Install [Ollama](https://ollama.com/download) on the machine running the backend for local RAG embeddings. Download the embedding model:

```bash
ollama pull embeddinggemma
ollama list
```

Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/app/apikey), then add it to the root `.env` file:

```.env
AI_PROVIDER=gemini
AI_GEMINI_MODEL=gemini-3.1-flash-lite
AI_GEMINI_API_KEY=your-server-side-key
```

Keep Ollama running at `http://127.0.0.1:11434`; if it is not running, use `ollama serve` in another terminal. The default setup uses local embeddings and Gemini `gemini-3.1-flash-lite` for text generation. Free-tier access is quota-limited and account-dependent.

With the frontend and backend running, sign in and open **World Management > select a world > AI Assistant** as an owner, co-owner or editor.

Use **Entity Summary** for the existing text workflow, or **Image Illustration** to
generate a world cover or an image for an existing entity. Describe the image and
click **Generate image**; context preparation runs automatically. Review the image
before applying it. Supporting facts and artistic choices are available under
**Image details and settings**. Missing appearance details do not block generation;
only explicit conflicts with saved facts do. Image generation
uses **Cloudflare Workers AI / FLUX.1-schnell**. Entity summaries and visual briefs
continue to use **Gemini `gemini-3.1-flash-lite`** with the Gemini key above.

After generation, **Save draft** keeps the image without applying it. Editors use
**Submit proposal** for owner/co-owner approval in **Pull Request**. Owners and
co-owners use **Create entity image** to set the entity display image and retain
it in Resources, or
**Create world image** to set the world cover. **Discard draft** removes an
unsubmitted draft. Submitted images appear in Pull Request with a preview;
approval applies the image and rejection leaves the world unchanged.
Successful creation and approved proposals leave **Your image drafts** automatically.
Unsubmitted saved drafts and proposals still pending, conflicted, resolved or
rejected remain visible. Applied images and Pull Request review history are retained.
If source settings, the entity display image or the world cover change before approval, the image proposal
uses the existing **conflict → resolved → approved** workflow. Owners/co-owners
choose **Use current** (keep the world unchanged) or **Use proposal** (apply this
image while keeping current written settings), then **Save resolution** and
**Approve**. Approval rechecks later changes. Proposals that replace the same
entity display image require conflict resolution; previous images remain in Resources.
If an existing entity has resources but no marked display image, its detail card
uses the first resource as the display image.

To enable images:

1. Sign in to the [Cloudflare dashboard](https://dash.cloudflare.com/), select your account,
   then open **AI > Workers AI > Use REST API**.
2. Choose **Create a Workers AI API Token** and copy the token. Also copy the
   **Account ID** shown on that page (32 hexadecimal characters).
   If creating a token manually, grant **Account > Workers AI > Read and Edit**
   permissions for that account. No Worker deployment is required.
3. Paste both values into the **root `.env` file**, next to your existing Gemini settings:

```.env
AI_IMAGE_PROVIDER=cloudflare
AI_IMAGE_MODEL=@cf/black-forest-labs/flux-1-schnell
AI_IMAGE_BRIEF_MODEL=gemini-3.1-flash-lite
CLOUDFLARE_ACCOUNT_ID=paste_your_account_id_here
CLOUDFLARE_API_TOKEN=paste_your_workers_ai_api_token_here
```

`CLOUDFLARE_API_TOKEN` is the image API credential; use the Workers AI API Token,
not the Global API Key. The account ID is not the zone ID. Keep these credentials
in `.env` on the backend; do not put them in frontend code or commit them.
If you copied the earlier image configuration, replace its `AI_IMAGE_MODEL` and
remove `AI_IMAGE_API_KEY`; image generation now reads the Cloudflare token only.

Install the updated backend dependencies (`cd backend`, then
`python -m pip install -r requirements.txt`) and restart the backend after editing `.env`.
Workers AI provides an account-wide daily free allocation; quota/availability may
affect the demo. See [Cloudflare pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/).
Images are center-cropped to the chosen aspect ratio before preview and application.
See the [image illustration guide](docs/ai-assistant/image-illustration.md)
for context handling, permissions and the preview/apply workflow.

For the backend running in Docker Desktop, the Compose configuration connects to Ollama on the host and forwards the Gemini and Cloudflare settings from the root `.env`. Rebuild with `docker compose up --build` after installing the new dependencies. See [AI provider configuration](docs/ai-assistant/embedding-and-providers.md) for local-generation fallback and other settings.


### 6. Adjust profile photo crops

- **Your profile:** choose a photo to open the crop preview. Drag the photo or
  crop frame, resize it using the corner handles, then **Save photo**. The grid
  highlights the square area that will be saved. **Adjust photo crop** reopens your
  current avatar; **Cancel** keeps the existing photo.
- **Entity create/edit:** select or drop a photo, adjust its square crop and choose
  **Use this crop**. Save the entity form to upload it. **Adjust profile crop**
  lets you recrop the pending photo or the current profile image.

## Test Account
testuser1@gmail.com     Testuser1
testuser2@gmail.com     Testuser2

Registration is enabled for creating new demo account.

## Testing

See the [testing guide](TESTING.md) for the native frontend/backend HTML coverage reports, commands and coverage scope.
