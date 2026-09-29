from typing import Literal

from pydantic import BaseModel, Field, field_validator


class GenerateRequest(BaseModel):
    world_id: str
    entity_id: str | None = None
    entity_type_id: str | None = None
    name: str | None = Field(default=None, max_length=255)
    reference_ids: list[str] = Field(default_factory=list, max_length=5)
    prompt: str = Field(min_length=1, max_length=4000)

    @field_validator("name")
    @classmethod
    def nonblank_name(cls, value):
        if value is None:
            return value
        if not value.strip():
            raise ValueError("Enter an entity name")
        return value.strip()

    @field_validator("prompt")
    @classmethod
    def nonblank_prompt(cls, value):
        if not value.strip():
            raise ValueError("Enter a generation request")
        return value.strip()


class RelationshipIntent(BaseModel):
    related_entity_id: str
    label: str = Field(min_length=1, max_length=150)
    direction: Literal["outgoing", "incoming"] = "outgoing"

    @field_validator("label")
    @classmethod
    def normalize_label(cls, value):
        normalized = " ".join(value.split())
        if not normalized:
            raise ValueError("Relationship label is required")
        return normalized


class AdoptRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    entity_type_id: str
    summary: str = Field(min_length=1, max_length=20000)
    relationship: RelationshipIntent | None = None

    @field_validator("name", "summary")
    @classmethod
    def nonblank(cls, value):
        if not value.strip():
            raise ValueError("Name and summary are required")
        return value.strip()
