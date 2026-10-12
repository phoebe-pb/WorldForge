# Proposal Versioning

> Snapshot month: **2026-09 (September 2026)**.
> Source last updated: **2026-09-28 02:29:39+10:00** (Git author timestamp).
> Source version: [`e87c20d`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/e87c20d4b195d07024b5757968097c5420f4c518/backend/docs/proposal_versioning.md); original path: `backend/docs/proposal_versioning.md`.
> Archived: **2026-10-13**.

> Archived MVP design snapshot. Its deferred world-version counter and history reconstruction describe an earlier design. See the [current version-control requirements](../../user_story/E7%20-%20Version%20Control,%20Proposals%20&%20Conflict%20Resolution.md) and [current testing evidence](../../testing/README.md).

The collaboration MVP treats an approved proposal as a versioned commit on the target record, not as a single global world version.

Entity and relationship edits store:

- the base snapshot and base version the editor worked from
- the proposed snapshot
- changed field paths
- conflicting field paths when another approved/direct change touched the same field differently
- an optional resolved snapshot chosen by an owner or co-owner

Approval only blocks on true field overlap: an out-of-date proposal can still merge when its changed fields do not overlap with fields changed since the base version, or when overlapping fields resolve to the same final value.

World-level history is reconstructed from entity versions, relationship versions, and proposal records. A separate `world_version_no` counter is intentionally deferred until there is a product need for global snapshots, whole-world rollback, or cross-object atomic commits.
