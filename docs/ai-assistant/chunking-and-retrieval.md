# Chunking and hybrid retrieval

`retrieval.py` indexes canonical world, entity and directed relationship records
from `routes.world_records`. Unapproved proposals, forums and old drafts are not
sources. Role and world access are checked before any source data is read.

## Chunking

Small entities remain together. Longer records split on field/paragraph boundaries;
oversized paragraphs split near sentence/word boundaries. Each chunk repeats its
source key and name. Only splits within one long paragraph overlap (30 Unicode
characters). Relationship text carries source, label, target and description;
direction is never reversed or inferred. Type schemas and versions are retained in
source snapshots but omitted from embedding text.

The earlier 400–600-token target was a planning estimate. The implementation uses
a conservative **1,200 UTF-8 byte body cap**, at most 600 bytes for the header and
a short embedding task prefix. This avoids a second tokenizer dependency; byte
counts are not exact token counts. Oversized headers omit the name. Ollama receives
`truncate=false`, so it cannot silently discard facts when an input is too large.
Validate against the installed tokenizer before increasing this cap.

Chunk keys hash source identity, part number and text. Freshness checks hash the
complete source snapshot, including record versions and applicable type schema.

## Retrieval

1. Pin the world description, selected entities' full summaries/attributes and
   their direct relationships, retaining source and target direction.
2. Synchronise the authorised world's embedding cache against current records.
3. Embed the request using the query task prefix.
4. Rank up to 20 chunks by word overlap and 20 by exact cosine similarity.
5. Fuse chunk rankings using reciprocal-rank scores `1 / (60 + rank)`.
6. Include up to four additional sources and up to two excerpts per entity,
   within the remaining budget. Relationship entries include endpoint names.
7. Build readable reference blocks from this request's current chunks. Do not
   expand a matched passage back into the entire entity body.
8. Send the task, target name, entity type, compact setting and user request to
   generation. Database IDs, versions and schemas remain in backend snapshots.

The compact context defaults to a conservative 6,000 UTF-8 byte budget, measured
on its compact JSON representation before rendering readable reference blocks.
The existing setting name `AI_CONTEXT_CHARS` is retained, but this generation
budget now counts bytes. The full rendered prompt is also bounded conservatively
against the 8,192-token runtime window, with space reserved for output and framing.
Neither estimate is an exact tokenizer count. World indexing remains capped at
500,000 characters of source JSON. Oversized mandatory context returns an error;
required facts are not silently truncated. Optional excerpts that do not fit are
skipped. Long bodies are explicitly excerpts, not complete records. Lexical
ranking uses word overlap, not BM25.

The editable output replaces the target summary, so its existing summary is
always supplied in full. Body, attributes and relationships are not overwritten
by adoption. Familiar franchise names do not authorise facts from model memory.

## Verification

Test old but relevant entities, paraphrases, exact names, graph directions, foreign
records, deletion and Unicode boundaries separately. Record retrieval recall on
fixed examples before tuning chunk size or result counts. A reference list shows
what the model received; it does not certify every generated sentence. Human review
of real outputs must verify preservation of the agreed world's constraints.
The UI shows the exact supplied fields/excerpts. Complete source records are
retained separately for provenance and the target summary's merge base, not
inserted into the generation prompt. Reference changes do not block adoption.
