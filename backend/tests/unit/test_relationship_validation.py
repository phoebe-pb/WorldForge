"""Unit tests for relationship endpoint business rules."""

from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.api.routes.relationships import validate_endpoints


class EntityQueryStub:
    def __init__(self, entities):
        self.entities = entities

    def filter(self, *conditions):
        return self

    def all(self):
        return self.entities


class SessionStub:
    def __init__(self, entities):
        self.entities = entities

    def query(self, model):
        return EntityQueryStub(self.entities)


def entity(entity_id, world_id="world-1"):
    return SimpleNamespace(id=entity_id, world_id=world_id)


def test_relationship_rejects_a_self_loop_without_querying_entities():
    class UnexpectedSession:
        def query(self, model):
            raise AssertionError("self-loop validation should happen before persistence lookup")

    with pytest.raises(HTTPException) as error:
        validate_endpoints("world-1", "entity-1", "entity-1", UnexpectedSession())

    assert error.value.status_code == 400
    assert "itself" in error.value.detail


@pytest.mark.parametrize(
    "available",
    [
        [entity("source")],
        [entity("target")],
        [],
    ],
)
def test_relationship_rejects_when_either_or_both_endpoints_are_missing(available):
    with pytest.raises(HTTPException) as error:
        validate_endpoints("world-1", "source", "target", SessionStub(available))

    assert error.value.status_code == 400
    assert error.value.detail == "Source and target entities must exist"


@pytest.mark.parametrize("foreign_id", ["source", "target"])
def test_relationship_rejects_each_cross_world_endpoint(foreign_id):
    entities = [
        entity("source", "world-2" if foreign_id == "source" else "world-1"),
        entity("target", "world-2" if foreign_id == "target" else "world-1"),
    ]

    with pytest.raises(HTTPException) as error:
        validate_endpoints("world-1", "source", "target", SessionStub(entities))

    assert error.value.status_code == 400
    assert error.value.detail == "Source and target entities must belong to the relationship world"


def test_relationship_accepts_both_directions_for_valid_same_world_entities():
    db = SessionStub([entity("a"), entity("b")])

    assert validate_endpoints("world-1", "a", "b", db) is None
    assert validate_endpoints("world-1", "b", "a", db) is None
