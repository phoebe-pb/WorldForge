"""The knowledge graph read model at GET /api/worlds/{world_id}/graph.

Nodes are the world's live entities; edges are its live relationships, but
only those whose endpoints are both present as nodes.
"""

import pytest

from app.models import WorldRole

MISSING_ID = "00000000-0000-0000-0000-000000000000"


def graph(user, world):
    return user.client.get(f"/api/worlds/{world['id']}/graph", headers=user.headers)


def node_names(body):
    return [node["name"] for node in body["nodes"]]


def edge_labels(body):
    return sorted(edge["label"] for edge in body["edges"])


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
def populated_world(alice, world_with_type):
    """Three entities and two relationships, ready to graph."""
    world, entity_type = world_with_type

    def make_entity(name, summary=""):
        return alice.client.post(
            "/api/entities",
            headers=alice.headers,
            json={
                "world_id": world["id"],
                "entity_type_id": entity_type["id"],
                "name": name,
                "summary": summary,
                "body": "",
                "attributes": {},
            },
        ).json()

    aragorn = make_entity("Aragorn", "a ranger")
    arwen = make_entity("Arwen", "an elf")
    elrond = make_entity("Elrond", "lord of Rivendell")

    def link(source, target, label):
        return alice.client.post(
            "/api/relationships",
            headers=alice.headers,
            json={
                "world_id": world["id"],
                "source_entity_id": source["id"],
                "target_entity_id": target["id"],
                "label": label,
                "description": "",
            },
        ).json()

    link(aragorn, arwen, "married to")
    link(elrond, arwen, "father of")

    return world, entity_type, aragorn, arwen, elrond


# --- shape -------------------------------------------------------------------


def test_graph_returns_nodes_and_edges(alice, populated_world):
    world, *_ = populated_world
    response = graph(alice, world)

    assert response.status_code == 200
    body = response.json()
    assert body["world_id"] == world["id"]
    assert node_names(body) == ["Aragorn", "Arwen", "Elrond"], "nodes come back by name"
    assert edge_labels(body) == ["father of", "married to"]


def test_nodes_carry_their_entity_type_name(alice, populated_world):
    world, entity_type, *_ = populated_world
    body = graph(alice, world).json()

    for node in body["nodes"]:
        assert node["entity_type_id"] == entity_type["id"]
        assert node["entity_type_name"] == entity_type["name"]
        assert node["entity_type_name"], "the join must resolve a real name"


def test_nodes_carry_their_summary(alice, populated_world):
    world, *_ = populated_world
    by_name = {node["name"]: node for node in graph(alice, world).json()["nodes"]}
    assert by_name["Aragorn"]["summary"] == "a ranger"


def test_edges_carry_their_endpoints(alice, populated_world):
    world, _, aragorn, arwen, _ = populated_world
    body = graph(alice, world).json()

    married = next(e for e in body["edges"] if e["label"] == "married to")
    assert married["source_entity_id"] == aragorn["id"]
    assert married["target_entity_id"] == arwen["id"]


def test_an_empty_world_returns_an_empty_graph(alice):
    world = alice.create_world(name="Empty World")
    body = graph(alice, world).json()
    assert body == {"world_id": world["id"], "nodes": [], "edges": []}


def test_a_world_with_entities_but_no_links_has_no_edges(alice, world_with_type):
    world, entity_type = world_with_type
    alice.client.post(
        "/api/entities",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "entity_type_id": entity_type["id"],
            "name": "Lonely",
            "summary": "",
            "body": "",
            "attributes": {},
        },
    )

    body = graph(alice, world).json()
    assert node_names(body) == ["Lonely"]
    assert body["edges"] == []


def test_graph_preserves_reciprocal_and_parallel_edges_as_distinct_relationships(alice, world_with_type):
    world, entity_type = world_with_type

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

    source, target = make("Source"), make("Target")

    def link(start, end, label):
        response = alice.client.post(
            "/api/relationships",
            headers=alice.headers,
            json={
                "world_id": world["id"],
                "source_entity_id": start["id"],
                "target_entity_id": end["id"],
                "label": label,
                "description": "",
            },
        )
        assert response.status_code == 201, response.text
        return response.json()

    forward = link(source, target, "knows")
    reciprocal = link(target, source, "knows")
    parallel = link(source, target, "trusts")

    edges = graph(alice, world).json()["edges"]

    assert {edge["id"] for edge in edges} == {
        forward["id"],
        reciprocal["id"],
        parallel["id"],
    }
    assert {(edge["source_entity_id"], edge["target_entity_id"], edge["label"]) for edge in edges} == {
        (source["id"], target["id"], "knows"),
        (target["id"], source["id"], "knows"),
        (source["id"], target["id"], "trusts"),
    }


def test_graph_reflects_relationship_create_update_and_delete_without_stale_edges(alice, world_with_type):
    world, entity_type = world_with_type
    entities = []
    for name in ("A", "B"):
        entities.append(
            alice.client.post(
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
        )

    created = alice.client.post(
        "/api/relationships",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "source_entity_id": entities[0]["id"],
            "target_entity_id": entities[1]["id"],
            "label": "knows",
            "description": "",
        },
    ).json()
    assert edge_labels(graph(alice, world).json()) == ["knows"]

    updated = alice.client.patch(
        f"/api/relationships/{created['id']}",
        headers=alice.headers,
        json={"label": "trusts"},
    )
    assert updated.status_code == 200, updated.text
    assert edge_labels(graph(alice, world).json()) == ["trusts"]

    deleted = alice.client.delete(
        f"/api/relationships/{created['id']}", headers=alice.headers
    )
    assert deleted.status_code == 204
    assert graph(alice, world).json()["edges"] == []


# --- what the graph must exclude ---------------------------------------------


def test_a_deleted_relationship_leaves_the_graph(alice, populated_world):
    world, *_ = populated_world
    edge_id = graph(alice, world).json()["edges"][0]["id"]
    alice.client.delete(f"/api/relationships/{edge_id}", headers=alice.headers)

    body = graph(alice, world).json()
    assert edge_id not in [e["id"] for e in body["edges"]]
    assert len(body["edges"]) == 1


def test_a_deleted_entity_leaves_the_graph(alice, populated_world):
    world, _, _, _, elrond = populated_world
    soft_delete_entity(elrond["id"])

    body = graph(alice, world).json()
    assert "Elrond" not in node_names(body)


def test_edges_are_dropped_when_an_endpoint_disappears(alice, populated_world):
    """A dangling edge would break the renderer, so it is filtered out."""
    world, _, _, _, elrond = populated_world
    soft_delete_entity(elrond["id"])

    body = graph(alice, world).json()
    assert edge_labels(body) == ["married to"], "the 'father of' edge went with Elrond"

    node_ids = {node["id"] for node in body["nodes"]}
    for edge in body["edges"]:
        assert edge["source_entity_id"] in node_ids
        assert edge["target_entity_id"] in node_ids


def test_a_hard_deleted_entity_also_drops_its_edges(alice, populated_world):
    """DELETE /entities removes the row outright and cascades its relationships."""
    world, _, _, _, elrond = populated_world
    assert alice.client.delete(
        f"/api/entities/{elrond['id']}", headers=alice.headers
    ).status_code == 204

    body = graph(alice, world).json()
    assert "Elrond" not in node_names(body)
    assert edge_labels(body) == ["married to"]


def test_the_graph_never_reaches_into_another_world(alice, populated_world):
    world, *_ = populated_world
    other_world = alice.create_world(name="Narnia")
    other_types = alice.client.get(
        f"/api/worlds/{other_world['id']}/entity-types", headers=alice.headers
    ).json()
    alice.client.post(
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
    )

    assert "Aslan" not in node_names(graph(alice, world).json())
    assert graph(alice, other_world).json()["edges"] == []


# --- access ------------------------------------------------------------------


def test_the_graph_requires_authentication(alice, populated_world):
    world, *_ = populated_world
    assert alice.client.get(f"/api/worlds/{world['id']}/graph").status_code == 401


def test_outsiders_cannot_graph_a_private_world(bob, populated_world):
    world, *_ = populated_world
    assert graph(bob, world).status_code == 403


@pytest.mark.parametrize("visibility", ["public_view", "public_collaborate"])
def test_public_worlds_are_graphable_by_anyone(alice, bob, populated_world, visibility):
    world, *_ = populated_world
    alice.client.put(
        f"/api/worlds/{world['id']}/access",
        headers=alice.headers,
        json={
            "visibility": visibility,
            "viewer_emails": [],
            "editor_emails": [],
            "co_owner_emails": [],
        },
    )

    response = graph(bob, world)
    assert response.status_code == 200
    assert len(response.json()["nodes"]) == 3


def test_viewers_can_read_the_graph(alice, bob, populated_world):
    world, *_ = populated_world
    add_member(world["id"], bob.id, WorldRole.VIEWER)
    assert graph(bob, world).status_code == 200


@pytest.mark.parametrize("role", [WorldRole.CO_OWNER, WorldRole.EDITOR])
def test_collaborating_roles_can_read_the_graph(alice, bob, populated_world, role):
    world, *_ = populated_world
    add_member(world["id"], bob.id, role)

    assert graph(bob, world).status_code == 200


def test_an_unknown_world_is_not_a_server_error(alice):
    response = alice.client.get(f"/api/worlds/{MISSING_ID}/graph", headers=alice.headers)
    assert response.status_code in (403, 404)
    assert response.status_code < 500
