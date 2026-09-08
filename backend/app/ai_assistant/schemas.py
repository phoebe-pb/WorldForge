from pydantic import BaseModel, Field, field_validator


class GenerateRequest(BaseModel):
    world_id: str
    entity_id: str | None = None
    entity_type_id: str | None = None
    reference_ids: list[str] = Field(default_factory=list, max_length=5)
    prompt: str = Field(min_length=1, max_length=4000)

    @field_validator("prompt")
    @classmethod
    def nonblank(cls, value):
        if not value.strip():
            raise ValueError("Enter a generation request")
        return value.strip()


class AdoptRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    entity_type_id: str
    summary: str = Field(min_length=1, max_length=20000)

    @field_validator("name", "summary")
    @classmethod
    def nonblank(cls, value):
        if not value.strip():
            raise ValueError("Name and summary are required")
        return value.strip()
