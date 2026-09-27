"""The proposals.py branches the happy-path tests in test_entity_proposals.py
and test_relationship_proposals.py never reach: validation failures, 404s,
and a handful of data-integrity guards that can only be exercised through
direct database manipulation because no endpoint can otherwise produce the
state they defend against.

Line numbers referenced in comments are from app/api/routes/proposals.py as
of this writing; they will drift as the file changes.
"""

import pytest
from fastapi import HTTPException

from app.api.routes.proposals import review_change_proposal
from app.db.session import SessionLocal
from app.models import (
    Entity,
    EntityChangeProposal,
    ProposalStatus,
    RelationshipChangeProposal,
    User,
    WorldMember,
    WorldRole,
)
from app.schemas import ProposalReview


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


def create_custom_entity_type(user, world, **overrides):
    payload = {"name": "Artifact"}
    payload.update(overrides)
    response = user.client.post(
        f"/api/worlds/{world['id']}/entity-types", headers=user.headers, json=payload
    )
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


def submit_proposal(user, payload):
    return user.client.post("/api/proposals/entities", headers=user.headers, json=payload)


def submit_relationship_proposal(user, payload):
    return user.client.post("/api/proposals/relationships", headers=user.headers, json=payload)


def review(user, proposal_id, decision="approved"):
    return user.client.post(
        f"/api/proposals/entities/{proposal_id}/review",
        headers=user.headers,
        json={"decision": decision},
    )


def review_relationship(user, proposal_id, decision="approved"):
    return user.client.post(
        f"/api/proposals/relationships/{proposal_id}/review",
        headers=user.headers,
        json={"decision": decision},
    )


def resolve(user, proposal_id, resolved_snapshot):
    return user.client.post(
        f"/api/proposals/entities/{proposal_id}/resolve",
        headers=user.headers,
        json={"resolved_snapshot": resolved_snapshot},
    )


def resolve_relationship(user, proposal_id, resolved_snapshot):
    return user.client.post(
        f"/api/proposals/relationships/{proposal_id}/resolve",
        headers=user.headers,
        json={"resolved_snapshot": resolved_snapshot},
    )


def soft_delete_entity(entity_id):
    db = SessionLocal()
    try:
        db.query(Entity).filter(Entity.id == entity_id).update({"is_deleted": True})
        db.commit()
    finally:
        db.close()


# --- POST /proposals/entities creation validation (lines 104, 132, 224, 226, 235, 237, 248) ----


def test_body_text_is_carried_through_snapshot_and_applied_on_approval(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    proposal_id = submit_proposal(bob, proposal_payload(world, entity, body="Extended lore.")).json()["id"]
    approved = review(alice, proposal_id).json()

    assert approved["status"] == "approved"
    updated = alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()
    assert updated["body"] == "Extended lore."


def test_entity_proposal_type_must_belong_to_world(alice, world_with_type):
    world, _ = world_with_type
    other_world = alice.create_world(name="Other World")
    other_types = alice.client.get(
        f"/api/worlds/{other_world['id']}/entity-types", headers=alice.headers
    ).json()

    response = submit_proposal(
        alice,
        {
            "world_id": world["id"],
            "entity_type_id": other_types[0]["id"],
            "name": "Ghost",
            "summary": "",
            "body": "",
            "attributes": {},
            "action_type": "create",
        },
    )

    assert response.status_code == 400
    assert "does not belong to world" in response.json()["detail"]


def test_custom_entity_type_proposal_cannot_include_body(alice, world_with_type):
    world, _ = world_with_type
    custom_type = create_custom_entity_type(alice, world)

    response = submit_proposal(
        alice,
        {
            "world_id": world["id"],
            "entity_type_id": custom_type["id"],
            "name": "Relic",
            "summary": "",
            "body": "Extra lore text",
            "attributes": {},
            "action_type": "create",
        },
    )

    assert response.status_code == 400
    assert "only name and summary" in response.json()["detail"]


def test_update_proposal_for_missing_entity_returns_404(alice, world_with_type):
    world, entity_type = world_with_type

    response = submit_proposal(
        alice,
        {
            "world_id": world["id"],
            "entity_id": "does-not-exist",
            "entity_type_id": entity_type["id"],
            "name": "Ghost",
            "summary": "",
            "body": "",
            "attributes": {},
            "action_type": "update",
        },
    )

    assert response.status_code == 404


def test_update_proposal_rejects_entity_from_another_world(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    other_world = alice.create_world(name="Other World")
    other_types = alice.client.get(
        f"/api/worlds/{other_world['id']}/entity-types", headers=alice.headers
    ).json()

    response = submit_proposal(
        alice,
        {
            "world_id": other_world["id"],
            "entity_id": entity["id"],
            "entity_type_id": other_types[0]["id"],
            "name": entity["name"],
            "summary": entity["summary"],
            "body": "",
            "attributes": {},
            "action_type": "update",
        },
    )

    assert response.status_code == 400
    assert "does not belong to world" in response.json()["detail"]


def test_entity_proposal_with_a_whitespace_only_name_is_rejected(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)

    response = submit_proposal(alice, proposal_payload(world, entity, name="   "))

    assert response.status_code == 422


def test_entity_proposal_with_no_changes_is_rejected(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)

    response = submit_proposal(alice, proposal_payload(world, entity))

    assert response.status_code == 400
    assert "does not change any fields" in response.json()["detail"]


# --- POST /proposals/relationships creation validation (lines 278, 281, 283, 301) --------------


def test_relationship_proposal_requires_relationship_id_for_update(alice, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")

    response = submit_relationship_proposal(alice, relationship_payload(world, a, b))

    assert response.status_code == 400
    assert "Relationship id is required" in response.json()["detail"]


def test_relationship_proposal_for_missing_relationship_returns_404(alice, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")

    response = submit_relationship_proposal(
        alice, relationship_payload(world, a, b, relationship_id="does-not-exist")
    )

    assert response.status_code == 404


def test_relationship_proposal_rejects_relationship_from_another_world(alice, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    other_world = alice.create_world(name="Other World")
    other_types = alice.client.get(
        f"/api/worlds/{other_world['id']}/entity-types", headers=alice.headers
    ).json()
    oa = create_entity(alice, other_world, other_types[0], name="OA")
    ob = create_entity(alice, other_world, other_types[0], name="OB")

    response = submit_relationship_proposal(
        alice,
        relationship_payload(
            other_world, oa, ob, relationship_id=relationship["id"], world_id=other_world["id"]
        ),
    )

    assert response.status_code == 400
    assert "does not belong to world" in response.json()["detail"]


def test_relationship_proposal_with_no_changes_is_rejected(alice, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)

    response = submit_relationship_proposal(
        alice, relationship_payload(world, a, b, relationship_id=relationship["id"])
    )

    assert response.status_code == 400
    assert "does not change any fields" in response.json()["detail"]


# --- GET /proposals/entities/{id} and /proposals/relationships/{id} (lines 352, 363-367) -------


def test_get_entity_proposal_not_found(alice):
    assert alice.client.get(
        "/api/proposals/entities/does-not-exist", headers=alice.headers
    ).status_code == 404


def test_get_entity_proposal_returns_full_detail(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(bob, proposal_payload(world, entity, summary="Changed")).json()["id"]

    response = alice.client.get(f"/api/proposals/entities/{proposal_id}", headers=alice.headers)

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["id"] == proposal_id
    assert body["target_type"] == "entity"
    assert body["submitted_by_name"] == bob.display_name


def test_get_relationship_proposal_not_found(alice):
    assert alice.client.get(
        "/api/proposals/relationships/does-not-exist", headers=alice.headers
    ).status_code == 404


def test_get_relationship_proposal_returns_full_detail(alice, bob, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_relationship_proposal(
        bob,
        relationship_payload(world, a, b, relationship_id=relationship["id"], description="Changed"),
    ).json()["id"]

    response = alice.client.get(f"/api/proposals/relationships/{proposal_id}", headers=alice.headers)

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["id"] == proposal_id
    assert body["target_type"] == "relationship"
    assert body["relationship_label"] == "knows"


# --- PATCH /proposals/entities/{id} (lines 379, 385, 388, 390, 392, 395, 398, 406) --------------


def test_edit_entity_proposal_not_found(alice, world_with_type):
    world, entity_type = world_with_type
    response = alice.client.patch(
        "/api/proposals/entities/does-not-exist",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "entity_type_id": entity_type["id"],
            "name": "Ghost",
            "summary": "",
            "body": "",
            "attributes": {},
        },
    )
    assert response.status_code == 404


def test_edit_entity_proposal_cannot_change_world_or_action(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    proposal_id = submit_proposal(alice, proposal_payload(world, entity, summary="Changed")).json()["id"]
    other_world = alice.create_world(name="Other World")

    response = alice.client.patch(
        f"/api/proposals/entities/{proposal_id}",
        headers=alice.headers,
        json=proposal_payload(world, entity, world_id=other_world["id"], summary="Changed again"),
    )

    assert response.status_code == 400
    assert "cannot be changed" in response.json()["detail"]


def test_edit_entity_proposal_type_must_belong_to_world(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    proposal_id = submit_proposal(alice, proposal_payload(world, entity, summary="Changed")).json()["id"]
    other_world = alice.create_world(name="Other World")
    other_types = alice.client.get(
        f"/api/worlds/{other_world['id']}/entity-types", headers=alice.headers
    ).json()

    response = alice.client.patch(
        f"/api/proposals/entities/{proposal_id}",
        headers=alice.headers,
        json=proposal_payload(world, entity, entity_type_id=other_types[0]["id"], summary="Changed again"),
    )

    assert response.status_code == 400
    assert "does not belong to world" in response.json()["detail"]


def test_edit_entity_proposal_custom_type_cannot_add_body(alice, world_with_type):
    world, _ = world_with_type
    custom_type = create_custom_entity_type(alice, world)
    create_payload = {
        "world_id": world["id"],
        "entity_type_id": custom_type["id"],
        "name": "Relic",
        "summary": "",
        "body": "",
        "attributes": {},
        "action_type": "create",
    }
    proposal_id = submit_proposal(alice, create_payload).json()["id"]

    response = alice.client.patch(
        f"/api/proposals/entities/{proposal_id}",
        headers=alice.headers,
        json={**create_payload, "body": "Extra lore"},
    )

    assert response.status_code == 400
    assert "only name and summary" in response.json()["detail"]


def test_edit_pending_create_entity_proposal_updates_snapshot(alice, world_with_type):
    world, entity_type = world_with_type
    create_payload = {
        "world_id": world["id"],
        "entity_type_id": entity_type["id"],
        "name": "Pending Lyra",
        "summary": "",
        "body": "",
        "attributes": {},
        "action_type": "create",
    }
    proposal_id = submit_proposal(alice, create_payload).json()["id"]

    response = alice.client.patch(
        f"/api/proposals/entities/{proposal_id}",
        headers=alice.headers,
        json={**create_payload, "name": "Renamed Lyra"},
    )

    assert response.status_code == 200, response.text
    assert response.json()["proposed_snapshot"]["name"] == "Renamed Lyra"


def test_edit_entity_proposal_cannot_retarget_a_different_entity(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, name="A")
    other_entity = create_entity(alice, world, entity_type, name="B")
    proposal_id = submit_proposal(alice, proposal_payload(world, entity, summary="Changed")).json()["id"]

    response = alice.client.patch(
        f"/api/proposals/entities/{proposal_id}",
        headers=alice.headers,
        json=proposal_payload(world, entity, entity_id=other_entity["id"], summary="Changed again"),
    )

    assert response.status_code == 400
    assert "cannot be changed" in response.json()["detail"]


def test_edit_entity_proposal_for_deleted_entity_returns_404(alice, world_with_type):
    """entity gets soft-deleted (out of band, hence the direct DB write rather
    than a real delete call) after a proposal against it is already pending."""
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    proposal_id = submit_proposal(alice, proposal_payload(world, entity, summary="Changed")).json()["id"]

    soft_delete_entity(entity["id"])

    response = alice.client.patch(
        f"/api/proposals/entities/{proposal_id}",
        headers=alice.headers,
        json=proposal_payload(world, entity, summary="Changed again"),
    )

    assert response.status_code == 404


def test_edit_entity_proposal_with_no_changes_is_rejected(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    proposal_id = submit_proposal(alice, proposal_payload(world, entity, summary="Changed")).json()["id"]

    response = alice.client.patch(
        f"/api/proposals/entities/{proposal_id}",
        headers=alice.headers,
        json=proposal_payload(world, entity),  # matches the entity's original values
    )

    assert response.status_code == 400
    assert "does not change any fields" in response.json()["detail"]


# --- PATCH /proposals/relationships/{id} (lines 425, 427, 429, 431, 434, 437-439, 449) ----------


def test_edit_relationship_proposal_not_found(alice, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    response = alice.client.patch(
        "/api/proposals/relationships/does-not-exist",
        headers=alice.headers,
        json=relationship_payload(world, a, b),
    )
    assert response.status_code == 404


def test_edit_relationship_proposal_requires_submitter(alice, bob, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_relationship_proposal(
        bob,
        relationship_payload(world, a, b, relationship_id=relationship["id"], description="Changed"),
    ).json()["id"]

    response = alice.client.patch(
        f"/api/proposals/relationships/{proposal_id}",
        headers=alice.headers,
        json=relationship_payload(world, a, b, relationship_id=relationship["id"], description="Changed again"),
    )

    assert response.status_code == 403


def test_edit_reviewed_relationship_proposal_is_rejected(alice, bob, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    payload = relationship_payload(world, a, b, relationship_id=relationship["id"], description="Changed")
    proposal_id = submit_relationship_proposal(bob, payload).json()["id"]
    review_relationship(alice, proposal_id, "rejected")

    response = bob.client.patch(
        f"/api/proposals/relationships/{proposal_id}", headers=bob.headers, json=payload
    )

    assert response.status_code == 400


def test_edit_relationship_proposal_cannot_change_world_or_action(alice, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    proposal_id = submit_relationship_proposal(
        alice,
        relationship_payload(world, a, b, relationship_id=relationship["id"], description="Changed"),
    ).json()["id"]
    other_world = alice.create_world(name="Other World")

    response = alice.client.patch(
        f"/api/proposals/relationships/{proposal_id}",
        headers=alice.headers,
        json=relationship_payload(
            world, a, b, relationship_id=relationship["id"], world_id=other_world["id"], description="Changed again"
        ),
    )

    assert response.status_code == 400


def test_edit_relationship_proposal_cannot_retarget_a_different_relationship(alice, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    other_relationship = create_relationship(alice, world, a, b, label="rivals")
    proposal_id = submit_relationship_proposal(
        alice,
        relationship_payload(world, a, b, relationship_id=relationship["id"], description="Changed"),
    ).json()["id"]

    response = alice.client.patch(
        f"/api/proposals/relationships/{proposal_id}",
        headers=alice.headers,
        json=relationship_payload(
            world, a, b, relationship_id=other_relationship["id"], description="Changed again"
        ),
    )

    assert response.status_code == 400


def test_edit_relationship_proposal_for_deleted_relationship_returns_404(alice, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    proposal_id = submit_relationship_proposal(
        alice,
        relationship_payload(world, a, b, relationship_id=relationship["id"], description="Changed"),
    ).json()["id"]

    assert alice.client.delete(
        f"/api/relationships/{relationship['id']}", headers=alice.headers
    ).status_code == 204

    response = alice.client.patch(
        f"/api/proposals/relationships/{proposal_id}",
        headers=alice.headers,
        json=relationship_payload(world, a, b, relationship_id=relationship["id"], description="Changed again"),
    )

    assert response.status_code == 404


def test_edit_pending_create_relationship_proposal_updates_snapshot(alice, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    proposal_id = submit_relationship_proposal(
        alice, relationship_payload(world, a, b, action_type="create")
    ).json()["id"]

    response = alice.client.patch(
        f"/api/proposals/relationships/{proposal_id}",
        headers=alice.headers,
        json=relationship_payload(world, a, b, action_type="create", label="allied with"),
    )

    assert response.status_code == 200, response.text
    assert response.json()["proposed_snapshot"]["label"] == "allied with"


def test_edit_relationship_proposal_with_no_changes_is_rejected(alice, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    proposal_id = submit_relationship_proposal(
        alice,
        relationship_payload(world, a, b, relationship_id=relationship["id"], description="Changed"),
    ).json()["id"]

    response = alice.client.patch(
        f"/api/proposals/relationships/{proposal_id}",
        headers=alice.headers,
        json=relationship_payload(world, a, b, relationship_id=relationship["id"]),  # matches base snapshot
    )

    assert response.status_code == 400


# --- POST /proposals/entities/{id}/resolve (lines 468-472, 488, 491, 494) -----------------------


def test_resolving_an_entity_proposal_accepts_an_explicit_custom_value(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, attributes={"age": "26", "gender": "Female"})
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(
        bob, proposal_payload(world, entity, attributes={"age": "28", "gender": "Non-binary"})
    ).json()["id"]
    alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json=proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    )
    conflicted = review(alice, proposal_id).json()
    assert conflicted["status"] == "conflict"

    still_conflicting = dict(conflicted["proposed_snapshot"])
    still_conflicting["attributes"] = {**still_conflicting["attributes"], "age": "99"}  # matches neither base nor live

    response = resolve(alice, proposal_id, still_conflicting)

    assert response.status_code == 200
    assert response.json()["status"] == "resolved"
    assert response.json()["resolved_against_version_no"] == 2
    db = SessionLocal()
    try:
        proposal = db.get(EntityChangeProposal, proposal_id)
        assert proposal.status == ProposalStatus.RESOLVED
        assert proposal.resolution_base_snapshot_json["attributes"]["age"] == "27"
    finally:
        db.close()


def test_resolve_entity_proposal_not_found(alice):
    response = resolve(alice, "does-not-exist", {})
    assert response.status_code == 404


def test_resolve_entity_proposal_requires_conflict_status(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(bob, proposal_payload(world, entity, summary="Changed")).json()["id"]

    response = resolve(alice, proposal_id, {})

    assert response.status_code == 400


def test_resolve_entity_proposal_for_deleted_entity_returns_404(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, attributes={"age": "26", "gender": "Female"})
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(
        bob, proposal_payload(world, entity, attributes={"age": "28", "gender": "Non-binary"})
    ).json()["id"]
    alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json=proposal_payload(world, entity, attributes={"age": "27", "gender": "Female"}),
    )
    conflicted = review(alice, proposal_id).json()
    assert conflicted["status"] == "conflict"

    soft_delete_entity(entity["id"])

    response = resolve(alice, proposal_id, conflicted["proposed_snapshot"])

    assert response.status_code == 404


# --- POST /proposals/relationships/{id}/resolve (lines 510, 513, 516) --------------------------


def test_resolve_relationship_proposal_not_found(alice):
    response = resolve_relationship(alice, "does-not-exist", {})
    assert response.status_code == 404


def test_resolve_relationship_proposal_requires_conflict_status(alice, bob, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_relationship_proposal(
        bob,
        relationship_payload(world, a, b, relationship_id=relationship["id"], description="Changed"),
    ).json()["id"]

    response = resolve_relationship(alice, proposal_id, {})

    assert response.status_code == 400


def test_resolve_relationship_proposal_for_missing_relationship_returns_404(alice, bob, world_with_type):
    """Defensive branch: a conflicted proposal whose relationship_id has gone
    missing. Not reachable through any real endpoint (relationship_id is
    always populated once a relationship proposal targets an existing
    relationship), so simulated via direct DB manipulation."""
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_relationship_proposal(
        bob, relationship_payload(world, a, b, relationship_id=relationship["id"], label="rivals")
    ).json()["id"]
    alice.client.patch(
        f"/api/relationships/{relationship['id']}", headers=alice.headers, json={"label": "allied with"}
    )
    conflicted = review_relationship(alice, proposal_id).json()
    assert conflicted["status"] == "conflict"

    db = SessionLocal()
    try:
        db.query(RelationshipChangeProposal).filter(RelationshipChangeProposal.id == proposal_id).update(
            {"relationship_id": None}
        )
        db.commit()
    finally:
        db.close()

    response = resolve_relationship(alice, proposal_id, conflicted["proposed_snapshot"])

    assert response.status_code == 404


# --- POST /proposals/*/review (lines 537, 547, 579, 628, 654-655, 692, 755, 814, 827) -----------


def test_reviewing_an_already_reviewed_proposal_is_rejected(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(bob, proposal_payload(world, entity, summary="Changed")).json()["id"]
    review(alice, proposal_id, "rejected")

    response = review(alice, proposal_id, "approved")

    assert response.status_code == 400
    assert "already been reviewed" in response.json()["detail"]


def test_review_change_proposal_rejects_a_non_final_decision_defensively(alice, world_with_type):
    """ProposalReview's own field validator already rejects every decision
    except approved/rejected before the route body ever runs (FastAPI turns
    that ValueError into a 422 during request parsing), so this branch cannot
    be reached over HTTP. Calling the function directly with a
    validator-bypassing payload covers the defensive check itself."""
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    proposal_id = submit_proposal(alice, proposal_payload(world, entity, summary="Changed")).json()["id"]

    db = SessionLocal()
    try:
        proposal = db.get(EntityChangeProposal, proposal_id)
        current_user = db.get(User, alice.id)
        bypassed_payload = ProposalReview.model_construct(decision=ProposalStatus.PENDING)

        with pytest.raises(HTTPException) as excinfo:
            review_change_proposal(proposal, bypassed_payload, current_user, db)

        assert excinfo.value.status_code == 422
    finally:
        db.close()


def test_reviewing_a_create_entity_proposal_with_an_invalid_entity_type_fails(alice, world_with_type):
    """Defensive branch: entity_type_id is validated at submission time and no
    endpoint can change it afterwards, so this can only happen if the
    underlying data drifts between submission and review. Simulated via
    direct DB manipulation."""
    world, entity_type = world_with_type
    other_world = alice.create_world(name="Other World")
    other_types = alice.client.get(
        f"/api/worlds/{other_world['id']}/entity-types", headers=alice.headers
    ).json()
    proposal_id = submit_proposal(
        alice,
        {
            "world_id": world["id"],
            "entity_type_id": entity_type["id"],
            "name": "Ghost",
            "summary": "",
            "body": "",
            "attributes": {},
            "action_type": "create",
        },
    ).json()["id"]

    db = SessionLocal()
    try:
        proposal = db.get(EntityChangeProposal, proposal_id)
        proposal.proposed_snapshot_json = {
            **proposal.proposed_snapshot_json,
            "entity_type_id": other_types[0]["id"],
        }
        db.commit()
    finally:
        db.close()

    response = review(alice, proposal_id)

    assert response.status_code == 400


def test_reviewing_an_update_proposal_for_a_deleted_entity_returns_404(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(bob, proposal_payload(world, entity, summary="Changed")).json()["id"]

    soft_delete_entity(entity["id"])

    response = review(alice, proposal_id)

    assert response.status_code == 404


def test_approving_entity_deletion_also_soft_deletes_connected_relationships(alice, bob, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_proposal(bob, {**proposal_payload(world, a), "action_type": "delete"}).json()["id"]

    approved = review(alice, proposal_id).json()

    assert approved["status"] == "approved"
    assert alice.client.get(
        f"/api/relationships/{relationship['id']}", headers=alice.headers
    ).status_code == 404


def test_reviewing_an_update_proposal_with_an_invalid_final_entity_type_fails(alice, world_with_type):
    """Defensive branch mirroring the CREATE-path check above, but for the
    merged final snapshot on an UPDATE proposal."""
    world, entity_type = world_with_type
    other_world = alice.create_world(name="Other World")
    other_types = alice.client.get(
        f"/api/worlds/{other_world['id']}/entity-types", headers=alice.headers
    ).json()
    entity = create_entity(alice, world, entity_type)
    proposal_id = submit_proposal(alice, proposal_payload(world, entity, summary="Changed")).json()["id"]

    db = SessionLocal()
    try:
        proposal = db.get(EntityChangeProposal, proposal_id)
        proposal.proposed_snapshot_json = {
            **proposal.proposed_snapshot_json,
            "entity_type_id": other_types[0]["id"],
        }
        proposal.changed_fields_json = sorted(set(proposal.changed_fields_json or []) | {"entity_type_id"})
        db.commit()
    finally:
        db.close()

    response = review(alice, proposal_id)

    assert response.status_code == 400


def test_reviewing_an_update_relationship_proposal_for_a_missing_relationship_returns_404(
    alice, bob, world_with_type
):
    """Defensive branch: relationship_id is always populated for an
    UPDATE/DELETE relationship proposal; simulated data drift via direct DB
    manipulation."""
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    proposal_id = submit_relationship_proposal(
        bob,
        relationship_payload(world, a, b, relationship_id=relationship["id"], description="Changed"),
    ).json()["id"]

    db = SessionLocal()
    try:
        db.query(RelationshipChangeProposal).filter(RelationshipChangeProposal.id == proposal_id).update(
            {"relationship_id": None}
        )
        db.commit()
    finally:
        db.close()

    response = review_relationship(alice, proposal_id)

    assert response.status_code == 404


def test_review_entity_proposal_not_found(alice):
    assert review(alice, "does-not-exist").status_code == 404


def test_review_relationship_proposal_not_found(alice):
    assert review_relationship(alice, "does-not-exist").status_code == 404
