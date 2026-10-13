# Read latency investigation

> Snapshot month: **2026-09 (September 2026)**.
> Source last updated: **2026-09-23 12:37:40+10:00** (Git author timestamp).
> Source version: [`673b94f`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/673b94f00020a72a364d50076821fa0138039e47/docs/latency-investigation.md); original path: `docs/latency-investigation.md`.
> Archived: **2026-10-13**.

> Archived development snapshot. Status, scope and measurements below describe the original iteration, not the current implementation. See the [current user stories](../../user_story/) and [current testing evidence](../../testing/README.md).

Branch: `fix/entity-read-latency`.

## Finding and fix

Entity listing and world workspace serialization lazily loaded each entity's
creator. Workspace and entity-type serialization also loaded templates and their
fields one at a time. AI context preparation repeated those type/template/field
lookups before retrieval and generation could begin.

Use query-local SQLAlchemy `selectinload` to batch the required relationships.
This preserves the existing filters, ordering, response fields, and permission
checks. AI context reads still fetch current records for each request, and the
adoption path retains its existing `FOR UPDATE` queries. No schema migration,
provider change, or persistent record cache is introduced.

## Why the query counts dropped

The original read paths had an N+1 query pattern. They first loaded a collection
of entities or entity types. When response serialization later accessed a
relationship that had not been loaded, SQLAlchemy issued another SELECT for
that related record. With 20 entities, this could turn one collection query into
roughly 20 additional database round trips.

`selectinload` keeps the main collection query and follows it with a small number
of batched queries. Each batch uses the identifiers from the first result, which
is equivalent to fetching related rows with `WHERE id IN (...)`. The returned
data, ordering, filters, and permission checks remain unchanged.

### Entity list: 24 SELECTs to 5

The entity-list response includes `created_by_name`. That property reads
`entity.created_by.display_name`. Previously, `created_by` was lazy-loaded, so
20 entities with 20 distinct authors caused approximately 20 individual user
lookups after the entity collection was loaded.

The entity query now includes:

```python
.options(selectinload(Entity.created_by))
```

SQLAlchemy therefore loads the entities first and fetches all required authors
in one batched query. Together with authentication, authorization, and the main
entity query, the measured request dropped from 24 SELECTs to 5.

### World workspace: 33 SELECTs to 8

The workspace response combines entity types and entities. Serialization needs
each entity's creator and, for predefined entity types, the associated template
and template fields. These relationships were previously loaded on first access:

```text
Entity -> created_by
EntityType -> template -> fields
```

The workspace queries now preload both relationship trees:

```python
selectinload(Entity.created_by)

selectinload(EntityType.template)
    .selectinload(EntityTypeTemplate.fields)
```

This replaces the per-entity author lookups and per-type template/field lookups
with batched SELECTs. In the 20-entity fixture, the complete workspace request,
including authentication and authorization, dropped from 33 SELECTs to 8.

### Assistant world records: 15 SELECTs to 6

Before retrieval and generation, `world_records` builds the current world
snapshot. For every entity it reads the entity type name and field schema. A
predefined type's field schema depends on its template and the template's field
collection:

```text
Entity -> entity_type -> template -> fields
```

The entity query now preloads this full relationship chain:

```python
selectinload(Entity.entity_type)
    .selectinload(EntityType.template)
    .selectinload(EntityTypeTemplate.fields)
```

The measured snapshot is consequently assembled with six SELECTs: the world,
entities, entity types, templates, template fields, and relationships. Previously
the lazy relationship accesses raised the total to 15. This improvement removes
database round trips before embedding and text generation; it does not reduce
the model's own processing time.

The exact query count can vary with fixture contents and SQLAlchemy's batch
splitting for very large identifier sets. The regression test therefore uses a
fixed populated-world fixture and treats the counts as upper bounds for that
scenario.

## Local experiment

The regression fixture creates a disposable SQLite world with its default entity
types, 20 entities, and 20 distinct authors. Each measured SELECT is given an
optional artificial 10 ms delay to expose the cost of database round trips.
Fixture setup is outside the measured interval. API measurements include
permission checks and serialization; the assistant measurement covers only
`world_records`, not embeddings or text generation.

| Read path | SELECTs before → after | Local elapsed time before → after |
| --- | --- | --- |
| Entity list | 24 → 5 | 313.2 → 69.3 ms |
| World workspace | 33 → 8 | 425.1 → 108.4 ms |
| Entity types | 12 → 6 | 156.0 → 81.4 ms |
| Assistant world records | 15 → 6 | 190.6 → 83.9 ms |

## How to interpret the speed improvement

Two related measurements describe the improvement:

```text
Time reduction (%) = (before - after) / before * 100
Speed multiplier   = before / after
```

For example, workspace loading changed from 425.1 ms to 108.4 ms:

```text
Time reduction = (425.1 - 108.4) / 425.1 = 74.5%
Speed multiplier = 425.1 / 108.4 = 3.92x
```

This means the measured workspace database path used about 74.5% less time, or
completed about 3.9 times as fast, under the simulated 10 ms-per-query delay.

| Read path | Time reduction | Approximate speed multiplier |
| --- | ---: | ---: |
| Entity list | 77.9% | 4.52x |
| World workspace | 74.5% | 3.92x |
| Entity types | 47.8% | 1.92x |
| Assistant world records | 56.0% | 2.27x |

"74.5% less time" and "3.92 times as fast" express the same result in different
ways. It should not be described as "392% less time": elapsed-time reduction
cannot exceed 100%.

These multipliers apply only to the measured backend read stage. A user's total
wait also includes browser rendering, other API work, network conditions, and,
for AI requests, embedding and generation. If a workspace request previously
spent most of its time waiting on these database round trips, the end-to-end
improvement should be substantial. If another stage dominates, the overall
percentage will be smaller.

For a production measurement, capture several before-and-after requests using
the browser Network panel or server timing logs, discard cold-start outliers,
and compare the median and p95 durations. Calculate the reduction with the same
formula above. The current timings are suitable for demonstrating the query
optimization, but not for claiming a production-wide 3.92x improvement.

These are single-run simulated-latency measurements, not Neon or production
benchmarks. Query counts are the regression signal; timings are illustrative.
SQLAlchemy may split large `selectinload` sets into additional batches, so these
counts apply to this fixture rather than arbitrarily large worlds.

From `backend/`, with the project requirements installed:

```bash
# Deterministic query-count and response-content checks
python -m pytest tests/integration/test_read_query_counts.py -s

# Repeat the simulated database-latency experiment
READ_QUERY_DELAY_MS=10 python -m pytest tests/integration/test_read_query_counts.py -s
```

The test configuration overrides DATABASE_URL with disposable SQLite before
importing the application. It does not access the shared Neon database or Ollama.

## Remaining measurement

This identifies a database bottleneck, not the slowest step across the entire
application. AI embedding/model loading and generation still need separate live
stage timings. Compare browser request timings and cold/warm AI requests on the
deployment before choosing the next optimization.

## Notification inbox follow-up

The notification inbox previously serialized up to 50 notifications one at a
time. Each item could independently read its world, invitation or access
request, user, proposal target, and requester statistics. The frontend also
requested the complete inbox every five seconds while the page was visible.

Notification serialization now collects the referenced identifiers first and
batch-loads each related table. The two requester statistics use grouped queries
instead of two count queries per access request. The response schema, ordering,
50-item limit, permissions, and notification actions are unchanged.

The regression fixture contains 50 mixed notifications: ten invitations, ten
editor access requests, ten entity proposals, ten relationship proposals, and
ten ordinary world updates. It uses ten distinct related users, entities, and
relationships. With an artificial 10 ms delay on every SELECT, the measured
inbox request changed as follows:

| Read path | SELECTs before -> after | Local elapsed time before -> after |
| --- | --- | --- |
| 50 mixed notifications | 152 -> 12 | 2264.9 -> 217.1 ms |

For this fixture, that is 92.1% fewer SELECTs and about 90.4% less elapsed time,
or approximately 10.4 times as fast in the simulated database-read stage. These
timings are illustrative and are not a production or whole-page speed claim.

The visible-page polling interval is now 30 seconds instead of five seconds,
reducing scheduled inbox reads from about 12 to two per minute. Focus,
visibility-change, and successful-action refreshes remain immediate, and the
existing in-flight guard still prevents overlapping notification requests.

The notification regression can be repeated from `backend/` with:

```bash
READ_QUERY_DELAY_MS=10 python -m pytest \
  tests/integration/test_read_query_counts.py::test_mixed_notification_inbox_has_bounded_query_count -s
```

## Validation

- All four query-count regressions failed against the original lazy-loading code
  and passed after the fix; response-content assertions passed in both runs.
- The mixed-notification regression measured 152 SELECTs with per-item loading
  and 12 after batching; all 40 notification and read-query integration tests
  passed after the change.
- Full backend suite: **596 passed** in 448.76 seconds using Python 3.12 and the
  pinned backend requirements (`python -m pytest tests --disable-warnings`).
- `git diff --check` passed.
