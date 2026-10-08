from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

ImageStyle = Literal["painterly", "watercolor", "cinematic", "ink", "realistic"]
AspectRatio = Literal["1:1", "3:4", "4:3", "16:9"]


class ImageBriefRequest(BaseModel):
    world_id: str
    target_kind: Literal["world_cover", "entity_image"]
    entity_id: str | None = None
    reference_ids: list[str] = Field(default_factory=list, max_length=5)
    prompt: str = Field(min_length=1, max_length=4000)
    style: ImageStyle = "painterly"
    aspect_ratio: AspectRatio = "16:9"

    @field_validator("prompt")
    @classmethod
    def nonblank(cls, value):
        if not value.strip():
            raise ValueError("Describe the image you want to create")
        return value.strip()

    @model_validator(mode="after")
    def target_matches(self):
        if self.target_kind == "entity_image" and not self.entity_id:
            raise ValueError("Select an existing entity")
        if self.target_kind == "world_cover" and self.entity_id:
            raise ValueError("A world cover cannot target an entity")
        if self.target_kind == "world_cover" and self.aspect_ratio != "16:9":
            raise ValueError("World covers use the 16:9 aspect ratio")
        return self


class VisualFact(BaseModel):
    source_key: str = Field(min_length=1, max_length=100)
    quote: str = Field(min_length=1, max_length=2000)


class VisualConflict(BaseModel):
    kind: Literal["contradiction", "missing_detail"]
    reason: str = Field(min_length=1, max_length=1000)
    source_key: str = Field(default="", max_length=100)
    quote: str = Field(default="", max_length=2000)
    request_quote: str = Field(default="", max_length=1000)


class VisualBrief(BaseModel):
    scene: str = Field(min_length=1, max_length=1400)
    established_facts: list[VisualFact] = Field(max_length=30)
    creative_choices: list[str] = Field(max_length=20)
    conflicts: list[VisualConflict] = Field(max_length=20)
    context_too_large: bool = False

    @field_validator("creative_choices")
    @classmethod
    def bounded_items(cls, values):
        if any(not value.strip() or len(value) > 1000 for value in values):
            raise ValueError("Invalid visual brief detail")
        return values


class ProfileCrop(BaseModel):
    x: float = Field(ge=0, le=1, allow_inf_nan=False)
    y: float = Field(ge=0, le=1, allow_inf_nan=False)
    size: float = Field(gt=0, le=1, allow_inf_nan=False)


class ImageAdoptRequest(BaseModel):
    destination: Literal["world_cover", "entity_image", "entity_profile"]
    crop: ProfileCrop | None = None

    @model_validator(mode="after")
    def profile_crop_only(self):
        if self.crop is not None and self.destination != "entity_profile":
            raise ValueError("Manual cropping is available for entity profile images")
        return self
