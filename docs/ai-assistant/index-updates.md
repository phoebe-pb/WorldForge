# Index updates and source freshness

## Implemented: synchronisation on generation

To avoid changing others' write paths, the index is an AI-owned in-memory vector
cache keyed by world/model, retaining at most eight namespaces. Search is exact,
not approximate. Each authorised generation reconstructs canonical database data:

1. Read active world/entity/relationship records.
2. Compute deterministic content chunk keys.
3. Reuse unchanged vectors; embed only missing/changed chunks.
4. Publish the new namespace only after every embedding batch succeeds.
5. Drop absent chunk keys, including deleted records.

Generation waits for synchronisation; an embedding failure returns 503 on the JSON
endpoint or an `error` event on an opened stream, instead of using old vectors.
Restart rebuilds the cache. Each process has its own copy and a
global lock serialises synchronisation. Cold indexing can exceed the frontend
deadline for large worlds; this is a small-demo baseline, not production indexing.

## Change handling

| Canonical change | Next generation |
| --- | --- |
| Entity text changes | Re-embed affected chunks |
| Entity rename | Re-embed entity and incident relationship text |
| Relationship edit | Re-embed affected edge |
| Soft/hard deletion | Remove source chunks |
| Pending/rejected proposal | No canonical change to index |
| Approved proposal | Discover changed records without editing approval code |
| World description | Refresh world chunks and pinned context |
| Schema or version only | Fresh source snapshot; unchanged text vectors can be reused |

## Draft adoption

Exact source records are saved with the completed generation, separately from the
compact fields/excerpts supplied to the model and displayed in the UI. Incomplete,
cancelled or output-limited streams do not create a draft. Adoption rechecks permissions,
locks the draft/current target on PostgreSQL, and preserves the generation-time
summary as an editor proposal's merge base. Reference edits or deletions do not block
adoption. Editor proposals use the original three-way conflict review flow;
the live name, type, body and attributes are kept. Deleted write targets and
invalid current schemas still prevent application.

Existing entity/proposal functions are called through a commit-deferring adapter.
Their mutation and AI origin metadata commit atomically in the caller's transaction;
failure rolls both back. Identical repeated adoption returns the original target;
different repeated content is rejected. An editor's actual review status is read
from the existing proposal, not inferred from draft acceptance.

### Author actions and owner review

- `Discard draft` deletes the author's unsubmitted AI record and removes it from
  the sidebar. It does not mean a reviewer rejected the content. Submitted/saved
  records cannot be discarded, preserving their proposal/version history.
- Editors submit through the existing entity proposal API. The AI view displays
  `Pending approval`; the world remains unchanged. Owners/co-owners use the
  existing world **Pull Requests** tab to approve or reject. The real proposal's
  status and reviewer determine `Approved` / `Rejected by owner` in the AI view.
- Owners/co-owners save their own content directly through the original entity
  mutation functions, without submitting proposals or checking competing edits.
  After the save completes,
  the draft leaves the sidebar while its AI origin record remains linked to the
  saved entity/version. The author is not recorded as a reviewer.
- The AI view reloads on return/focus and checks pending reviews every 15 seconds
  while visible and idle. There is no manual Refresh status button.
- Legacy author-discard rows and directly saved drafts are hidden without
  deleting database history. The shared enum's `ACCEPTED` value remains an
  internal finalized marker to protect submitted/saved rows from the legacy
  draft-retention cleanup. It is never an AI API/UI approval result. Review
  decisions and reviewer identity come only from proposals.

Reference snapshots provide provenance rather than semantic contradiction detection.
Conflicts follow the existing target-field merge logic from generation through review. Concurrent
PostgreSQL deletion, schema and membership races need dedicated integration tests;
SQLite tests cannot establish row-lock guarantees.

## Later: persistent pgvector

If restart cost/multiple workers justify it, add AI-owned chunk, manifest and job
tables through a coordinated migration, leaving canonical schemas unchanged. Start
with world-filtered exact search, adding HNSW only after measuring scale:
[pgvector documentation](https://github.com/pgvector/pgvector).

Persist source identity/hash, chunk hash/section, embedding model digest/dimension,
preprocessing version and index revision. A polling reconciler can compare complete
manifests without altering others' mutation routes. Full comparison is needed for
hard deletion; `updated_at` alone is insufficient. Transactional outbox hooks are a
later collaboration change, not something this module silently installs.

Discard worker output if a source changes during embedding; bound retries, publish
complete revisions atomically and keep different model spaces separate. Use an
explicitly current keyword-only path or fail while a replacement index is unavailable.
