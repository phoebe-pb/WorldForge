"""The branches the happy-path tests never reach.

Covers entities.py lines 61-62 (search), 80/136 (entity-type/world mismatch),
83/140 (body storage), 132/170 (missing entity), and 181-184 (relationship
cascade on delete).
"""

import pytest

MISSING_ID = "00000000-0000-0000-0000-000000000000"


def post_entity(user, world, entity_type_id, **overrides):
    payload = {
        "world_id": world["id"],
        "entity_type_id": entity_type_id,
        "name": "Aragorn",
        "summary": "a ranger",
        "body": "",
        "attributes": {},
    }
    payload.update(overrides)
    return user.client.post("/api/entities", headers=user.headers, json=payload)


def other_world_type(user, name="Other World"):
    """An entity type belonging to a different world than world_with_type."""
    world = user.create_world(name=name)
    types = user.client.get(
        f"/api/worlds/{world['id']}/entity-types", headers=user.headers
    ).json()
    return types[0]


# --- search filter (lines 61-62) -------------------------------------------


@pytest.fixture
def searchable_entities(alice, world_with_type):
    world, entity_type = world_with_type
    post_entity(alice, world, entity_type["id"], name="Gandalf", summary="a grey wizard")
    post_entity(alice, world, entity_type["id"], name="Frodo", summary="a hobbit of the Shire")
    return world, entity_type


def search(user, world, q):
    response = user.client.get(
        "/api/entities", headers=user.headers, params={"world_id": world["id"], "q": q}
    )
    assert response.status_code == 200
    return [item["name"] for item in response.json()]


def test_search_matches_name(alice, searchable_entities):
    world, _ = searchable_entities
    assert search(alice, world, "Gandalf") == ["Gandalf"]


def test_search_matches_summary(alice, searchable_entities):
    world, _ = searchable_entities
    assert search(alice, world, "hobbit") == ["Frodo"]


def test_search_is_case_insensitive(alice, searchable_entities):
    world, _ = searchable_entities
    assert search(alice, world, "gANDALF") == ["Gandalf"]


def test_search_matches_substring(alice, searchable_entities):
    world, _ = searchable_entities
    assert sorted(search(alice, world, "a")) == ["Frodo", "Gandalf"]


def test_search_with_no_match_returns_empty(alice, searchable_entities):
    world, _ = searchable_entities
    assert search(alice, world, "Sauron") == []


def test_blank_search_returns_everything(alice, searchable_entities):
    world, _ = searchable_entities
    assert sorted(search(alice, world, "")) == ["Frodo", "Gandalf"]


def test_search_treats_like_wildcards_literally(alice, searchable_entities):
    world, _ = searchable_entities
    assert search(alice, world, "%") == []


def test_search_matches_richer_free_text_attribute(alice, world_with_type):
    world, entity_type = world_with_type
    post_entity(alice, world, entity_type["id"], name="Aragorn", attributes={"occupation_role": "Ranger of the North"})
    assert search(alice, world, "ranger of") == ["Aragorn"]


def test_search_does_not_cross_world_boundaries(alice, searchable_entities):
    world, _ = searchable_entities
    other = alice.create_world(name="Elsewhere")
    assert search(alice, other, "Gandalf") == []


# --- entity type must belong to the world (lines 80, 136) -------------------


def test_create_rejects_entity_type_from_another_world(alice, world_with_type):
    world, _ = world_with_type
    foreign_type = other_world_type(alice)

    response = post_entity(alice, world, foreign_type["id"])
    assert response.status_code == 400
    assert "does not belong" in response.json()["detail"]


def test_create_rejects_unknown_entity_type(alice, world_with_type):
    world, _ = world_with_type
    assert post_entity(alice, world, MISSING_ID).status_code == 400


def test_patch_rejects_entity_type_from_another_world(alice, world_with_type):
    world, entity_type = world_with_type
    entity = post_entity(alice, world, entity_type["id"]).json()
    foreign_type = other_world_type(alice)

    response = alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json={"entity_type_id": foreign_type["id"], "name": "Aragorn"},
    )
    assert response.status_code == 400


def test_patch_rejects_unknown_entity_type(alice, world_with_type):
    world, entity_type = world_with_type
    entity = post_entity(alice, world, entity_type["id"]).json()

    response = alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json={"entity_type_id": MISSING_ID, "name": "Aragorn"},
    )
    assert response.status_code == 400


# --- body is stashed inside attributes_json (lines 83, 140) -----------------


def test_create_round_trips_body(alice, world_with_type):
    world, entity_type = world_with_type
    created = post_entity(alice, world, entity_type["id"], body="Heir of Isildur.")
    assert created.status_code == 201

    body = created.json()
    assert body["body"] == "Heir of Isildur."
    assert "_body" not in body["attributes"], "internal key must not leak into attributes"


def test_create_keeps_body_and_attributes_separate(alice, world_with_type):
    world, entity_type = world_with_type
    created = post_entity(
        alice, world, entity_type["id"], body="Heir of Isildur.", attributes={"age": "87"}
    ).json()

    assert created["body"] == "Heir of Isildur."
    assert created["attributes"] == {"age": "87"}


def test_patch_round_trips_body(alice, world_with_type):
    world, entity_type = world_with_type
    entity = post_entity(alice, world, entity_type["id"]).json()

    patched = alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json={"entity_type_id": entity_type["id"], "name": "Aragorn", "body": "Now king."},
    )
    assert patched.status_code == 200
    assert patched.json()["body"] == "Now king."
    assert "_body" not in patched.json()["attributes"]


def test_patch_with_empty_body_clears_it(alice, world_with_type):
    world, entity_type = world_with_type
    entity = post_entity(alice, world, entity_type["id"], body="Heir of Isildur.").json()
    assert entity["body"] == "Heir of Isildur."

    patched = alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json={"entity_type_id": entity_type["id"], "name": "Aragorn", "body": ""},
    )
    assert patched.json()["body"] == ""


# --- missing entity (lines 132, 170) ---------------------------------------


def test_patch_missing_entity_is_404(alice, world_with_type):
    _, entity_type = world_with_type
    response = alice.client.patch(
        f"/api/entities/{MISSING_ID}",
        headers=alice.headers,
        json={"entity_type_id": entity_type["id"], "name": "Ghost"},
    )
    assert response.status_code == 404


def test_delete_missing_entity_is_404(alice):
    assert alice.client.delete(
        f"/api/entities/{MISSING_ID}", headers=alice.headers
    ).status_code == 404


# --- delete cascade (lines 181-184) ----------------------------------------


def test_delete_soft_deletes_relationships_and_preserves_history(alice, world_with_type):
    """Deletion preserves recovery objects while world history obeys retention."""
    from app.db.session import SessionLocal
    from app.models import (
        EntityChangeProposal,
        Entity,
        EntityRelationship,
        EntityVersion,
        Notification,
        ProposalAction,
        ProposalStatus,
        RelationshipChangeProposal,
        RelationshipVersion,
        WorldVersionChange,
    )

    world, entity_type = world_with_type
    source = post_entity(alice, world, entity_type["id"], name="Aragorn").json()
    target = post_entity(alice, world, entity_type["id"], name="Arwen").json()

    relationship = alice.client.post(
        "/api/relationships",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "source_entity_id": source["id"],
            "target_entity_id": target["id"],
            "label": "married to",
            "description": "",
        },
    )
    assert relationship.status_code == 201, relationship.text
    link_id = relationship.json()["id"]

    db = SessionLocal()
    try:
        entity_proposal = EntityChangeProposal(
            world_id=world["id"],
            entity_id=source["id"],
            submitted_by_id=alice.id,
            action_type=ProposalAction.UPDATE,
            proposed_snapshot_json={"name": "Strider"},
            status=ProposalStatus.APPROVED,
        )
        relationship_proposal = RelationshipChangeProposal(
            world_id=world["id"],
            relationship_id=link_id,
            submitted_by_id=alice.id,
            action_type=ProposalAction.UPDATE,
            proposed_snapshot_json={"label": "estranged from"},
            status=ProposalStatus.APPROVED,
        )
        db.add_all([entity_proposal, relationship_proposal])
        db.flush()
        entity_version = db.query(EntityVersion).filter_by(entity_id=source["id"]).one()
        relationship_version = db.query(RelationshipVersion).filter_by(
            relationship_id=link_id
        ).one()
        entity_version.approved_proposal_id = entity_proposal.id
        relationship_version.approved_proposal_id = relationship_proposal.id
        db.add_all(
            [
                Notification(
                    user_id=alice.id,
                    world_id=world["id"],
                    type="change_proposal",
                    title="Entity proposal",
                    entity_proposal_id=entity_proposal.id,
                ),
                Notification(
                    user_id=alice.id,
                    world_id=world["id"],
                    type="change_proposal",
                    title="Relationship proposal",
                    relationship_proposal_id=relationship_proposal.id,
                ),
            ]
        )
        entity_change_id = db.query(WorldVersionChange.id).filter(
            WorldVersionChange.entity_version_id == entity_version.id
        ).scalar()
        relationship_change_id = db.query(WorldVersionChange.id).filter(
            WorldVersionChange.relationship_version_id == relationship_version.id
        ).scalar()
        assert entity_change_id is not None
        assert relationship_change_id is not None
        entity_version_id = entity_version.id
        relationship_version_id = relationship_version.id
        entity_proposal_id = entity_proposal.id
        relationship_proposal_id = relationship_proposal.id
        db.commit()
    finally:
        db.close()

    assert alice.client.delete(
        f"/api/entities/{source['id']}", headers=alice.headers
    ).status_code == 204

    db = SessionLocal()
    try:
        assert db.get(Entity, source["id"]).is_deleted is True
        assert db.get(EntityRelationship, link_id).is_deleted is True
        assert db.get(EntityVersion, entity_version_id) is not None
        assert db.get(RelationshipVersion, relationship_version_id) is not None
        assert db.get(EntityChangeProposal, entity_proposal_id) is not None
        assert db.get(RelationshipChangeProposal, relationship_proposal_id) is not None
        assert db.query(Notification).filter(
            Notification.world_id == world["id"],
            Notification.type == "change_proposal",
        ).count() == 2

        entity_change = db.get(WorldVersionChange, entity_change_id)
        relationship_change = db.get(WorldVersionChange, relationship_change_id)
        assert entity_change is None  # The creation world version is older than the retained window.
        assert relationship_change is not None
        assert relationship_change.relationship_version_id == relationship_version_id
        assert relationship_change.after_snapshot_json["label"] == "married to"

        delete_change = db.query(WorldVersionChange).filter(
            WorldVersionChange.target_id == source["id"],
            WorldVersionChange.action_type == ProposalAction.DELETE,
        ).one()
        assert delete_change.before_snapshot_json["name"] == "Aragorn"
    finally:
        db.close()

    # The far end of the relationship must survive.
    assert alice.client.get(
        f"/api/entities/{target['id']}", headers=alice.headers
    ).status_code == 200


def test_entity_history_expires_old_versions_and_keeps_valid_references(alice, world_with_type):
    from app.db.session import SessionLocal
    from app.models import EntityVersion, WorldVersionChange

    world, entity_type = world_with_type
    entity = post_entity(alice, world, entity_type["id"], name="Aragorn").json()

    with SessionLocal() as db:
        first_version = db.query(EntityVersion).filter_by(entity_id=entity["id"]).one()
        first_change_id = db.query(WorldVersionChange.id).filter(
            WorldVersionChange.entity_version_id == first_version.id
        ).scalar()
        first_version_id = first_version.id

    for index in range(2, 5):
        response = alice.client.patch(
            f"/api/entities/{entity['id']}",
            headers=alice.headers,
            json={
                "entity_type_id": entity_type["id"],
                "name": "Aragorn",
                "summary": f"revision {index}",
                "body": "",
                "attributes": {},
            },
        )
        assert response.status_code == 200, response.text

    with SessionLocal() as db:
        assert db.get(EntityVersion, first_version_id) is None
        assert db.query(EntityVersion).filter_by(entity_id=entity["id"]).count() == 3
        first_change = db.get(WorldVersionChange, first_change_id)
        assert first_change is None  # Its world version has also aged out.
        changes = db.query(WorldVersionChange).filter(WorldVersionChange.target_id == entity["id"]).all()
        assert len(changes) == 3
        assert all(db.get(EntityVersion, change.entity_version_id) is not None for change in changes)


def test_delete_entity_without_relationships_still_works(alice, world_with_type):
    world, entity_type = world_with_type
    entity = post_entity(alice, world, entity_type["id"]).json()
    assert alice.client.delete(
        f"/api/entities/{entity['id']}", headers=alice.headers
    ).status_code == 204


def create_custom_entity_type(user, world):
    response = user.client.post(
        f"/api/worlds/{world['id']}/entity-types", headers=user.headers, json={"name": "Artifact"}
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_direct_create_rejects_body_on_a_custom_entity_type(alice, world_with_type):
    world, _ = world_with_type
    custom_type = create_custom_entity_type(alice, world)

    response = post_entity(alice, world, custom_type["id"], body="Extra lore")

    assert response.status_code == 400
    assert "only name and summary" in response.json()["detail"]


def test_direct_update_rejects_body_on_a_custom_entity_type(alice, world_with_type):
    world, entity_type = world_with_type
    custom_type = create_custom_entity_type(alice, world)
    entity = post_entity(alice, world, entity_type["id"]).json()

    response = alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json={"entity_type_id": custom_type["id"], "name": "Aragorn", "summary": "", "body": "Extra lore", "attributes": {}},
    )

    assert response.status_code == 400
    assert "only name and summary" in response.json()["detail"]


def test_direct_update_rejects_a_whitespace_only_name(alice, world_with_type):
    world, entity_type = world_with_type
    entity = post_entity(alice, world, entity_type["id"]).json()

    response = alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json={"entity_type_id": entity_type["id"], "name": "   ", "summary": "", "body": "", "attributes": {}},
    )

    assert response.status_code == 422


def test_listing_versions_of_a_missing_entity_is_404(alice):
    response = alice.client.get(f"/api/entities/{MISSING_ID}/versions", headers=alice.headers)
    assert response.status_code == 404


def test_listing_resources_of_a_missing_entity_is_404(alice):
    response = alice.client.get(f"/api/entities/{MISSING_ID}/resources", headers=alice.headers)
    assert response.status_code == 404
