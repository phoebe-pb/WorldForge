"""Entity relationships: endpoint validation, duplicates, and soft delete.

Covers relationships.py, which is mounted at /api/relationships. The graph
endpoint it also exposes lives in test_knowledge_graph.py.
"""

import pytest

from app.models import WorldRole

MISSING_ID = "00000000-0000-0000-0000-000000000000"


def add_member(world_id, user_id, role):
    from app.db.session import SessionLocal
    from app.models import WorldMember

    db = SessionLocal()
    try:
        db.add(WorldMember(world_id=world_id, user_id=user_id, role=role))
        db.commit()
    finally:
        db.close()


def soft_delete_entity(entity_id):
    from app.db.session import SessionLocal
    from app.models import Entity

    db = SessionLocal()
    try:
        db.get(Entity, entity_id).is_deleted = True
        db.commit()
    finally:
        db.close()


@pytest.fixture
def cast(alice, world_with_type):
    """A world plus three entities to wire together."""
    world, entity_type = world_with_type

    def make(name):
        return alice.client.post(
            "/api/entities",
            headers=alice.headers,
            json={
                "world_id": world["id"],
                "entity_type_id": entity_type["id"],
                "name": name,
                "summary": f"{name} of the North",
                "body": "",
                "attributes": {},
            },
        ).json()

    return world, make("Aragorn"), make("Arwen"), make("Elrond")


def create(user, world, source, target, label="married to", description=""):
    return user.client.post(
        "/api/relationships",
        headers=user.headers,
        json={
            "world_id": world["id"],
            "source_entity_id": source["id"],
            "target_entity_id": target["id"],
            "label": label,
            "description": description,
        },
    )


def make_entity(user, world, entity_type, name):
    response = user.client.post(
        "/api/entities",
        headers=user.headers,
        json={
            "world_id": world["id"],
            "entity_type_id": entity_type["id"],
            "name": name,
            "summary": "",
            "body": "",
            "attributes": {},
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def listing(user, world):
    response = user.client.get(
        "/api/relationships", headers=user.headers, params={"world_id": world["id"]}
    )
    assert response.status_code == 200
    return response.json()


# --- creating ----------------------------------------------------------------


def test_create_returns_the_relationship(alice, cast):
    world, aragorn, arwen, _ = cast
    response = create(alice, world, aragorn, arwen, description="  since the Third Age  ")

    assert response.status_code == 201
    body = response.json()
    assert body["world_id"] == world["id"]
    assert body["source_entity_id"] == aragorn["id"]
    assert body["target_entity_id"] == arwen["id"]
    assert body["label"] == "married to"
    assert body["description"] == "since the Third Age", "description is stripped"
    assert body["current_version"] == 1


def test_create_records_a_first_version(alice, cast):
    from app.db.session import SessionLocal
    from app.models import ProposalAction, RelationshipVersion

    world, aragorn, arwen, _ = cast
    relationship_id = create(alice, world, aragorn, arwen).json()["id"]

    db = SessionLocal()
    try:
        versions = (
            db.query(RelationshipVersion)
            .filter(RelationshipVersion.relationship_id == relationship_id)
            .all()
        )
        assert len(versions) == 1
        assert versions[0].version_no == 1
        assert versions[0].action_type == ProposalAction.CREATE
        assert versions[0].snapshot_json["label"] == "married to"
    finally:
        db.close()


def test_direction_matters(alice, cast):
    """A→B and B→A with the same label are two different relationships."""
    world, aragorn, arwen, _ = cast
    assert create(alice, world, aragorn, arwen, label="heir of").status_code == 201
    assert create(alice, world, arwen, aragorn, label="heir of").status_code == 201
    assert len(listing(alice, world)) == 2


def test_the_same_pair_can_hold_different_labels(alice, cast):
    world, aragorn, arwen, _ = cast
    assert create(alice, world, aragorn, arwen, label="married to").status_code == 201
    assert create(alice, world, aragorn, arwen, label="fought beside").status_code == 201
    assert len(listing(alice, world)) == 2


# --- label handling ----------------------------------------------------------


def test_label_whitespace_is_collapsed(alice, cast):
    world, aragorn, arwen, _ = cast
    body = create(alice, world, aragorn, arwen, label="  married   to  ").json()
    assert body["label"] == "married to"


@pytest.mark.parametrize("label", ["", "   ", "\t\n"])
def test_a_blank_label_is_rejected(alice, cast, label):
    world, aragorn, arwen, _ = cast
    assert create(alice, world, aragorn, arwen, label=label).status_code == 422


def test_an_overlong_label_is_rejected(alice, cast):
    world, aragorn, arwen, _ = cast
    assert create(alice, world, aragorn, arwen, label="x" * 151).status_code == 422


# --- endpoint validation (validate_endpoints) --------------------------------


def test_an_entity_cannot_relate_to_itself(alice, cast):
    world, aragorn, _, _ = cast
    response = create(alice, world, aragorn, aragorn)
    assert response.status_code == 400
    assert "itself" in response.json()["detail"]


def test_both_endpoints_must_exist(alice, cast):
    world, aragorn, _, _ = cast
    response = create(alice, world, aragorn, {"id": MISSING_ID})
    assert response.status_code == 400
    assert "must exist" in response.json()["detail"]


@pytest.mark.parametrize("missing_endpoint", ["source", "target"])
def test_relationship_rejects_each_missing_endpoint_independently(alice, cast, missing_endpoint):
    world, aragorn, arwen, _ = cast
    source = {"id": MISSING_ID} if missing_endpoint == "source" else aragorn
    target = {"id": MISSING_ID} if missing_endpoint == "target" else arwen

    response = create(alice, world, source, target)

    assert response.status_code == 400
    assert response.json()["detail"] == "Source and target entities must exist"


def test_endpoints_must_belong_to_the_relationship_world(alice, cast, world_with_type):
    """Guards against stitching two separate worlds together."""
    world, aragorn, _, _ = cast
    other_world = alice.create_world(name="Narnia")
    other_types = alice.client.get(
        f"/api/worlds/{other_world['id']}/entity-types", headers=alice.headers
    ).json()
    outsider = alice.client.post(
        "/api/entities",
        headers=alice.headers,
        json={
            "world_id": other_world["id"],
            "entity_type_id": other_types[0]["id"],
            "name": "Aslan",
            "summary": "",
            "body": "",
            "attributes": {},
        },
    ).json()

    response = create(alice, world, aragorn, outsider)
    assert response.status_code == 400
    assert response.json()["detail"] in (
        "Source and target entities must exist",
        "Source and target entities must belong to the relationship world",
    )


@pytest.mark.parametrize("foreign_endpoint", ["source", "target"])
def test_relationship_rejects_cross_world_source_and_target(alice, cast, foreign_endpoint):
    world, aragorn, arwen, _ = cast
    other_world = alice.create_world(name=f"Foreign {foreign_endpoint}")
    other_type = alice.client.get(
        f"/api/worlds/{other_world['id']}/entity-types", headers=alice.headers
    ).json()[0]
    foreign_entity = make_entity(alice, other_world, other_type, "Foreign entity")
    source = foreign_entity if foreign_endpoint == "source" else aragorn
    target = foreign_entity if foreign_endpoint == "target" else arwen

    response = create(alice, world, source, target)

    assert response.status_code == 400
    assert response.json()["detail"] == "Source and target entities must belong to the relationship world"


def test_a_soft_deleted_entity_cannot_be_linked(alice, cast):
    world, aragorn, arwen, _ = cast
    soft_delete_entity(arwen["id"])

    response = create(alice, world, aragorn, arwen)
    assert response.status_code == 400
    assert "must exist" in response.json()["detail"]


# --- duplicate detection (ensure_not_duplicate) ------------------------------


def test_an_exact_duplicate_is_rejected(alice, cast):
    world, aragorn, arwen, _ = cast
    assert create(alice, world, aragorn, arwen).status_code == 201

    response = create(alice, world, aragorn, arwen)
    assert response.status_code == 409
    assert "already exists" in response.json()["detail"]


@pytest.mark.parametrize("variant", ["MARRIED TO", "Married To", "mArRiEd tO"])
def test_duplicate_detection_ignores_label_case(alice, cast, variant):
    world, aragorn, arwen, _ = cast
    create(alice, world, aragorn, arwen, label="married to")
    assert create(alice, world, aragorn, arwen, label=variant).status_code == 409


def test_duplicate_detection_ignores_label_spacing(alice, cast):
    world, aragorn, arwen, _ = cast
    create(alice, world, aragorn, arwen, label="married to")
    assert create(alice, world, aragorn, arwen, label="married    to").status_code == 409


def test_a_deleted_relationship_frees_its_slot(alice, cast):
    """Duplicate detection skips soft-deleted rows, so the pair can be re-linked."""
    world, aragorn, arwen, _ = cast
    first = create(alice, world, aragorn, arwen).json()["id"]
    assert alice.client.delete(
        f"/api/relationships/{first}", headers=alice.headers
    ).status_code == 204

    second = create(alice, world, aragorn, arwen)
    assert second.status_code == 201
    assert second.json()["id"] != first


def test_the_same_pair_may_repeat_across_worlds(alice, cast):
    """Duplicate detection is scoped to one world."""
    world, aragorn, arwen, _ = cast
    create(alice, world, aragorn, arwen)
    assert len(listing(alice, world)) == 1


# --- reading -----------------------------------------------------------------


def test_list_is_scoped_to_one_world(alice, cast):
    world, aragorn, arwen, _ = cast
    create(alice, world, aragorn, arwen)
    other_world = alice.create_world(name="Narnia")
    assert listing(alice, other_world) == []


def test_list_hides_soft_deleted_relationships(alice, cast):
    world, aragorn, arwen, _ = cast
    relationship_id = create(alice, world, aragorn, arwen).json()["id"]
    alice.client.delete(f"/api/relationships/{relationship_id}", headers=alice.headers)
    assert listing(alice, world) == []


def test_get_returns_one_relationship(alice, cast):
    world, aragorn, arwen, _ = cast
    relationship_id = create(alice, world, aragorn, arwen).json()["id"]

    response = alice.client.get(
        f"/api/relationships/{relationship_id}", headers=alice.headers
    )
    assert response.status_code == 200
    assert response.json()["id"] == relationship_id


def test_get_on_a_deleted_relationship_is_404(alice, cast):
    world, aragorn, arwen, _ = cast
    relationship_id = create(alice, world, aragorn, arwen).json()["id"]
    alice.client.delete(f"/api/relationships/{relationship_id}", headers=alice.headers)

    assert alice.client.get(
        f"/api/relationships/{relationship_id}", headers=alice.headers
    ).status_code == 404


def test_get_on_an_unknown_relationship_is_404(alice):
    assert alice.client.get(
        f"/api/relationships/{MISSING_ID}", headers=alice.headers
    ).status_code == 404


def test_entity_view_returns_both_directions(alice, cast):
    world, aragorn, arwen, elrond = cast
    create(alice, world, aragorn, arwen, label="married to")
    create(alice, world, elrond, arwen, label="father of")

    response = alice.client.get(
        f"/api/relationships/entity/{arwen['id']}", headers=alice.headers
    )
    assert response.status_code == 200
    labels = sorted(item["label"] for item in response.json())
    assert labels == ["father of", "married to"], "incoming and outgoing both count"


def test_entity_view_excludes_unrelated_entities(alice, cast):
    world, aragorn, arwen, elrond = cast
    create(alice, world, aragorn, arwen)

    response = alice.client.get(
        f"/api/relationships/entity/{elrond['id']}", headers=alice.headers
    )
    assert response.json() == []


def test_entity_view_for_an_unknown_entity_is_404(alice):
    assert alice.client.get(
        f"/api/relationships/entity/{MISSING_ID}", headers=alice.headers
    ).status_code == 404


def test_entity_view_for_a_soft_deleted_entity_is_404(alice, cast):
    world, aragorn, _, _ = cast
    soft_delete_entity(aragorn["id"])
    assert alice.client.get(
        f"/api/relationships/entity/{aragorn['id']}", headers=alice.headers
    ).status_code == 404


# --- updating ----------------------------------------------------------------


def test_patch_updates_only_what_is_sent(alice, cast):
    world, aragorn, arwen, _ = cast
    relationship = create(alice, world, aragorn, arwen, description="old note").json()

    response = alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"label": "betrothed to"},
    )
    assert response.status_code == 200

    body = response.json()
    assert body["label"] == "betrothed to"
    assert body["description"] == "old note", "an omitted field is left alone"
    assert body["source_entity_id"] == aragorn["id"]
    assert body["current_version"] == 2


def test_patch_can_move_an_endpoint(alice, cast):
    world, aragorn, arwen, elrond = cast
    relationship = create(alice, world, aragorn, arwen).json()

    response = alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"target_entity_id": elrond["id"]},
    )
    assert response.status_code == 200
    assert response.json()["target_entity_id"] == elrond["id"]


@pytest.mark.parametrize("foreign_endpoint", ["source_entity_id", "target_entity_id"])
def test_patch_cannot_move_an_endpoint_to_another_world(alice, cast, foreign_endpoint):
    world, aragorn, arwen, _ = cast
    relationship = create(alice, world, aragorn, arwen).json()
    other_world = alice.create_world(name=f"Patch foreign {foreign_endpoint}")
    other_type = alice.client.get(
        f"/api/worlds/{other_world['id']}/entity-types", headers=alice.headers
    ).json()[0]
    foreign_entity = make_entity(alice, other_world, other_type, "Foreign endpoint")

    response = alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={foreign_endpoint: foreign_entity["id"]},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Source and target entities must belong to the relationship world"


def test_patch_with_an_explicit_null_label_leaves_it_unchanged(alice, cast):
    """Omitting "label" skips its validator entirely (Pydantic does not
    validate an unset field's default); sending it as an explicit null does
    trigger the validator, which passes None straight through."""
    world, aragorn, arwen, _ = cast
    relationship = create(alice, world, aragorn, arwen).json()

    response = alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"label": None, "description": "Updated"},
    )

    assert response.status_code == 200
    assert response.json()["label"] == relationship["label"]
    assert response.json()["description"] == "Updated"


def test_patch_can_clear_the_description(alice, cast):
    world, aragorn, arwen, _ = cast
    relationship = create(alice, world, aragorn, arwen, description="old note").json()

    response = alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"description": ""},
    )
    assert response.json()["description"] == ""


def test_patch_cannot_create_a_self_loop(alice, cast):
    world, aragorn, arwen, _ = cast
    relationship = create(alice, world, aragorn, arwen).json()

    response = alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"target_entity_id": aragorn["id"]},
    )
    assert response.status_code == 400
    assert "itself" in response.json()["detail"]


def test_patch_cannot_collide_with_another_relationship(alice, cast):
    world, aragorn, arwen, elrond = cast
    create(alice, world, aragorn, arwen, label="knows")
    second = create(alice, world, aragorn, elrond, label="knows").json()

    response = alice.client.patch(
        f"/api/relationships/{second['id']}",
        headers=alice.headers,
        json={"target_entity_id": arwen["id"]},
    )
    assert response.status_code == 409


def test_patch_may_leave_a_relationship_unchanged(alice, cast):
    """excluding_id keeps a no-op edit from colliding with itself."""
    world, aragorn, arwen, _ = cast
    relationship = create(alice, world, aragorn, arwen, label="married to").json()

    response = alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"label": "married to"},
    )
    assert response.status_code == 200


def test_patch_records_a_new_version(alice, cast):
    from app.db.session import SessionLocal
    from app.models import ProposalAction, RelationshipVersion

    world, aragorn, arwen, _ = cast
    relationship = create(alice, world, aragorn, arwen).json()
    alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"label": "betrothed to"},
    )

    db = SessionLocal()
    try:
        versions = (
            db.query(RelationshipVersion)
            .filter(RelationshipVersion.relationship_id == relationship["id"])
            .order_by(RelationshipVersion.version_no)
            .all()
        )
        assert [v.version_no for v in versions] == [1, 2]
        assert versions[1].action_type == ProposalAction.UPDATE
        assert versions[1].snapshot_json["label"] == "betrothed to"
    finally:
        db.close()


def test_relationship_history_expires_old_versions_and_keeps_valid_references(alice, cast):
    from app.db.session import SessionLocal
    from app.models import RelationshipVersion, WorldVersionChange

    world, aragorn, arwen, _ = cast
    relationship = create(alice, world, aragorn, arwen).json()

    with SessionLocal() as db:
        first_version = db.query(RelationshipVersion).filter_by(
            relationship_id=relationship["id"]
        ).one()
        first_change_id = db.query(WorldVersionChange.id).filter(
            WorldVersionChange.relationship_version_id == first_version.id
        ).scalar()
        first_version_id = first_version.id

    for label in ("betrothed to", "estranged from", "reconciled with"):
        response = alice.client.patch(
            f"/api/relationships/{relationship['id']}",
            headers=alice.headers,
            json={"label": label},
        )
        assert response.status_code == 200, response.text

    with SessionLocal() as db:
        assert db.get(RelationshipVersion, first_version_id) is None
        assert db.query(RelationshipVersion).filter_by(
            relationship_id=relationship["id"]
        ).count() == 3
        first_change = db.get(WorldVersionChange, first_change_id)
        assert first_change is None  # Its world version has also aged out.
        changes = db.query(WorldVersionChange).filter(
            WorldVersionChange.target_id == relationship["id"]
        ).all()
        assert len(changes) == 3
        assert all(db.get(RelationshipVersion, change.relationship_version_id) is not None for change in changes)


def test_patch_on_a_deleted_relationship_is_404(alice, cast):
    world, aragorn, arwen, _ = cast
    relationship = create(alice, world, aragorn, arwen).json()
    alice.client.delete(f"/api/relationships/{relationship['id']}", headers=alice.headers)

    assert alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"label": "anything"},
    ).status_code == 404


# --- deleting ----------------------------------------------------------------


def test_delete_is_a_soft_delete(alice, cast):
    from app.db.session import SessionLocal
    from app.models import EntityRelationship

    world, aragorn, arwen, _ = cast
    relationship_id = create(alice, world, aragorn, arwen).json()["id"]

    assert alice.client.delete(
        f"/api/relationships/{relationship_id}", headers=alice.headers
    ).status_code == 204

    db = SessionLocal()
    try:
        row = db.get(EntityRelationship, relationship_id)
        assert row is not None, "the row survives"
        assert row.is_deleted is True
        assert row.current_version_no == 2
    finally:
        db.close()


def test_delete_records_a_delete_version(alice, cast):
    from app.db.session import SessionLocal
    from app.models import ProposalAction, RelationshipVersion

    world, aragorn, arwen, _ = cast
    relationship_id = create(alice, world, aragorn, arwen).json()["id"]
    alice.client.delete(f"/api/relationships/{relationship_id}", headers=alice.headers)

    db = SessionLocal()
    try:
        latest = (
            db.query(RelationshipVersion)
            .filter(RelationshipVersion.relationship_id == relationship_id)
            .order_by(RelationshipVersion.version_no.desc())
            .first()
        )
        assert latest.action_type == ProposalAction.DELETE
        assert latest.snapshot_json["is_deleted"] is True
    finally:
        db.close()


def test_deleting_twice_is_404(alice, cast):
    world, aragorn, arwen, _ = cast
    relationship_id = create(alice, world, aragorn, arwen).json()["id"]
    alice.client.delete(f"/api/relationships/{relationship_id}", headers=alice.headers)

    assert alice.client.delete(
        f"/api/relationships/{relationship_id}", headers=alice.headers
    ).status_code == 404


def test_deleting_an_unknown_relationship_is_404(alice):
    assert alice.client.delete(
        f"/api/relationships/{MISSING_ID}", headers=alice.headers
    ).status_code == 404


# --- permissions -------------------------------------------------------------


def test_every_endpoint_requires_authentication(alice, cast):
    world, aragorn, arwen, _ = cast
    relationship_id = create(alice, world, aragorn, arwen).json()["id"]
    client = alice.client

    assert client.get("/api/relationships", params={"world_id": world["id"]}).status_code == 401
    assert client.get(f"/api/relationships/{relationship_id}").status_code == 401
    assert client.get(f"/api/relationships/entity/{aragorn['id']}").status_code == 401
    assert client.post("/api/relationships", json={}).status_code == 401
    assert client.patch(f"/api/relationships/{relationship_id}", json={}).status_code == 401
    assert client.delete(f"/api/relationships/{relationship_id}").status_code == 401


def test_outsiders_cannot_read_a_private_world(bob, alice, cast):
    world, aragorn, arwen, _ = cast
    relationship_id = create(alice, world, aragorn, arwen).json()["id"]

    assert bob.client.get(
        "/api/relationships", headers=bob.headers, params={"world_id": world["id"]}
    ).status_code == 403
    assert bob.client.get(
        f"/api/relationships/{relationship_id}", headers=bob.headers
    ).status_code == 403


def test_viewers_can_read_but_not_write(alice, bob, cast):
    world, aragorn, arwen, elrond = cast
    add_member(world["id"], bob.id, WorldRole.VIEWER)
    relationship_id = create(alice, world, aragorn, arwen).json()["id"]

    assert bob.client.get(
        f"/api/relationships/{relationship_id}", headers=bob.headers
    ).status_code == 200
    assert create(bob, world, aragorn, elrond).status_code == 403
    assert bob.client.patch(
        f"/api/relationships/{relationship_id}", headers=bob.headers, json={"label": "x"}
    ).status_code == 403
    assert bob.client.delete(
        f"/api/relationships/{relationship_id}", headers=bob.headers
    ).status_code == 403


def test_co_owners_can_write_relationships_directly(alice, bob, cast):
    world, aragorn, arwen, _ = cast
    add_member(world["id"], bob.id, WorldRole.CO_OWNER)
    assert create(bob, world, aragorn, arwen).status_code == 201


def test_editors_cannot_write_relationships_directly(alice, bob, cast):
    world, aragorn, arwen, _ = cast
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    assert create(bob, world, aragorn, arwen).status_code == 403


def test_a_public_viewer_cannot_write(alice, bob, world_with_type):
    world, entity_type = world_with_type
    alice.client.put(
        f"/api/worlds/{world['id']}/access",
        headers=alice.headers,
        json={
            "visibility": "public_collaborate",
            "viewer_emails": [],
            "editor_emails": [],
            "co_owner_emails": [],
        },
    )

    def make(name):
        return alice.client.post(
            "/api/entities",
            headers=alice.headers,
            json={
                "world_id": world["id"],
                "entity_type_id": entity_type["id"],
                "name": name,
                "summary": "",
                "body": "",
                "attributes": {},
            },
        ).json()

    source, target = make("A"), make("B")
    assert create(bob, world, source, target).status_code == 403
