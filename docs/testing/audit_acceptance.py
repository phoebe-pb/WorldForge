"""Reproduce the 20 October documentation audit from preserved 13 October results.

This generates evidence links and acceptance procedures, never new test outcomes.
Curated mappings below distinguish assertion scope from full AC acceptance.
"""
import json,re,ast,hashlib,collections
from pathlib import Path
R=Path(__file__).resolve().parents[2]
D=R/'docs/testing'
import argparse
parser=argparse.ArgumentParser(description='Render the dated acceptance evidence audit without executing tests.')
parser.add_argument('--wiki-dir', type=Path, help='Optional checked-out Wiki directory for audit/evidence pages')
W=parser.parse_args().wiki_dir
G='https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27'
BR='docs/test-demonstrate-report-draft'; DOC=G+'/blob/'+BR+'/docs/testing/'
WK=G+'/wiki/'
x=json.loads((D/'evidence/traceability.json').read_text()); s=json.loads((D/'evidence/2026-10-13-ai/after/summary.json').read_text())
P={
'auth':'backend/tests/integration/test_auth.py','reset':'backend/tests/integration/test_auth_edge_cases.py','profile':'backend/tests/integration/test_user_profile.py',
'world':'backend/tests/integration/test_worlds_permissions.py','access':'backend/tests/integration/test_world_access.py','create':'backend/tests/integration/test_world_creation_acceptance.py',
'ent':'backend/tests/integration/test_entities.py','entedge':'backend/tests/integration/test_entities_edge_cases.py','type':'backend/tests/integration/test_entity_type_management.py','ep':'backend/tests/integration/test_entity_proposals.py','rp':'backend/tests/integration/test_relationship_proposals.py','pe':'backend/tests/integration/test_proposal_edge_cases.py',
'res':'backend/tests/integration/test_entity_resources.py','rel':'backend/tests/integration/test_relationships.py','graph':'backend/tests/integration/test_knowledge_graph.py','req':'backend/tests/integration/test_editor_requests.py','not':'backend/tests/integration/test_notifications.py','rollback':'backend/tests/integration/test_object_version_rollbacks.py','wv':'backend/tests/integration/test_world_versions.py','vb':'backend/tests/integration/test_version_access_boundaries.py',
'ai':'backend/tests/integration/test_ai_assistant.py','image':'backend/tests/integration/test_ai_images.py','length':'backend/tests/integration/test_ai_summary_controls.py','contract':'backend/tests/integration/test_ai_acceptance_contracts.py','context':'backend/tests/integration/test_world_context.py','forum':'backend/tests/integration/test_forums.py','guest':'backend/tests/integration/test_guest_access.py','schema':'backend/tests/unit/test_schema_validation.py','security':'backend/tests/unit/test_security.py','imgctx':'backend/tests/unit/test_image_context.py',
'App':'frontend/tests/components/App.test.tsx','Auth':'frontend/tests/components/AuthPanel.test.tsx','Profile':'frontend/tests/components/UserProfile.test.tsx','World':'frontend/tests/components/WorldManagement.test.tsx','Workspace':'frontend/tests/components/WorldWorkspace.test.tsx','Access':'frontend/tests/components/AccessModal.test.tsx','Detail':'frontend/tests/components/EntityDetailCard.test.tsx','Edit':'frontend/tests/components/EntityEditModal.test.tsx','Graph':'frontend/tests/components/KnowledgeGraphPanel.test.tsx','Thumb':'frontend/tests/components/RelationshipThumbnail.test.tsx','Dashboard':'frontend/tests/components/Dashboard.test.tsx','Not':'frontend/tests/components/Notifications.test.tsx','Assistant':'frontend/tests/components/AssistantPanel.test.tsx','Images':'frontend/tests/components/ImageAssistantPanel.test.tsx','Forum':'frontend/tests/components/ForumPanel.test.tsx','Cover':'frontend/tests/components/WorldCoverSettings.test.tsx','E2E':'frontend/tests/e2e/client-milestone.spec.ts',
}
M={}
def add(story,num,refs,scope,gap='',occ=1):
 k=f'AC-E{story}-{num:02d}#{occ}'; M[k]={'refs':refs.split(';') if refs else [],'scope':scope,'follow_up':gap,'assessment':'Partial' if gap else 'Supported assertions'}
# E1
add('1-01',1,'auth:test_register_returns_created_user;App:logs in and loads the dashboard','Registration returns 201 with account email and no password/hash; separate login opens Dashboard.','Registration-triggered automatic sign-in is not asserted; execute registration through the browser and check the new session.')
add('1-01',2,'auth:test_duplicate_email_is_rejected','Duplicate registered email returns 409.','The exact displayed “Email is already registered” message is not asserted.')
add('1-01',3,'auth:test_weak_password_is_rejected','Short, no-uppercase, no-lowercase and no-digit passwords return 422.','Registration confirm-password mismatch and its UI feedback need a browser assertion.')
add('1-01',4,'','No specific recorded registration assertion for every missing field was located.','Submit missing/blank display name, email and password separately; expect no account/session and the corresponding feedback.')
add('1-02',1,'App:logs in and loads the dashboard;auth:test_current_user_returns_authenticated_profile','Valid login loads Dashboard; authenticated me returns the signed-in account.')
add('1-02',2,'auth:test_login_with_wrong_password_is_unauthorized;auth:test_login_with_unknown_email_is_unauthorized;App:shows an error message when login fails','Wrong password/unknown email return 401; UI displays login error.')
add('1-02',3,'reset:test_reset_changes_the_password;reset:test_reset_returns_a_usable_token','Local reset changes credentials and returns a usable authenticated token.','Automatic frontend sign-in after reset is not asserted; production-disabled reset is a separate environment restriction.')
add('1-02',4,'','No dedicated successful logout assertion was located in the recorded catalogue.','Log out from an authenticated Dashboard; expect stored session removed, login page shown and protected access unavailable.')
add('1-03',1,'Profile:shows the signed-in;Profile:lists recent activity;Profile:lists up to 3 worlds','Profile shows name/email, activity and world cards.','Opening Profile by clicking the avatar is not asserted by these isolated component tests.')
add('1-03',2,'profile:test_update_display_name_and_bio;Profile:edits the display name','Changed name/bio persist across API reread; profile UI submits edited values.')
add('1-03',3,'profile:test_change_password;Profile:changes the password','Password save returns 204; old credentials fail and new credentials authenticate.')
add('1-03',4,'profile:test_change_password_rejects_wrong_current_password;profile:test_change_password_enforces_strength;Profile:rejects mismatched new passwords','Wrong current/weak new passwords are rejected; mismatch UI makes no backend call.','Wrong-password test checks error response, not a post-failure login proving the old credential is unchanged.')
add('1-03',5,'Profile:previews a chosen photo;Profile:opens the current photo;E2E:profile cropping cancels','Crop confirmation gates upload; existing photo can be recropped; real canvas output persists across reload.')
# E2
add('2-01',1,'create:test_minimum_description_creates_owned_world;E2E:login and create a world','Valid minimum Description creates a world with Owner role; real browser creates a world.','Optional cover and complete displayed metadata are not asserted together in this flow.')
add('2-01',2,'create:test_missing_world_description_is_rejected_without_creation;schema:test_world_name_rejects_blank_input','Missing/empty/whitespace Description returns 422 without World/member rows; blank Name raises validation errors.','Complete UI feedback for every missing field remains a browser check.')
add('2-01',3,'Access:combines the independent visibility and collaboration settings','Access settings component serialises independent visibility/collaboration choices.','This is the edit-access form, not the Create World form; test Public/Private selection during creation.')
add('2-01',4,'Access:combines the independent visibility and collaboration settings','Independent collaboration setting is sent by access settings.','Test Enabled/Disabled selection specifically in Create World and read back each result.')
add('2-02',1,'access:test_public_modes_are_readable_by_outsiders;access:test_put_access_changes_visibility','Public modes allow non-member reads and visibility changes persist.')
add('2-02',2,'access:test_private_world_is_invisible_to_outsiders;access:test_invited_user_cannot_see_the_world_before_accepting','Private worlds are absent from outsider discovery and direct reads fail; pending invitation alone grants no access.')
add('2-02',3,'access:test_public_collaborate_world_can_invite;req:test_a_public_viewer_can_request_editor_access','Enabled collaboration admits Co-owner/Editor invitations and Viewer access requests.')
add('2-02',4,'access:test_public_view_world_rejects_co_owner_invitations;req:test_public_view_worlds_do_not_accept_requests;Access:shows no invitation controls','Disabled collaboration rejects invitations/access requests; UI hides invitations.')
add('2-03',1,'World:filters to owned worlds only;World:includes accepted co-owner/editor access','Owned filter and Co-owner membership partitions are exercised.','Check exact Owner/Co-owner role badge text in Owned by me for both roles.')
add('2-03',2,'World:includes accepted co-owner/editor access','Collaborating includes accepted Co-owner/Editor membership and excludes discovery-only worlds.','Viewer membership grouping and exact role badges need explicit assertions.')
add('2-03',3,'World:opens the detail panel;World:opens the world, its knowledge graph','Card selection opens details; Open World forwards the selected world.','Check all required settings, role, entity/type counts and My Access fields together.')
add('2-03',4,'App:returns to the dashboard when access;access:test_private_world_is_invisible_to_outsiders','Removed access closes the current workspace; outsider private-world API reads are denied.')
add('2-04',1,'Auth:enters guest exploration;App:loads public worlds without a token;guest:test_guest_discovers_and_reads_public_world_content','Guest entry calls Explore; unauthenticated public content loads.','Assert displayed names/descriptions for each discovered card in the browser.')
add('2-04',2,'World:opens the world, its knowledge graph;E2E:guest discovery exposes','Public Guest journey and shared Open World callback are exercised.','Guest-specific detail fields/settings/role before opening World Overview need direct assertions.')
add('2-05',1,'world:test_owner_can_change_world_description;access:test_put_access_changes_visibility;Cover:uploads a chosen cover','Owner Description persists, visibility updates persist, crop confirmation gates cover upload.','A single owner edit flow covering Name, supported cover, Description and both settings is not recorded.')
add('2-05',2,'schema:test_world_name_rejects_blank_input','Blank Name schema rejection is exercised.','Execute world PATCH with blank Name; assert unchanged stored Name and visible required-name error.')
add('2-05',3,'App:cancels a world deletion;App:deletes a world after confirming;access:test_deleting_a_world_clears_every_dependent_row','Cancel sends no request; confirm deletes; backend removes dependent data.','Dashboard disappearance for all affected users is not asserted together.')
# E3
add('3-01',1,'Workspace:opens the create-entity form;Edit:hides the attribute grid;Workspace:previews an entity photo crop','Entity creation form and image crop are exercised; custom type hides predefined attributes.','Check each R1 schema and custom-type fields on the Create form specifically.')
add('3-01',2,'ent:test_co_owner_can_create_update_and_delete_entities;graph:test_nodes_carry_their_entity_type_name','Co-owner direct CRUD persists; graph includes typed nodes.','Owner and Co-owner full browser list-to-graph creation journey needs a combined assertion.')
add('3-01',3,'ep:test_editor_create_entity_proposal_stays_pending_until_approved','Editor creation remains pending with no canonical entity until approval.')
add('3-02',1,'type:test_custom_type_has_only_name_and_summary_and_creator_colour;Workspace:creates a custom entity type;App:allows a co-owner to create an entity type','Custom type persists selected colour/name-summary schema; UI creation and Co-owner permission are exercised.')
add('3-02',2,'type:test_creating_a_custom_type_with_a_duplicate_name_is_rejected','Case-insensitive duplicate type rejected by API.','Visible duplicate-name error feedback is not independently asserted.')
add('3-03',1,'Workspace:lists entities and filters them;Detail:shows the entity','Entity list and selected detail metadata render.','Assert Name, Type, Last Updated and allowed actions on each list row.')
add('3-03',2,'Workspace:combines name matching and type filtering','A query with no matching entities displays No entities found.','Repeat for a genuinely empty world and reconcile singular “No entity found” source wording with plural UI text.')
add('3-03',3,'Detail:switches tabs and marks the active one','Overview, Relationships, Version History and Resources tabs switch to corresponding details.')
add('3-03',4,'Detail:prefers the marked display image;Detail:lists resources and previews;res:test_upload_list_view_and_download_entity_image','Marked profile/gallery resource selection and authorised upload/read/download are exercised.')
add('3-04',1,'ent:test_co_owner_can_create_update_and_delete_entities;Workspace:opens the edit form','Direct Co-owner update and edit-form opening work.','Owner/Co-owner Save Changes UI-to-persistence journey is not established by these separate checks.')
add('3-04',2,'ent:test_delete_removes_entity;graph:test_a_deleted_entity_leaves_the_graph;App:keeps an entity removed while deletion','Deleted entity is absent from API/graph; confirmation completes UI deletion.')
add('3-04',3,'ep:test_editor_update_creates_pending_proposal_without_changing_entity','Pending Editor update preserves current entity attributes/version.')
add('3-04',4,'ep:test_editor_delete_entity_proposal_stays_pending_until_approved','Editor deletion is proposed and canonical content remains until approval.')
add('3-04',5,'pe:test_entity_proposal_with_no_changes_is_rejected','Unchanged proposal payload returns 400 with does-not-change-fields detail.','The recorded API case uses Owner credentials, so repeat as Editor and assert visible error, zero new proposal and unchanged content/history.')
add('3-04',6,'Edit:calls onClose from the Close button','Edit modal close callbacks are exercised.','Cancel from edit and deletion must return to details without API writes; verify both paths.')
add('3-05',1,'res:test_upload_list_view_and_download_entity_image;res:test_accepts_image_at_expanded_20_mb_limit','Owner image bytes/metadata and 20 MiB maximum accepted.','Repeat PNG/JPEG create/edit workflow as Co-owner and check profile plus Resources after save.')
add('3-05',2,'image:test_image_proposal_review_applies_once_and_respects_permissions','AI image proposal workflow is exercised.','Manual PNG/JPEG upload as Editor at and below 20 MiB is not this AI-draft test; check pending proposal with no immediate profile replacement.')
add('3-05',3,'res:test_rejects_spoofed_or_oversized_images','Spoofed and above-20-MiB images return validation errors.','Shared rejection above limit for Co-owner/Editor manual uploads and displayed feedback need explicit checks.')
# E4
add('4-01',1,'rel:test_create_returns_the_relationship;rel:test_co_owners_can_write_relationships_directly;E2E:a relationship created in the browser','Directed endpoints/label persist, Co-owner can write, browser-created relationship reaches real graph.','Predefined versus custom labels and optional Description should be asserted in both role partitions.')
add('4-01',2,'rp:test_editor_relationship_create_and_delete_are_approved_through_proposals;Workspace:an editor submits a relationship proposal','Editor create uses proposal review; UI calls proposal route.')
add('4-01',3,'rel:test_an_entity_cannot_relate_to_itself;Graph:disables an entity already chosen','Self-link API request fails; UI disables selecting the same endpoint.','Exact self-link error string and unchanged relationship count need a combined check.')
add('4-02',1,'Workspace:lists relationships resolved to entity names;rel:test_entity_view_returns_both_directions','Resolved endpoint names and both relationship directions are exercised.','Last Updated time on each list row is not directly asserted.')
add('4-02',2,'Workspace:compares and rolls back one relationship;Thumb:builds an accessible label','Relationship history/details and visual accessible endpoint label are exercised.','Explicit opening of the full Relationship Overview panel remains a UI check.')
add('4-02',3,'graph:test_graph_preserves_reciprocal_and_parallel_edges_as_distinct_relationships;Thumb:marks a reciprocal relationship','Reciprocal edges survive graph read; visual component marks Reciprocal label/badge.','Real rendered bidirectional arrow needs visual browser evidence.')
add('4-02',4,'Detail:shows an empty state with no relationships','No-relationship component state displays its empty message.')
add('4-03',1,'rel:test_co_owners_can_write_relationships_directly','Co-owner direct relationship write is permitted.','Execute changed-field Save for Owner and Co-owner; reread all changed fields and UI details.')
add('4-03',2,'Workspace:removes a relationship through the confirm dialog;graph:test_a_deleted_relationship_leaves_the_graph','Confirmed removal and graph exclusion are exercised.','AC says “Delete entity” inside a relationship workflow; verify intended button wording before sign-off.')
add('4-03',3,'rp:test_editor_relationship_update_creates_pending_proposal','Editor update creates pending proposal and preserves canonical Description.')
add('4-03',4,'rp:test_editor_relationship_create_and_delete_are_approved_through_proposals','Editor relationship deletion is reviewed before canonical removal.')
add('4-03',5,'pe:test_relationship_proposal_with_no_changes_is_rejected','Unchanged relationship proposal returns 400 with does-not-change-fields detail.','The API fixture uses Owner credentials; repeat unchanged form as Editor and assert error, zero proposal and unchanged content/history.')
add('4-03',6,'','No specific edit-and-delete relationship Cancel assertion was located.','Cancel each relationship dialog; expect original detail panel and unchanged relationship/history.')
add('4-04',1,'graph:test_graph_returns_nodes_and_edges','API returns nodes and directed labelled edges.','Degree-dependent node sizing and rendered arrows require a canvas/browser assertion; API success cannot establish visual appearance.')
add('4-04',2,'Graph:selects a node, shows its details;Detail:switches tabs','Node selection reports entity and shows details; entity detail tabs work.','Verify opening the complete detail panel from the World Overview graph in one browser flow.')
add('4-04',3,'Graph:selecting an edge clears','Edge selection switches the selected-item state.','Assert displayed source, target, label and Description for a selected arrow.')
add('4-04',4,'Graph:wires zoom, fit, and re-arrange','Toolbar forwards zoom/fit/rearrange to a mocked canvas handle.','Actual canvas pan/zoom gesture behaviour remains a browser acceptance check.')
# E5
add('5-01',1,'World:forwards typed search text','World list search forwards query and resets pagination.','Verify actual matching by both world Name and Description and exclusion of non-matching accessible worlds.')
add('5-01',2,'World:shows an empty state with no matching worlds','World list renders no-matches empty state.')
add('5-01',3,'World:sorts worlds by name','Name sort changes displayed ordering.','Recently updated and descending-name sorts need explicit expected-order checks.')
add('5-02',1,'Workspace:combines name matching and type filtering;entedge:test_search_matches_name','Entity name query and combined UI filters select expected entities.')
add('5-02',2,'Workspace:combines name matching and type filtering','Selected entity type filters entity list; query/type filters combine.')
add('5-02',3,'Workspace:combines name matching and type filtering','Entity UI order changes by update time or name as asserted in the component test.')
add('5-03',1,'Workspace:matches either endpoint name or the label','Source, target and label queries match; Description-only query does not.')
add('5-03',2,'Workspace:filters predefined and custom labels','Predefined/custom label filters combine with search.')
add('5-03',3,'Workspace:filters predefined and custom labels','Relationship label sorting is exercised.','Verify all stated sort orders; source AC says “entities” in a relationship story and should be clarified.')
# E6
add('6-01',1,'req:test_a_public_viewer_can_request_editor_access;req:test_the_request_notifies_owners','Public Viewer creates pending request; owner notification is recorded.','Assert submission time and requester/world identity together in the request list.')
add('6-01',2,'req:test_a_public_viewer_can_request_editor_access;ent:test_editor_and_viewer_can_read_but_cannot_directly_mutate_entities','Viewer access and pending status are exercised separately.','Open the world while request is pending and assert Viewer role and unavailable Editor actions in that state.')
add('6-01',3,'req:test_requesting_twice_returns_the_same_pending_request','Repeated request returns the same pending record.')
add('6-02',1,'Not:switches to Invitations and Access Requests;Not:opens the detail panel and approves','Access Requests channel and approve/decline detail controls are exercised.','Requester email/world metadata and both reviewer roles should be asserted together.')
add('6-02',2,'req:test_approval_grants_editor_membership;req:test_review_notifies_the_requester','Approval grants Editor membership; decision notifies requester.','Explicitly assert unchanged role in another world for the same account.')
add('6-02',3,'req:test_rejection_grants_nothing;req:test_rejection_notifies_the_requester','Rejection grants no membership and notifies requester.')
add('6-03',1,'access:test_editor_and_co_owner_roles_can_be_invited_at_once;Access:searches and selects a collaborator','Owner queues both roles; shared collaborator search selects a registered user.','Email-only search matching and exact Enabled workflow should be checked together.')
add('6-03',2,'access:test_co_owner_can_invite_editor_and_change_editor_viewer_roles;Access:limits co-owner management','Co-owner can invite Editors and UI limits available role actions.')
add('6-03',3,'access:test_inviting_an_unregistered_email_is_rejected;App:filters search results by normalized','Unknown invitee rejected; UI candidate search filters emails/names.','Assert no matching registered candidate also disables invitation submission.')
add('6-03',4,'access:test_invited_users_start_as_pending_not_members;access:test_invited_user_cannot_see_the_world_before_accepting;Access:shows pending and rejected','Pending invitation is not membership and does not grant private-world access; UI shows invitation status.')
add('6-04',1,'not:test_invitation_notification_carries_role_inviter_and_status;Not:accepts, declines, and marks','Invitation carries role/inviter/status; UI supports Accept/Decline/mark read.','Assert world Name and all metadata in the Invitations tab.')
add('6-04',2,'not:test_accepting_grants_membership_at_the_invited_role;not:test_invitation_status_follows_the_decision;World:includes accepted co-owner/editor access','Acceptance grants assigned membership; invitation status and collaborative list grouping are exercised.')
add('6-04',3,'not:test_declining_grants_nothing;not:test_declined_invitation_reports_rejected','Decline returns rejected state and grants no membership.','Verify no new world card is added in the same browser session.')
add('6-05',1,'access:test_access_lists_members_and_invitations_separately;Access:shows roles as status badges','Backend separates members/invitations; UI renders role badges.','Assert every displayed member name/email for both Owner/Co-owner views.')
add('6-05',2,'access:test_assigning_an_existing_member_a_lower_role_demotes_them_without_an_invitation;access:test_a_co_owner_can_be_demoted_to_viewer;access:test_accepting_a_higher_invitation_upgrades_an_existing_member;Access:offers direct upgrades','Demotion and promotion permissions are exercised; UI offers direct upgrades.','Assert every required role transition after Save in the Owner workflow.')
add('6-05',3,'access:test_co_owner_can_invite_editor_and_change_editor_viewer_roles','Co-owner can change Editor/Viewer membership within hierarchy.')
add('6-05',3,'access:test_omitting_an_email_removes_that_member_from_a_collaborative_world','Removing a member revokes collaborative membership.','Assert their existing entities/posts/proposals remain after removal; use occurrence #2 to distinguish the duplicate source ID.',occ=2)
# E7
add('7-01',1,'rel:test_create_records_a_first_version;rollback:test_deleted_entity_and_its_relationship_can_be_restored_from_history','Creation and restoration record object history.','Assert all create/update/delete/restore actions for entities and relationships with monotonic next version and unchanged earlier versions.')
add('7-01',2,'rollback:test_entity_rollback_creates_a_new_version_without_touching_other_entities;rollback:test_relationship_history_and_rollback_are_object_scoped','Rollback is object-scoped and unrelated content/version histories are unchanged.')
add('7-01',3,'rollback:test_no_op_entity_save_does_not_create_a_duplicate_version;rollback:test_no_op_relationship_save_does_not_create_a_duplicate_version','Unchanged entity/relationship direct saves add no duplicate object revision or world activity.')
add('7-02',1,'Workspace:lists versions and shows the selected version;wv:test_world_versions_start_at_initial_and_bump_by_change_level','World activity/version listing and change-level increments are exercised.','Newest-first ordering, object, user and action need an explicit combined timeline assertion.')
add('7-02',2,'wv:test_get_world_version_returns_the_requested_version;Workspace:lists versions and shows the selected version','Requested version and its selected changes can be read.','Check submitter, approver, commit time and version-rule fields individually.')
add('7-02',3,'Workspace:keeps world activity read-only;wv:test_owner_is_directed_to_object_history_instead_of_whole_world_rollback','UI omits whole-world rollback; backend directs users to object history.')
add('7-03',1,'Detail:lists version history;Detail:compares an older version and requests;rollback:test_relationship_history_and_rollback_are_object_scoped','Entity history and object-only rollback action are exercised; relationship history is scoped.','Newest-first time/author/action fields and rollback availability per role need a complete history assertion.')
add('7-03',2,'Detail:compares one saved version with another;Workspace:compares and rolls back one relationship','Entity and relationship comparison show saved-version differences.')
add('7-04',1,'rollback:test_entity_rollback_creates_a_new_version_without_touching_other_entities;rollback:test_relationship_history_and_rollback_are_object_scoped;E2E:compares object versions','Owner/Co-owner browser rollback and backend object-only restoration preserve neighbours and append versions.')
add('7-04',2,'rollback:test_editor_entity_rollback_is_reviewed_as_a_proposal;rollback:test_editor_relationship_rollback_is_reviewed_as_a_proposal;E2E:Editor rollback remains','Editor rollback of existing entity/relationship waits for approval; rejection preserves current content.')
add('7-04',3,'rollback:test_deleted_entity_and_its_relationship_can_be_restored_from_history;E2E:compares object versions','Owner/Co-owner deleted-object recovery restores canonical visibility/history.')
add('7-04',4,'vb:test_deleted_object_recovery_checks_current_world_role_without_mutating_history','Recovery permissions and no-mutation rejection are recorded.','Known workflow gap: Editor deleted-object Restore must create a reviewable proposal; permission-denial tests do not demonstrate that path.')
add('7-05',1,'Workspace:lists pull requests and shows field changes;Workspace:names the entities a relationship proposal','Proposal listing and field changes/target identities render.','Assert all pending-row author/time/base-version/action/status fields for both review roles.')
add('7-05',2,'ep:test_owner_approval_applies_proposal_and_records_approved_version;rp:test_relationship_proposal_versions_and_notifications_are_linked;Workspace:an owner approves','Approval applies canonical entity/relationship changes and records linked history; UI approves.','Explicit Pending→Merged UI label and complete Co-owner partition need confirmation.')
add('7-05',3,'ep:test_reject_marks_proposal_without_changing_entity;Workspace:an owner rejects','Rejection preserves canonical entity and history.','Verify both review roles and relationship rejection plus Pending→Declined label.')
add('7-06',1,'ep:test_stale_overlapping_proposal_becomes_conflict;rp:test_stale_relationship_same_field_proposal_becomes_conflict;Workspace:shows a database-previewed conflict','Overlapping entity/relationship proposals expose live conflict and preserve current fields.')
add('7-06',2,'Workspace:offers Resolve Conflict instead of Approve;ep:test_pending_entity_proposal_with_live_conflict_can_be_resolved_without_failed_approval','UI offers Resolve Conflict directly before approval; backend resolves pending conflicts.','Source AC says to attempt Approve first; reconcile wording with direct Resolve Conflict entry and assert three-way values.')
add('7-06',3,'ep:test_pending_entity_proposal_with_live_conflict_can_be_resolved_without_failed_approval;Workspace:an owner resolves a conflicted proposal','Resolution saves selected values separately from canonical approval.','Explicit custom value, current/proposed partitions and No conflicts label need complete assertion across both object types.')
add('7-06',4,'ep:test_reject_marks_proposal_without_changing_entity;E2E:a stale proposal conflict preserves','Browser rejects a resolved stale proposal without changing current content.','Verify rejection specifically before resolution while status is Conflict as well as after Resolved.')
# E8
add('8-01',1,'contract:test_summary_prompt_limits_do_not_mutate_world;Assistant:streams status, sources, and text','Valid prompt streams a completed synthetic new-entity draft and visible preview.','Live-provider output quality is outside recorded mock execution.')
add('8-01',2,'length:test_summary_length_reaches_model_context_and_overrides_prompt;Assistant:switches between create and update','Existing-summary generation contract and update-mode target are exercised.','Live completion for a selected existing entity remains a manual/provider check.')
add('8-01',3,'context:test_context_names_the_world_and_lists_recent_entities;context:test_context_highlights_the_selected_entity_with_its_body;ai:test_foreign_reference_viewer_and_draft_ownership','Context includes world metadata and selected entity body; foreign references/unauthorised draft access are rejected.','Inspect selected-reference prioritisation against a competing relevant automatic source and actual model output; context selection alone does not prove output use.')
add('8-01',4,'Assistant:streams status, sources, and text;contract:test_summary_prompt_limits_do_not_mutate_world','Stream status/source events and displayed draft preview are exercised.','The complete “Settings used for this draft” source labels are checked separately under AC-E8-04-02.')
add('8-01',5,'Assistant:stops generation from the Stop button','Stop aborts generation and leaves no editable summary, Save button, save/adopt call or retained draft.')
for n,scope in [(1,'Requested total words reach new-entity model instructions.'),(2,'Existing summary length and additional words reach update instructions.'),(3,'Blank field selects default length instructions.'),(4,'Field value overrides conflicting prompt length in instructions.')]:
 add('8-02',n,'length:test_summary_length_reaches_model_context_and_overrides_prompt;Assistant:word setting',scope,'Actual provider output word count/obedience is not measured; generate live output and compare with the applicable target/default using an agreed tolerance.')
add('8-02',5,'length:test_invalid_summary_word_count_is_rejected_before_provider;contract:test_word_count_requires_a_json_positive_integer;Assistant:rejects invalid desired word count','0/negative/fraction/string/boolean invalid lengths rejected before provider, no draft; invalid UI field blocks stream.','Native validation-message appearance is not independently asserted.')
add('8-03',1,'contract:test_image_defaults_match_selected_target;image:test_cover_requires_review_then_updates_existing_cover_endpoint;Images:keeps a wide ratio','Cover defaults 16:9/painterly; synthetic finished image requires review before apply.','Real provider completion and all selected style/reference controls need provider/browser acceptance evidence.')
add('8-03',2,'contract:test_image_defaults_match_selected_target;Images:requires an existing entity and generates','Entity target required; default 1:1/painterly applied.','Live generated image dimensions/quality and all explicit aspect/style selections remain unverified.')
add('8-03',3,'imgctx:test_selected_character_keeps_visual_description_without_biography_or_relationships;image:test_missing_foreign_deleted_targets_and_references_are_rejected','Selected image context is constructed; invalid/cross-world references rejected.','Selected-reference prioritisation among accessible records and actual generated-image use remain partial.')
add('8-03',4,'Images:discards the streamed preview and keeps no draft when stopped','Stopping removes preview/draft and Save availability; no adoption occurs.')
add('8-04',1,'contract:test_regeneration_preserves_previous_private_draft','Two generations yield separate author-private drafts; previous draft survives later discard.','UI regeneration after optional reference/word-setting changes needs direct interaction evidence.')
add('8-04',2,'Images:shows saved sources, the request, art style and aspect ratio;Assistant:streams status, sources, and text','Image saved source/settings display and summary streaming sources are exercised.','Assert all summary source categories: World settings, Selected, Selected relationship, Automatically retrieved.')
add('8-04',3,'length:test_saved_summary_draft_is_reloadable_private_and_does_not_commit;Assistant:saves edited summary as a draft','Edited summary saves privately, reloads unchanged, and creates no canonical entity/proposal/audit entry.')
add('8-04',4,'ai:test_owner_create_and_retry_are_one_versioned_entity;ai:test_owner_summary_updates_directly_after_canonical_changes','Owner summary create/update adoption persists reviewed content and avoids duplicate commits.','Repeat direct adoption as Co-owner for both new and existing entities.')
add('8-04',5,'image:test_cover_requires_review_then_updates_existing_cover_endpoint;image:test_co_owner_can_set_profile_without_touching_summary;Images:applies a cover','Cover/entity profile adoption and Co-owner permission are exercised.','Source button wording “Create entity / Update entity” for a world cover should be confirmed against actual Apply/Create image controls.')
add('8-04',6,'ai:test_editor_relationship_waits_for_entity_proposal_approval;image:test_image_proposal_review_applies_once_and_respects_permissions','Editor summary/image adoption creates proposals and canonical fields wait for authorised review.')
add('8-04',7,'contract:test_regeneration_preserves_previous_private_draft;ai:test_discard_and_provider_error_do_not_save;Assistant:discards a draft','Unsubmitted discard deletes author draft and preserves canonical content.')
add('8-04',8,'ai:test_owner_adds_only_the_selected_relationship;ai:test_editor_relationship_waits_for_entity_proposal_approval','Owner selected relationship applies directly; Editor entity+relationship wait for joint approval.','Assert UI related entity/label/direction controls and graph appearance in the same adopted flow.')
# E9
add('9-01',1,'Forum:shows a loading state and then the thread list;forum:test_viewer_cannot_list_open_or_reply_to_private_threads','Thread list loads with permission-aware privacy.','Assert each required row field, reply count and latest activity timestamp.')
add('9-01',2,'forum:test_viewer_cannot_list_open_or_reply_to_private_threads;guest:test_guest_discovers_and_reads_public_world_content','Viewer/Guest can access public discussions; private discussion reads/writes are blocked.')
add('9-01',3,'Forum:offers all visibility filters to editors','Editor UI offers All/Public/Private filters.','Repeat Owner and Co-owner filter partitions.')
add('9-01',4,'forum:test_thread_search_matches_title_category_and_post_content;Forum:combines the visibility filter with search','Search matches title/opening/reply content; visibility filter combines with query.')
add('9-01',5,'Forum:opens a thread and shows its posts','Opening a thread shows post content.','Assert strict newest-to-oldest order for multiple distinct reply timestamps.')
add('9-02',1,'forum:test_editor_and_viewer_can_create_threads_but_viewer_is_forced_public;Forum:creates a new thread','Editor visibility choice and UI discussion creation are exercised.','Repeat Owner/Co-owner and verify every title/content/visibility field after save.')
add('9-02',2,'forum:test_editor_and_viewer_can_create_threads_but_viewer_is_forced_public;Forum:lets viewers create public discussions','Viewer discussion is forced Public and UI omits private selector.')
add('9-02',3,'guest:test_guest_actions_require_an_account;Auth:enters guest exploration','Guest protected writes require an account.','Click Add Discussion as Guest; assert sign-in prompt and zero creation calls specifically.')
add('9-03',1,'forum:test_owner_can_create_and_world_member_can_read_and_reply;Forum:posts a reply to the open thread','Reply persists with author and UI submits to open discussion.','Timestamp/reply-count increment and all writer role partitions need direct assertions.')
add('9-03',2,'Forum:prompts guests to register instead of posting a reply','Guest reply prompts registration and sends no write.')
# E10
add('10-01',1,'Dashboard:lists only owned/co-owned worlds, capped at two;Dashboard:opens a world card','At most two Owner/Co-owner cards and click forwarding are asserted.','Check cover/Description/visibility fields and actual World Overview destination together.')
add('10-01',2,'Dashboard:shows world, collaborator, and owned counts','Dashboard statistics display correct fixture totals.')
add('10-01',3,'Dashboard:shows the three newest notifications;Dashboard:opens a preview notification;Dashboard:navigates to Notifications','Three newest previews, preview navigation and View all are exercised.','Assert all preview metadata and unread/read appearance.')
add('10-01',4,'Dashboard:walks through all seven topics;Dashboard:opens the relevant topic','Guide Back/Next/Finish/progress and feature navigation callbacks are exercised.','Direct skip/close behaviour should also be asserted.')
add('10-02',1,'Not:accepts, declines, and marks;Not:lists replies to invitations;not:test_notifications_are_newest_first','Invitation decisions/read actions, sent replies and backend newest-first order are exercised.','Explicit Invitations-tab time sort control and all required activity metadata need assertions.')
add('10-02',2,'Not:switches to Invitations and Access Requests;Not:filters by tab;Not:sorts requests by date','Channel switch, status partitions and date sorting work in Notifications tests.','Repeat status/date cases specifically within Access Requests rather than relying on the shared default channel.')
add('10-02',3,'Not:filters by tab;Not:sorts requests by date;Not:opens the pull request detail panel;Not:groups conflict/resolved proposals','Pull Request status/date/read and target/action/detail routing are exercised.','Assert full world/author/time/status metadata for every listed proposal.')

# Resolve exact recorded native results and current source anchors. This script never executes tests.
summary_text=(D/'evidence/2026-10-13-ai/after/summary.json').read_text()
lines=summary_text.splitlines(); result_lines={}
for i,l in enumerate(lines):
 if '"name":' in l:
  try:
   name=json.loads(l.strip().split(': ',1)[1].rstrip(',')); path=json.loads(lines[i-1].strip().split(': ',1)[1].rstrip(',')); result_lines[(path,name)]=i+1
  except (ValueError,IndexError):pass

def source_line(path,name,needle):
 text=(R/path).read_text()
 if path.endswith('.py'):
  n=name.split('[')[0]; funcs=[n1 for n1 in ast.walk(ast.parse(text)) if isinstance(n1,(ast.FunctionDef,ast.AsyncFunctionDef)) and n1.name==n]
  return funcs[0].lineno if funcs else 1
 raw=name.split(' ',1)[-1]
 candidates=[(i,l) for i,l in enumerate(text.splitlines(),1) if needle in l or raw in l]
 return candidates[0][0] if candidates else 1

def resolve(spec):
 alias,needle=spec.split(':',1);path=P[alias]; matches=[r.copy() for r in s['results'] if r['path']==path and needle in r['name']]
 if path.endswith('.py'):
  exact=[r for r in matches if r['name'].split('[')[0]==needle]
  if exact: matches=exact
 if not matches: raise ValueError('No recorded result: '+spec)
 for r in matches:
  r['line']=source_line(path,r['name'],needle)
  r['source_url']=G+'/blob/main/'+path+'#L'+str(r['line'])
  r['result_url']=G+'/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L'+str(result_lines.get((path,r['name']),1))
 return matches

errors=[]
for k,v in M.items():
 v['evidence']=[]
 for sp in v['refs']:
  try:v['evidence']+=resolve(sp)
  except ValueError as e:errors.append(str(e))
if errors:print('\n'.join(errors));raise SystemExit(1)
assert set(M)=={a['key'] for a in x['acceptance_criteria']}, (set(M)^ {a['key'] for a in x['acceptance_criteria']})
print('AC mappings:',len(M),'evidence links:',sum(len(v['evidence']) for v in M.values()))
(D/'evidence/ac-evidence-map.json').write_text(json.dumps(M,indent=2,ensure_ascii=False)+'\n')

# Broader requirements use the report's existing IDs; no requirement is redefined.
FR={
'01':['1-01','1-02'],'02':['1-03'],'03':['2-01','2-05'],'04':['2-01','2-02'],'05':['2-03','2-04'],'06':['2-02','3-01','4-01','6-05','9-02'],
'07':['3-02'],'08':['3-01','3-03','3-04'],'09':['3-05'],'10':['4-01','4-02','4-03'],'11':['4-04'],'12':['5-01'],'13':['5-02','5-03'],
'14':['6-01','6-02'],'15':['6-03','6-04','6-05'],'16':['7-01','7-02'],'17':['7-03','7-04'],'18':['7-05'],'19':['7-06'],'20':['8-01','8-02'],'21':['8-03'],'22':['8-04'],'23':['9-01','9-02','9-03'],'24':['10-01'],'25':['10-02']}
N={}
def nfr(num,acs,refs,proof,limit=''):
 N[f'NFR{num:02d}']={'acs':acs.split(';') if acs else [],'refs':refs.split(';') if refs else [],'proof':proof,'limit':limit}
nfr(1,'1-01-01;1-03-03','auth:test_password_is_hashed_not_stored_plaintext;security:test_hashing_a_password_lets_the_same_password_verify_and_others_fail;security:test_hashing_the_same_password_twice_produces_different_hashes','Stored password differs from input and has bcrypt prefix; correct password verifies, wrong password fails, repeated hashes differ.')
nfr(2,'1-02-01;9-02-03','auth:test_guest_world_discovery_is_public_but_account_routes_require_token;auth:test_expired_token_is_rejected;guest:test_guest_actions_require_an_account','Protected account/content mutations reject unauthenticated/invalid sessions; public Guest discovery remains accessible.','Local password reset is intentionally unauthenticated in development and disabled in production; authenticate-protected functionality has documented exceptions.')
nfr(3,'3-01-03;4-01-02;7-05-02','ent:test_editor_and_viewer_can_read_but_cannot_directly_mutate_entities;ep:test_editor_cannot_review_entity_proposals;E2E:cannot approve from a page opened before access changed','Backend enforces current role, prevents Editor direct mutation/review and rejects stale-role review after demotion/removal.')
nfr(4,'2-02-02;9-01-02','access:test_private_world_is_invisible_to_outsiders;forum:test_viewer_cannot_list_open_or_reply_to_private_threads','Outsider discovery/direct reads hide private worlds; restricted forum reads/writes fail.')
nfr(5,'3-04-03;6-04-02;7-01-01;9-03-01','ent:test_create_and_read_entity;req:test_approval_grants_editor_membership;not:test_accepting_grants_membership_at_the_invited_role;forum:test_owner_can_create_and_world_member_can_read_and_reply;ai:test_atomic_adoption_rolls_back_on_failure','Integration tests persist and reread accounts/world content, membership, proposals/versions and forum data; injected multi-object adoption failure rolls back writes.','SQLite test database only; not evidence of PostgreSQL compatibility or long-duration durability.')
nfr(6,'3-01-03;4-01-01;9-01-04','entedge:test_search_does_not_cross_world_boundaries;graph:test_the_graph_never_reaches_into_another_world;forum:test_forum_content_is_isolated_by_world;ai:test_foreign_reference_viewer_and_draft_ownership;wv:test_get_world_version_404s_for_a_version_from_another_world','Entity, graph, forum, history and AI/draft reference partitions reject foreign-world access.','Representative scope assertions do not prove every API endpoint and data category is isolated.')
nfr(7,'7-06-01;7-06-03','ep:test_stale_overlapping_proposal_becomes_conflict;rp:test_stale_relationship_same_field_proposal_becomes_conflict;ep:test_approval_rechecks_for_changes_made_after_conflict_resolution;E2E:a stale proposal conflict preserves','Controlled interleavings detect stale field overlap, preserve current data, save resolution separately and recheck later edits before approval.','Controlled version interleavings; no simultaneous-client load/capacity claim.')
nfr(8,'7-04-01;7-04-02;7-04-03;7-04-04','rollback:test_entity_rollback_creates_a_new_version_without_touching_other_entities;rollback:test_editor_entity_rollback_is_reviewed_as_a_proposal;E2E:compares object versions','Object-only rollback/recovery appends history, preserves neighbours, and existing-object Editor rollback waits for review.','Editor deleted-object Restore proposal path is not demonstrated and remains an explicit acceptance gap.')
nfr(9,'2-01-01;4-01-01;9-03-01','E2E:login and create a world;E2E:a relationship created in the browser;E2E:an owner creates a discussion','Real Chromium journeys perform core workflows through UI and verify persisted results.','Workflow operability evidence; no formal usability study, accessibility audit or additional-browser acceptance.')
nfr(10,'','','Static inspection: React frontend components/API client, FastAPI routes/services and SQLAlchemy persistence reside in separate modules.','Architectural separation is supported by source inspection, not a passing acceptance test; architectural maintainability is not fully verified.')
nfr(11,'','','Recorded unit, integration/component and Chromium suites contain 1,417 distinct native outcomes (187 + 689 + 101 + 422 + 18), using final rerun status.','This verifies layered testability for recorded scope; number of tests does not imply all requirements are accepted.')
nfr(12,'8-04-04;8-04-06;8-04-08','ai:test_editor_relationship_waits_for_entity_proposal_approval;image:test_cover_requires_review_then_updates_existing_cover_endpoint;image:test_image_proposal_review_applies_once_and_respects_permissions','Review/adoption and backend permission checks gate canonical summary/image/entity/relationship changes.')
nfr(13,'8-01-05;8-03-04;8-04-07','ai:test_atomic_adoption_rolls_back_on_failure;ai:test_stream_failure_never_retains_partial_draft;contract:test_regeneration_preserves_previous_private_draft;Assistant:stops generation from the Stop button;Images:discards the streamed preview and keeps no draft when stopped','Failure/Stop/discard paths retain no unintended canonical mutation; atomic failure restores pre-write state.','AI provider responses are mocked; no real provider-availability claim.')
nfr(14,'','','Static inspection: Settings reads environment/.env configuration for database URL, secret key, origin and model settings.','No recorded deployment-configuration acceptance assertion; development defaults exist. Validate environment overrides and production-secret provisioning without recording real secrets.')
nfr(15,'2-01-02;3-04-05;8-02-05','create:test_missing_world_description_is_rejected_without_creation;contract:test_word_count_requires_a_json_positive_integer;res:test_rejects_spoofed_or_oversized_images;pe:test_entity_proposal_with_no_changes_is_rejected','Invalid Description, integer types, image bytes/size and no-change proposals are rejected; covered failure cases preserve valid existing data.','Field-specific UI feedback and every input partition are not established by these representative checks.')
nfr(16,'7-01-01;7-02-01;7-05-02','rel:test_create_records_a_first_version;ep:test_owner_approval_applies_proposal_and_records_approved_version;rp:test_relationship_proposal_versions_and_notifications_are_linked;not:test_invitation_notification_carries_role_inviter_and_status','Object versions, approvals, world references and invitation actor/status metadata are asserted.','Complete user/time/status fields on every canonical-change route still require per-route review.')
nfr(17,'8-01-04;8-04-02;8-04-03','Assistant:streams status, sources, and text;Images:shows saved sources, the request, art style and aspect ratio;length:test_saved_summary_draft_is_reloadable_private_and_does_not_commit','Generation displays status/source/settings and edited drafts persist privately without adoption.','All four summary source-category labels are not individually asserted.')

# Improve mappings found by inspecting assertions rather than test titles.
M['AC-E1-02-04#1'].update(refs=['E2E:login and create a world'],scope='Browser Logout returns to Welcome back; after reload the login screen remains visible.',follow_up='',assessment='Supported assertions')
M['AC-E7-06-03#1']['refs'].append('pe:test_resolving_an_entity_proposal_accepts_an_explicit_custom_value')
M['AC-E7-06-03#1']['scope']+=' An explicit custom entity value is also exercised by the API.'
M['AC-E7-06-03#1']['follow_up']='Verify every current/proposed/custom partition for both object types and the resulting No conflicts UI label.'
M['AC-E9-03-01#1']['scope']='Reply persists with author, detail reply count increments to 1 and UI submits to the open discussion.'
for k,v in M.items():
 v['evidence']=[r for spec in v['refs'] for r in resolve(spec)]
 # Deduplicate the same parameterised outcome within one requirement.
 v['evidence']=list({(r['path'],r['name']):r for r in v['evidence']}.values())
for v in N.values():v['evidence']=[r for spec in v['refs'] for r in resolve(spec)]
(D/'evidence/ac-evidence-map.json').write_text(json.dumps(M,indent=2,ensure_ascii=False)+'\n')

# Validate the story directory independently of the old mapping.
source_acs=[]; source_stories=[]; occurrence=collections.Counter()
for p in sorted((R/'docs/user_story').glob('E*.md')):
 story=None
 for no,l in enumerate(p.read_text().splitlines(),1):
  m=re.match(r'^## (US-E\d+-\d+)',l)
  if m:story=m[1];source_stories.append(story)
  m=re.search(r'\*\*(AC-E\d+-\d+-\d+)\b',l)
  if m:
   occurrence[m[1]]+=1; source_acs.append({'id':m[1],'key':m[1]+'#'+str(occurrence[m[1]]),'story':story,'path':p.relative_to(R).as_posix(),'line':no,'text':l})
assert set(source_stories)=={a['id'] for a in x['stories']}
assert [a['key'] for a in source_acs] or False
assert set(a['key'] for a in source_acs)==set(M)
assert len(source_acs)==149
assert len(x['cases'])==len({c['id'] for c in x['cases']})==136
story_counts={st:collections.Counter(c['kind'] for c in x['cases'] if c['story']==st) for st in source_stories}
assert all(set(z)>={'Normal','Boundary','Abnormal'} for z in story_counts.values())

# Give every displayed catalogue group direct recorded execution links.
case_matches={}
for c in x['cases']:
 matches=[r.copy() for r in s['results'] if r['path']==c['path'] and (r['name'].split('[')[0]==c['selector'] if c['path'].endswith('.py') else c['selector'] in r['name'])]
 assert matches and all(r['status']=='passed' for r in matches),c['id']
 for r in matches:
  r['line']=c['line'];r['source_url']=G+'/blob/main/'+c['path']+'#L'+str(c['line']);r['result_url']=G+'/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L'+str(result_lines[(r['path'],r['name'])])
 case_matches[c['id']]=matches
# Correct old blanket story-level mappings, keeping exact occurrence keys.
for a in x['acceptance_criteria']:
 v=M[a['key']]; ev={(r['path'],r['name']) for r in v['evidence']}
 a['cases']=[cid for cid,rs in case_matches.items() if any((r['path'],r['name']) in ev for r in rs)]
 a['evidence']=v['evidence'];a['coverage_assessment']=v['assessment'];a['status']=v['scope']+(' Remaining check: '+v['follow_up'] if v['follow_up'] else '')
 if v['follow_up']: a['unexecuted_acceptance_check']='AT-'+a['key'].replace('AC-','').replace('#','-occ')
 else:a.pop('unexecuted_acceptance_check',None)
for c in x['cases']:
 acs=[a for a in x['acceptance_criteria'] if c['id'] in a['cases']]
 c['acceptance_criteria']=list(dict.fromkeys(a['id'] for a in acs));c['acceptance_criteria_keys']=[a['key'] for a in acs]
 c['mapping']='Only the listed AC assertions; see occurrence-specific coverage assessment.'
 c['execution_evidence']=case_matches[c['id']]
 c['actual']=f"Recorded 2026-10-13: {len(case_matches[c['id']])} passing native result(s); exact names and outcomes in Test-Evidence. No new execution on audit date."
 c['result_record']=WK+'Test-Evidence#'+c['id'].lower()
# The former gap has already been fixed in the code and preserved focused execution.
next(c for c in x['cases'] if c['id']=='TC-E2-01-B')['expected']='Name is trimmed to Middle Earth. Description rejection is demonstrated separately by TC-E2-01-DESCRIPTION.'
x['coverage_audit']='docs/testing/acceptance-coverage-audit.md';x['audit_date']='2026-10-20'
(D/'evidence/traceability.json').write_text(json.dumps(x,indent=2,ensure_ascii=False)+'\n')

# The audit's statuses assess evidence, not customer sign-off.
def esc(t):return t.replace('|','&#124;').replace('\n',' ')
def ac_anchor(key):return 'ac-'+key.removeprefix('AC-').lower().replace('#','-occ')
def ac_link(key,label=None):return f"[{label or key}]({WK}Acceptance-Coverage-Audit#{ac_anchor(key)})"
def native_link(e,label='source'):
 return f"[{label}]({e['source_url']}) / [recorded {e['status']}]({e['result_url']})"
def evidence_cell(evs):
 groups={}
 for e in evs:groups.setdefault((e['path'],e['line']),[]).append(e)
 return '<br>'.join(native_link(es[0],es[0]['name'].split('[')[0][:85])+ (f' ({len(es)} parameter results)' if len(es)>1 else '') for es in groups.values()) or 'No matching recorded assertion identified.'

fingerprints={}
for folder,old in s['source_sha256'].items():
 h=hashlib.sha256()
 for p in sorted((R/folder).rglob('*')):
  if p.is_file() and p.suffix in {'.py','.ts','.tsx','.mjs','.css'}:h.update(p.relative_to(R).as_posix().encode());h.update(p.read_bytes())
 fingerprints[folder]={'recorded':old,'current':h.hexdigest(),'equal':old==h.hexdigest()}
stat=collections.Counter(v['assessment'] for v in M.values());empty=[k for k,v in M.items() if not v['evidence']]
text=f'''# Acceptance Coverage Audit

Audit date: **20 October 2026**. Execution records cited below are from **13 October 2026**; this documentation audit does not rerun the suite or create new passing results. FR01–FR25 and NFR01–NFR17 retain the definitions from Section 2.1 of the [final report]({json.loads((D/'evidence/report-requirements.json').read_text())['source']}); a [dated requirement snapshot]({DOC}evidence/report-requirements.json) preserves the reviewed wording.

## Counts and evidence scope

| Item | Reconciled count / finding |
| --- | --- |
| User stories | **40**, all E1–E10 stories present in source and catalogue |
| AC entries | **149**, rather than the report's 150; **148 distinct IDs** |
| Duplicate ID | `AC-E6-05-03` occurs twice with different requirements; occurrence 1 is Co-owner downgrade, occurrence 2 is removal with contribution preservation |
| Catalogue | **136 scenario groups**; each story has Normal, Boundary and Abnormal groups |
| Recorded native suite | **1,417 distinct outcomes** using the final isolated backend rerun; catalogue groups overlap these tests |
| AC evidence review | **{stat['Supported assertions']} supported by the identified assertions**, **{stat['Partial']} partial / requiring the specified acceptance check**; these are evidence assessments, not customer acceptance |
| No direct recorded assertion identified | **{len(empty)} AC entries**: {', '.join('`'+k+'`' for k in empty)}; acceptance procedures are specified below |

The original mapping attached the same three story-level scenarios to every AC in a story. That association has been replaced with specific assertion references. One test may support multiple criteria; an AC does not need all three test categories. Partial evidence is retained with the exact unverified behaviour rather than called a pass.

[All 136 scenario results]({WK}Test-Evidence) list inputs/actions, expectations, exact native test names, dated outcomes, executable sources and recorded result locations. A source link identifies the current test; the native result link identifies the historical execution. Current source-tree fingerprints differ from the recorded fingerprints, so this audit makes no assertion of byte-identical replay of the current checkout. [Fingerprint comparison]({DOC}evidence/requirements-audit.json) records that limitation; native artifacts remain unchanged.

## Story inventory

| Story | AC entries | Normal groups | Boundary groups | Abnormal groups |
| --- | ---: | ---: | ---: | ---: |
'''
for st in x['stories']:
 z=story_counts[st['id']];text+=f"| [{st['id']}]({G}/blob/main/{st['path'].replace(' ','%20').replace('&','%26')}#L{st['line']}) | {sum(a['story']==st['id'] for a in source_acs)} | {z['Normal']} | {z['Boundary']} | {z['Abnormal']} |\n"
text+='''
## AC evidence and remaining acceptance checks

“Supported assertions” means the identified tests exercise the stated behaviour at their specified layer. “Partial” means an AC clause, UI detail, role partition, live-provider behaviour or exact wording still needs the listed check. Every partial row specifies a separate acceptance procedure below with **Actual: Not run**. Existing historical test outcomes are not copied to that unexecuted procedure.

'''
for st in x['stories']:
 text+='### '+st['id']+'\n\n| AC | Specific verification / execution evidence | Assessment and remaining check |\n| --- | --- | --- |\n'
 for a in [a for a in x['acceptance_criteria'] if a['story']==st['id']]:
  v=M[a['key']];key=a['key'];text+=f"| <a id=\"{ac_anchor(key)}\"></a>[{key}]({G}/blob/main/{a['source'].replace(' ','%20').replace('&','%26')}#L{a['line']}) | {esc(v['scope'])}<br>{evidence_cell(v['evidence'])} | **{v['assessment']}**"+ ('<br>'+esc(v['follow_up'])+f'<br>[Unexecuted acceptance check](#{a["unexecuted_acceptance_check"].lower()})' if v['follow_up'] else '')+' |\n'
 text+='\n'
text+='''## FR traceability

The following rows map existing report FR IDs to their story-level acceptance criteria. A linked story includes both passing assertions and its stated gaps; the presence of a link does not mean the whole FR is accepted.

| Existing FR | Stories / corresponding AC review | Scope of recorded verification |
| --- | --- | --- |
'''
for num,sts in FR.items():
 ids=['US-E'+z for z in sts];acs=[a for a in x['acceptance_criteria'] if a['story'] in ids];remaining=sum(bool(M[a['key']]['follow_up']) for a in acs)
 text+=f"| FR{num} | "+'<br>'.join(f'[{st}]({WK}Acceptance-Coverage-Audit#{st.lower()})' for st in ids)+f' | {len(acs)} AC entries reviewed; {remaining} have an explicit remaining check. |\n'
text+='''
## NFR traceability

Story ACs already exercise many NFR behaviours. These rows connect that evidence to the existing NFR IDs and add shared security, persistence, concurrency and deployment checks where a single story is insufficient. No additional requirement definitions are introduced.

| Existing NFR | Related ACs | Assertion / evidence | Remaining scope |
| --- | --- | --- | --- |
'''
for id,v in N.items():
 als='<br>'.join(ac_link('AC-E'+a+'#1','AC-E'+a) for a in v['acs']) or 'Cross-cutting system check'
 extra=''
 if id=='NFR10':extra=f'<br>[Frontend]({G}/tree/main/frontend/src) / [API/service]({G}/tree/main/backend/app/api) / [persistence]({G}/tree/main/backend/app/db)'
 if id=='NFR11':extra=f'<br>[Native suite and layers]({G}/blob/main/docs/testing/evidence/2026-10-13-ai/after/summary.json#L12)'
 if id=='NFR14':extra=f'<br>[Configuration source]({G}/blob/main/backend/app/core/config.py#L5)'
 text+=f'| {id} | {als} | {esc(v["proof"])}<br>{evidence_cell(v["evidence"]) if v["evidence"] else "Inspection / recorded suite structure; no dedicated executed acceptance case."}{extra} | {esc(v["limit"]) or "Supported by the listed recorded assertions for their stated scope."} |\n'
text+='''
## Unexecuted acceptance procedures

These checks complete the acceptance **design** for clauses not established by the existing execution evidence. They are not additional native-test passes and are not part of the original 136 automated scenario groups. Execute with synthetic worlds/accounts; retain screenshots or new native results and replace “Not run” only after observing the expected result.

'''
for a in x['acceptance_criteria']:
 v=M[a['key']]
 if not v['follow_up']:continue
 ident=a['unexecuted_acceptance_check']; req=a['requirement'].split('—',1)[-1].strip();text+=f'''### {ident}

- **AC:** {ac_link(a['key'])}.
- **Precondition and action:** {req}
- **Additional partitions / checks:** {v['follow_up']}
- **Expected:** The complete linked AC holds in the specified role/state, with the required visible feedback and canonical data/history effects. Where this is rejection, cancellation or an unadopted draft, compare before/after snapshots and require no unintended write.
- **Actual:** **Not run**. Existing evidence only establishes the scope stated in the AC table.
- **Execution record to retain:** Date, tester, application commit, browser/provider (if applicable), exact inputs and before/after observations; link a screenshot/native report and defect ID if the expectation fails.

'''
text=text.replace(G+'/blob/main/docs/user_story/', G+'/blob/'+BR+'/docs/user_story/')
(D/'acceptance-coverage-audit.md').write_text(text)
if W: (W/'Acceptance-Coverage-Audit.md').write_text(text)
# Per-group details are both a local review file and a linked Wiki page.
t='''# Test Evidence

The **136 scenario groups** below reference the recorded **13 October 2026** native execution. Audit date: 20 October 2026. No tests were rerun for this documentation update. Parameterised native results are listed individually; groups can reuse the same native assertion and must not be summed into the 1,417-test suite count.

Actual results report what the native runner recorded. The test source contains the executable assertions; a passing status supports only those assertions. The [AC coverage audit]('''+WK+'''Acceptance-Coverage-Audit) explains additional acceptance checks and provenance limits.

'''
for c in x['cases']:
 ev=case_matches[c['id']];t+='## '+c['id']+'\n\n'
 t+=f"**Story:** {c['story']} · **Category:** {c['kind']}\n\n**Input / actions:** {c['steps']}\n\n**Expected:** {c['expected']}\n\n**Actual (13 October 2026):** {len(ev)} matching native result(s), all recorded as passed. Each linked assertion completed without a recorded failure in the final ledger. This result does not establish the unasserted parts of its story.\n\n"
 t+='| Native test / parameter | Actual runner status | Assertion source | Recorded execution |\n| --- | --- | --- | --- |\n'
 for e in ev:t+=f"| {esc(e['name'])} | {e['status']} | [Executable test]({e['source_url']}) | [Exact result entry]({e['result_url']}) |\n"
 t+='\n**AC assertion links:** '+(', '.join(ac_link(a) for a in c['acceptance_criteria_keys']) or 'Supplementary regression boundary; no direct claim of complete AC coverage.')+'\n\n'
(D/'evidence/case-results.md').write_text(t)
if W: (W/'Test-Evidence.md').write_text(t)
requirements={'audit_date':'2026-10-20','execution_date':'2026-10-13','source_tree_fingerprints':fingerprints,'counts':{'stories':40,'ac_entries':149,'unique_ac_ids':148,'scenario_groups':136,'native_outcomes':len(s['results']),'assessment':dict(stat),'no_recorded_assertion':empty},'functional_requirements':FR,'non_functional_requirements':N,'notes':['AC mappings inspect assertion scope; no acceptance sign-off inferred.','No test execution was performed by this audit.','Current source-tree fingerprints differ from the historical execution fingerprint.']}
(D/'evidence/requirements-audit.json').write_text(json.dumps(requirements,indent=2,ensure_ascii=False)+'\n')
print('Generated audit and evidence. Assessments:',dict(stat),'no direct record:',empty)
