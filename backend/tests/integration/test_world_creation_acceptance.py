"""E2 creation requirements, including the previously documented API gap."""
import pytest

from app.db.session import SessionLocal
from app.models import World, WorldMember


@pytest.mark.parametrize("fields", [{}, {"description": ""}, {"description": " \n\t"}],
                         ids=["missing", "empty", "whitespace"])
def test_missing_world_description_is_rejected_without_creation(alice, fields):
    """AC-E2-01-02: bypassing required UI fields must not create a world."""
    response = alice.client.post("/api/worlds", headers=alice.headers, json={"name": "Uncreated world", **fields})
    assert response.status_code == 422, response.text
    assert any(error["loc"][-1] == "description" for error in response.json()["detail"])
    with SessionLocal() as db:
        assert db.query(World).count() == 0
        assert db.query(WorldMember).count() == 0


def test_minimum_description_creates_owned_world(alice):
    """AC-E2-01-01: a one-character description is a valid boundary."""
    response = alice.client.post("/api/worlds", headers=alice.headers,
                                 json={"name": "Minimal world", "description": "x"})
    assert response.status_code == 201, response.text
    assert response.json()["description"] == "x"
    assert response.json()["role"] == "owner"
