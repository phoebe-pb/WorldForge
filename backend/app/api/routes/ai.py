from fastapi import APIRouter, Depends

from app.api.deps import get_current_user, require_world_role
from app.models import WorldRole
from app.schemas import AiGenerateRequest, AiGenerateResponse
from app.services.llm_service import LLMService
from app.store.json_store import store


router = APIRouter()
llm_service = LLMService()


@router.post("/generate", response_model=AiGenerateResponse)
def generate_lore(
    payload: AiGenerateRequest,
    current_user: dict = Depends(get_current_user),
):
    require_world_role(
        payload.world_id,
        current_user["id"],
        {WorldRole.owner, WorldRole.co_owner, WorldRole.editor},
    )
    context = store.build_world_context(payload.world_id, payload.entity_id)
    generated_text = llm_service.generate_world_content(context, payload.prompt)
    generation = store.create_ai_generation(
        world_id=payload.world_id,
        entity_id=payload.entity_id,
        prompt=payload.prompt,
        generated_text=generated_text,
        user_id=current_user["id"],
    )
    return AiGenerateResponse(
        id=generation["id"],
        generated_text=generation["generated_text"],
        accepted=generation["accepted"],
    )
