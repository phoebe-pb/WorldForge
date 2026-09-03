"""Editor access requests on public_collaborate worlds, and the workspace read.

Covers the request/review flow plus /workspace and /entity-types, which back
"Speed up world workspace switching" and "Prevent stale entities while
switching worlds".
"""

import pytest

from app.models import WorldRole

MISSING_ID = "00000000-0000-0000-0000-000000000000"


def request_editor(user, world):
    return user.client.post(
        f"/api/worlds/{world['id']}/editor-requests", headers=user.headers
    )


def review(user, request_id, decision):
    return user.client.post(
        f"/api/worlds/editor-requests/{request_id}/review",
        headers=user.headers,
        json={"decision": decision},
    )


def inbox(user):
    return user.client.get("/api/notifications", headers=user.headers).json()


def add_member(world_id, user_id, role):
    from app.db.session import SessionLocal
    from app.models import WorldMember

    db = SessionLocal()
    try:
        db.add(WorldMember(world_id=world_id, user_id=user_id, role=role))
        db.commit()
    finally:
        db.close()


@pytest.fixture
def open_world(alice):
    return alice.create_world(name="Open World", visibility="public_collaborate")


# --- raising a request -------------------------------------------------------


def test_a_public_viewer_can_request_editor_access(bob, open_world):
    response = request_editor(bob, open_world)
    assert response.status_code == 201

    body = response.json()
    assert body["world_id"] == open_world["id"]
    assert body["world_name"] == open_world["name"]
    assert body["requested_by_email"] == bob.email
    assert body["status"] == "pending"


def test_the_request_notifies_owners(alice, bob, open_world):
    request_editor(bob, open_world)

    notifications = inbox(alice)
    assert len(notifications) == 1
    assert notifications[0]["type"] == "editor_access_request"
    assert bob.email in notifications[0]["body"]
    assert notifications[0]["editor_request_id"]
    assert notifications[0]["is_read"] is False


def test_all_owners_and_co_owners_are_notified(alice, bob, make_user, open_world):
    co_owner = make_user()
    add_member(open_world["id"], co_owner.id, WorldRole.CO_OWNER)

    request_editor(bob, open_world)
    assert len(inbox(alice)) == 1
    assert len(inbox(co_owner)) == 1


def test_editors_are_not_notified(alice, bob, make_user, open_world):
    editor = make_user()
    add_member(open_world["id"], editor.id, WorldRole.EDITOR)

    request_editor(bob, open_world)
    assert inbox(editor) == []


def test_requesting_twice_returns_the_same_pending_request(bob, open_world):
    first = request_editor(bob, open_world).json()
    second = request_editor(bob, open_world)

    assert second.status_code == 201
    assert second.json()["id"] == first["id"]


def test_a_duplicate_request_does_not_re_notify_owners(alice, bob, open_world):
    request_editor(bob, open_world)
    request_editor(bob, open_world)
    assert len(inbox(alice)) == 1


def test_public_view_worlds_do_not_accept_requests(alice, bob):
    world = alice.create_world(name="Read Only", visibility="public_view")
    response = request_editor(bob, world)
    assert response.status_code == 400
    assert "public collaborate" in response.json()["detail"]


def test_outsiders_cannot_request_on_a_private_world(alice, bob):
    world = alice.create_world(visibility="private")
    assert request_editor(bob, world).status_code == 403


def test_a_viewer_member_of_a_private_world_gets_a_clear_error(alice, bob):
    world = alice.create_world(visibility="private")
    add_member(world["id"], bob.id, WorldRole.VIEWER)
    assert request_editor(bob, world).status_code == 400


@pytest.mark.parametrize("role", [WorldRole.EDITOR, WorldRole.CO_OWNER, WorldRole.OWNER])
def test_non_viewers_cannot_request_editor_access(alice, bob, open_world, role):
    add_member(open_world["id"], bob.id, role)
    assert request_editor(bob, open_world).status_code == 403


def test_requesting_requires_authentication(client, open_world):
    assert client.post(f"/api/worlds/{open_world['id']}/editor-requests").status_code == 401


# --- reviewing a request -----------------------------------------------------


def test_approval_grants_editor_membership(alice, bob, open_world):
    request_id = request_editor(bob, open_world).json()["id"]
    response = review(alice, request_id, "approved")

    assert response.status_code == 200
    assert response.json()["status"] == "approved"

    detail = bob.client.get(f"/api/worlds/{open_world['id']}", headers=bob.headers).json()
    assert detail["role"] == WorldRole.EDITOR.value


def test_approval_lets_the_requester_submit_entity_proposals(alice, bob, open_world):
    request_id = request_editor(bob, open_world).json()["id"]
    before = bob.client.get(
        f"/api/worlds/{open_world['id']}/entity-types", headers=bob.headers
    ).json()

    review(alice, request_id, "approved")

    proposal = bob.client.post(
        "/api/proposals/entities",
        headers=bob.headers,
        json={
            "world_id": open_world["id"],
            "entity_id": None,
            "entity_type_id": before[0]["id"],
            "name": "Contributed",
            "summary": "",
            "body": "",
            "attributes": {},
            "action_type": "create",
        },
    )
    assert proposal.status_code == 201
    assert proposal.json()["status"] == "pending"


def test_rejection_grants_nothing(alice, bob, open_world):
    request_id = request_editor(bob, open_world).json()["id"]
    assert review(alice, request_id, "rejected").json()["status"] == "rejected"

    detail = bob.client.get(f"/api/worlds/{open_world['id']}", headers=bob.headers).json()
    assert detail["role"] == WorldRole.VIEWER.value


def test_review_notifies_the_requester(alice, bob, open_world):
    request_id = request_editor(bob, open_world).json()["id"]
    review(alice, request_id, "approved")

    notifications = inbox(bob)
    assert notifications[0]["type"] == "editor_access_request_reviewed"
    assert "approved" in notifications[0]["title"]


def test_rejection_notifies_the_requester(alice, bob, open_world):
    request_id = request_editor(bob, open_world).json()["id"]
    review(alice, request_id, "rejected")
    assert "rejected" in inbox(bob)[0]["title"]


def test_review_clears_the_reviewer_notification(alice, bob, open_world):
    request_id = request_editor(bob, open_world).json()["id"]
    assert [n for n in inbox(alice) if not n["is_read"]]

    review(alice, request_id, "approved")
    assert [n for n in inbox(alice) if not n["is_read"]] == []


def test_a_request_can_only_be_reviewed_once(alice, bob, open_world):
    request_id = request_editor(bob, open_world).json()["id"]
    assert review(alice, request_id, "approved").status_code == 200

    second = review(alice, request_id, "rejected")
    assert second.status_code == 400
    assert "already been reviewed" in second.json()["detail"]


def test_editors_cannot_review(alice, bob, make_user, open_world):
    editor = make_user()
    add_member(open_world["id"], editor.id, WorldRole.EDITOR)
    request_id = request_editor(bob, open_world).json()["id"]

    assert review(editor, request_id, "approved").status_code == 403


def test_the_requester_cannot_approve_themselves(bob, open_world):
    request_id = request_editor(bob, open_world).json()["id"]
    assert review(bob, request_id, "approved").status_code == 403


def test_co_owners_can_review(alice, bob, make_user, open_world):
    co_owner = make_user()
    add_member(open_world["id"], co_owner.id, WorldRole.CO_OWNER)
    request_id = request_editor(bob, open_world).json()["id"]

    assert review(co_owner, request_id, "approved").status_code == 200


def test_reviewing_an_unknown_request_is_404(alice):
    assert review(alice, MISSING_ID, "approved").status_code == 404


@pytest.mark.parametrize("decision", ["pending", "maybe", ""])
def test_only_approved_or_rejected_are_valid_decisions(alice, bob, open_world, decision):
    request_id = request_editor(bob, open_world).json()["id"]
    assert review(alice, request_id, decision).status_code == 422


def test_reviewing_requires_authentication(client, alice, bob, open_world):
    request_id = request_editor(bob, open_world).json()["id"]
    response = client.post(
        f"/api/worlds/editor-requests/{request_id}/review", json={"decision": "approved"}
    )
    assert response.status_code == 401


def test_a_rejected_requester_can_ask_again(alice, bob, open_world):
    """There is no cooldown, so a rejected viewer can immediately re-apply."""
    first = request_editor(bob, open_world).json()["id"]
    review(alice, first, "rejected")

    second = request_editor(bob, open_world)
    assert second.status_code == 201
    assert second.json()["id"] != first


# --- workspace and entity types ---------------------------------------------


def test_workspace_returns_types_and_entities_together(alice, world_with_type):
    world, entity_type = world_with_type
    alice.client.post(
        "/api/entities",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "entity_type_id": entity_type["id"],
            "name": "Rivendell",
            "summary": "an elven refuge",
            "body": "",
            "attributes": {},
        },
    )

    body = alice.client.get(
        f"/api/worlds/{world['id']}/workspace", headers=alice.headers
    ).json()

    assert [e["name"] for e in body["entities"]] == ["Rivendell"]
    assert entity_type["id"] in [t["id"] for t in body["entity_types"]]


def test_workspace_never_mixes_two_worlds(alice, world_with_type):
    """Backs "Prevent stale entities while switching worlds"."""
    world, entity_type = world_with_type
    alice.client.post(
        "/api/entities",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "entity_type_id": entity_type["id"],
            "name": "Rivendell",
            "summary": "",
            "body": "",
            "attributes": {},
        },
    )
    other = alice.create_world(name="Other World")

    body = alice.client.get(
        f"/api/worlds/{other['id']}/workspace", headers=alice.headers
    ).json()
    assert body["entities"] == []
    assert body["entity_types"], "the new world still has its own seeded types"


def test_workspace_is_readable_by_public_viewers(alice, bob):
    world = alice.create_world(visibility="public_view")
    assert bob.client.get(
        f"/api/worlds/{world['id']}/workspace", headers=bob.headers
    ).status_code == 200


def test_workspace_is_closed_to_outsiders(alice, bob):
    world = alice.create_world(visibility="private")
    assert bob.client.get(
        f"/api/worlds/{world['id']}/workspace", headers=bob.headers
    ).status_code == 403


def test_workspace_requires_authentication(alice):
    world = alice.create_world()
    assert alice.client.get(f"/api/worlds/{world['id']}/workspace").status_code == 401


def test_new_worlds_are_seeded_with_predefined_types(alice):
    world = alice.create_world()
    types = alice.client.get(
        f"/api/worlds/{world['id']}/entity-types", headers=alice.headers
    ).json()
    assert len(types) > 1
    assert all(t["world_id"] == world["id"] for t in types)


def test_owners_can_add_a_custom_entity_type(alice):
    world = alice.create_world()
    response = alice.client.post(
        f"/api/worlds/{world['id']}/entity-types",
        headers=alice.headers,
        json={"name": "Artifact", "description": "", "layer_order": 0, "field_schema": {}},
    )
    assert response.status_code == 201
    assert response.json()["name"] == "Artifact"

    names = [
        t["name"]
        for t in alice.client.get(
            f"/api/worlds/{world['id']}/entity-types", headers=alice.headers
        ).json()
    ]
    assert "Artifact" in names


def test_editors_cannot_add_entity_types(alice, bob):
    world = alice.create_world()
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    response = bob.client.post(
        f"/api/worlds/{world['id']}/entity-types",
        headers=bob.headers,
        json={"name": "Artifact", "description": "", "layer_order": 0, "field_schema": {}},
    )
    assert response.status_code == 403


@pytest.mark.xfail(
    reason="create_entity_type only reads payload.name; description, layer_order and "
    "field_schema are accepted by the schema and then discarded",
    strict=True,
)
def test_custom_entity_type_keeps_its_field_schema(alice):
    world = alice.create_world()
    response = alice.client.post(
        f"/api/worlds/{world['id']}/entity-types",
        headers=alice.headers,
        json={
            "name": "Artifact",
            "description": "A magical object",
            "layer_order": 3,
            "field_schema": {"power": {"data_type": "text", "required": True}},
        },
    )
    body = response.json()
    assert body["description"] == "A magical object"
    assert body["layer_order"] == 3
    assert body["field_schema"] != {}
