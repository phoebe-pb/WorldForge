import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.mutable import MutableDict
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from app.db.session import Base


JsonType = JSON().with_variant(JSONB, "postgresql")


def new_id() -> str:
    return str(uuid.uuid4())


class WorldRole(str, enum.Enum):
    owner = "owner"
    co_owner = "co_owner"
    editor = "editor"
    viewer = "viewer"


class ProposalStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_id)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(120))
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    memberships: Mapped[list["WorldMember"]] = relationship(back_populates="user")


class World(Base):
    __tablename__ = "worlds"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(160), index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    created_by_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    members: Mapped[list["WorldMember"]] = relationship(back_populates="world", cascade="all, delete-orphan")
    entity_types: Mapped[list["EntityType"]] = relationship(back_populates="world", cascade="all, delete-orphan")
    entities: Mapped[list["Entity"]] = relationship(back_populates="world", cascade="all, delete-orphan")


class WorldMember(Base):
    __tablename__ = "world_members"
    __table_args__ = (UniqueConstraint("world_id", "user_id", name="uq_world_member"),)

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(ForeignKey("worlds.id"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    role: Mapped[WorldRole] = mapped_column(Enum(WorldRole), default=WorldRole.viewer)

    world: Mapped["World"] = relationship(back_populates="members")
    user: Mapped["User"] = relationship(back_populates="memberships")


class EntityType(Base):
    __tablename__ = "entity_types"
    __table_args__ = (UniqueConstraint("world_id", "name", name="uq_entity_type_name_per_world"),)

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(ForeignKey("worlds.id"))
    name: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text, default="")
    layer_order: Mapped[int] = mapped_column(default=0)
    field_schema: Mapped[dict] = mapped_column(MutableDict.as_mutable(JsonType), default=dict)

    world: Mapped["World"] = relationship(back_populates="entity_types")
    entities: Mapped[list["Entity"]] = relationship(back_populates="entity_type")


class Entity(Base):
    __tablename__ = "entities"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(ForeignKey("worlds.id"), index=True)
    entity_type_id: Mapped[str] = mapped_column(ForeignKey("entity_types.id"))
    name: Mapped[str] = mapped_column(String(160), index=True)
    summary: Mapped[str] = mapped_column(Text, default="")
    body: Mapped[str] = mapped_column(Text, default="")
    attributes: Mapped[dict] = mapped_column(MutableDict.as_mutable(JsonType), default=dict)
    created_by_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    current_version: Mapped[int] = mapped_column(default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    world: Mapped["World"] = relationship(back_populates="entities")
    entity_type: Mapped["EntityType"] = relationship(back_populates="entities")
    versions: Mapped[list["EntityVersion"]] = relationship(back_populates="entity", cascade="all, delete-orphan")


class EntityVersion(Base):
    __tablename__ = "entity_versions"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_id)
    entity_id: Mapped[str] = mapped_column(ForeignKey("entities.id"))
    version_number: Mapped[int]
    snapshot: Mapped[dict] = mapped_column(MutableDict.as_mutable(JsonType), default=dict)
    created_by_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    entity: Mapped["Entity"] = relationship(back_populates="versions")


class EntityRelationship(Base):
    __tablename__ = "entity_relationships"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(ForeignKey("worlds.id"), index=True)
    source_entity_id: Mapped[str] = mapped_column(ForeignKey("entities.id"))
    target_entity_id: Mapped[str] = mapped_column(ForeignKey("entities.id"))
    relationship_type: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(Text, default="")


class ChangeProposal(Base):
    __tablename__ = "change_proposals"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_id)
    entity_id: Mapped[str] = mapped_column(ForeignKey("entities.id"))
    submitted_by_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    status: Mapped[ProposalStatus] = mapped_column(Enum(ProposalStatus), default=ProposalStatus.pending)
    proposed_snapshot: Mapped[dict] = mapped_column(MutableDict.as_mutable(JsonType), default=dict)
    reviewer_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    review_note: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AiGeneration(Base):
    __tablename__ = "ai_generations"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(ForeignKey("worlds.id"), index=True)
    entity_id: Mapped[str | None] = mapped_column(ForeignKey("entities.id"), nullable=True)
    prompt: Mapped[str] = mapped_column(Text)
    generated_text: Mapped[str] = mapped_column(Text, default="")
    accepted: Mapped[bool] = mapped_column(default=False)
    requested_by_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class EntityLock(Base):
    __tablename__ = "entity_locks"
    __table_args__ = (UniqueConstraint("entity_id", name="uq_entity_lock"),)

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_id)
    entity_id: Mapped[str] = mapped_column(ForeignKey("entities.id"))
    locked_by_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    locked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
