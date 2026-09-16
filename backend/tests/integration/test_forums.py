"""World forum API, permissions, search, and data isolation."""

from sqlalchemy import create_engine, inspect, text

from app.db import session as db_session
from app.db.session import SessionLocal
from app.models import WorldMember, WorldRole


def add_member(world_id: str, user_id: str, role: WorldRole) -> None:
    db = SessionLocal()
    try:
        db.add(WorldMember(world_id=world_id, user_id=user_id, role=role))
        db.commit()
    finally:
        db.close()


def create_thread(client, user, world_id, title="Hidden histories", category="Lore", content="Opening idea"):
    return client.post(
        "/api/forums/threads",
        headers=user.headers,
        json={"world_id": world_id, "title": title, "category": category, "content": content},
    )


def test_startup_schema_upgrade_adds_category_to_legacy_sqlite_database(tmp_path, monkeypatch):
    legacy_engine = create_engine(f"sqlite:///{tmp_path / 'legacy-forum.db'}")
    with legacy_engine.begin() as connection:
        connection.execute(
            text(
                "CREATE TABLE worlds ("
                "id VARCHAR(36) PRIMARY KEY, "
                "visibility VARCHAR(20) NOT NULL DEFAULT 'private', "
                "cover_page_image_url TEXT)"
            )
        )
        connection.execute(
            text(
                "CREATE TABLE forum_threads ("
                "id VARCHAR(36) PRIMARY KEY, "
                "world_id VARCHAR(36) NOT NULL, "
                "title VARCHAR(255) NOT NULL, "
                "created_by VARCHAR(36) NOT NULL)"
            )
        )
        connection.execute(
            text(
                "INSERT INTO forum_threads (id, world_id, title, created_by) "
                "VALUES ('thread-1', 'world-1', 'Existing discussion', 'user-1')"
            )
        )

    monkeypatch.setattr(db_session, "engine", legacy_engine)
    db_session.ensure_schema_columns()
    db_session.ensure_schema_columns()

    assert "category" in {
        column["name"] for column in inspect(legacy_engine).get_columns("forum_threads")
    }
    with legacy_engine.connect() as connection:
        row = connection.execute(
            text("SELECT title, category FROM forum_threads WHERE id = 'thread-1'")
        ).one()
    assert row == ("Existing discussion", "General")


def test_owner_can_create_and_world_member_can_read_and_reply(client, alice, bob):
    world = alice.create_world(visibility="private_group")
    add_member(world["id"], bob.id, WorldRole.VIEWER)

    created = create_thread(client, alice, world["id"])
    assert created.status_code == 201, created.text
    thread = created.json()
    assert thread["title"] == "Hidden histories"
    assert thread["category"] == "Lore"
    assert thread["author_name"] == "Alice"
    assert thread["reply_count"] == 0
    assert thread["posts"][0]["content"] == "Opening idea"
    assert thread["posts"][0]["created_at"]

    reply = client.post(
        f"/api/forums/threads/{thread['id']}/posts",
        headers=bob.headers,
        json={"content": "A reader's response"},
    )
    assert reply.status_code == 201, reply.text
    assert reply.json()["author_name"] == "Bob"

    detail = client.get(f"/api/forums/threads/{thread['id']}", headers=bob.headers)
    assert detail.status_code == 200
    assert [post["author_name"] for post in detail.json()["posts"]] == ["Alice", "Bob"]
    assert detail.json()["reply_count"] == 1


def test_editor_can_create_thread_but_viewer_cannot(client, alice, bob, make_user):
    viewer = make_user(display_name="Viewer")
    world = alice.create_world(visibility="private_group")
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    add_member(world["id"], viewer.id, WorldRole.VIEWER)

    assert create_thread(client, bob, world["id"], title="Editor topic").status_code == 201
    denied = create_thread(client, viewer, world["id"], title="Viewer topic")
    assert denied.status_code == 403


def test_public_world_viewer_can_read_and_reply_but_not_create(client, alice, bob):
    world = alice.create_world(visibility="public_view")
    thread = create_thread(client, alice, world["id"]).json()

    listing = client.get(
        "/api/forums/threads",
        headers=bob.headers,
        params={"world_id": world["id"]},
    )
    assert listing.status_code == 200
    assert [item["id"] for item in listing.json()] == [thread["id"]]
    assert client.post(
        f"/api/forums/threads/{thread['id']}/posts",
        headers=bob.headers,
        json={"content": "Public reply"},
    ).status_code == 201
    assert create_thread(client, bob, world["id"], title="Not allowed").status_code == 403


def test_thread_search_matches_title_category_and_post_content(client, alice):
    world = alice.create_world()
    first = create_thread(client, alice, world["id"], title="Dragon migration", category="Creatures").json()
    second = create_thread(client, alice, world["id"], title="Trade routes", category="Economy", content="Ports and caravans").json()

    for query, expected_id in [("dragon", first["id"]), ("economy", second["id"]), ("caravans", second["id"])]:
        response = client.get(
            "/api/forums/threads",
            headers=alice.headers,
            params={"world_id": world["id"], "q": query},
        )
        assert response.status_code == 200, response.text
        assert [thread["id"] for thread in response.json()] == [expected_id]


def test_forum_content_is_isolated_by_world(client, alice, bob):
    private_world = alice.create_world(name="Private one")
    other_world = bob.create_world(name="Other one")
    thread = create_thread(client, alice, private_world["id"]).json()

    other_listing = client.get(
        "/api/forums/threads",
        headers=bob.headers,
        params={"world_id": other_world["id"]},
    )
    assert other_listing.status_code == 200
    assert other_listing.json() == []
    assert client.get(f"/api/forums/threads/{thread['id']}", headers=bob.headers).status_code == 403
    assert client.post(
        f"/api/forums/threads/{thread['id']}/posts",
        headers=bob.headers,
        json={"content": "Cross-world intrusion"},
    ).status_code == 403


def test_reading_a_missing_thread_is_404(client, alice):
    response = client.get(
        "/api/forums/threads/00000000-0000-0000-0000-000000000000", headers=alice.headers
    )
    assert response.status_code == 404


def test_replying_to_a_missing_thread_is_404(client, alice):
    response = client.post(
        "/api/forums/threads/00000000-0000-0000-0000-000000000000/posts",
        headers=alice.headers,
        json={"content": "Hello"},
    )
    assert response.status_code == 404


def test_replying_with_whitespace_only_content_is_rejected(client, alice):
    world = alice.create_world()
    thread_id = create_thread(client, alice, world["id"]).json()["id"]

    response = client.post(
        f"/api/forums/threads/{thread_id}/posts", headers=alice.headers, json={"content": "   "}
    )

    assert response.status_code == 422


def test_forum_requires_auth_and_rejects_blank_content(client, alice):
    world = alice.create_world()
    assert client.get("/api/forums/threads", params={"world_id": world["id"]}).status_code == 401
    invalid = create_thread(client, alice, world["id"], content="   ")
    assert invalid.status_code == 422
