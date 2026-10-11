from app.db.session import SessionLocal
from app.models import (
    CommitSource,
    Notification,
    ProposalStatus,
    RelationshipChangeProposal,
    RelationshipVersion,
    WorldMember,
    WorldRole,
)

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


def create_relationship(user, world, source, target, **overrides):
    payload = {
        "world_id": world["id"],
        "source_entity_id": source["id"],
        "target_entity_id": target["id"],
        "label": "knows",
        "description": "Original relationship",
    }
    payload.update(overrides)
    response = user.client.post("/api/relationships", headers=user.headers, json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def relationship_payload(world, source, target, **overrides):
    payload = {
        "world_id": world["id"],
        "source_entity_id": source["id"],
        "target_entity_id": target["id"],
        "label": "knows",
        "description": "Original relationship",
        "action_type": "update",
    }
    payload.update(overrides)
    return payload


def submit_relationship_proposal(user, payload):
    return user.client.post("/api/proposals/relationships", headers=user.headers, json=payload)


def review_relationship(user, proposal_id, decision="approved"):
    return user.client.post(
        f"/api/proposals/relationships/{proposal_id}/review",
        headers=user.headers,
        json={"decision": decision},
    )


def resolve_relationship(user, proposal_id, resolved_snapshot):
    return user.client.post(
        f"/api/proposals/relationships/{proposal_id}/resolve",
        headers=user.headers,
        json={"resolved_snapshot": resolved_snapshot},
    )


def test_editor_cannot_bypass_relationship_direct_update(alice, bob, world_with_type):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, name="A")
    target = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, source, target)
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    response = bob.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=bob.headers,
        json={"label": "rivals"},
    )

    assert response.status_code == 403


def test_editor_relationship_update_creates_pending_proposal(alice, bob, world_with_type):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, name="A")
    target = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, source, target)
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    response = submit_relationship_proposal(
        bob,
        relationship_payload(world, source, target, relationship_id=relationship["id"], description="Changed"),
    )

    assert response.status_code == 201, response.text
    proposal = response.json()
    assert proposal["target_type"] == "relationship"
    assert proposal["status"] == "pending"
    assert proposal["changed_fields"] == ["description"]
    unchanged = alice.client.get(f"/api/relationships/{relationship['id']}", headers=alice.headers).json()
    assert unchanged["description"] == "Original relationship"


def test_submitter_can_edit_pending_relationship_proposal_without_renotifying(alice, bob, world_with_type):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, name="A")
    target = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, source, target)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_relationship_proposal(
        bob,
        relationship_payload(world, source, target, relationship_id=relationship["id"], description="Changed"),
    ).json()["id"]

    response = bob.client.patch(
        f"/api/proposals/relationships/{proposal_id}",
        headers=bob.headers,
        json=relationship_payload(world, source, target, relationship_id=relationship["id"], label="rivals"),
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["id"] == proposal_id
    assert body["changed_fields"] == ["label"]
    assert body["proposed_snapshot"]["label"] == "rivals"

    db = SessionLocal()
    try:
        assert db.query(Notification).filter(Notification.user_id == alice.id).count() == 1
    finally:
        db.close()


def test_stale_relationship_non_overlapping_proposal_auto_merges(alice, bob, world_with_type):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, name="A")
    target = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, source, target)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_relationship_proposal(
        bob,
        relationship_payload(world, source, target, relationship_id=relationship["id"], description="Changed"),
    ).json()["id"]

    alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"label": "allied with"},
    )
    listed = alice.client.get(
        f"/api/worlds/{world['id']}/proposals", headers=alice.headers
    ).json()
    preview = next(item for item in listed if item["id"] == proposal_id)
    assert preview["status"] == "pending"
    assert preview["conflicting_fields"] == []

    response = review_relationship(alice, proposal_id)

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "approved"
    merged = alice.client.get(f"/api/relationships/{relationship['id']}", headers=alice.headers).json()
    assert merged["label"] == "allied with"
    assert merged["description"] == "Changed"
    assert merged["current_version"] == 3


def test_stale_relationship_same_field_proposal_becomes_conflict(alice, bob, world_with_type):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, name="A")
    target = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, source, target)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_relationship_proposal(
        bob,
        relationship_payload(world, source, target, relationship_id=relationship["id"], label="rivals"),
    ).json()["id"]

    alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"label": "allied with"},
    )
    listed = alice.client.get(
        f"/api/worlds/{world['id']}/proposals", headers=alice.headers
    ).json()
    preview = next(item for item in listed if item["id"] == proposal_id)
    assert preview["status"] == "pending"
    assert preview["conflicting_fields"] == ["label"]

    response = review_relationship(alice, proposal_id)

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["status"] == "conflict"
    assert body["conflicting_fields"] == ["label"]


def test_conflicted_relationship_proposal_can_be_resolved_and_approved(alice, bob, world_with_type):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, name="A")
    target = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, source, target)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_relationship_proposal(
        bob,
        relationship_payload(world, source, target, relationship_id=relationship["id"], label="rivals", description="Changed"),
    ).json()["id"]

    alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"label": "allied with"},
    )
    conflicted = review_relationship(alice, proposal_id).json()
    resolved_snapshot = dict(conflicted["proposed_snapshot"])
    resolved_snapshot["label"] = "allied with"

    response = resolve_relationship(alice, proposal_id, resolved_snapshot)

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "resolved"
    assert review_relationship(alice, proposal_id).json()["status"] == "approved"
    merged = alice.client.get(f"/api/relationships/{relationship['id']}", headers=alice.headers).json()
    assert merged["label"] == "allied with"
    assert merged["description"] == "Changed"


def test_pending_relationship_proposal_with_live_conflict_can_be_resolved_directly(alice, bob, world_with_type):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, name="A")
    target = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, source, target)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_relationship_proposal(
        bob,
        relationship_payload(world, source, target, relationship_id=relationship["id"], label="rivals"),
    ).json()["id"]
    alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"label": "allied with"},
    )
    pending = alice.client.get(f"/api/proposals/relationships/{proposal_id}", headers=alice.headers).json()
    assert pending["status"] == "pending"

    response = resolve_relationship(alice, proposal_id, {**pending["proposed_snapshot"], "label": "rivals"})

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "resolved"
    assert review_relationship(alice, proposal_id).json()["status"] == "approved"
    merged = alice.client.get(f"/api/relationships/{relationship['id']}", headers=alice.headers).json()
    assert merged["label"] == "rivals"


def test_editor_relationship_create_and_delete_are_approved_through_proposals(alice, bob, world_with_type):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, name="A")
    target = create_entity(alice, world, entity_type, name="B")
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    direct_create = bob.client.post(
        "/api/relationships",
        headers=bob.headers,
        json=relationship_payload(world, source, target, action_type="create"),
    )
    assert direct_create.status_code == 403

    create_proposal_id = submit_relationship_proposal(
        bob,
        relationship_payload(world, source, target, action_type="create"),
    ).json()["id"]
    approved = review_relationship(alice, create_proposal_id).json()
    relationship_id = approved["relationship_id"]
    created = alice.client.get(f"/api/relationships/{relationship_id}", headers=alice.headers).json()
    assert created["label"] == "knows"

    delete_proposal_id = submit_relationship_proposal(
        bob,
        relationship_payload(
            world,
            source,
            target,
            relationship_id=relationship_id,
            action_type="delete",
        ),
    ).json()["id"]
    assert review_relationship(alice, delete_proposal_id).json()["status"] == "approved"
    assert alice.client.get(f"/api/relationships/{relationship_id}", headers=alice.headers).status_code == 404


def test_relationship_proposal_versions_and_notifications_are_linked(alice, bob, world_with_type):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, name="A")
    target = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, source, target)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_relationship_proposal(
        bob,
        relationship_payload(world, source, target, relationship_id=relationship["id"], description="Changed"),
    ).json()["id"]

    review_relationship(alice, proposal_id)

    db = SessionLocal()
    try:
        proposal = db.get(RelationshipChangeProposal, proposal_id)
        latest = (
            db.query(RelationshipVersion)
            .filter(RelationshipVersion.relationship_id == relationship["id"])
            .order_by(RelationshipVersion.version_no.desc())
            .first()
        )
        notification = db.query(Notification).filter(Notification.user_id == alice.id).first()
        assert proposal.status == ProposalStatus.APPROVED
        assert latest.commit_source == CommitSource.APPROVED_PROPOSAL
        assert latest.approved_proposal_id == proposal_id
        assert notification.relationship_proposal_id == proposal_id
    finally:
        db.close()
