# Proposal Versioning

The collaboration MVP treats an approved proposal as a versioned commit on the target record, not as a single global world version.

Entity and relationship edits store:

- the base snapshot and base version the editor worked from
- the proposed snapshot
- changed field paths
- conflicting field paths when another approved/direct change touched the same field differently
- an optional resolved snapshot chosen by an owner or co-owner

Approval only blocks on true field overlap: an out-of-date proposal can still merge when its changed fields do not overlap with fields changed since the base version, or when overlapping fields resolve to the same final value.

World-level history is reconstructed from entity versions, relationship versions, and proposal records. A separate `world_version_no` counter is intentionally deferred until there is a product need for global snapshots, whole-world rollback, or cross-object atomic commits.
