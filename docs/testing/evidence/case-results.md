# Test Evidence

The **136 scenario groups** below reference the recorded **13 October 2026** native execution. Audit date: 20 October 2026. No tests were rerun for this documentation update. Parameterised native results are listed individually; groups can reuse the same native assertion and must not be summed into the 1,417-test suite count.

Actual results report what the native runner recorded. The test source contains the executable assertions; a passing status supports only those assertions. The [AC coverage audit](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit) explains additional acceptance checks and provenance limits.

## TC-E1-01-N

**Story:** US-E1-01 · **Category:** Normal

**Input / actions:** Guest; submit a new email, display name and Password123.

**Expected:** 201; returned user matches the registration data.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_register_returns_created_user | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_auth.py#L12) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2435) |

**AC assertion links:** [AC-E1-01-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e1-01-01-occ1)

## TC-E1-01-B

**Story:** US-E1-01 · **Category:** Boundary

**Input / actions:** Validate Good1234 (8 characters), Aa12345 (7), and missing uppercase/lowercase/digit partitions.

**Expected:** Eight valid characters accepted; each invalid partition produces the relevant error.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| password validation accepts the boundary and reports the first meaningful rule violation | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/unit/forms.test.mjs#L5) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L9439) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E1-01-A

**Story:** US-E1-01 · **Category:** Abnormal

**Input / actions:** Register Alice, then register the same email again.

**Expected:** Duplicate registration rejected; no second account.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_duplicate_email_is_rejected | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_auth.py#L34) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2447) |

**AC assertion links:** [AC-E1-01-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e1-01-02-occ1)

## TC-E1-02-N

**Story:** US-E1-02 · **Category:** Normal

**Input / actions:** Guest; submit valid credentials through the login form.

**Expected:** Dashboard appears and authenticated data is requested.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| App authentication gate logs in and loads the dashboard | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/App.test.tsx#L539) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7003) |

**AC assertion links:** [AC-E1-01-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e1-01-01-occ1), [AC-E1-02-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e1-02-01-occ1)

## TC-E1-02-B

**Story:** US-E1-02 · **Category:** Boundary

**Input / actions:** Set production environment; attempt the local password-reset endpoint.

**Expected:** Local reset is unavailable in production. This is a security constraint on AC03.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_reset_is_disabled_in_production | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_auth_edge_cases.py#L65) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2603) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E1-02-A

**Story:** US-E1-02 · **Category:** Abnormal

**Input / actions:** Registered Alice; log in using an incorrect password.

**Expected:** 401; no authenticated session returned.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_login_with_wrong_password_is_unauthorized | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_auth.py#L80) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2489) |

**AC assertion links:** [AC-E1-02-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e1-02-02-occ1)

## TC-E1-03-N

**Story:** US-E1-03 · **Category:** Normal

**Input / actions:** Signed-in user; PATCH a new display name and bio; read the result.

**Expected:** Profile fields persist with the supplied values.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_update_display_name_and_bio | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_user_profile.py#L6) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4735) |

**AC assertion links:** [AC-E1-03-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e1-03-02-occ1)

## TC-E1-03-B

**Story:** US-E1-03 · **Category:** Boundary

**Input / actions:** Signed-in user; choose a profile photo, then cancel cropping.

**Expected:** No avatar upload occurs.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| UserProfile cancels a photo crop without uploading | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/UserProfile.test.tsx#L264) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L8605) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E1-03-A

**Story:** US-E1-03 · **Category:** Abnormal

**Input / actions:** Signed-in user; submit a valid new password with an incorrect current password.

**Expected:** Change rejected; current credentials remain valid.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_change_password_rejects_wrong_current_password | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_user_profile.py#L69) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4789) |

**AC assertion links:** [AC-E1-03-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e1-03-04-occ1)

## TC-E2-01-N

**Story:** US-E2-01 · **Category:** Normal

**Input / actions:** Signed-in user; create a private world.

**Expected:** Creator becomes its Owner.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_creator_becomes_owner | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_worlds_permissions.py#L13) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5515) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E2-01-B

**Story:** US-E2-01 · **Category:** Boundary

**Input / actions:** Validate a world name padded with spaces.

**Expected:** Name is trimmed to Middle Earth. Description rejection is demonstrated separately by TC-E2-01-DESCRIPTION.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_world_name_is_trimmed_before_it_enters_the_domain | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/unit/test_schema_validation.py#L19) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L6439) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E2-01-A

**Story:** US-E2-01 · **Category:** Abnormal

**Input / actions:** Validate empty, spaces-only and newline/tab-only world names.

**Expected:** Each invalid name raises ValidationError; no world can be created from that schema.

**Actual (13 October 2026):** 3 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_world_name_rejects_blank_input[] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/unit/test_schema_validation.py#L26) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L6445) |
| test_world_name_rejects_blank_input[   ] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/unit/test_schema_validation.py#L26) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L6451) |
| test_world_name_rejects_blank_input[\t\n] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/unit/test_schema_validation.py#L26) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L6457) |

**AC assertion links:** [AC-E2-01-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-01-02-occ1), [AC-E2-05-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-05-02-occ1)

## TC-E2-02-N

**Story:** US-E2-02 · **Category:** Normal

**Input / actions:** Owner; save a changed visibility through world access settings.

**Expected:** New visibility is returned and persisted.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_put_access_changes_visibility | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_world_access.py#L230) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5125) |

**AC assertion links:** [AC-E2-02-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-02-01-occ1), [AC-E2-05-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-05-01-occ1)

## TC-E2-02-B

**Story:** US-E2-02 · **Category:** Boundary

**Input / actions:** Owner; render access settings with Collaboration disabled.

**Expected:** Invitation controls are absent.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| AccessModal interactions shows no invitation controls when collaboration is disabled | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/AccessModal.test.tsx#L239) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L6787) |

**AC assertion links:** [AC-E2-02-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-02-04-occ1)

## TC-E2-02-A

**Story:** US-E2-02 · **Category:** Abnormal

**Input / actions:** Co-owner; attempt an Owner-only visibility change.

**Expected:** 403; world visibility is retained.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_only_the_original_owner_can_make_a_world_private | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_world_access.py#L238) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5131) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E2-03-N

**Story:** US-E2-03 · **Category:** Normal

**Input / actions:** Render accepted co-owner/editor worlds and a discovery-only public world; inspect Collaborating.

**Expected:** Membership worlds included; discovery-only world excluded from Collaborating.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| WorldManagement listing includes accepted co-owner/editor access and keeps public discovery out of Collaborating | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/WorldManagement.test.tsx#L115) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L8785) |

**AC assertion links:** [AC-E2-03-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-03-01-occ1), [AC-E2-03-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-03-02-occ1), [AC-E6-04-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e6-04-02-occ1)

## TC-E2-03-B

**Story:** US-E2-03 · **Category:** Boundary

**Input / actions:** Provide a world in multiple source lists; render management.

**Expected:** A single card is shown for that world.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| WorldManagement listing deduplicates a world that appears in more than one list | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/WorldManagement.test.tsx#L132) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L8791) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E2-03-A

**Story:** US-E2-03 · **Category:** Abnormal

**Input / actions:** Keep a world open, remove its access in the mocked server response, trigger focus refresh.

**Expected:** Workspace closes and dashboard replaces it without reload.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| App view switching returns to the dashboard when access to the open world is removed | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/App.test.tsx#L638) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7039) |

**AC assertion links:** [AC-E2-03-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-03-04-occ1)

## TC-E2-04-N

**Story:** US-E2-04 · **Category:** Normal

**Input / actions:** Guest; request the public world-discovery endpoints.

**Expected:** Only authorised public content is returned; see individual guest assertions in the linked file.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_guest_discovers_and_reads_public_world_content | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_guest_access.py#L7) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3547) |

**AC assertion links:** [AC-E2-04-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-04-01-occ1), [AC-E9-01-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e9-01-02-occ1)

## TC-E2-04-B

**Story:** US-E2-04 · **Category:** Boundary

**Input / actions:** Guest/discovery list; provide no matching worlds.

**Expected:** Empty state displayed.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| WorldManagement listing shows an empty state with no matching worlds | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/WorldManagement.test.tsx#L151) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L8803) |

**AC assertion links:** [AC-E5-01-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e5-01-02-occ1)

## TC-E2-04-A

**Story:** US-E2-04 · **Category:** Abnormal

**Input / actions:** Guest; explore public worlds then invoke a protected action.

**Expected:** Registration is requested instead of a protected write.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| App guest exploration loads public worlds without a token and sends protected actions to registration | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/App.test.tsx#L218) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L6829) |

**AC assertion links:** [AC-E2-04-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-04-01-occ1)

## TC-E2-05-N

**Story:** US-E2-05 · **Category:** Normal

**Input / actions:** Owner; update a world description through the API.

**Expected:** Changed description is persisted.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_owner_can_change_world_description | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_worlds_permissions.py#L109) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5575) |

**AC assertion links:** [AC-E2-05-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-05-01-occ1)

## TC-E2-05-B

**Story:** US-E2-05 · **Category:** Boundary

**Input / actions:** Owner; open Delete world confirmation, then cancel.

**Expected:** No deletion request is sent; world remains.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| App world management actions cancels a world deletion without calling the API | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/App.test.tsx#L682) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7057) |

**AC assertion links:** [AC-E2-05-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-05-03-occ1)

## TC-E2-05-A

**Story:** US-E2-05 · **Category:** Abnormal

**Input / actions:** Owner; make confirmed deletion fail, then retry and confirm successfully.

**Expected:** Failure retains the world and permits a confirmed retry.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| App world deletion failure and permissions retains a world after deletion fails and allows a confirmed retry | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/App.test.tsx#L488) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L6979) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E3-01-N

**Story:** US-E3-01 · **Category:** Normal

**Input / actions:** Co-owner; create, read, update and delete an entity in a permitted world.

**Expected:** Direct changes succeed and returned fields match the writes.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_co_owner_can_create_update_and_delete_entities | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entities.py#L145) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3041) |

**AC assertion links:** [AC-E3-01-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e3-01-02-occ1), [AC-E3-04-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e3-04-01-occ1)

## TC-E3-01-B

**Story:** US-E3-01 · **Category:** Boundary

**Input / actions:** Open an entity with a custom type.

**Expected:** Predefined attribute grid is absent; custom fields remain name/summary.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| EntityEditModal hides the attribute grid for a custom type | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/EntityEditModal.test.tsx#L74) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7705) |

**AC assertion links:** [AC-E3-01-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e3-01-01-occ1)

## TC-E3-01-A

**Story:** US-E3-01 · **Category:** Abnormal

**Input / actions:** Owner of two worlds; create an entity using the other world’s type ID.

**Expected:** Foreign type rejected; no cross-world entity created.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_create_rejects_entity_type_from_another_world | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entities_edge_cases.py#L104) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3125) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E3-02-N

**Story:** US-E3-02 · **Category:** Normal

**Input / actions:** Owner; create a custom type with a selected colour.

**Expected:** Custom name/summary schema and creator-selected colour persist.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_custom_type_has_only_name_and_summary_and_creator_colour | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entity_type_management.py#L114) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3425) |

**AC assertion links:** [AC-E3-02-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e3-02-01-occ1)

## TC-E3-02-B

**Story:** US-E3-02 · **Category:** Boundary

**Input / actions:** Create an existing type name again, including case variations.

**Expected:** Duplicate type is rejected.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_creating_a_custom_type_with_a_duplicate_name_is_rejected | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entity_type_management.py#L169) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3443) |

**AC assertion links:** [AC-E3-02-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e3-02-02-occ1)

## TC-E3-02-A

**Story:** US-E3-02 · **Category:** Abnormal

**Input / actions:** Owner; submit an all-whitespace type name.

**Expected:** Validation rejects it.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_creating_a_custom_type_with_a_whitespace_only_name_is_rejected | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entity_type_management.py#L160) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3437) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E3-03-N

**Story:** US-E3-03 · **Category:** Normal

**Input / actions:** Open an entity; switch between overview, relationships, history and resources.

**Expected:** Selected tab and its corresponding details are displayed.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| EntityDetailCard header and overview switches tabs and marks the active one | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/EntityDetailCard.test.tsx#L106) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7597) |

**AC assertion links:** [AC-E3-03-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e3-03-03-occ1), [AC-E4-04-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e4-04-02-occ1)

## TC-E3-03-B

**Story:** US-E3-03 · **Category:** Boundary

**Input / actions:** Open an entity with no uploaded resources.

**Expected:** Empty resource state shown.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| EntityDetailCard resources tab shows an empty state with no resources | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/EntityDetailCard.test.tsx#L263) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7675) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E3-03-A

**Story:** US-E3-03 · **Category:** Abnormal

**Input / actions:** Delay related-detail loading for a selected entity.

**Expected:** Known overview remains visible while secondary details load.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| EntityDetailCard header and overview shows known overview content while related details are loading | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/EntityDetailCard.test.tsx#L93) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7585) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E3-04-N

**Story:** US-E3-04 · **Category:** Normal

**Input / actions:** Editor; propose a changed summary for an existing entity.

**Expected:** Pending proposal created; canonical entity stays unchanged.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_editor_update_creates_pending_proposal_without_changing_entity | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entity_proposals.py#L63) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3233) |

**AC assertion links:** [AC-E3-04-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e3-04-03-occ1)

## TC-E3-04-B

**Story:** US-E3-04 · **Category:** Boundary

**Input / actions:** Owner; save an entity with unchanged stored fields.

**Expected:** No additional object revision or world activity entry.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_no_op_entity_save_does_not_create_a_duplicate_version | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_object_version_rollbacks.py#L572) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4015) |

**AC assertion links:** [AC-E7-01-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-01-03-occ1)

## TC-E3-04-A

**Story:** US-E3-04 · **Category:** Abnormal

**Input / actions:** Owner; lose DELETE response and make verification unavailable.

**Expected:** Do not display an unverified deletion success. Other delayed/lost-response outcomes have E2E coverage.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| App entity mutation outcomes does not report deletion as successful when verification is unavailable | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/App.test.tsx#L286) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L6859) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E3-05-N

**Story:** US-E3-05 · **Category:** Normal

**Input / actions:** Owner; upload an entity image, list resources, retrieve and download it.

**Expected:** Image bytes/metadata are accessible through authorised resource routes.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_upload_list_view_and_download_entity_image | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entity_resources.py#L27) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3341) |

**AC assertion links:** [AC-E3-03-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e3-03-04-occ1), [AC-E3-05-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e3-05-01-occ1)

## TC-E3-05-B

**Story:** US-E3-05 · **Category:** Boundary

**Input / actions:** Owner; upload an image at the implemented 20 MiB limit.

**Expected:** A non-empty image at the 20 MiB maximum is accepted.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_accepts_image_at_expanded_20_mb_limit | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entity_resources.py#L188) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3395) |

**AC assertion links:** [AC-E3-05-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e3-05-01-occ1)

## TC-E3-05-A

**Story:** US-E3-05 · **Category:** Abnormal

**Input / actions:** Owner; upload a spoofed image or one exceeding the implemented limit.

**Expected:** Spoofed images and images exceeding the shared 20 MiB limit are rejected.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_rejects_spoofed_or_oversized_images | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entity_resources.py#L114) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3359) |

**AC assertion links:** [AC-E3-05-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e3-05-03-occ1)

## TC-E4-01-N

**Story:** US-E4-01 · **Category:** Normal

**Input / actions:** Owner; create a valid relationship between two world entities.

**Expected:** 201; source, target and label match the submitted relationship.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_create_returns_the_relationship | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_relationships.py#L102) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4405) |

**AC assertion links:** [AC-E4-01-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e4-01-01-occ1)

## TC-E4-01-B

**Story:** US-E4-01 · **Category:** Boundary

**Input / actions:** Validate labels of 150 and 151 characters.

**Expected:** 150 accepted; 151 rejected.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_relationship_label_accepts_exact_maximum_and_rejects_one_more_character | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/unit/test_schema_validation.py#L73) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L6511) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E4-01-A

**Story:** US-E4-01 · **Category:** Abnormal

**Input / actions:** Owner; choose the same entity as source and target.

**Expected:** Self-loop rejected; no relationship created.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_an_entity_cannot_relate_to_itself | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_relationships.py#L176) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4459) |

**AC assertion links:** [AC-E4-01-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e4-01-03-occ1)

## TC-E4-02-N

**Story:** US-E4-02 · **Category:** Normal

**Input / actions:** Create incoming and outgoing relationships; request an entity’s relationship view.

**Expected:** Both directions included.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_entity_view_returns_both_directions | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_relationships.py#L345) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4579) |

**AC assertion links:** [AC-E4-02-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e4-02-01-occ1)

## TC-E4-02-B

**Story:** US-E4-02 · **Category:** Boundary

**Input / actions:** Open an entity without relationships; select Relationships.

**Expected:** Empty relationships message displayed.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| EntityDetailCard relationships tab shows an empty state with no relationships | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/EntityDetailCard.test.tsx#L152) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7615) |

**AC assertion links:** [AC-E4-02-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e4-02-04-occ1)

## TC-E4-02-A

**Story:** US-E4-02 · **Category:** Abnormal

**Input / actions:** Soft-delete an entity; request its relationship view.

**Expected:** 404; deleted entity is not exposed as active content.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_entity_view_for_a_soft_deleted_entity_is_404 | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_relationships.py#L374) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4597) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E4-03-N

**Story:** US-E4-03 · **Category:** Normal

**Input / actions:** Editor; propose a valid relationship update.

**Expected:** Pending proposal created without canonical mutation.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_editor_relationship_update_creates_pending_proposal | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_relationship_proposals.py#L99) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4357) |

**AC assertion links:** [AC-E4-03-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e4-03-03-occ1)

## TC-E4-03-B

**Story:** US-E4-03 · **Category:** Boundary

**Input / actions:** Owner; save unchanged relationship fields.

**Expected:** No duplicate relationship revision or world activity.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_no_op_relationship_save_does_not_create_a_duplicate_version | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_object_version_rollbacks.py#L588) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4021) |

**AC assertion links:** [AC-E7-01-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-01-03-occ1)

## TC-E4-03-A

**Story:** US-E4-03 · **Category:** Abnormal

**Input / actions:** Owner; PATCH an endpoint to an entity in another world.

**Expected:** Cross-world update rejected.

**Actual (13 October 2026):** 2 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_patch_cannot_move_an_endpoint_to_another_world[source_entity_id] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_relationships.py#L417) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4615) |
| test_patch_cannot_move_an_endpoint_to_another_world[target_entity_id] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_relationships.py#L417) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4621) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E4-04-N

**Story:** US-E4-04 · **Category:** Normal

**Input / actions:** Create world entities and a relationship; request the graph.

**Expected:** Nodes and labelled edges returned.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_graph_returns_nodes_and_edges | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_knowledge_graph.py#L95) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3559) |

**AC assertion links:** [AC-E4-04-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e4-04-01-occ1)

## TC-E4-04-B

**Story:** US-E4-04 · **Category:** Boundary

**Input / actions:** Request the graph of a world with no entities.

**Expected:** Empty nodes and edges returned successfully.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_an_empty_world_returns_an_empty_graph | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_knowledge_graph.py#L131) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3583) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E4-04-A

**Story:** US-E4-04 · **Category:** Abnormal

**Input / actions:** Create data in two worlds; request one graph.

**Expected:** No nodes/edges from the other world are present.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_the_graph_never_reaches_into_another_world | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_knowledge_graph.py#L303) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3631) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E5-01-N

**Story:** US-E5-01 · **Category:** Normal

**Input / actions:** Render differently named worlds; select alphabetical sort.

**Expected:** Cards follow the requested name ordering.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| WorldManagement listing sorts worlds by name | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/WorldManagement.test.tsx#L139) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L8797) |

**AC assertion links:** [AC-E5-01-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e5-01-03-occ1)

## TC-E5-01-B

**Story:** US-E5-01 · **Category:** Boundary

**Input / actions:** Search/filter an accessible world list with no matches.

**Expected:** No matching world state displayed.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| WorldManagement listing shows an empty state with no matching worlds | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/WorldManagement.test.tsx#L151) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L8803) |

**AC assertion links:** [AC-E5-01-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e5-01-02-occ1)

## TC-E5-01-A

**Story:** US-E5-01 · **Category:** Abnormal

**Input / actions:** Outsider; list worlds and request a private world directly.

**Expected:** Private world remains undiscoverable and inaccessible.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_private_world_is_invisible_to_outsiders | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_world_access.py#L483) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5233) |

**AC assertion links:** [AC-E2-02-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-02-02-occ1), [AC-E2-03-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-03-04-occ1)

## TC-E5-02-N

**Story:** US-E5-02 · **Category:** Normal

**Input / actions:** Owner; search names, combine a type filter and change sorting.

**Expected:** Entity list satisfies the selected name/type/order constraints.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| WorldWorkspace entities tab combines name matching and type filtering, and sorts by update time or name | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/WorldWorkspace.test.tsx#L285) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L8905) |

**AC assertion links:** [AC-E3-03-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e3-03-02-occ1), [AC-E5-02-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e5-02-01-occ1), [AC-E5-02-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e5-02-02-occ1), [AC-E5-02-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e5-02-03-occ1)

## TC-E5-02-B

**Story:** US-E5-02 · **Category:** Boundary

**Input / actions:** Search a seeded world with a blank keyword.

**Expected:** All authorised world entities returned.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_blank_search_returns_everything | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entities_edge_cases.py#L79) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3101) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E5-02-A

**Story:** US-E5-02 · **Category:** Abnormal

**Input / actions:** Search with SQL LIKE wildcard characters.

**Expected:** Characters treated literally rather than broadening the result set.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_search_treats_like_wildcards_literally | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entities_edge_cases.py#L84) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3107) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E5-03-N

**Story:** US-E5-03 · **Category:** Normal

**Input / actions:** Owner; combine search, relationship label filter and sorting.

**Expected:** Only matching relationships are displayed in the requested order.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| WorldWorkspace relationships tab filters predefined and custom labels, combines filters with search, and sorts labels | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/WorldWorkspace.test.tsx#L504) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L8983) |

**AC assertion links:** [AC-E5-03-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e5-03-02-occ1), [AC-E5-03-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e5-03-03-occ1)

## TC-E5-03-B

**Story:** US-E5-03 · **Category:** Boundary

**Input / actions:** Search source name, target name, label and description-only text.

**Expected:** Endpoint/label searches match; description alone does not match this UI contract.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| WorldWorkspace relationships tab matches either endpoint name or the label, but not description alone | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/WorldWorkspace.test.tsx#L558) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L9001) |

**AC assertion links:** [AC-E5-03-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e5-03-01-occ1)

## TC-E5-03-A

**Story:** US-E5-03 · **Category:** Abnormal

**Input / actions:** Create relationships in separate worlds; list one world.

**Expected:** Other-world relationships are absent.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_list_is_scoped_to_one_world | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_relationships.py#L304) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4549) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E6-01-N

**Story:** US-E6-01 · **Category:** Normal

**Input / actions:** Viewer of a public collaborative world; request Editor access.

**Expected:** A pending request identifying requester/world/time is created.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_a_public_viewer_can_request_editor_access | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_editor_requests.py#L53) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2759) |

**AC assertion links:** [AC-E2-02-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-02-03-occ1), [AC-E6-01-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e6-01-01-occ1), [AC-E6-01-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e6-01-02-occ1)

## TC-E6-01-B

**Story:** US-E6-01 · **Category:** Boundary

**Input / actions:** Viewer; submit the same access request twice.

**Expected:** Same pending request returned; no duplicate active request.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_requesting_twice_returns_the_same_pending_request | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_editor_requests.py#L92) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2783) |

**AC assertion links:** [AC-E6-01-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e6-01-03-occ1)

## TC-E6-01-A

**Story:** US-E6-01 · **Category:** Abnormal

**Input / actions:** Viewer of a public non-collaborative world; request Editor access.

**Expected:** Request rejected; no permission escalation.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_public_view_worlds_do_not_accept_requests | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_editor_requests.py#L106) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2795) |

**AC assertion links:** [AC-E2-02-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-02-04-occ1)

## TC-E6-02-N

**Story:** US-E6-02 · **Category:** Normal

**Input / actions:** Owner; approve a Viewer’s pending access request.

**Expected:** Requester becomes Editor in that world.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_approval_grants_editor_membership | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_editor_requests.py#L137) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2837) |

**AC assertion links:** [AC-E6-02-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e6-02-02-occ1)

## TC-E6-02-B

**Story:** US-E6-02 · **Category:** Boundary

**Input / actions:** Owner; review a request, then attempt a second decision.

**Expected:** Settled request cannot be reviewed again.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_a_request_can_only_be_reviewed_once | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_editor_requests.py#L205) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2873) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E6-02-A

**Story:** US-E6-02 · **Category:** Abnormal

**Input / actions:** Requester; try to approve their own access request.

**Expected:** 403; requester remains unprivileged.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_the_requester_cannot_approve_themselves | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_editor_requests.py#L222) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2885) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E6-03-N

**Story:** US-E6-03 · **Category:** Normal

**Input / actions:** Co-owner; invite an Editor and manage permitted Editor/Viewer transitions.

**Expected:** Allowed changes succeed while Co-owner restrictions remain enforced.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_co_owner_can_invite_editor_and_change_editor_viewer_roles | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_world_access.py#L410) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5221) |

**AC assertion links:** [AC-E6-03-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e6-03-02-occ1), [AC-E6-05-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e6-05-03-occ1)

## TC-E6-03-B

**Story:** US-E6-03 · **Category:** Boundary

**Input / actions:** Owner; save the same pending invite again.

**Expected:** No duplicate pending invitation.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_put_access_does_not_duplicate_a_pending_invitation | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_world_access.py#L258) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5143) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E6-03-A

**Story:** US-E6-03 · **Category:** Abnormal

**Input / actions:** Owner; attempt to invite an email with no registered account.

**Expected:** Invitation rejected.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_inviting_an_unregistered_email_is_rejected | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_world_access.py#L546) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5275) |

**AC assertion links:** [AC-E6-03-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e6-03-03-occ1)

## TC-E6-04-N

**Story:** US-E6-04 · **Category:** Normal

**Input / actions:** Invitee; accept a pending role invitation.

**Expected:** Active membership created with the assigned role.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_accepting_grants_membership_at_the_invited_role | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_notifications.py#L166) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3757) |

**AC assertion links:** [AC-E6-04-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e6-04-02-occ1)

## TC-E6-04-B

**Story:** US-E6-04 · **Category:** Boundary

**Input / actions:** Invitee; answer an invitation, then answer it again.

**Expected:** Second response rejected; original decision retained.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_an_invitation_can_only_be_answered_once | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_notifications.py#L224) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3793) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E6-04-A

**Story:** US-E6-04 · **Category:** Abnormal

**Input / actions:** Other registered user; attempt to answer someone else’s invitation.

**Expected:** 403; invitation and membership unchanged.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_only_the_invitee_can_answer | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_notifications.py#L233) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3799) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E6-05-N

**Story:** US-E6-05 · **Category:** Normal

**Input / actions:** Owner; downgrade an accepted collaborator.

**Expected:** Role changes directly; no fresh invitation is required.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_assigning_an_existing_member_a_lower_role_demotes_them_without_an_invitation | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_world_access.py#L275) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5155) |

**AC assertion links:** [AC-E6-05-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e6-05-02-occ1)

## TC-E6-05-B

**Story:** US-E6-05 · **Category:** Boundary

**Input / actions:** Co-owner; try to downgrade or remove their own membership.

**Expected:** Operation rejected; original role retained.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_a_co_owner_cannot_demote_or_remove_themselves | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_world_access.py#L391) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5215) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E6-05-A

**Story:** US-E6-05 · **Category:** Abnormal

**Input / actions:** Use Owner/Co-owner/Editor/Viewer/outsider role partitions on deleted-object recovery.

**Expected:** Current permissions enforced; rejected attempts preserve content and histories. Desired Editor restore-proposal AC remains uncovered.

**Actual (13 October 2026):** 14 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[guest-entities] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4921) |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[guest-relationships] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4927) |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[outsider-entities] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4933) |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[outsider-relationships] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4939) |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[other_world_owner-entities] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4945) |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[other_world_owner-relationships] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4951) |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[viewer-entities] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4957) |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[viewer-relationships] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4963) |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[editor-entities] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4969) |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[editor-relationships] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4975) |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[removed_co_owner-entities] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4981) |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[removed_co_owner-relationships] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4987) |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[demoted_co_owner-entities] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4993) |
| test_deleted_object_recovery_checks_current_world_role_without_mutating_history[demoted_co_owner-relationships] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4999) |

**AC assertion links:** [AC-E7-04-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-04-04-occ1)

## TC-E7-01-N

**Story:** US-E7-01 · **Category:** Normal

**Input / actions:** Owner; create a relationship and inspect its history.

**Expected:** First object version recorded with the relationship snapshot.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_create_records_a_first_version | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_relationships.py#L116) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4411) |

**AC assertion links:** [AC-E7-01-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-01-01-occ1)

## TC-E7-01-B

**Story:** US-E7-01 · **Category:** Boundary

**Input / actions:** Owner; save unchanged entity fields and inspect both histories.

**Expected:** No duplicate object revision or activity entry.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_no_op_entity_save_does_not_create_a_duplicate_version | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_object_version_rollbacks.py#L572) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L4015) |

**AC assertion links:** [AC-E7-01-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-01-03-occ1)

## TC-E7-01-A

**Story:** US-E7-01 · **Category:** Abnormal

**Input / actions:** Owner; corrupt historical type/name/custom-body snapshots and attempt rollback.

**Expected:** 409; both current content and audit histories unchanged.

**Actual (13 October 2026):** 4 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_unusable_historical_snapshot_returns_conflict_without_creating_a_version[missing_type] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_object_rollback_boundaries.py#L41) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3919) |
| test_unusable_historical_snapshot_returns_conflict_without_creating_a_version[foreign_type] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_object_rollback_boundaries.py#L41) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3925) |
| test_unusable_historical_snapshot_returns_conflict_without_creating_a_version[blank_name] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_object_rollback_boundaries.py#L41) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3931) |
| test_unusable_historical_snapshot_returns_conflict_without_creating_a_version[custom_body] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_object_rollback_boundaries.py#L41) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3937) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E7-02-N

**Story:** US-E7-02 · **Category:** Normal

**Input / actions:** Owner; open World Activity and select a revision.

**Expected:** Version list and the selected revision’s recorded changes shown.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| WorldWorkspace version control tab lists versions and shows the selected version's changes | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/WorldWorkspace.test.tsx#L1063) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L9151) |

**AC assertion links:** [AC-E7-02-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-02-01-occ1), [AC-E7-02-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-02-02-occ1)

## TC-E7-02-B

**Story:** US-E7-02 · **Category:** Boundary

**Input / actions:** Owner; inspect world activity controls.

**Expected:** No whole-world rollback action offered.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| WorldWorkspace version control tab keeps world activity read-only | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/WorldWorkspace.test.tsx#L1074) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L9157) |

**AC assertion links:** [AC-E7-02-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-02-03-occ1)

## TC-E7-02-A

**Story:** US-E7-02 · **Category:** Abnormal

**Input / actions:** Owner; fail loading activity, then retry successfully.

**Expected:** Error recoverable; retry does not accidentally restore an object.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| WorldWorkspace version control tab deleted-object recovery failures allows retrying a failed activity load without an accidental restore | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/WorldWorkspace.test.tsx#L1259) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L9241) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E7-03-N

**Story:** US-E7-03 · **Category:** Normal

**Input / actions:** Owner; select two entity history versions.

**Expected:** Field differences between those saved versions shown.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| EntityDetailCard history tab compares one saved version with another | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/EntityDetailCard.test.tsx#L190) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7633) |

**AC assertion links:** [AC-E7-03-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-03-02-occ1)

## TC-E7-03-B

**Story:** US-E7-03 · **Category:** Boundary

**Input / actions:** Render an entity with no recorded history.

**Expected:** History empty state shown.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| EntityDetailCard history tab shows an empty state with no versions | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/EntityDetailCard.test.tsx#L207) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7645) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E7-03-A

**Story:** US-E7-03 · **Category:** Abnormal

**Input / actions:** Viewer; inspect an entity’s history controls.

**Expected:** No rollback action available to the Viewer.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| EntityDetailCard history tab does not offer rollback to viewers | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/EntityDetailCard.test.tsx#L202) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7639) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E7-04-N

**Story:** US-E7-04 · **Category:** Normal

**Input / actions:** Owner; delete linked content, restore the entity, then its relationship.

**Expected:** Recovered objects regain canonical visibility and new versions.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_deleted_entity_and_its_relationship_can_be_restored_from_history | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_object_version_rollbacks.py#L186) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3967) |

**AC assertion links:** [AC-E7-01-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-01-01-occ1), [AC-E7-04-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-04-03-occ1)

## TC-E7-04-B

**Story:** US-E7-04 · **Category:** Boundary

**Input / actions:** Owner; recover a legacy deleted entity whose latest stored snapshot is the restore target.

**Expected:** Recovery succeeds instead of incorrectly treating it as an active no-op rollback.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_legacy_deleted_entity_can_restore_from_its_current_recorded_version | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_object_version_rollbacks.py#L302) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3979) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E7-04-A

**Story:** US-E7-04 · **Category:** Abnormal

**Input / actions:** Owner; restore a relationship with invalid/deleted endpoint conditions.

**Expected:** Reject invalid recovery; all content/history snapshots remain unchanged.

**Actual (13 October 2026):** 4 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_invalid_relationship_recovery_keeps_current_content_and_all_audit_entries[blank_label] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L105) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5017) |
| test_invalid_relationship_recovery_keeps_current_content_and_all_audit_entries[self_link] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L105) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5023) |
| test_invalid_relationship_recovery_keeps_current_content_and_all_audit_entries[foreign_endpoint] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L105) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5029) |
| test_invalid_relationship_recovery_keeps_current_content_and_all_audit_entries[duplicate] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_version_access_boundaries.py#L105) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5035) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E7-05-N

**Story:** US-E7-05 · **Category:** Normal

**Input / actions:** Owner; approve another user’s non-conflicting entity update.

**Expected:** Canonical changes applied once; approved object version recorded.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_owner_approval_applies_proposal_and_records_approved_version | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entity_proposals.py#L230) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3275) |

**AC assertion links:** [AC-E7-05-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-05-02-occ1)

## TC-E7-05-B

**Story:** US-E7-05 · **Category:** Boundary

**Input / actions:** Owner; reject a pending entity proposal.

**Expected:** Proposal rejected; canonical entity and history remain unchanged.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_reject_marks_proposal_without_changing_entity | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entity_proposals.py#L350) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3305) |

**AC assertion links:** [AC-E7-05-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-05-03-occ1), [AC-E7-06-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-06-04-occ1)

## TC-E7-05-A

**Story:** US-E7-05 · **Category:** Abnormal

**Input / actions:** Editor; call the review API for a proposal.

**Expected:** 403; no canonical merge.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_editor_cannot_review_entity_proposals | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entity_proposals.py#L325) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3293) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E7-06-N

**Story:** US-E7-06 · **Category:** Normal

**Input / actions:** Owner; resolve a pending proposal’s live conflict without first approving it.

**Expected:** Resolution saved separately; canonical fields are not prematurely changed.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_pending_entity_proposal_with_live_conflict_can_be_resolved_without_failed_approval | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entity_proposals.py#L427) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3323) |

**AC assertion links:** [AC-E7-06-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-06-02-occ1), [AC-E7-06-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-06-03-occ1)

## TC-E7-06-B

**Story:** US-E7-06 · **Category:** Boundary

**Input / actions:** Owner; open a pending proposal with known conflicts.

**Expected:** Resolve Conflict replaces Approve; approval available after saving resolution.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| WorldWorkspace pull requests tab offers Resolve Conflict instead of Approve when a pending proposal already conflicts | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/WorldWorkspace.test.tsx#L949) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L9127) |

**AC assertion links:** [AC-E7-06-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e7-06-02-occ1)

## TC-E7-06-A

**Story:** US-E7-06 · **Category:** Abnormal

**Input / actions:** Owner; resolve conflict, change canonical content again, then approve.

**Expected:** Approval rechecks the live base; later changes are not overwritten silently.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_approval_rechecks_for_changes_made_after_conflict_resolution | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_entity_proposals.py#L454) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3329) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E8-01-N

**Story:** US-E8-01 · **Category:** Normal

**Input / actions:** Owner; generate a synthetic summary draft, adopt and retry its adoption.

**Expected:** One canonical entity/versioned commit; retry does not duplicate it. Generation provider mocked.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_owner_create_and_retry_are_one_versioned_entity | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_assistant.py#L69) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1751) |

**AC assertion links:** [AC-E8-04-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-04-04-occ1)

## TC-E8-01-B

**Story:** US-E8-01 · **Category:** Boundary

**Input / actions:** Owner; select reference entities up to and beyond the five-selection limit.

**Expected:** Only five references selected; this is an implementation boundary, not a new AC.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| AssistantPanel task and reference selection caps reference selection at five | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/AssistantPanel.test.tsx#L150) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7237) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E8-01-A

**Story:** US-E8-01 · **Category:** Abnormal

**Input / actions:** Inject provider streaming failure after partial text.

**Expected:** No partial draft retained or canonical content saved.

**Actual (13 October 2026):** 3 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_stream_failure_never_retains_partial_draft[provider] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_assistant.py#L445) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1877) |
| test_stream_failure_never_retains_partial_draft[timeout] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_assistant.py#L445) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1883) |
| test_stream_failure_never_retains_partial_draft[revoked] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_assistant.py#L445) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1889) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E8-02-N

**Story:** US-E8-02 · **Category:** Normal

**Input / actions:** Owner; generate new/update summaries through JSON and streaming APIs with default, 1 and 50 words against a conflicting 999-word prompt.

**Expected:** Length marker, existing-summary count, defaults and system-prompt precedence correct; canonical entities unchanged. Actual provider word-count quality is not verified.

**Actual (13 October 2026):** 12 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_summary_length_reaches_model_context_and_overrides_prompt[default-new-summary-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L31) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2297) |
| test_summary_length_reaches_model_context_and_overrides_prompt[default-new-summary-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L31) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2303) |
| test_summary_length_reaches_model_context_and_overrides_prompt[default-additional-words-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L31) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2309) |
| test_summary_length_reaches_model_context_and_overrides_prompt[default-additional-words-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L31) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2315) |
| test_summary_length_reaches_model_context_and_overrides_prompt[minimum-new-summary-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L31) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2321) |
| test_summary_length_reaches_model_context_and_overrides_prompt[minimum-new-summary-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L31) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2327) |
| test_summary_length_reaches_model_context_and_overrides_prompt[minimum-additional-words-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L31) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2333) |
| test_summary_length_reaches_model_context_and_overrides_prompt[minimum-additional-words-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L31) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2339) |
| test_summary_length_reaches_model_context_and_overrides_prompt[explicit-new-summary-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L31) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2345) |
| test_summary_length_reaches_model_context_and_overrides_prompt[explicit-new-summary-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L31) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2351) |
| test_summary_length_reaches_model_context_and_overrides_prompt[explicit-additional-words-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L31) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2357) |
| test_summary_length_reaches_model_context_and_overrides_prompt[explicit-additional-words-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L31) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2363) |

**AC assertion links:** [AC-E8-01-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-01-02-occ1), [AC-E8-02-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-02-01-occ1), [AC-E8-02-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-02-02-occ1), [AC-E8-02-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-02-03-occ1), [AC-E8-02-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-02-04-occ1)

## TC-E8-02-B

**Story:** US-E8-02 · **Category:** Boundary

**Input / actions:** Fake an Ollama stream exceeding the output length cap.

**Expected:** Provider adapter rejects excessive output. This is the technical cap, not approximate semantic word count.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_stream_generate_ollama_rejects_a_draft_past_the_length_cap | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/unit/test_ai_assistant_services.py#L523) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5827) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E8-02-A

**Story:** US-E8-02 · **Category:** Abnormal

**Input / actions:** Owner; submit 0, -1, 1.5 and many through JSON and streaming generation routes.

**Expected:** 422 identifying requested_words; provider not invoked and no draft stored.

**Actual (13 October 2026):** 8 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_invalid_summary_word_count_is_rejected_before_provider[0-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L78) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2369) |
| test_invalid_summary_word_count_is_rejected_before_provider[0-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L78) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2375) |
| test_invalid_summary_word_count_is_rejected_before_provider[-1-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L78) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2381) |
| test_invalid_summary_word_count_is_rejected_before_provider[-1-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L78) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2387) |
| test_invalid_summary_word_count_is_rejected_before_provider[1.5-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L78) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2393) |
| test_invalid_summary_word_count_is_rejected_before_provider[1.5-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L78) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2399) |
| test_invalid_summary_word_count_is_rejected_before_provider[many-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L78) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2405) |
| test_invalid_summary_word_count_is_rejected_before_provider[many-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L78) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2411) |

**AC assertion links:** [AC-E8-02-05#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-02-05-occ1)

## TC-E8-03-N

**Story:** US-E8-03 · **Category:** Normal

**Input / actions:** Owner; prepare/generate a mocked cover, review and adopt it.

**Expected:** Only a completed draft is applied; cover route returns generated bytes; duplicate adoption harmless.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_cover_requires_review_then_updates_existing_cover_endpoint | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_images.py#L324) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2117) |

**AC assertion links:** [AC-E8-03-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-03-01-occ1), [AC-E8-04-05#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-04-05-occ1)

## TC-E8-03-B

**Story:** US-E8-03 · **Category:** Boundary

**Input / actions:** Mock an image stream with preview only versus preview plus complete event.

**Expected:** Only complete output becomes a stored draft; previews never become canonical images.

**Actual (13 October 2026):** 2 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_stream_only_retains_a_completed_image[True] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_images.py#L126) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2045) |
| test_stream_only_retains_a_completed_image[False] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_images.py#L126) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2051) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E8-03-A

**Story:** US-E8-03 · **Category:** Abnormal

**Input / actions:** Co-owner; generate an entity/cover draft, then Owner demotes to Editor/Viewer or removes membership; adopt using old token.

**Expected:** All six attempts return 403; draft bytes retained; entity, cover, resources and histories unchanged.

**Actual (13 October 2026):** 6 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_image_adoption_rechecks_changed_membership_without_mutation[editor-entity] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_images.py#L73) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2003) |
| test_image_adoption_rechecks_changed_membership_without_mutation[editor-world-cover] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_images.py#L73) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2009) |
| test_image_adoption_rechecks_changed_membership_without_mutation[viewer-entity] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_images.py#L73) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2015) |
| test_image_adoption_rechecks_changed_membership_without_mutation[viewer-world-cover] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_images.py#L73) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2021) |
| test_image_adoption_rechecks_changed_membership_without_mutation[removed-entity] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_images.py#L73) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2027) |
| test_image_adoption_rechecks_changed_membership_without_mutation[removed-world-cover] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_images.py#L73) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2033) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E8-04-N

**Story:** US-E8-04 · **Category:** Normal

**Input / actions:** Editor; adopt a new-entity summary with a selected relationship, then Owner approves.

**Expected:** Entity and relationship are committed through review together; neither is added before approval.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_editor_relationship_waits_for_entity_proposal_approval | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_assistant.py#L146) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1775) |

**AC assertion links:** [AC-E8-04-06#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-04-06-occ1), [AC-E8-04-08#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-04-08-occ1)

## TC-E8-04-B

**Story:** US-E8-04 · **Category:** Boundary

**Input / actions:** Owner; apply a generated gallery image twice.

**Expected:** One resource/application; existing entity summary/body preserved.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_gallery_apply_is_idempotent_and_preserves_entity_content | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_images.py#L292) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2111) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E8-04-A

**Story:** US-E8-04 · **Category:** Abnormal

**Input / actions:** Inject failure while applying a generated summary and relationship.

**Expected:** Transaction rolls back; no partially adopted canonical content.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_atomic_adoption_rolls_back_on_failure | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_assistant.py#L358) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1841) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E9-01-N

**Story:** US-E9-01 · **Category:** Normal

**Input / actions:** Create discussions with distinct title/opening/reply text; search each partition.

**Expected:** Matching discussions returned from supported searchable content.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_thread_search_matches_title_category_and_post_content | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_forums.py#L169) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3487) |

**AC assertion links:** [AC-E9-01-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e9-01-04-occ1)

## TC-E9-01-B

**Story:** US-E9-01 · **Category:** Boundary

**Input / actions:** Open a forum with no discussions.

**Expected:** Empty discussion state shown.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| ForumPanel shows an empty state when there are no threads | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/ForumPanel.test.tsx#L92) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7765) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E9-01-A

**Story:** US-E9-01 · **Category:** Abnormal

**Input / actions:** Viewer; list, open and reply to a private discussion.

**Expected:** Private discussion/content is inaccessible.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_viewer_cannot_list_open_or_reply_to_private_threads | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_forums.py#L110) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3475) |

**AC assertion links:** [AC-E9-01-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e9-01-01-occ1), [AC-E9-01-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e9-01-02-occ1)

## TC-E9-02-N

**Story:** US-E9-02 · **Category:** Normal

**Input / actions:** Editor and Viewer; create discussions with visibility choices.

**Expected:** Editor can choose allowed visibility; Viewer’s discussion is public.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_editor_and_viewer_can_create_threads_but_viewer_is_forced_public | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_forums.py#L96) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3469) |

**AC assertion links:** [AC-E9-02-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e9-02-01-occ1), [AC-E9-02-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e9-02-02-occ1)

## TC-E9-02-B

**Story:** US-E9-02 · **Category:** Boundary

**Input / actions:** Viewer; open the new-discussion composer.

**Expected:** Composer permits public discussion and omits private visibility selection.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| ForumPanel lets viewers create public discussions without a visibility selector | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/ForumPanel.test.tsx#L106) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7777) |

**AC assertion links:** [AC-E9-02-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e9-02-02-occ1)

## TC-E9-02-A

**Story:** US-E9-02 · **Category:** Abnormal

**Input / actions:** Unauthenticated caller/blank-content submissions; attempt forum writes.

**Expected:** 401 or validation error; no blank discussion created.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_forum_requires_auth_and_rejects_blank_content | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_forums.py#L231) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3517) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E9-03-N

**Story:** US-E9-03 · **Category:** Normal

**Input / actions:** Owner opens discussion; world member posts a reply.

**Expected:** Reply stored and visible with its author/content.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_owner_can_create_and_world_member_can_read_and_reply | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_forums.py#L67) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3463) |

**AC assertion links:** [AC-E9-03-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e9-03-01-occ1)

## TC-E9-03-B

**Story:** US-E9-03 · **Category:** Boundary

**Input / actions:** Member; submit whitespace-only reply text.

**Expected:** Reply rejected rather than increasing reply count.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_replying_with_whitespace_only_content_is_rejected | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_forums.py#L220) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3511) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E9-03-A

**Story:** US-E9-03 · **Category:** Abnormal

**Input / actions:** Guest; attempt a reply on a public discussion.

**Expected:** Registration/sign-in prompt; no reply request sent.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| ForumPanel prompts guests to register instead of posting a reply | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/ForumPanel.test.tsx#L171) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7801) |

**AC assertion links:** [AC-E9-03-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e9-03-02-occ1)

## TC-E10-01-N

**Story:** US-E10-01 · **Category:** Normal

**Input / actions:** Signed-in user; start Learn WorldForge, navigate Back/Next through seven steps and finish.

**Expected:** Progress and first-step boundary correct; Finish closes guide without unintended navigation.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| Dashboard onboarding walks through all seven topics and finishes without navigating | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/Dashboard.test.tsx#L89) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7513) |

**AC assertion links:** [AC-E10-01-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e10-01-04-occ1)

## TC-E10-01-B

**Story:** US-E10-01 · **Category:** Boundary

**Input / actions:** Supply three owned/co-owned worlds plus an Editor world.

**Expected:** Only two owned/co-owned cards shown.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| Dashboard worlds section lists only owned/co-owned worlds, capped at two | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/Dashboard.test.tsx#L52) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7495) |

**AC assertion links:** [AC-E10-01-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e10-01-01-occ1)

## TC-E10-01-A

**Story:** US-E10-01 · **Category:** Abnormal

**Input / actions:** Supply an owned world and discovery-only public world.

**Expected:** Public discovery does not inflate the user’s world count.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| Dashboard statistics and notifications does not count discovery-only public worlds as the user's worlds | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/Dashboard.test.tsx#L137) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7531) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E10-02-N

**Story:** US-E10-02 · **Category:** Normal

**Input / actions:** Signed-in user; open a proposal notification and mark it read.

**Expected:** Target/action metadata and navigation/read callbacks supplied correctly.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| Notifications pull requests opens the pull request detail panel and forwards open/mark-read | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/Notifications.test.tsx#L280) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L8371) |

**AC assertion links:** [AC-E10-02-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e10-02-03-occ1)

## TC-E10-02-B

**Story:** US-E10-02 · **Category:** Boundary

**Input / actions:** Open an already answered invitation notification.

**Expected:** Settled status replaces Accept/Decline actions.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| Notifications invitations shows a settled invitation's status instead of actions | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/Notifications.test.tsx#L145) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L8317) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E10-02-A

**Story:** US-E10-02 · **Category:** Abnormal

**Input / actions:** User; call mark-read on another user’s notification ID.

**Expected:** 403; other user’s read state unchanged.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_cannot_mark_someone_elses_notification_read | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_notifications.py#L143) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L3739) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E8-03-UTF8

**Story:** US-E8-03 · **Category:** Boundary

**Input / actions:** Mock image stream; split multibyte status/sources/preview/done events byte by byte.

**Expected:** One authenticated request; exact events reconstructed; reader/timers released.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| fragmented UTF-8 status, sources and previews complete one authenticated image draft | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/unit/image-stream.test.mjs#L19) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L9715) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E8-03-STOP

**Story:** US-E8-03 · **Category:** Abnormal

**Input / actions:** Stop a pending image request; vary server Stop cleanup success/failure.

**Expected:** Generation aborted without replay; server cleanup attempted; uncertainty explained if cleanup fails.

**Actual (13 October 2026):** 2 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| stopping a pending stream confirms server cleanup; cleanup failure=false | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/unit/image-stream.test.mjs#L75) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L9775) |
| stopping a pending stream confirms server cleanup; cleanup failure=true | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/unit/image-stream.test.mjs#L75) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L9781) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E8-02-FIELD

**Story:** US-E8-02 · **Category:** Normal / boundary

**Input / actions:** Create/update mode; blank, 1 or 50 words against a conflicting 999-word prompt.

**Expected:** Correct independent requested_words payload sent once; update shows current summary count.

**Actual (13 October 2026):** 6 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| AssistantPanel generation sends the create word setting  independently from prompt text | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/AssistantPanel.test.tsx#L203) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7255) |
| AssistantPanel generation sends the create word setting 1 independently from prompt text | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/AssistantPanel.test.tsx#L203) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7261) |
| AssistantPanel generation sends the create word setting 50 independently from prompt text | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/AssistantPanel.test.tsx#L203) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7267) |
| AssistantPanel generation sends the update word setting  independently from prompt text | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/AssistantPanel.test.tsx#L203) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7273) |
| AssistantPanel generation sends the update word setting 1 independently from prompt text | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/AssistantPanel.test.tsx#L203) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7279) |
| AssistantPanel generation sends the update word setting 50 independently from prompt text | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/AssistantPanel.test.tsx#L203) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7285) |

**AC assertion links:** [AC-E8-02-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-02-01-occ1), [AC-E8-02-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-02-02-occ1), [AC-E8-02-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-02-03-occ1), [AC-E8-02-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-02-04-occ1)

## TC-E8-02-INVALID-UI

**Story:** US-E8-02 · **Category:** Abnormal

**Input / actions:** Enter 0, -1 or 1.5 in a valid create form, then Generate.

**Expected:** Number control is invalid and streaming is not called. Native browser message appearance not separately asserted.

**Actual (13 October 2026):** 3 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| AssistantPanel generation rejects invalid desired word count 0 before streaming | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/AssistantPanel.test.tsx#L226) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7291) |
| AssistantPanel generation rejects invalid desired word count -1 before streaming | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/AssistantPanel.test.tsx#L226) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7297) |
| AssistantPanel generation rejects invalid desired word count 1.5 before streaming | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/AssistantPanel.test.tsx#L226) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7303) |

**AC assertion links:** [AC-E8-02-05#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-02-05-occ1)

## TC-E8-04-SAVE-API

**Story:** US-E8-04 · **Category:** Normal / security

**Input / actions:** Owner/Editor; generate, edit and save a draft, reload the list; other member attempts Save.

**Expected:** Edited draft persists privately; foreign write 404; no canonical entity, proposal or audit entry.

**Actual (13 October 2026):** 2 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_saved_summary_draft_is_reloadable_private_and_does_not_commit[owner] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L94) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2417) |
| test_saved_summary_draft_is_reloadable_private_and_does_not_commit[editor] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_summary_controls.py#L94) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L2423) |

**AC assertion links:** [AC-E8-04-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-04-03-occ1)

## TC-E8-04-SAVE-UI

**Story:** US-E8-04 · **Category:** Normal

**Input / actions:** Open an existing draft; edit summary, Save draft, open New draft, reopen saved draft.

**Expected:** Edited text reopens; no adoption call.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| AssistantPanel generation saves edited summary as a draft without adoption and reopens it | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/AssistantPanel.test.tsx#L240) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7309) |

**AC assertion links:** [AC-E8-04-03#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-04-03-occ1)

## TC-E8-02-TYPE

**Story:** US-E8-02 · **Category:** Abnormal

**Input / actions:** Submit true, false, string 1 and floating-point 1.0 as requested_words to JSON and streaming endpoints.

**Expected:** 422 identifies requested_words; provider is not called; no draft retained.

**Actual (13 October 2026):** 8 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_word_count_requires_a_json_positive_integer[true-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1589) |
| test_word_count_requires_a_json_positive_integer[true-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1595) |
| test_word_count_requires_a_json_positive_integer[false-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1601) |
| test_word_count_requires_a_json_positive_integer[false-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1607) |
| test_word_count_requires_a_json_positive_integer[string-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1613) |
| test_word_count_requires_a_json_positive_integer[string-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1619) |
| test_word_count_requires_a_json_positive_integer[float-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1625) |
| test_word_count_requires_a_json_positive_integer[float-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L46) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1631) |

**AC assertion links:** [AC-E8-02-05#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-02-05-occ1)

## TC-E8-01-PROMPT

**Story:** US-E8-01 · **Category:** Boundary

**Input / actions:** Submit prompt lengths 0, 1, 4000 and 4001 through both generation transports.

**Expected:** 1/4000 produce drafts only; 0/4001 fail validation; streaming reports status, sources, delta and done; no canonical entity created.

**Actual (13 October 2026):** 8 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_summary_prompt_limits_do_not_mutate_world[1-True-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L60) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1637) |
| test_summary_prompt_limits_do_not_mutate_world[1-True-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L60) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1643) |
| test_summary_prompt_limits_do_not_mutate_world[4000-True-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L60) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1649) |
| test_summary_prompt_limits_do_not_mutate_world[4000-True-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L60) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1655) |
| test_summary_prompt_limits_do_not_mutate_world[4001-False-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L60) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1661) |
| test_summary_prompt_limits_do_not_mutate_world[4001-False-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L60) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1667) |
| test_summary_prompt_limits_do_not_mutate_world[0-False-json] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L60) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1673) |
| test_summary_prompt_limits_do_not_mutate_world[0-False-stream] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L60) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1679) |

**AC assertion links:** [AC-E8-01-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-01-01-occ1), [AC-E8-01-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-01-04-occ1)

## TC-E8-04-REGENERATE

**Story:** US-E8-04 · **Category:** Normal

**Input / actions:** Generate twice with revised prompts; a Co-owner lists drafts; author discards only the second draft.

**Expected:** Distinct drafts initially remain available to their author; other member sees none; first draft survives discard; world stays unchanged.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_regeneration_preserves_previous_private_draft | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L76) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1685) |

**AC assertion links:** [AC-E8-04-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-04-01-occ1), [AC-E8-04-07#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-04-07-occ1)

## TC-E8-03-DEFAULT

**Story:** US-E8-03 · **Category:** Normal

**Input / actions:** Prepare cover and existing-entity image requests without style or aspect_ratio.

**Expected:** Painterly defaults; cover 16:9, entity 1:1; prepared draft has no image and has not been applied.

**Actual (13 October 2026):** 2 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_image_defaults_match_selected_target[world_cover-16:9] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L100) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1691) |
| test_image_defaults_match_selected_target[entity_image-1:1] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L100) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1697) |

**AC assertion links:** [AC-E8-03-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-03-01-occ1), [AC-E8-03-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-03-02-occ1)

## TC-E8-03-INVALID

**Story:** US-E8-03 · **Category:** Abnormal

**Input / actions:** Prepare a cover with blank prompt, unsupported style, non-16:9 ratio, or six reference IDs.

**Expected:** 422 before preparing any image draft.

**Actual (13 October 2026):** 4 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_invalid_cover_settings_create_no_draft[prompt- \n] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L118) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1703) |
| test_invalid_cover_settings_create_no_draft[style-unsupported] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L118) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1709) |
| test_invalid_cover_settings_create_no_draft[aspect_ratio-1:1] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L118) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1715) |
| test_invalid_cover_settings_create_no_draft[reference_ids-value3] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L118) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1721) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E8-01-COMPLETE

**Story:** US-E8-01 · **Category:** Abnormal

**Input / actions:** Real synchronous Gemini adapter receives mocked HTTP candidates with MAX_TOKENS, SAFETY or absent finish reason.

**Expected:** 503 explains unfinished generation; no editable draft or canonical entity is retained.

**Actual (13 October 2026):** 3 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_incomplete_cloud_response_is_not_retained[truncated] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L130) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1727) |
| test_incomplete_cloud_response_is_not_retained[blocked] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L130) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1733) |
| test_incomplete_cloud_response_is_not_retained[missing-finish] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_ai_acceptance_contracts.py#L130) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L1739) |

**AC assertion links:** Supplementary regression boundary; no direct claim of complete AC coverage.

## TC-E2-01-DESCRIPTION

**Story:** US-E2-01 · **Category:** Abnormal

**Input / actions:** Submit world creation with missing, empty or whitespace-only Description.

**Expected:** 422 identifies Description; no World or owner membership is created.

**Actual (13 October 2026):** 3 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_missing_world_description_is_rejected_without_creation[missing] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_world_creation_acceptance.py#L10) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5413) |
| test_missing_world_description_is_rejected_without_creation[empty] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_world_creation_acceptance.py#L10) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5419) |
| test_missing_world_description_is_rejected_without_creation[whitespace] | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_world_creation_acceptance.py#L10) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5425) |

**AC assertion links:** [AC-E2-01-02#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-01-02-occ1)

## TC-E2-01-MINIMUM

**Story:** US-E2-01 · **Category:** Boundary

**Input / actions:** Submit a valid Name with a one-character Description.

**Expected:** 201 preserves Description and assigns Owner role.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| test_minimum_description_creates_owned_world | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/backend/tests/integration/test_world_creation_acceptance.py#L20) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L5431) |

**AC assertion links:** [AC-E2-01-01#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e2-01-01-occ1)

## TC-E8-01-STOP-UI

**Story:** US-E8-01 · **Category:** Abnormal

**Input / actions:** Receive partial summary text, then stop the pending stream.

**Expected:** Signal aborted; preview remains incomplete; no editable summary, Save button, saved draft, save call or adoption call.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| AssistantPanel generation stops generation from the Stop button | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/AssistantPanel.test.tsx#L315) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7327) |

**AC assertion links:** [AC-E8-01-05#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-01-05-occ1)

## TC-E8-03-STOP-UI

**Story:** US-E8-03 · **Category:** Abnormal

**Input / actions:** Receive an image preview, then stop generation.

**Expected:** Preview removed, no saved draft, Save unavailable, prompt preserved for retry.

**Actual (13 October 2026):** 1 matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.

| Native test / parameter | Actual runner status | Assertion source | Recorded execution |
| --- | --- | --- | --- |
| Image illustration discards the streamed preview and keeps no draft when stopped | passed | [Executable test](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/frontend/tests/components/ImageAssistantPanel.test.tsx#L103) | [Exact result entry](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L7963) |

**AC assertion links:** [AC-E8-03-04#1](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#ac-e8-03-04-occ1)

