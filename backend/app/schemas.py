from datetime import datetime

from pydantic import BaseModel, EmailStr, Field

from app.models import WorldRole


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserCreate(BaseModel):
    email: EmailStr
    display_name: str
    password: str = Field(min_length=8)


class UserRead(BaseModel):
    id: str
    email: EmailStr
    display_name: str

    model_config = {"from_attributes": True}


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class WorldCreate(BaseModel):
    name: str
    description: str = ""


class WorldRead(BaseModel):
    id: str
    name: str
    description: str
    created_at: datetime

    model_config = {"from_attributes": True}


class EntityTypeCreate(BaseModel):
    name: str
    description: str = ""
    layer_order: int = 0
    field_schema: dict = Field(default_factory=dict)


class EntityTypeRead(BaseModel):
    id: str
    world_id: str
    name: str
    description: str
    layer_order: int
    field_schema: dict

    model_config = {"from_attributes": True}


class EntityCreate(BaseModel):
    world_id: str
    entity_type_id: str
    name: str
    summary: str = ""
    body: str = ""
    attributes: dict = Field(default_factory=dict)


class EntityRead(BaseModel):
    id: str
    world_id: str
    entity_type_id: str
    name: str
    summary: str
    body: str
    attributes: dict
    current_version: int

    model_config = {"from_attributes": True}


class MembershipRead(BaseModel):
    user_id: str
    role: WorldRole

    model_config = {"from_attributes": True}


class AiGenerateRequest(BaseModel):
    world_id: str
    entity_id: str | None = None
    prompt: str


class AiGenerateResponse(BaseModel):
    id: str
    generated_text: str
    accepted: bool
