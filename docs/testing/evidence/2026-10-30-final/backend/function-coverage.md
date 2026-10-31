# Function-level statement coverage

[Native Functions view](native-report/function_index.html) · [Source data](function-coverage.json)

| Function | Before | Current |
| --- | ---: | ---: |
| `stream_openai_image` | 76.32% | 94.74% |
| `ensure_target` | 50.00% | 100.00% |
| `image_stream.save` | 76.92% | 100.00% |
| `image_stream.cleanup` | 77.78% | 100.00% |
| `get_entity_version_image` | 77.78% | 100.00% |
| `validate_entity_relationship_intent` | 66.67% | 100.00% |
| `Settings.normalize_postgres_driver` | 66.67% | 100.00% |
| `EntityRelationshipIntent.normalize_label` | 75.00% | 100.00% |
| `EntityProposalCreate.action_must_be_entity_change` | 66.67% | 66.67% |
| `RelationshipProposalCreate.action_must_be_relationship_change` | 66.67% | 66.67% |

The Functions tab measures statement coverage within each function; it is not branch coverage. Two after-validators retain 66.67%: `EntityProposalCreate.action_must_be_entity_change` and `RelationshipProposalCreate.action_must_be_relationship_change`. Their argument is already a validated four-member `ProposalAction` enum, and the subsequent membership check repeats those exact four members. Unsupported raw inputs are rejected by Pydantic's enum validation before these validators run. Tests assert all four supported actions and the unsupported-input rejection. The same defensive branch leaves the containing RelationshipProposalCreate class at 75% (3/4 statements); every other class with measurable statements reaches at least 80%. The remaining defensive raises cannot be reached by a normally validated request; no direct invalid-type calls, exclusions or threshold changes were used to inflate their percentages.
