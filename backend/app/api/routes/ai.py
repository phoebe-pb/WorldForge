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
MAX_DRAFT_GENERATIONS_PER_CONTEXT = 3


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
    db.flush()

    draft_ids = db.query(AiGeneration.id).filter(
        AiGeneration.requested_by_id == current_user.id,
        AiGeneration.world_id == payload.world_id,
        AiGeneration.generation_type == AiGenerationType.TEXT,
        AiGeneration.status == AiGenerationStatus.DRAFT,
    )
    if payload.entity_id:
        draft_ids = draft_ids.filter(AiGeneration.entity_id == payload.entity_id)
    else:
        draft_ids = draft_ids.filter(AiGeneration.entity_id.is_(None))

    # id is a random UUID4, not time-ordered, so it is only a tiebreaker for
    # rows that land on the exact same created_at tick - it must never rank
    # the row just created here as "stale" purely by chance.
    stale_ids = [
        generation_id
        for (generation_id,) in (
            draft_ids.filter(AiGeneration.id != generation.id)
            .order_by(AiGeneration.created_at.desc(), AiGeneration.id.desc())
            .offset(MAX_DRAFT_GENERATIONS_PER_CONTEXT - 1)
            .all()
        )
    ]
    if stale_ids:
        db.query(AiGeneration).filter(AiGeneration.id.in_(stale_ids)).delete(
            synchronize_session=False
        )

    db.commit()
    db.refresh(generation)
    return AiGenerateResponse(
        id=generation.id,
        generated_text=generation.generated_text,
        accepted=generation.accepted,
    )
