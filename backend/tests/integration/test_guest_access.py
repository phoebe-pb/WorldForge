"""Anonymous guests can explore public worlds but cannot perform account actions."""

from app.db.session import SessionLocal
from app.models import WorldMember, WorldRole


def test_guest_discovers_and_reads_public_world_content(client, alice, world_with_type):
    private_world, entity_type = world_with_type
    public_world = alice.create_world(name="Open Realm", visibility="public_collaborate")
    public_types = client.get(f"/api/worlds/{public_world['id']}/entity-types").json()
    entity = alice.client.post(
        "/api/entities",
        headers=alice.headers,
        json={
            "world_id": public_world["id"],
            "entity_type_id": public_types[0]["id"],
            "name": "Guest-visible city",
            "summary": "A city anyone can explore.",
            "body": "",
            "attributes": {},
        },
    ).json()
    thread = alice.client.post(
        "/api/forums/threads",
        headers=alice.headers,
        json={
            "world_id": public_world["id"],
            "title": "Public lore",
            "category": "Lore",
            "content": "An open discussion.",
            "visibility": "public",
        },
    ).json()

    listing = client.get("/api/worlds")
    assert listing.status_code == 200
    body = listing.json()
    assert [world["id"] for world in body["worlds"]] == [public_world["id"]]
    assert body["worlds"][0]["role"] == WorldRole.VIEWER.value
    assert body["worlds"][0]["is_member"] is False

    assert client.get(f"/api/worlds/{public_world['id']}").status_code == 200
    workspace = client.get(f"/api/worlds/{public_world['id']}/workspace")
    assert workspace.status_code == 200
    assert [item["id"] for item in workspace.json()["entities"]] == [entity["id"]]
    assert client.get(f"/api/worlds/{public_world['id']}/graph").status_code == 200

    forum_listing = client.get(
        "/api/forums/threads", params={"world_id": public_world["id"]}
    )
    assert forum_listing.status_code == 200
    assert [item["id"] for item in forum_listing.json()] == [thread["id"]]
    assert client.get(f"/api/forums/threads/{thread['id']}").status_code == 200

    assert client.get(f"/api/worlds/{private_world['id']}").status_code == 401


def test_guest_actions_require_an_account(client, alice):
    world = alice.create_world(visibility="public_collaborate")
    thread = alice.client.post(
        "/api/forums/threads",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "title": "Public lore",
            "category": "Lore",
            "content": "Opening post",
            "visibility": "public",
        },
    ).json()

    assert client.post(f"/api/worlds/{world['id']}/editor-requests").status_code == 401
    assert client.post(
        f"/api/forums/threads/{thread['id']}/posts",
        json={"content": "Anonymous reply"},
    ).status_code == 401

    with SessionLocal() as db:
        members = db.query(WorldMember).filter(WorldMember.world_id == world["id"]).all()
        assert [(member.user_id, member.role) for member in members] == [
            (alice.id, WorldRole.OWNER)
        ]
