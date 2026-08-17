from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, require_world_role
from app.models import WorldRole
from app.schemas import EntityTypeCreate, EntityTypeRead, WorldCreate, WorldRead
from app.store.json_store import store


router = APIRouter()
OWNER_ROLES = {WorldRole.owner, WorldRole.co_owner}


@router.get("", response_model=list[WorldRead])
def list_worlds(current_user: dict = Depends(get_current_user)):
    return store.list_worlds_for_user(current_user["id"])


@router.post("", response_model=WorldRead, status_code=status.HTTP_201_CREATED)
def create_world(
    payload: WorldCreate,
    current_user: dict = Depends(get_current_user),
):
    return store.create_world(payload.name, payload.description, current_user["id"])


@router.get("/{world_id}", response_model=WorldRead)
def get_world(
    world_id: str,
    current_user: dict = Depends(get_current_user),
):
    membership = require_world_role(world_id, current_user["id"], set(WorldRole))
    world = store.get_world(world_id)
    if not world:
        raise HTTPException(status_code=404, detail="World not found")
    return {**world, "role": membership["role"]}


@router.delete("/{world_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_world(
    world_id: str,
    current_user: dict = Depends(get_current_user),
):
    require_world_role(world_id, current_user["id"], OWNER_ROLES)
    deleted = store.delete_world(world_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="World not found")
    return None


@router.get("/{world_id}/entity-types", response_model=list[EntityTypeRead])
def list_entity_types(
    world_id: str,
    current_user: dict = Depends(get_current_user),
):
    require_world_role(world_id, current_user["id"], set(WorldRole))
    return store.list_entity_types(world_id)


@router.post("/{world_id}/entity-types", response_model=EntityTypeRead, status_code=status.HTTP_201_CREATED)
def create_entity_type(
    world_id: str,
    payload: EntityTypeCreate,
    current_user: dict = Depends(get_current_user),
):
    require_world_role(world_id, current_user["id"], OWNER_ROLES)
    return store.create_entity_type(world_id, payload.model_dump())
