# Function-level statement coverage

[Native Functions view](native-report/function_index.html) · [Coverage data](function-coverage.json)

| Function | Statement coverage |
| --- | ---: |
| `stream_openai_image` | 94.74% |
| `ensure_target` | 100.00% |
| `image_stream.save` | 100.00% |
| `image_stream.cleanup` | 100.00% |
| `get_entity_version_image` | 100.00% |
| `validate_entity_relationship_intent` | 100.00% |
| `Settings.normalize_postgres_driver` | 100.00% |
| `EntityRelationshipIntent.normalize_label` | 100.00% |
| `EntityProposalCreate.action_must_be_entity_change` | 66.67% |
| `RelationshipProposalCreate.action_must_be_relationship_change` | 66.67% |

The Functions tab groups statement coverage within each function; it is not branch coverage. Two action validators reach 66.67%: `EntityProposalCreate.action_must_be_entity_change` and `RelationshipProposalCreate.action_must_be_relationship_change`. Their arguments are validated four-member `ProposalAction` enums. Unsupported inputs are rejected before the repeated defensive checks. Tests verify all four supported actions and illegal-value rejection.

The same defensive branch leaves the containing `RelationshipProposalCreate` class at 75% (3/4 statements). Every other class with measurable statements reaches at least 80%.
