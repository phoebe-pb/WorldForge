"""World access management: invitations, membership, and visibility modes.

Covers the worlds.py surface added in "Add personnel invitation notifications
flow", "Separate current access from invitations", and "Split public world
access modes".
"""

import pytest

from app.models import WorldRole


def get_access(user, world):
    return user.client.get(f"/api/worlds/{world['id']}/access", headers=user.headers)


def put_access(user, world, visibility="private", **emails):
    payload = {
        "visibility": visibility,
        "viewer_emails": [],
        "editor_emails": [],
        "co_owner_emails": [],
    }
    payload.update(emails)
    return user.client.put(
        f"/api/worlds/{world['id']}/access", headers=user.headers, json=payload
    )


def pending_emails(access_body):
    return sorted(item["email"] for item in access_body["pending_invitations"])


def member_emails(access_body):
    return sorted(item["email"] for item in access_body["members"])


# --- inviting on world creation ---------------------------------------------


def test_creator_is_the_only_member_of_a_new_world(alice):
    world = alice.create_world()
    body = get_access(alice, world).json()

    assert member_emails(body) == [alice.email]
    assert body["members"][0]["role"] == WorldRole.OWNER.value
    assert body["pending_invitations"] == []


def test_invited_users_start_as_pending_not_members(alice, bob):
    world = alice.create_world(visibility="private_group", editor_emails=[bob.email])
    body = get_access(alice, world).json()

    assert member_emails(body) == [alice.email], "an invite must not grant access on its own"
    assert pending_emails(body) == [bob.email]
    assert body["pending_invitations"][0]["role"] == WorldRole.EDITOR.value
    assert body["pending_invitations"][0]["status"] == "pending"


def test_invited_user_cannot_see_the_world_before_accepting(alice, bob):
    world = alice.create_world(visibility="private_group", editor_emails=[bob.email])
    assert bob.client.get(f"/api/worlds/{world['id']}", headers=bob.headers).status_code == 403


def test_inviting_viewers_is_rejected(alice):
    response = alice.client.post(
        "/api/worlds",
        headers=alice.headers,
        json={
            "name": "World",
            "description": "Access-control fixture",
            "visibility": "private_group",
            "viewer_emails": ["nobody@test.com"],
            "editor_emails": [],
            "co_owner_emails": [],
        },
    )
    assert response.status_code == 400
    assert "Viewer access is derived from public visibility" in response.json()["detail"]


def test_invite_email_matching_is_case_insensitive(alice, bob):
    world = alice.create_world(visibility="private_group", editor_emails=[bob.email.upper()])
    assert pending_emails(get_access(alice, world).json()) == [bob.email]


def test_editor_and_co_owner_roles_can_be_invited_at_once(alice, make_user):
    editor, co_owner = make_user(), make_user()
    world = alice.create_world(
        visibility="private_group",
        editor_emails=[editor.email],
        co_owner_emails=[co_owner.email],
    )
    body = get_access(alice, world).json()

    by_email = {item["email"]: item["role"] for item in body["pending_invitations"]}
    assert by_email == {
        editor.email: WorldRole.EDITOR.value,
        co_owner.email: WorldRole.CO_OWNER.value,
    }


def test_public_collaborate_world_can_invite_and_accept_a_co_owner(alice, bob):
    world = alice.create_world(
        visibility="public_collaborate",
        co_owner_emails=[bob.email],
    )
    access = get_access(alice, world).json()
    invitation = access["pending_invitations"][0]

    assert invitation["email"] == bob.email
    assert invitation["role"] == WorldRole.CO_OWNER.value
    assert bob.client.post(
        f"/api/notifications/invitations/{invitation['id']}/respond",
        headers=bob.headers,
        json={"decision": "accepted"},
    ).status_code == 204

    detail = bob.client.get(f"/api/worlds/{world['id']}", headers=bob.headers)
    assert detail.json()["role"] == WorldRole.CO_OWNER.value


def test_public_collaborate_world_can_invite_an_editor(alice, bob):
    response = alice.client.post(
        "/api/worlds",
        headers=alice.headers,
        json={
            "name": "World",
            "description": "Access-control fixture",
            "visibility": "public_collaborate",
            "viewer_emails": [],
            "editor_emails": [bob.email],
            "co_owner_emails": [],
        },
    )

    assert response.status_code == 201
    invitation = get_access(alice, response.json()).json()["pending_invitations"][0]
    assert invitation["email"] == bob.email
    assert invitation["role"] == WorldRole.EDITOR.value


def test_public_view_world_rejects_co_owner_invitations(alice, bob):
    response = alice.client.post(
        "/api/worlds",
        headers=alice.headers,
        json={
            "name": "World",
            "description": "Access-control fixture",
            "visibility": "public_view",
            "viewer_emails": [],
            "editor_emails": [],
            "co_owner_emails": [bob.email],
        },
    )

    assert response.status_code == 400
    assert "Co-owner roles require collaboration" in response.json()["detail"]


# --- GET /access separates members from invitations -------------------------


def test_access_lists_members_and_invitations_separately(alice, bob, make_user):
    invited = make_user()
    world = alice.create_world(visibility="private_group", editor_emails=[invited.email])
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    body = get_access(alice, world).json()
    assert member_emails(body) == sorted([alice.email, bob.email])
    assert pending_emails(body) == [invited.email]
    assert invited.email not in member_emails(body)


def test_access_invitation_activity_includes_pending_and_rejected_but_not_accepted(alice, make_user):
    pending_user = make_user()
    rejected_user = make_user()
    accepted_user = make_user()
    world = alice.create_world(
        visibility="private_group",
        editor_emails=[pending_user.email, rejected_user.email, accepted_user.email],
    )
    invitations = {item["email"]: item for item in get_access(alice, world).json()["pending_invitations"]}

    assert rejected_user.client.post(
        f"/api/notifications/invitations/{invitations[rejected_user.email]['id']}/respond",
        headers=rejected_user.headers,
        json={"decision": "rejected"},
    ).status_code == 204
    assert accepted_user.client.post(
        f"/api/notifications/invitations/{invitations[accepted_user.email]['id']}/respond",
        headers=accepted_user.headers,
        json={"decision": "accepted"},
    ).status_code == 204

    body = get_access(alice, world).json()
    by_email = {item["email"]: item for item in body["invitations"]}
    assert by_email[pending_user.email]["status"] == "pending"
    assert by_email[rejected_user.email]["status"] == "rejected"
    assert accepted_user.email not in by_email
    assert all(item["created_at"] for item in body["invitations"])


def test_role_email_lists_reflect_members_not_invitations(alice, bob, make_user):
    invited = make_user()
    world = alice.create_world(visibility="private_group", editor_emails=[invited.email])
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    body = get_access(alice, world).json()
    assert body["editor_emails"] == [bob.email], "pending invitees must not appear as editors"


def test_only_owners_and_co_owners_can_read_access(alice, bob):
    world = alice.create_world()
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    assert get_access(bob, world).status_code == 403

    add_member(world["id"], bob.id, WorldRole.CO_OWNER, replace=True)
    assert get_access(bob, world).status_code == 200


def test_access_requires_authentication(alice):
    world = alice.create_world()
    assert alice.client.get(f"/api/worlds/{world['id']}/access").status_code == 401


# --- PUT /access -------------------------------------------------------------


def test_put_access_changes_visibility(alice, bob):
    world = alice.create_world(visibility="private")
    assert put_access(alice, world, visibility="public_view").status_code == 200

    assert get_access(alice, world).json()["visibility"] == "public_view"
    assert bob.client.get(f"/api/worlds/{world['id']}", headers=bob.headers).status_code == 200


def test_only_the_original_owner_can_make_a_world_private(alice, bob):
    world = alice.create_world(visibility="private_group")
    add_member(world["id"], bob.id, WorldRole.CO_OWNER)

    response = bob.client.put(
        f"/api/worlds/{world['id']}/access",
        headers=bob.headers,
        json={"visibility": "private", "viewer_emails": [], "editor_emails": [], "co_owner_emails": []},
    )

    assert response.status_code == 403
    assert "Only the owner" in response.json()["detail"]


def test_put_access_adds_new_invitations(alice, bob):
    world = alice.create_world(visibility="private_group")
    assert put_access(alice, world, visibility="private_group", editor_emails=[bob.email]).status_code == 200
    assert pending_emails(get_access(alice, world).json()) == [bob.email]


def test_put_access_does_not_duplicate_a_pending_invitation(alice, bob):
    world = alice.create_world(visibility="private_group", editor_emails=[bob.email])
    put_access(alice, world, visibility="private_group", editor_emails=[bob.email])

    body = get_access(alice, world).json()
    assert len(body["pending_invitations"]) == 1


def test_reinviting_at_a_higher_role_upgrades_the_pending_invitation(alice, bob):
    world = alice.create_world(visibility="private_group", editor_emails=[bob.email])
    put_access(alice, world, visibility="private_group", co_owner_emails=[bob.email])

    body = get_access(alice, world).json()
    assert len(body["pending_invitations"]) == 1
    assert body["pending_invitations"][0]["role"] == WorldRole.CO_OWNER.value


def test_assigning_an_existing_member_a_lower_role_demotes_them_without_an_invitation(alice, bob):
    world = alice.create_world(visibility="private_group")
    add_member(world["id"], bob.id, WorldRole.CO_OWNER)

    put_access(alice, world, visibility="private_group", editor_emails=[bob.email])
    body = get_access(alice, world).json()
    assert body["pending_invitations"] == []
    assert body["editor_emails"] == [bob.email]
    assert body["co_owner_emails"] == []


def test_editors_cannot_change_access(alice, bob):
    world = alice.create_world()
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    assert put_access(bob, world, visibility="public_view").status_code == 403


def test_outsiders_cannot_change_access(alice, bob):
    world = alice.create_world(visibility="public_view")
    assert put_access(bob, world, visibility="private").status_code == 403


def test_omitting_an_email_removes_that_member(alice, bob):
    """A UI that loads /access, drops an email and PUTs it back expects removal."""
    world = alice.create_world()
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    put_access(alice, world, editor_emails=[])
    assert member_emails(get_access(alice, world).json()) == [alice.email]


def test_omitting_an_email_removes_that_member_from_a_collaborative_world(alice, bob):
    world = alice.create_world(visibility="private_group")
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    put_access(alice, world, visibility="private_group", editor_emails=[])

    assert member_emails(get_access(alice, world).json()) == [alice.email]


def test_a_co_owner_can_be_demoted_to_viewer(alice, bob):
    world = alice.create_world(visibility="private_group")
    add_member(world["id"], bob.id, WorldRole.CO_OWNER)

    response = put_access(alice, world, visibility="private_group", viewer_emails=[bob.email])

    assert response.status_code == 200, response.text
    body = get_access(alice, world).json()
    assert body["viewer_emails"] == [bob.email]
    assert body["co_owner_emails"] == []


def test_demoting_a_collaborator_to_viewer_sends_a_read_only_notification(alice, bob):
    world = alice.create_world(name="Elyria", visibility="private_group")
    add_member(world["id"], bob.id, WorldRole.CO_OWNER)

    response = put_access(alice, world, visibility="private_group", viewer_emails=[bob.email])

    assert response.status_code == 200, response.text
    notifications = bob.client.get("/api/notifications", headers=bob.headers).json()
    assert len(notifications) == 1
    notification = notifications[0]
    assert notification["type"] == "world_access_changed"
    assert notification["title"] == "You've been downgraded to viewer access"
    assert notification["body"] == "Alice downgraded your access from co-owner to viewer for Elyria."
    assert "Elyria" in notification["body"]
    assert notification["world_name"] == "Elyria"
    assert notification["created_at"]
    assert notification["invitation_id"] is None
    assert notification["editor_request_id"] is None
    assert notification["is_read"] is False

    marked_read = bob.client.post(
        f"/api/notifications/{notification['id']}/read",
        headers=bob.headers,
    )
    assert marked_read.status_code == 200
    assert marked_read.json()["is_read"] is True


def test_promoting_an_existing_member_sends_an_access_update_not_an_invitation(alice, bob):
    world = alice.create_world(name="Elyria", visibility="private_group")
    add_member(world["id"], bob.id, WorldRole.VIEWER)

    response = put_access(alice, world, visibility="private_group", co_owner_emails=[bob.email])

    assert response.status_code == 200, response.text
    notifications = bob.client.get("/api/notifications", headers=bob.headers).json()
    assert len(notifications) == 1
    notification = notifications[0]
    assert notification["type"] == "world_access_changed"
    assert notification["title"] == "You've been promoted to co-owner access"
    assert notification["body"] == "Alice promoted your access from viewer to co-owner for Elyria."
    assert notification["invitation_id"] is None
    assert get_access(alice, world).json()["pending_invitations"] == []


def test_demoting_a_non_member_to_viewer_is_rejected(alice, bob):
    world = alice.create_world(visibility="private_group")

    response = put_access(alice, world, visibility="private_group", viewer_emails=[bob.email])

    assert response.status_code == 400
    assert "Viewer access is derived from public visibility" in response.json()["detail"]


def test_the_original_owner_cannot_be_demoted_to_viewer(alice):
    world = alice.create_world(visibility="private_group")

    response = put_access(alice, world, visibility="private_group", viewer_emails=[alice.email])

    assert response.status_code == 200, response.text
    body = get_access(alice, world).json()
    assert body["members"][0]["role"] == WorldRole.OWNER.value


def test_a_co_owner_cannot_demote_or_remove_themselves(alice, bob):
    world = alice.create_world(visibility="private_group")
    add_member(world["id"], bob.id, WorldRole.CO_OWNER)

    demote_response = put_access(
        bob,
        world,
        visibility="private_group",
        viewer_emails=[bob.email],
    )
    remove_response = put_access(bob, world, visibility="private_group")

    assert demote_response.status_code == 403
    assert remove_response.status_code == 403
    body = get_access(alice, world).json()
    assert body["co_owner_emails"] == [bob.email]
    assert body["viewer_emails"] == []


def test_co_owner_can_invite_editor_and_change_editor_viewer_roles(alice, bob, make_user):
    editor = make_user()
    invited = make_user()
    world = alice.create_world(visibility="private_group")
    add_member(world["id"], bob.id, WorldRole.CO_OWNER)
    add_member(world["id"], editor.id, WorldRole.EDITOR)

    demoted = put_access(
        bob,
        world,
        visibility="private_group",
        viewer_emails=[editor.email],
        editor_emails=[invited.email],
        co_owner_emails=[bob.email],
    )

    assert demoted.status_code == 200, demoted.text
    access = get_access(alice, world).json()
    assert access["viewer_emails"] == [editor.email]
    assert pending_emails(access) == [invited.email]

    promoted = put_access(
        bob,
        world,
        visibility="private_group",
        editor_emails=[editor.email, invited.email],
        co_owner_emails=[bob.email],
    )
    assert promoted.status_code == 200, promoted.text
    assert get_access(alice, world).json()["editor_emails"] == [editor.email]


def test_co_owner_cannot_change_owner_only_access_settings(alice, bob, make_user):
    other_co_owner = make_user()
    editor = make_user()
    outsider = make_user()
    world = alice.create_world(visibility="private_group")
    add_member(world["id"], bob.id, WorldRole.CO_OWNER)
    add_member(world["id"], other_co_owner.id, WorldRole.CO_OWNER)
    add_member(world["id"], editor.id, WorldRole.EDITOR)

    unchanged_roles = {
        "editor_emails": [editor.email],
        "co_owner_emails": [bob.email, other_co_owner.email],
    }
    assert put_access(
        bob, world, visibility="public_collaborate", **unchanged_roles
    ).status_code == 403
    assert put_access(
        bob,
        world,
        visibility="private_group",
        editor_emails=[editor.email],
        co_owner_emails=[bob.email, other_co_owner.email, outsider.email],
    ).status_code == 403
    assert put_access(
        bob,
        world,
        visibility="private_group",
        editor_emails=[editor.email, other_co_owner.email],
        co_owner_emails=[bob.email],
    ).status_code == 403
    assert put_access(
        bob,
        world,
        visibility="private_group",
        co_owner_emails=[bob.email, other_co_owner.email],
    ).status_code == 403


# --- visibility modes --------------------------------------------------------


def test_private_world_is_invisible_to_outsiders(alice, bob):
    world = alice.create_world(visibility="private")
    assert bob.client.get(f"/api/worlds/{world['id']}", headers=bob.headers).status_code == 403


@pytest.mark.parametrize("visibility", ["public_view", "public_collaborate"])
def test_public_modes_are_readable_by_outsiders(alice, bob, visibility):
    world = alice.create_world(visibility=visibility)
    response = bob.client.get(f"/api/worlds/{world['id']}", headers=bob.headers)
    assert response.status_code == 200
    assert response.json()["role"] == WorldRole.VIEWER.value


@pytest.mark.parametrize("visibility", ["public_view", "public_collaborate"])
def test_neither_public_mode_grants_write_access(alice, bob, visibility):
    """public_collaborate still requires an approved editor request to write."""
    world = alice.create_world(visibility=visibility)
    response = bob.client.post(
        f"/api/worlds/{world['id']}/entity-types",
        headers=bob.headers,
        json={"name": "Sneaky", "description": "", "layer_order": 0, "field_schema": {}},
    )
    assert response.status_code == 403


def test_legacy_public_visibility_is_still_readable(alice, bob):
    """Rows written before the public_view/public_collaborate split say "public".

    init_db() rewrites those rows at startup, which normally hides this, but the
    "public" branch in PUBLIC_VISIBILITIES is still live and unreachable safely.
    """
    from app.db.session import SessionLocal
    from app.models import World

    world = alice.create_world(visibility="public_view")
    db = SessionLocal()
    try:
        legacy_world = db.get(World, world["id"])
        legacy_world.visibility = "public"
        db.commit()
        legacy_world.visibility = "public_view"
        db.commit()
    finally:
        db.close()

    assert bob.client.get(f"/api/worlds/{world['id']}", headers=bob.headers).status_code == 200


def test_legacy_public_visibility_is_normalized_to_public_collaborate(alice):
    from app.db.session import SessionLocal
    from app.models import World

    world = alice.create_world(visibility="public_view")
    with SessionLocal() as db:
        db.get(World, world["id"]).visibility = "public"
        db.commit()

    response = alice.client.get(f"/api/worlds/{world['id']}", headers=alice.headers)

    assert response.status_code == 200
    assert response.json()["visibility"] == "public_collaborate"


def test_inviting_an_unregistered_email_is_rejected(alice):
    world = alice.create_world(visibility="private_group")

    response = put_access(
        alice, world, visibility="private_group", editor_emails=["nobody@test.com"]
    )

    assert response.status_code == 400
    assert "must register" in response.json()["detail"]


def test_lowering_visibility_rejects_invitations_it_no_longer_allows(alice, bob):
    world = alice.create_world(visibility="private_group", co_owner_emails=[bob.email])
    assert pending_emails(get_access(alice, world).json()) == [bob.email]

    response = put_access(alice, world, visibility="public_view")

    assert response.status_code == 200, response.text
    body = get_access(alice, world).json()
    assert body["pending_invitations"] == []


def test_invalid_visibility_is_rejected(alice):
    world = alice.create_world()
    response = alice.client.put(
        f"/api/worlds/{world['id']}/access",
        headers=alice.headers,
        json={
            "visibility": "semi_public",
            "viewer_emails": [],
            "editor_emails": [],
            "co_owner_emails": [],
        },
    )
    assert response.status_code == 422


# --- helpers -----------------------------------------------------------------


def add_member(world_id, user_id, role, replace=False):
    from app.db.session import SessionLocal
    from app.models import WorldMember

    db = SessionLocal()
    try:
        existing = (
            db.query(WorldMember)
            .filter(WorldMember.world_id == world_id, WorldMember.user_id == user_id)
            .first()
        )
        if existing and replace:
            existing.role = role
        elif not existing:
            db.add(WorldMember(world_id=world_id, user_id=user_id, role=role))
        db.commit()
    finally:
        db.close()


# --- membership upgrades and world deletion ---------------------------------


def test_accepting_a_higher_invitation_upgrades_an_existing_member(alice, bob):
    """apply_membership promotes an existing member when the new role outranks."""
    from app.db.session import SessionLocal
    from app.models import WorldInvitation, WorldMember

    world = alice.create_world(visibility="private_group")
    add_member(world["id"], bob.id, WorldRole.VIEWER)

    db = SessionLocal()
    try:
        invitation = WorldInvitation(
            world_id=world["id"],
            invited_user_id=bob.id,
            invited_by_id=alice.id,
            role=WorldRole.CO_OWNER,
        )
        db.add(invitation)
        db.commit()
        invitation_id = invitation.id
    finally:
        db.close()

    assert bob.client.post(
        f"/api/notifications/invitations/{invitation_id}/respond",
        headers=bob.headers,
        json={"decision": "accepted"},
    ).status_code == 204

    db = SessionLocal()
    try:
        membership = (
            db.query(WorldMember)
            .filter(WorldMember.world_id == world["id"], WorldMember.user_id == bob.id)
            .one()
        )
        assert membership.role == WorldRole.CO_OWNER
    finally:
        db.close()


def test_deleting_a_world_clears_every_dependent_row(alice, bob, world_with_type):
    """delete_world hand-rolls the cascade, so each branch needs a real row."""
    from app.db.session import SessionLocal
    from app.models import (
        CommitSource,
        EntityChangeProposal,
        EntityRelationship,
        EntityVersion,
        ForumPost,
        ForumThread,
        ProposalAction,
        RelationshipChangeProposal,
        RelationshipVersion,
        WorldInvitation,
        WorldVersion,
        WorldVersionChange,
    )

    world, entity_type = world_with_type
    world_id = world["id"]

    def make_entity(name):
        return alice.client.post(
            "/api/entities",
            headers=alice.headers,
            json={
                "world_id": world_id,
                "entity_type_id": entity_type["id"],
                "name": name,
                "summary": "",
                "body": "",
                "attributes": {},
            },
        ).json()

    source = make_entity("Aragorn")
    target = make_entity("Arwen")
    put_access(alice, world, visibility="private_group", editor_emails=[bob.email])

    db = SessionLocal()
    try:
        link = EntityRelationship(
            world_id=world_id,
            source_entity_id=source["id"],
            target_entity_id=target["id"],
            label="married to",
            created_by_id=alice.id,
            updated_by_id=alice.id,
        )
        db.add(link)
        db.flush()
        relationship_proposal = RelationshipChangeProposal(
            world_id=world_id,
            relationship_id=link.id,
            submitted_by_id=alice.id,
            action_type=ProposalAction.UPDATE,
            proposed_snapshot_json={},
        )
        db.add(relationship_proposal)
        db.flush()
        db.add(
            RelationshipVersion(
                relationship_id=link.id,
                version_no=1,
                snapshot_json={},
                action_type=ProposalAction.CREATE,
                commit_source=CommitSource.DIRECT,
                approved_proposal_id=relationship_proposal.id,
                saved_by_id=alice.id,
            )
        )
        entity_proposal = EntityChangeProposal(
            world_id=world_id,
            entity_id=source["id"],
            submitted_by_id=alice.id,
            action_type=ProposalAction.UPDATE,
            proposed_snapshot_json={},
        )
        db.add(entity_proposal)
        db.flush()
        db.query(EntityVersion).filter(EntityVersion.entity_id == source["id"]).update(
            {EntityVersion.approved_proposal_id: entity_proposal.id},
            synchronize_session=False,
        )
        db.add_all([
            EntityChangeProposal(
                world_id=world_id,
                entity_id=None,
                submitted_by_id=alice.id,
                action_type=ProposalAction.CREATE,
                proposed_snapshot_json={},
            ),
            RelationshipChangeProposal(
                world_id=world_id,
                relationship_id=None,
                submitted_by_id=alice.id,
                action_type=ProposalAction.CREATE,
                proposed_snapshot_json={},
            ),
        ])
        thread = ForumThread(world_id=world_id, title="Lore talk", created_by_id=alice.id)
        db.add(thread)
        db.flush()
        db.add(ForumPost(thread_id=thread.id, author_id=alice.id, content="First post"))
        db.commit()
    finally:
        db.close()

    assert alice.client.delete(
        f"/api/worlds/{world_id}", headers=alice.headers
    ).status_code == 204

    db = SessionLocal()
    try:
        assert db.query(EntityRelationship).filter_by(world_id=world_id).count() == 0
        assert db.query(RelationshipVersion).count() == 0
        assert db.query(RelationshipChangeProposal).count() == 0
        assert db.query(EntityChangeProposal).count() == 0
        assert db.query(EntityVersion).count() == 0
        assert db.query(ForumThread).count() == 0
        assert db.query(ForumPost).count() == 0
        assert db.query(WorldInvitation).count() == 0
        assert db.query(WorldVersion).count() == 0
        assert db.query(WorldVersionChange).count() == 0
    finally:
        db.close()
