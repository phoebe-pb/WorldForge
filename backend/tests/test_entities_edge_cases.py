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


@pytest.mark.xfail(
    reason="q is interpolated straight into an ILIKE needle, so LIKE metacharacters leak through",
    strict=True,
)
def test_search_treats_like_wildcards_literally(alice, searchable_entities):
    """A bare % currently acts as a match-everything wildcard.

    entities.py:61 builds the needle as f"%{q}%" without escaping, so % and _
    from user input are treated as LIKE metacharacters. Escaping them (and
    passing escape="\\\\") would make this test pass.
    """
    world, _ = searchable_entities
    assert search(alice, world, "%") == []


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


def test_delete_removes_relationships_and_their_history(alice, world_with_type):
    """Deleting an entity must clear the relationship rows that point at it.

    Relationships are seeded directly against the database because the
    relationships router is not mounted in main.py.
    """
    from app.db.session import SessionLocal
    from app.models import (
        CommitSource,
        EntityRelationship,
        EntityVersion,
        ProposalAction,
        RelationshipChangeProposal,
        RelationshipVersion,
    )

    world, entity_type = world_with_type
    source = post_entity(alice, world, entity_type["id"], name="Aragorn").json()
    target = post_entity(alice, world, entity_type["id"], name="Arwen").json()

    db = SessionLocal()
    try:
        link = EntityRelationship(
            world_id=world["id"],
            source_entity_id=source["id"],
            target_entity_id=target["id"],
            label="married to",
            created_by_id=alice.id,
            updated_by_id=alice.id,
        )
        db.add(link)
        db.flush()
        db.add(
            RelationshipVersion(
                relationship_id=link.id,
                version_no=1,
                snapshot_json={"label": "married to"},
                action_type=ProposalAction.CREATE,
                commit_source=CommitSource.DIRECT,
                saved_by_id=alice.id,
            )
        )
        db.add(
            RelationshipChangeProposal(
                world_id=world["id"],
                relationship_id=link.id,
                submitted_by_id=alice.id,
                action_type=ProposalAction.UPDATE,
                proposed_snapshot_json={"label": "estranged from"},
            )
        )
        db.commit()
        link_id = link.id
    finally:
        db.close()

    assert alice.client.delete(
        f"/api/entities/{source['id']}", headers=alice.headers
    ).status_code == 204

    db = SessionLocal()
    try:
        assert db.get(EntityRelationship, link_id) is None
        assert db.query(RelationshipVersion).filter(
            RelationshipVersion.relationship_id == link_id
        ).count() == 0
        assert db.query(RelationshipChangeProposal).filter(
            RelationshipChangeProposal.relationship_id == link_id
        ).count() == 0
        assert db.query(EntityVersion).filter(
            EntityVersion.entity_id == source["id"]
        ).count() == 0
    finally:
        db.close()

    # The far end of the relationship must survive.
    assert alice.client.get(
        f"/api/entities/{target['id']}", headers=alice.headers
    ).status_code == 200


def test_delete_entity_without_relationships_still_works(alice, world_with_type):
    world, entity_type = world_with_type
    entity = post_entity(alice, world, entity_type["id"]).json()
    assert alice.client.delete(
        f"/api/entities/{entity['id']}", headers=alice.headers
    ).status_code == 204
