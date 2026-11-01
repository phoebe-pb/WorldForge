# Backend function statement coverage

Functions group executable statements; this is not branch coverage.

The maintenance command's `main()` entry and `json_value()` serializer each reach **100%** grouped statement coverage. Its module reaches **96.43%** (54/56); the two remaining statements are PostgreSQL-only locks. [Native function report](native-report/function_index.html) and [entry-point tests](../../../../../backend/tests/integration/test_version_retention_cli.py) provide the evidence.

The functions below remain under 80%:

| File | Function | Statements covered |
| --- | --- | ---: |
| app/schemas.py | `EntityProposalCreate.action_must_be_entity_change` | 66.67% (2/3) |
| app/schemas.py | `RelationshipProposalCreate.action_must_be_relationship_change` | 66.67% (2/3) |

The enum action guards reject unsupported actions during earlier schema validation. Tests exercise legal and illegal public-schema inputs; grouped statement coverage does not establish complete branch coverage.
