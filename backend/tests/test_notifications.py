"""Notifications and the invitation accept/decline flow.

Covers notifications.py end to end, plus the notification side effects that
worlds.py raises when invitations are created.
"""

import pytest

from app.models import InvitationStatus, WorldRole

MISSING_ID = "00000000-0000-0000-0000-000000000000"


def inbox(user):
    response = user.client.get("/api/notifications", headers=user.headers)
    assert response.status_code == 200
    return response.json()


def unread(user):
    return [n for n in inbox(user) if not n["is_read"]]


def respond(user, invitation_id, decision):
    return user.client.post(
        f"/api/notifications/invitations/{invitation_id}/respond",
        headers=user.headers,
        json={"decision": decision},
    )


@pytest.fixture
def invitation(alice, bob):
    """Alice invites Bob as an editor; returns (world, notification)."""
    world = alice.create_world(
        name="Middle Earth", visibility="private_group", editor_emails=[bob.email]
    )
    notifications = inbox(bob)
    assert len(notifications) == 1
    return world, notifications[0]


# --- listing -----------------------------------------------------------------


def test_listing_requires_authentication(client):
    assert client.get("/api/notifications").status_code == 401


def test_a_new_user_has_an_empty_inbox(alice):
    assert inbox(alice) == []


def test_an_invitation_notifies_only_the_invitee(alice, bob, invitation):
    world, notification = invitation

    assert notification["type"] == "world_invitation"
    assert world["name"] in notification["title"]
    assert notification["world_id"] == world["id"]
    assert notification["invitation_id"]
    assert notification["is_read"] is False
    assert inbox(alice) == [], "the inviter must not notify themselves"


def test_notification_body_names_the_role(alice, bob):
    alice.create_world(
        name="Middle Earth", visibility="private_group", co_owner_emails=[bob.email]
    )
    assert "co owner" in inbox(bob)[0]["body"]


def test_users_only_see_their_own_notifications(alice, bob, make_user, invitation):
    stranger = make_user()
    assert inbox(stranger) == []


def test_notifications_are_newest_first(alice, bob):
    """Timestamps are forced apart because created_at ties are not broken."""
    from datetime import datetime, timedelta

    from app.db.session import SessionLocal
    from app.models import Notification

    alice.create_world(name="First World", visibility="private_group", editor_emails=[bob.email])
    alice.create_world(name="Second World", visibility="private_group", editor_emails=[bob.email])

    db = SessionLocal()
    try:
        base = datetime(2026, 1, 1, 12, 0, 0)
        for notification in db.query(Notification).all():
            offset = 0 if "First" in notification.title else 1
            notification.created_at = base + timedelta(hours=offset)
        db.commit()
    finally:
        db.close()

    titles = [n["title"] for n in inbox(bob)]
    assert "Second World" in titles[0]
    assert "First World" in titles[1]


def test_notifications_from_the_same_second_have_no_stable_order(alice, bob):
    """created_at has second granularity on SQLite and is transaction-start on
    Postgres, so notifications raised together tie and fall back to insertion
    order - the inbox can show a newer invitation below an older one.
    """
    alice.create_world(name="First World", visibility="private_group", editor_emails=[bob.email])
    alice.create_world(name="Second World", visibility="private_group", editor_emails=[bob.email])

    notifications = inbox(bob)
    assert len(notifications) == 2
    assert len({n["created_at"] for n in notifications}) == 1, "timestamps tie"
    assert sorted(n["title"] for n in notifications) == [
        "Invitation to First World",
        "Invitation to Second World",
    ]


# --- marking read (the unread badge) ----------------------------------------


def test_marking_read_clears_it_from_the_unread_count(bob, invitation):
    _, notification = invitation
    assert len(unread(bob)) == 1

    response = bob.client.post(
        f"/api/notifications/{notification['id']}/read", headers=bob.headers
    )
    assert response.status_code == 200
    assert response.json()["is_read"] is True
    assert unread(bob) == []


def test_marking_read_twice_is_harmless(bob, invitation):
    _, notification = invitation
    for _ in range(2):
        assert bob.client.post(
            f"/api/notifications/{notification['id']}/read", headers=bob.headers
        ).status_code == 200
    assert unread(bob) == []


def test_cannot_mark_someone_elses_notification_read(alice, bob, invitation):
    _, notification = invitation
    response = alice.client.post(
        f"/api/notifications/{notification['id']}/read", headers=alice.headers
    )
    assert response.status_code == 404, "another user's notification must look absent"
    assert len(unread(bob)) == 1, "and must stay unread"


def test_marking_an_unknown_notification_read_is_404(alice):
    assert alice.client.post(
        f"/api/notifications/{MISSING_ID}/read", headers=alice.headers
    ).status_code == 404


def test_marking_read_requires_authentication(client, bob, invitation):
    _, notification = invitation
    assert client.post(f"/api/notifications/{notification['id']}/read").status_code == 401


# --- responding to an invitation ---------------------------------------------


def test_accepting_grants_membership_at_the_invited_role(alice, bob, invitation):
    world, notification = invitation
    assert respond(bob, notification["invitation_id"], "accepted").status_code == 204

    detail = bob.client.get(f"/api/worlds/{world['id']}", headers=bob.headers)
    assert detail.status_code == 200
    assert detail.json()["role"] == WorldRole.EDITOR.value


def test_accepting_moves_the_invitee_from_pending_to_member(alice, bob, invitation):
    world, notification = invitation
    respond(bob, notification["invitation_id"], "accepted")

    access = alice.client.get(
        f"/api/worlds/{world['id']}/access", headers=alice.headers
    ).json()
    assert access["pending_invitations"] == []
    assert bob.email in access["editor_emails"]


def test_declining_grants_nothing(alice, bob, invitation):
    world, notification = invitation
    assert respond(bob, notification["invitation_id"], "rejected").status_code == 204

    assert bob.client.get(
        f"/api/worlds/{world['id']}", headers=bob.headers
    ).status_code == 403

    access = alice.client.get(
        f"/api/worlds/{world['id']}/access", headers=alice.headers
    ).json()
    assert access["pending_invitations"] == []
    assert bob.email not in access["editor_emails"]


def test_responding_marks_the_invitation_notification_read(bob, invitation):
    _, notification = invitation
    respond(bob, notification["invitation_id"], "accepted")
    assert unread(bob) == []


def test_responding_notifies_the_inviter(alice, bob, invitation):
    _, notification = invitation
    respond(bob, notification["invitation_id"], "accepted")

    inviter_inbox = inbox(alice)
    assert len(inviter_inbox) == 1
    assert inviter_inbox[0]["type"] == "world_invitation_response"
    assert bob.email in inviter_inbox[0]["body"]
    assert inviter_inbox[0]["is_read"] is False


def test_declining_also_notifies_the_inviter(alice, bob, invitation):
    _, notification = invitation
    respond(bob, notification["invitation_id"], "rejected")
    assert "rejected" in inbox(alice)[0]["body"]


def test_an_invitation_can_only_be_answered_once(bob, invitation):
    _, notification = invitation
    assert respond(bob, notification["invitation_id"], "accepted").status_code == 204

    second = respond(bob, notification["invitation_id"], "rejected")
    assert second.status_code == 400
    assert "already been answered" in second.json()["detail"]


def test_only_the_invitee_can_answer(alice, bob, make_user, invitation):
    stranger = make_user()
    _, notification = invitation

    assert respond(stranger, notification["invitation_id"], "accepted").status_code == 404
    assert respond(alice, notification["invitation_id"], "accepted").status_code == 404


def test_responding_to_an_unknown_invitation_is_404(alice):
    assert respond(alice, MISSING_ID, "accepted").status_code == 404


def test_responding_requires_authentication(client, invitation):
    _, notification = invitation
    response = client.post(
        f"/api/notifications/invitations/{notification['invitation_id']}/respond",
        json={"decision": "accepted"},
    )
    assert response.status_code == 401


@pytest.mark.parametrize("decision", ["pending", "expired", "maybe", ""])
def test_only_accepted_or_rejected_are_valid_decisions(bob, invitation, decision):
    _, notification = invitation
    assert respond(bob, notification["invitation_id"], decision).status_code == 422


def test_accepting_never_downgrades_an_existing_role(alice, bob):
    """Bob is already a co-owner; accepting an editor invite must not demote him."""
    from app.db.session import SessionLocal
    from app.models import WorldMember, WorldInvitation

    world = alice.create_world(name="Middle Earth", visibility="private_group")
    db = SessionLocal()
    try:
        db.add(WorldMember(world_id=world["id"], user_id=bob.id, role=WorldRole.CO_OWNER))
        stale = WorldInvitation(
            world_id=world["id"],
            invited_user_id=bob.id,
            invited_by_id=alice.id,
            role=WorldRole.EDITOR,
            status=InvitationStatus.PENDING,
        )
        db.add(stale)
        db.commit()
        stale_id = stale.id
    finally:
        db.close()

    assert respond(bob, stale_id, "accepted").status_code == 204

    detail = bob.client.get(f"/api/worlds/{world['id']}", headers=bob.headers).json()
    assert detail["role"] == WorldRole.CO_OWNER.value


def test_deleting_a_world_clears_its_notifications(alice, bob, invitation):
    world, _ = invitation
    assert alice.client.delete(
        f"/api/worlds/{world['id']}", headers=alice.headers
    ).status_code == 204
    assert inbox(bob) == []


# --- invitation fields the notifications page renders -------------------------


def test_invitation_notification_carries_role_inviter_and_status(alice, bob, invitation):
    """The invitations list needs these to render a card without extra requests."""
    _, notification = invitation

    assert notification["invitation_status"] == InvitationStatus.PENDING.value
    assert notification["invitation_role"] == WorldRole.EDITOR.value
    assert notification["inviter_name"] == alice.display_name


def test_invitation_status_follows_the_decision(bob, invitation):
    _, notification = invitation
    respond(bob, notification["invitation_id"], "accepted")

    answered = [n for n in inbox(bob) if n["type"] == "world_invitation"][0]
    assert answered["invitation_status"] == InvitationStatus.ACCEPTED.value


def test_declined_invitation_reports_rejected(bob, invitation):
    _, notification = invitation
    respond(bob, notification["invitation_id"], "rejected")

    answered = [n for n in inbox(bob) if n["type"] == "world_invitation"][0]
    assert answered["invitation_status"] == InvitationStatus.REJECTED.value


def test_the_reply_notification_links_back_to_the_invitation(alice, bob, invitation):
    """Without the link the inviter's card cannot show accepted vs declined."""
    _, notification = invitation
    respond(bob, notification["invitation_id"], "accepted")

    reply = inbox(alice)[0]
    assert reply["invitation_id"] == notification["invitation_id"]
    assert reply["invitation_status"] == InvitationStatus.ACCEPTED.value


def test_editor_request_notifications_carry_no_invitation_fields(alice, bob):
    """The two notification kinds must not bleed into each other."""
    world = alice.create_world(name="Open World", visibility="public_collaborate")
    bob.client.post(f"/api/worlds/{world['id']}/editor-requests", headers=bob.headers)

    request_notification = [n for n in inbox(alice) if n["type"] == "editor_access_request"][0]
    assert request_notification["invitation_status"] is None
    assert request_notification["invitation_role"] is None
    assert request_notification["inviter_name"] is None
