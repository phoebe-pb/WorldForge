## Latency Improvement Plan — Priorities for the Next Iteration

> Snapshot month: **2026-09 (September 2026)**.
> Source last updated: **2026-09-22 10:48:02+10:00** (Git author timestamp).
> Source version: [`b1187f2`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/b1187f29507c516777a7e3ed35eb16e38d12e97c/docs/latency-fix-plan.md); original path: `docs/latency-fix-plan.md`.
> Archived: **2026-10-13**.

> Archived development snapshot. Status, scope and measurements below describe the original iteration, not the current implementation. See the [current user stories](../../user_story/) and [current testing evidence](../../testing/README.md).

### Background

* We have confirmed that the current code contains several sources of **unnecessary overhead**. These issues increase database queries, frontend waiting time, and contention under concurrent usage. However, the actual performance gain from each optimisation still needs to be validated through measurement.
* At this stage, we will avoid large-scale refactoring and focus first on the two changes most likely to produce direct improvements:

  1. **Batch querying for the notification list**
  2. **Progressive loading for entity details**
* These two areas address different aspects of latency:

  * persistent backend/database pressure; and
  * user-perceived waiting time when opening entity details.

---

## 1. Confirmed Sources of Additional Overhead

### 1. High Cost of Notification List Queries

**Problem:**

* When loading the notification list, each notification currently triggers separate queries for related information such as worlds, invitations, and applicants.
* In some cases, two additional count queries are also executed.
* As a result, the number of database operations grows approximately linearly with the number of notifications, creating persistent database pressure.

**Conclusion:**

* This is the clearest and most concentrated backend performance issue identified so far.
* It is well suited to batch optimisation.
* The priority should be to replace repeated per-notification queries with batched queries and aggregated statistics.

---

### 2. Frontend Polling Every Five Seconds Causes Repeated Bulk Reads

**Problem:**

* The frontend periodically refreshes related data every five seconds.
* In scenarios with many notifications or entity states, the combination of frequent polling and broad data retrieval increases network traffic, database workload, and rendering overhead.

**Conclusion:**

* Statistics could potentially be calculated and grouped **per user**, rather than repeatedly recalculating the same information.
* The main goal is to reduce unnecessary repeated joins and concurrent reads during refresh cycles.

---

### 3. Entity Details Are Blocked by Image Loading

**Problem:**

* Relationships, versions, and attachment metadata are already fetched in parallel.
* However, the page still waits for all attachment downloads to finish before updating the entity detail panel.
* This means that a single slow image can delay the entire panel and significantly affect perceived responsiveness.

**Conclusion:**

* The page should change from **“wait for all attachments before rendering”** to **“render core content first, then load images independently.”**
* Text, relationships, versions, and attachment lists should appear immediately when available.
* Images should be lazy-loaded or loaded separately.

This is primarily a **user-experience optimisation**, and it is likely to noticeably reduce perceived waiting time.

---

### 4. N+1 / Additional Loading in the Knowledge Graph and Entity-Type Templates

**Problem:**

* When retrieving node colours, sizes, or related metadata, the system may still load entity-type templates individually.
* In some paths, template preloading is incomplete, creating a potential N+1 query pattern.

**Conclusion:**

* Entity-type templates should continue to be batch preloaded.
* Repeated per-node template or attribute queries should be eliminated.
* This is a follow-up backend database optimisation and can be addressed in the second round.

---

### 5. Repeated Processing in Version History

**Problem:**

* Each time version history is opened, the system performs version completion, version-number normalisation, and retrieval of all versions and change details.
* List-level and detail-level processing are currently not sufficiently separated.
* This causes repeated data transformation and repeated querying.

**Conclusion:**

* Version history should be split into:

  * a lightweight **list endpoint/view**, and
  * an on-demand **detail endpoint/view**.
* The list should only retrieve the fields needed for display.
* Detailed changes should only be loaded when the user opens a specific version.

This is a medium-priority optimisation targeting both behavioural and data-processing redundancy.

---

### 6. Cross-World Queuing and Lock Contention in AI Retrieval

**Problem:**

* AI retrieval currently uses a shared global lock across all worlds.
* If one world is generating missing embeddings while holding the global lock, index-related requests from other worlds must wait.
* The lock is held during the embedding-service call, which unnecessarily expands the serialised section.

**Conclusion:**

* This is primarily a **concurrency bottleneck**.
* It will not necessarily reduce the processing time of a single AI request, but it can substantially reduce latency when multiple users or worlds are active concurrently.
* The global lock should be held for a shorter period, and index updates should be coordinated at the world level.

---

## 2. Two Issues Worth Explaining in Detail

### 2.1 Entity Details Waiting for Images

**Current behaviour:**

* In `WorldWorkspace.tsx`, relationships, version data, and attachment metadata are already fetched in parallel.
* However, the UI still waits for all attachment downloads to complete before updating the entity detail panel.
* Therefore, one slow image may block the entire panel.

**Proposed solution:**

* Use **progressive rendering**:

  * display text content, relationships, versions, and attachment metadata first;
  * load images independently;
  * prioritise the currently selected preview image;
  * update image-related details after the remaining attachments finish loading.

**Expected benefit:**

* The “page appears stuck while opening” behaviour should be reduced.
* Users will see meaningful content earlier.
* Perceived responsiveness of the entity detail panel should improve significantly.

---

### 2.2 Cross-World Queuing in AI Retrieval

**Current behaviour:**

* In `retrieval.py`, if one world holds the global lock while generating missing embeddings, indexing requests for other worlds must also wait.
* This creates unnecessary serialisation across otherwise independent worlds.

**Proposed solution:**

* Reduce the lock-holding window.
* Do not hold the global lock for the entire embedding-service call.
* Lock only the shared state that genuinely requires synchronisation.
* Coordinate index updates at the **per-world level**, so work in one world does not block unrelated worlds.

**Expected benefit:**

* Waiting time should decrease when multiple users access different worlds at the same time.
* Overall throughput should improve.
* The model-processing time of an individual request may not change significantly.

---

## 3. Proposed Priorities for the Next Iteration

### Priority 1: Batch Queries for the Notification List

**Goal:**

* Reduce persistent database pressure caused by loading related data separately for every notification.

**Implementation focus:**

* Batch-fetch related worlds, invitations, applicants, and other referenced data.
* Merge count/statistics queries where possible.
* Calculate statistics grouped by user to avoid repeated work.
* Evaluate whether several traversal-style queries can be replaced with a single aggregate query.

**Expected benefit:**

* Lower notification-list response latency.
* Fewer database queries.
* Reduced database load.
* The change is relatively contained within the notification module.

---

### Priority 2: Progressive Loading for Entity Details

**Goal:**

* Remove the user-perceived delay caused by images and attachments blocking the entity detail panel.

**Implementation focus:**

* Render textual content first.
* Load images and attachments independently.
* Prioritise the current preview image.
* Render relationships, versions, and resource lists as soon as their data becomes available.
* Add more detailed attachment information after downloads complete.

**Expected benefit:**

* Users can see useful content earlier.
* The interface changes from “everything waits” to “content appears progressively.”
* This is likely to provide the most visible improvement in perceived performance.

---

### Priority 3: Separate Version History List and Detail Loading

**Goal:**

* Remove repeated processing and unnecessary detailed data retrieval.

**Implementation approach:**

* Use separate list and detail requests.
* Only fetch the fields required for the version list.
* Do not expand all detailed change data during list loading.
* Fetch detailed version information only when the user explicitly opens it.

---

### Priority 4: Knowledge Graph and Template Preloading

**Goal:**

* Continue eliminating N+1 queries and repeated template loading.

**Implementation approach:**

* Batch preload entity-type templates.
* Avoid repeated per-node queries for templates and related attribute metadata.

---

### Priority 5: Reduce AI Index Lock Granularity

**Goal:**

* Reduce global queuing under concurrent usage.

**Implementation approach:**

* Shorten the duration for which the global lock is held.
* Introduce world-level coordination where appropriate.
* Hold shared resources only when necessary.

---

## 4. Implementation Principles

* **Measure first:** Keep baseline measurements for every optimisation and verify that the bottleneck exists before and after the change.
* **Fix the clearest overhead first:** Prioritise repeated queries and long blocking operations.
* **Prioritise perceived responsiveness:** Making useful content visible earlier may matter more to users than small improvements in background processing time.
* **Preserve behaviour:** Performance optimisation must not change business logic, permissions, or visible functionality.
* **Optimise incrementally:** Each iteration should target one clearly defined problem, followed by quantitative validation before moving to the next optimisation.

---

## 5. Validation Strategy

For the **notification list**:

* Compare:

  * SQL query count per request;
  * total request duration;
  * p95 latency.

For **entity details**:

* Under a deliberately slow-image scenario, measure:

  * time to first meaningful content;
  * time until the full page is ready.

For **AI retrieval**:

* Under concurrent access across multiple worlds, measure:

  * queue waiting time;
  * request throughput.

Common tools:

* Frontend **Network panel**
* Backend request-duration logging
* Performance comparison tables for representative scenarios

---

## 6. Conclusion

* The recommended priorities for this iteration are:

  1. **Batch querying for the notification list**
  2. **Progressive loading for entity details**
* The first addresses ongoing backend and database pressure.
* The second addresses user-perceived latency.
* Both can provide observable improvements without requiring major changes to the existing business logic.
* The remaining items—version-history separation, template preloading, and AI lock-granularity optimisation—can be addressed in the second phase.

### Current Status

* **No code changes have been made yet.**
* The next step is to:

  1. implement batched notification queries;
  2. implement progressive loading for entity details; and
  3. record baseline and post-change performance measurements throughout the process.
