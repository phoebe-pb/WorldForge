"""Unit tests for the world-role policy without FastAPI or a database."""

from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.api.deps import require_world_role
from app.models import World, WorldRole, WorldVisibility


class MembershipQueryStub:
    def __init__(self, membership):
        self.membership = membership

    def filter(self, *conditions):
        return self

    def first(self):
        return self.membership


class SessionStub:
    def __init__(self, world=None, membership=None):
        self.world = world
        self.membership = membership

    def get(self, model, object_id):
        return self.world if model is World else None

    def query(self, model):
        return MembershipQueryStub(self.membership)


def world(visibility):
    return SimpleNamespace(id="world-1", visibility=visibility)


def test_missing_world_is_not_found_before_permissions_are_considered():
    with pytest.raises(HTTPException) as error:
        require_world_role("missing", "user-1", {WorldRole.VIEWER}, SessionStub())

    assert error.value.status_code == 404


def test_private_world_denies_an_unauthorised_non_member():
    db = SessionStub(world(WorldVisibility.PRIVATE.value))

    with pytest.raises(HTTPException) as error:
        require_world_role("world-1", "outsider", set(WorldRole), db)

    assert error.value.status_code == 403


@pytest.mark.parametrize(
    "visibility",
    [WorldVisibility.PUBLIC_VIEW.value, WorldVisibility.PUBLIC_COLLABORATE.value, "public"],
)
def test_public_world_grants_a_non_member_ephemeral_viewer_access(visibility):
    db = SessionStub(world(visibility))

    membership = require_world_role("world-1", "outsider", {WorldRole.VIEWER}, db)

    assert membership.world_id == "world-1"
    assert membership.user_id == "outsider"
    assert membership.role == WorldRole.VIEWER


def test_public_world_does_not_grant_a_non_member_write_access():
    db = SessionStub(world(WorldVisibility.PUBLIC_COLLABORATE.value))

    with pytest.raises(HTTPException) as error:
        require_world_role("world-1", "outsider", {WorldRole.OWNER, WorldRole.CO_OWNER}, db)

    assert error.value.status_code == 403


@pytest.mark.parametrize("role", list(WorldRole))
def test_member_is_allowed_only_when_their_role_is_in_the_allowed_set(role):
    membership = SimpleNamespace(world_id="world-1", user_id="member", role=role)
    db = SessionStub(world(WorldVisibility.PRIVATE.value), membership)

    assert require_world_role("world-1", "member", {role}, db) is membership

    denied_roles = set(WorldRole) - {role}
    with pytest.raises(HTTPException) as error:
        require_world_role("world-1", "member", denied_roles, db)
    assert error.value.status_code == 403
