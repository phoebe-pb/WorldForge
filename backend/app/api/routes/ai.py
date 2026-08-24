from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_world_role
from app.db.session import get_db
from app.models import AiGeneration, User, WorldRole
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
        {WorldRole.owner, WorldRole.co_owner, WorldRole.editor},
        db,
    )
    context = build_world_context(db, payload.world_id, payload.entity_id)
    generated_text = llm_service.generate_world_content(context, payload.prompt)
    generation = AiGeneration(
        world_id=payload.world_id,
        entity_id=payload.entity_id,
        prompt=payload.prompt,
        generated_text=generated_text,
        requested_by_id=current_user.id,
    )
    db.add(generation)
    db.commit()
    db.refresh(generation)
    return AiGenerateResponse(
        id=generation.id,
        generated_text=generation.generated_text,
        accepted=generation.accepted,
    )
