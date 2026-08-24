from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_world_role
from app.db.session import get_db
from app.models import AiGeneration, AiGenerationStatus, AiGenerationType, Entity, User, WorldRole
from app.schemas import AiGenerateRequest, AiGenerateResponse
from app.services.llm_service import LLMService
from app.services.world_context import build_world_context


router = APIRouter()
llm_service = LLMService()


@router.post("/generate", response_model=AiGenerateResponse)
def generate_lore(
    payload: AiGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(
        payload.world_id,
        current_user.id,
        {WorldRole.OWNER, WorldRole.CO_OWNER, WorldRole.EDITOR},
        db,
    )
    if payload.entity_id:
        entity = db.get(Entity, payload.entity_id)
        if not entity or entity.world_id != payload.world_id:
            raise HTTPException(status_code=400, detail="Selected entity does not belong to this world")
    context = build_world_context(db, payload.world_id, payload.entity_id)
    generated_text = llm_service.generate_world_content(context, payload.prompt)
    generation = AiGeneration(
        world_id=payload.world_id,
        entity_id=payload.entity_id,
        requested_by_id=current_user.id,
        generation_type=AiGenerationType.TEXT,
        prompt=payload.prompt,
        context_snapshot_json={"context": context},
        output_text=generated_text,
        status=AiGenerationStatus.DRAFT,
    )
    db.add(generation)
    db.commit()
    db.refresh(generation)
    return AiGenerateResponse(
        id=generation.id,
        generated_text=generation.generated_text,
        accepted=generation.accepted,
    )
