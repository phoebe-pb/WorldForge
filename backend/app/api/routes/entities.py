from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, require_world_role
from app.models import WorldRole
from app.schemas import EntityCreate, EntityRead, EntityUpdate
from app.store.json_store import store


router = APIRouter()
WRITE_ROLES = {WorldRole.owner, WorldRole.co_owner, WorldRole.editor}


@router.get("", response_model=list[EntityRead])
def list_entities(
    world_id: str,
    q: str | None = None,
    current_user: dict = Depends(get_current_user),
):
    require_world_role(world_id, current_user["id"], set(WorldRole))
    return store.list_entities(world_id, q)


@router.post("", response_model=EntityRead, status_code=status.HTTP_201_CREATED)
def create_entity(
    payload: EntityCreate,
    current_user: dict = Depends(get_current_user),
):
    require_world_role(payload.world_id, current_user["id"], WRITE_ROLES)
    if not store.entity_type_belongs_to_world(payload.entity_type_id, payload.world_id):
        raise HTTPException(status_code=400, detail="Entity type does not belong to world")
    return store.create_entity(payload.model_dump(), current_user["id"])


@router.get("/{entity_id}", response_model=EntityRead)
def get_entity(
    entity_id: str,
    current_user: dict = Depends(get_current_user),
):
    entity = store.get_entity(entity_id)
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity["world_id"], current_user["id"], set(WorldRole))
    return entity


@router.patch("/{entity_id}", response_model=EntityRead)
def update_entity(
    entity_id: str,
    payload: EntityUpdate,
    current_user: dict = Depends(get_current_user),
):
    entity = store.get_entity(entity_id)
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity["world_id"], current_user["id"], WRITE_ROLES)
    if not store.entity_type_belongs_to_world(payload.entity_type_id, entity["world_id"]):
        raise HTTPException(status_code=400, detail="Entity type does not belong to world")

    updated = store.update_entity(entity_id, payload.model_dump(), current_user["id"])
    if not updated:
        raise HTTPException(status_code=404, detail="Entity not found")
    return updated


@router.delete("/{entity_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_entity(
    entity_id: str,
    current_user: dict = Depends(get_current_user),
):
    entity = store.get_entity(entity_id)
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity["world_id"], current_user["id"], WRITE_ROLES)
    deleted = store.delete_entity(entity_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Entity not found")
    return None
