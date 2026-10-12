from app.models import CommitSource, EntityChangeProposal, EntityVersion, Notification, ProposalStatus, WorldMember, WorldRole
from app.db.session import SessionLocal


def add_member(world_id, user_id, role):
    db = SessionLocal()
    try:
        db.add(WorldMember(world_id=world_id, user_id=user_id, role=role))
        db.commit()
    finally:
        db.close()


def create_entity(user, world, entity_type, **overrides):
    payload = {
        "world_id": world["id"],
        "entity_type_id": entity_type["id"],
        "name": "Lyra",
        "summary": "Original summary",
        "body": "",
        "attributes": {"age": "26", "gender": "Female"},
    }
    payload.update(overrides)
    response = user.client.post("/api/entities", headers=user.headers, json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def proposal_payload(world, entity, **overrides):
    payload = {
        "world_id": world["id"],
        "entity_id": entity["id"],
        "entity_type_id": entity["entity_type_id"],
        "name": entity["name"],
        "summary": entity["summary"],
        "body": entity["body"],
        "attributes": dict(entity["attributes"]),
    }
    payload.update(overrides)
    return payload


def submit_proposal(user, payload):
    return user.client.post("/api/proposals/entities", headers=user.headers, json=payload)


def review(user, proposal_id, decision="approved"):
    return user.client.post(
        f"/api/proposals/entities/{proposal_id}/review",
        headers=user.headers,
        json={"decision": decision},
    )


def resolve(user, proposal_id, resolved_snapshot):
    return user.client.post(
        f"/api/proposals/entities/{proposal_id}/resolve",
        headers=user.headers,
        json={"resolved_snapshot": resolved_snapshot},
    )


def test_editor_update_creates_pending_proposal_without_changing_entity(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    response = submit_proposal(
        bob,
        proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    )

    assert response.status_code == 201, response.text
    proposal = response.json()
    assert proposal["status"] == "pending"
    assert proposal["changed_fields"] == ["attributes.age"]

    unchanged = alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()
    assert unchanged["attributes"]["age"] == "26"
    assert unchanged["current_version"] == 1


def test_submitter_can_edit_pending_entity_proposal_without_renotifying(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(
        bob,
        proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    ).json()["id"]

    response = bob.client.patch(
        f"/api/proposals/entities/{proposal_id}",
        headers=bob.headers,
        json=proposal_payload(world, entity, summary="Edited proposal summary"),
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["id"] == proposal_id
    assert body["changed_fields"] == ["summary"]
    assert body["proposed_snapshot"]["summary"] == "Edited proposal summary"

    db = SessionLocal()
    try:
        assert db.query(Notification).filter(Notification.user_id == alice.id).count() == 1
    finally:
        db.close()


def test_non_submitter_and_reviewed_entity_proposals_cannot_be_edited(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    payload = proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"})
    proposal_id = submit_proposal(bob, payload).json()["id"]

    assert alice.client.patch(
        f"/api/proposals/entities/{proposal_id}",
        headers=alice.headers,
        json=payload,
    ).status_code == 403

    review(alice, proposal_id, "rejected")
    assert bob.client.patch(
        f"/api/proposals/entities/{proposal_id}",
        headers=bob.headers,
        json=payload,
    ).status_code == 400


def test_editor_cannot_bypass_proposals_with_direct_patch(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    response = bob.client.patch(
        f"/api/entities/{entity['id']}",
        headers=bob.headers,
        json=proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    )

    assert response.status_code == 403


def test_editor_cannot_bypass_proposals_with_direct_create(alice, bob, world_with_type):
    world, entity_type = world_with_type
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    response = bob.client.post(
        "/api/entities",
        headers=bob.headers,
        json={
            "world_id": world["id"],
            "entity_type_id": entity_type["id"],
            "name": "Pending Lyra",
            "summary": "Submitted by editor",
            "body": "",
            "attributes": {"age": "26", "gender": "Female"},
        },
    )

    assert response.status_code == 403


def test_editor_create_entity_proposal_stays_pending_until_approved(alice, bob, world_with_type):
    world, entity_type = world_with_type
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    response = submit_proposal(
        bob,
        {
            "world_id": world["id"],
            "entity_id": None,
            "entity_type_id": entity_type["id"],
            "name": "Pending Lyra",
            "summary": "Submitted by editor",
            "body": "",
            "attributes": {"age": "26", "gender": "Female"},
            "action_type": "create",
        },
    )

    assert response.status_code == 201, response.text
    proposal = response.json()
    assert proposal["status"] == "pending"
    assert proposal["action_type"] == "create"
    assert proposal["entity_id"] is None
    entities_before_approval = alice.client.get(
        f"/api/entities?world_id={world['id']}", headers=alice.headers
    ).json()
    assert all(entity["name"] != "Pending Lyra" for entity in entities_before_approval)

    approved = review(alice, proposal["id"]).json()

    assert approved["status"] == "approved"
    assert approved["entity_id"]
    created = alice.client.get(f"/api/entities/{approved['entity_id']}", headers=alice.headers).json()
    assert created["name"] == "Pending Lyra"
    assert created["created_by_name"] == bob.display_name
    assert created["current_version"] == 1


def test_editor_delete_entity_proposal_stays_pending_until_approved(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    response = submit_proposal(
        bob,
        {
            **proposal_payload(world, entity),
            "action_type": "delete",
        },
    )

    assert response.status_code == 201, response.text
    proposal = response.json()
    assert proposal["status"] == "pending"
    assert proposal["action_type"] == "delete"
    assert proposal["changed_fields"] == ["is_deleted"]
    assert alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).status_code == 200

    approved = review(alice, proposal["id"]).json()

    assert approved["status"] == "approved"
    assert alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).status_code == 404


def test_owner_approval_applies_proposal_and_records_approved_version(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(
        bob,
        proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    ).json()["id"]

    response = review(alice, proposal_id)

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "approved"
    updated = alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()
    assert updated["attributes"]["age"] == "27"
    assert updated["current_version"] == 2

    db = SessionLocal()
    try:
        latest = (
            db.query(EntityVersion)
            .filter(EntityVersion.entity_id == entity["id"])
            .order_by(EntityVersion.version_no.desc())
            .first()
        )
        assert latest.commit_source == CommitSource.APPROVED_PROPOSAL
        assert latest.approved_proposal_id == proposal_id
    finally:
        db.close()


def test_stale_non_overlapping_proposal_auto_merges(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, attributes={"age": "26", "gender": "Female"})
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(
        bob,
        proposal_payload(world, entity, attributes={"age": "26", "gender": "Non-binary"}),
    ).json()["id"]

    alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json=proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    )

    listed = alice.client.get(
        f"/api/worlds/{world['id']}/proposals", headers=alice.headers
    ).json()
    preview = next(item for item in listed if item["id"] == proposal_id)
    assert preview["status"] == "pending"
    assert preview["conflicting_fields"] == []

    response = review(alice, proposal_id)

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "approved"
    merged = alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()
    assert merged["attributes"] == {"age": "27", "gender": "Non-binary"}
    assert merged["current_version"] == 3


def test_stale_overlapping_proposal_becomes_conflict(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, attributes={"age": "26", "gender": "Female"})
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(
        bob,
        proposal_payload(world, entity, attributes={"age": "28", "gender": "Non-binary"}),
    ).json()["id"]

    alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json=proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    )

    listed = alice.client.get(
        f"/api/worlds/{world['id']}/proposals", headers=alice.headers
    ).json()
    preview = next(item for item in listed if item["id"] == proposal_id)
    assert preview["status"] == "pending"
    assert preview["conflicting_fields"] == ["attributes.age"]

    response = review(alice, proposal_id)

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["status"] == "conflict"
    assert body["conflicting_fields"] == ["attributes.age"]
    unchanged = alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()
    assert unchanged["attributes"] == {"age": "27", "gender": "Female"}
    assert unchanged["current_version"] == 2


def test_editor_cannot_review_entity_proposals(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(
        bob,
        proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    ).json()["id"]

    assert review(bob, proposal_id).status_code == 403


def test_viewer_cannot_submit_entity_proposal(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.VIEWER)

    response = submit_proposal(
        bob,
        proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    )

    assert response.status_code == 403


def test_reject_marks_proposal_without_changing_entity(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(
        bob,
        proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    ).json()["id"]

    response = review(alice, proposal_id, "rejected")

    assert response.status_code == 200
    assert response.json()["status"] == "rejected"
    unchanged = alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()
    assert unchanged["attributes"]["age"] == "26"
    db = SessionLocal()
    try:
        proposal = db.get(EntityChangeProposal, proposal_id)
        assert proposal.status == ProposalStatus.REJECTED
    finally:
        db.close()


def test_editor_lists_only_their_own_world_proposals(alice, bob, make_user, world_with_type):
    world, entity_type = world_with_type
    other_editor = make_user(display_name="Other Editor")
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    add_member(world["id"], other_editor.id, WorldRole.EDITOR)
    bob_proposal_id = submit_proposal(
        bob,
        proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    ).json()["id"]
    other_proposal_id = submit_proposal(
        other_editor,
        proposal_payload(world, entity, summary="Other editor change"),
    ).json()["id"]

    bob_list = bob.client.get(f"/api/worlds/{world['id']}/proposals", headers=bob.headers).json()
    owner_list = alice.client.get(f"/api/worlds/{world['id']}/proposals", headers=alice.headers).json()

    assert [proposal["id"] for proposal in bob_list] == [bob_proposal_id]
    assert {proposal["id"] for proposal in owner_list} == {bob_proposal_id, other_proposal_id}


def test_conflicted_entity_proposal_can_be_resolved_and_approved(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, attributes={"age": "26", "gender": "Female"})
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(
        bob,
        proposal_payload(world, entity, attributes={"age": "28", "gender": "Non-binary"}),
    ).json()["id"]

    alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json=proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    )
    conflicted = review(alice, proposal_id).json()
    assert conflicted["status"] == "conflict"

    resolved_snapshot = dict(conflicted["proposed_snapshot"])
    resolved_snapshot["attributes"] = dict(resolved_snapshot["attributes"])
    resolved_snapshot["attributes"]["age"] = "27"
    response = resolve(alice, proposal_id, resolved_snapshot)

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "resolved"
    approved = review(alice, proposal_id)
    assert approved.status_code == 200, approved.text
    assert approved.json()["status"] == "approved"
    merged = alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()
    assert merged["attributes"] == {"age": "27", "gender": "Non-binary"}
    assert merged["current_version"] == 3


def test_pending_entity_proposal_with_live_conflict_can_be_resolved_without_failed_approval(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, attributes={"age": "26", "gender": "Female"})
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(
        bob,
        proposal_payload(world, entity, attributes={"age": "28", "gender": "Non-binary"}),
    ).json()["id"]
    alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json=proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    )
    pending = alice.client.get(f"/api/proposals/entities/{proposal_id}", headers=alice.headers).json()
    assert pending["status"] == "pending"
    assert pending["conflicting_fields"] == ["attributes.age"]

    resolved_snapshot = {**pending["proposed_snapshot"], "attributes": {**pending["proposed_snapshot"]["attributes"], "age": "27"}}
    response = resolve(alice, proposal_id, resolved_snapshot)

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "resolved"
    assert review(alice, proposal_id).json()["status"] == "approved"
    merged = alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()
    assert merged["attributes"] == {"age": "27", "gender": "Non-binary"}


def test_approval_rechecks_for_changes_made_after_conflict_resolution(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, attributes={"age": "26", "gender": "Female"})
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(
        bob,
        proposal_payload(world, entity, attributes={"age": "28", "gender": "Non-binary"}),
    ).json()["id"]
    alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json=proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    )
    conflicted = review(alice, proposal_id).json()
    resolved = dict(conflicted["proposed_snapshot"])
    resolved["attributes"] = {**resolved["attributes"], "age": "28"}
    assert resolve(alice, proposal_id, resolved).json()["status"] == "resolved"

    alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json=proposal_payload(world, entity, attributes={"age": "29", "gender": "Female"}),
    )
    approval = review(alice, proposal_id)

    assert approval.status_code == 200
    assert approval.json()["status"] == "conflict"
    assert approval.json()["conflicting_fields"] == ["attributes.age"]
    current = alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()
    assert current["attributes"]["age"] == "29"


def test_entity_proposal_notifications_link_to_proposal(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    proposal_id = submit_proposal(
        bob,
        proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    ).json()["id"]

    db = SessionLocal()
    try:
        notification = db.query(Notification).filter(Notification.user_id == alice.id).one()
        assert notification.entity_proposal_id == proposal_id
        assert notification.relationship_proposal_id is None
    finally:
        db.close()

    inbox = alice.client.get("/api/notifications", headers=alice.headers).json()
    proposal_notice = next(item for item in inbox if item["entity_proposal_id"] == proposal_id)
    assert proposal_notice["proposal_status"] == "pending"
    assert proposal_notice["proposal_action"] == "update"
    assert proposal_notice["proposal_target_type"] == "entity"
    assert proposal_notice["proposal_target_name"] == "Lyra"
