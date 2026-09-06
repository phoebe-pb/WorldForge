# Embeddings, generation API and cost

Official sources checked on 2026-09-05. Recheck account availability and free quota
before deployment. This selection replaces the earlier paid embedding suggestion
to satisfy the user's preference to avoid inference fees.

## Default: local inference

Use **Ollama `embeddinggemma`** for embeddings and **Ollama `qwen3:1.7b`** for the
CPU development/testing baseline. These defaults are configurable, not final
product limits. No external inference bill is incurred by local models, but RAM,
compute and electricity are still required. Quality and latency need testing on
representative worlds; a short local smoke test is not a quality benchmark.

EmbeddingGemma has 300M parameters, a 2K context and native 768-dimensional vectors.
Keep 768 dimensions in this slice: [Google model card](https://ai.google.dev/gemma/docs/embeddinggemma/model_card),
[Ollama package](https://ollama.com/library/embeddinggemma).

The adapter calls local `/api/embed`, batches up to 16 chunks, validates dimension
and finite values, and normalises vectors. It sets `truncate=false`:
[Ollama embedding API](https://docs.ollama.com/api/embed).

Document prefix: `title: World record | text: `.
Query prefix: `task: search result | query: `.
These follow the retrieval task convention in [Google's prompt guide](https://ai.google.dev/gemma/docs/embeddinggemma/inference-embeddinggemma-with-sentence-transformers).
Do not add duplicate prefixes if switching adapters.

The text generator calls local `/api/chat` with [Qwen3 1.7B](https://ollama.com/library/qwen3:1.7b).
The model choice is a starting point, not a quality guarantee. Ollama local APIs
do not require authentication; keep them on the backend host rather than expose
them directly to browsers: [Ollama authentication](https://docs.ollama.com/api/authentication).

## Optional free-tier cloud text generation

If local generation is too slow, explicitly select **Gemini `gemini-2.5-flash-lite`**.
Its standard text input/output currently have a quota-limited free tier. Google's
pricing table marks free-tier content as used to improve its products; consider
that tradeoff before sending unpublished client worlds. Free text access does not
imply free images: [official pricing](https://ai.google.dev/gemini-api/docs/pricing).

Embedding stays local. The app cannot verify or enforce a cloud account's billing
tier: use a confirmed free-tier project if avoiding charges. No automatic paid
fallback, web grounding or hosted file search is enabled. Quota errors fail clearly.

## Supported configuration

AI-only settings read the same root/backend `.env` locations as the existing app.
No environment file, key or shared config was changed.

```dotenv
AI_PROVIDER=ollama
AI_OLLAMA_URL=http://127.0.0.1:11434
AI_EMBEDDING_MODEL=embeddinggemma
AI_GENERATION_MODEL=qwen3:1.7b
AI_CONTEXT_CHARS=6000
AI_OUTPUT_TOKENS=400
AI_GENERATION_TIMEOUT_SECONDS=180
AI_MAX_WORLD_CHARS=500000
```

Run `ollama pull qwen3:1.7b` once. Restart the backend after changing settings.
An existing `AI_GENERATION_MODEL=qwen3:4b` environment override still takes
precedence over the new default; change that override explicitly if present.
`AI_CONTEXT_CHARS` now conservatively measures compact context UTF-8 bytes;
see [context assembly](chunking-and-retrieval.md). The prompt requests short prose
(about 100-150 English words, or comparable length in the user's language), with
thinking disabled and a configurable output cap. A capped, unfinished answer is
an incomplete preview, not a saved draft.

## Streaming in the world workspace

The normal backend exposes `POST /api/assistant/generate/stream` with the existing
Bearer token. It returns newline-delimited JSON events: `status`, `sources`,
`delta`, then `done` with the persisted draft, or `error`. The frontend decodes
split UTF-8 bytes and partial lines, and displays plain text as it arrives.
The original JSON `/generate` endpoint remains for compatibility; no separate
frontend page or backend app is introduced.

The browser waits at most three minutes. The streaming backend bounds retrieval
and generation together to `AI_GENERATION_TIMEOUT_SECONDS` (maximum 180 seconds).
Stop/navigation/disconnect cancels the async Ollama HTTP stream. An embedding
batch already running in a worker may finish and update the cache, but cannot
continue into generation or save a draft. Only a successfully completed answer
enters the existing edit/save/approval flow, after permissions are checked again.
If disconnect races with the final short database commit, refresh drafts before
retrying. Streaming cannot eliminate the model's initial prompt-processing delay.

The optional explicitly configured Gemini path currently returns one completed
text block through this transport; progressive token display is implemented for
Ollama. No automatic fallback is used.

Optional cloud generation:

```dotenv
AI_PROVIDER=gemini
AI_GEMINI_MODEL=gemini-2.5-flash-lite
AI_GEMINI_API_KEY=your-server-side-key
```

For Docker, localhost refers to the backend container; configure a reachable host
Ollama URL. The local model service is an additional runtime, not a Python package.

## Changing embedding models

Rebuild document and query embeddings together. Equal dimension does not imply
compatible vector spaces. The current cache keys by model tag: pin the installed
artifact and restart if its digest changes under the same tag. A future persistent
index needs model digest, dimension and preprocessing/chunking versions in its key.
