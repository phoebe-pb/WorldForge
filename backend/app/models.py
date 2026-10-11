import enum
import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Index, Integer, LargeBinary, String, Text, UniqueConstraint, Uuid, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.mutable import MutableDict
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from app.db.session import Base


JsonType = JSON().with_variant(JSONB, "postgresql")
UuidType = Uuid(as_uuid=False)


def new_id() -> str:
    return str(uuid.uuid4())


class WorldRole(str, enum.Enum):
    OWNER = "owner"
    CO_OWNER = "co_owner"
    EDITOR = "editor"
    VIEWER = "viewer"


class WorldVisibility(str, enum.Enum):
    PRIVATE = "private"
    PRIVATE_GROUP = "private_group"
    PUBLIC_VIEW = "public_view"
    PUBLIC_COLLABORATE = "public_collaborate"


class ProposalStatus(str, enum.Enum):
    PENDING = "pending"
    CONFLICT = "conflict"
    RESOLVED = "resolved"
    APPROVED = "approved"
    REJECTED = "rejected"


class EntityTypeKind(str, enum.Enum):
    PREDEFINED = "predefined"
    CUSTOM = "custom"


class EntityFieldDataType(str, enum.Enum):
    TEXT = "text"
    INTEGER = "integer"
    DECIMAL = "decimal"
    BOOLEAN = "boolean"
    DATE = "date"
    SELECT = "select"


class ProposalAction(str, enum.Enum):
    CREATE = "create"
    UPDATE = "update"
    DELETE = "delete"
    ROLLBACK = "rollback"


class CommitSource(str, enum.Enum):
    DIRECT = "direct"
    APPROVED_PROPOSAL = "approved_proposal"
    ROLLBACK = "rollback"


class WorldVersionChangeLevel(str, enum.Enum):
    STRUCTURE = "structure"
    OBJECT = "object"
    FIELD = "field"
    ROLLBACK = "rollback"


class AiGenerationType(str, enum.Enum):
    TEXT = "text"
    IMAGE = "image"


class AiGenerationStatus(str, enum.Enum):
    DRAFT = "draft"
    ACCEPTED = "accepted"
    REJECTED = "rejected"


class InvitationStatus(str, enum.Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    REJECTED = "rejected"


class EditorAccessRequestStatus(str, enum.Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


member_role_enum = Enum(WorldRole, name="member_role")
proposal_status_enum = Enum(ProposalStatus, name="proposal_status")
entity_type_kind_enum = Enum(EntityTypeKind, name="entity_type_kind")
entity_field_data_type_enum = Enum(EntityFieldDataType, name="entity_field_data_type")
proposal_action_enum = Enum(ProposalAction, name="proposal_action")
commit_source_enum = Enum(CommitSource, name="commit_source")
world_version_change_level_enum = Enum(WorldVersionChangeLevel, name="world_version_change_level")
ai_generation_type_enum = Enum(AiGenerationType, name="ai_generation_type")
ai_generation_status_enum = Enum(AiGenerationStatus, name="ai_generation_status")
invitation_status_enum = Enum(InvitationStatus, name="invitation_status")
editor_access_request_status_enum = Enum(EditorAccessRequestStatus, name="editor_access_request_status")


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    # Stores the display name; only email identifies an account, so names may repeat.
    username: Mapped[str] = mapped_column(String(100), index=True)
    bio: Mapped[str] = mapped_column(Text, default="", server_default="")
    # Deferred so loading a user (every authenticated request) never pulls the image.
    avatar_bytes: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True, deferred=True)
    avatar_mime_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    avatar_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    memberships: Mapped[list["WorldMember"]] = relationship(back_populates="user")

    @property
    def display_name(self) -> str:
        return self.username


class World(Base):
    __tablename__ = "worlds"
    __table_args__ = (
        Index("ix_worlds_created_by", "created_by"),
        Index("ix_worlds_visibility", "visibility"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(255), index=True)
    summary: Mapped[str] = mapped_column(Text, default="")
    visibility: Mapped[str] = mapped_column(String(20), default=WorldVisibility.PRIVATE.value)
    cover_page_image_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Uploaded cover image; deferred so listing worlds never loads the bytes.
    cover_image_bytes: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True, deferred=True)
    cover_image_mime_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    cover_image_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_by_id: Mapped[str] = mapped_column("created_by", UuidType, ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    members: Mapped[list["WorldMember"]] = relationship(back_populates="world", cascade="all, delete-orphan")
    entity_types: Mapped[list["EntityType"]] = relationship(back_populates="world", cascade="all, delete-orphan")
    entities: Mapped[list["Entity"]] = relationship(back_populates="world", cascade="all, delete-orphan")
    versions: Mapped[list["WorldVersion"]] = relationship(back_populates="world", cascade="all, delete-orphan")

    @property
    def description(self) -> str:
        return self.summary


class WorldMember(Base):
    __tablename__ = "world_members"
    __table_args__ = (
        Index("ix_world_members_user_id", "user_id"),
        Index("ix_world_members_world_id_role", "world_id", "role"),
    )

    world_id: Mapped[str] = mapped_column(UuidType, ForeignKey("worlds.id"), primary_key=True)
    user_id: Mapped[str] = mapped_column(UuidType, ForeignKey("users.id"), primary_key=True)
    role: Mapped[WorldRole] = mapped_column(member_role_enum, default=WorldRole.VIEWER)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    world: Mapped["World"] = relationship(back_populates="members")
    user: Mapped["User"] = relationship(back_populates="memberships")


class EntityTypeTemplate(Base):
    __tablename__ = "entity_type_templates"

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    key: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    color: Mapped[str] = mapped_column(String(32), default="#64748B")
    display_size: Mapped[int] = mapped_column(Integer, default=24)

    fields: Mapped[list["EntityTypeField"]] = relationship(back_populates="template", cascade="all, delete-orphan")
    world_entity_types: Mapped[list["EntityType"]] = relationship(back_populates="template")


class EntityTypeField(Base):
    __tablename__ = "entity_type_fields"
    __table_args__ = (
        UniqueConstraint("template_id", "field_key", name="uq_entity_type_fields_template_field_key"),
        Index("ix_entity_type_fields_template_id_display_order", "template_id", "display_order"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    template_id: Mapped[str] = mapped_column(UuidType, ForeignKey("entity_type_templates.id"))
    field_key: Mapped[str] = mapped_column(String(100))
    display_name: Mapped[str] = mapped_column(String(150))
    data_type: Mapped[EntityFieldDataType] = mapped_column(entity_field_data_type_enum)
    required: Mapped[bool] = mapped_column(Boolean, default=False)
    display_order: Mapped[int] = mapped_column(Integer, default=0)
    options_json: Mapped[dict | None] = mapped_column(MutableDict.as_mutable(JsonType), nullable=True)

    template: Mapped["EntityTypeTemplate"] = relationship(back_populates="fields")


class EntityType(Base):
    __tablename__ = "world_entity_types"
    __table_args__ = (
        UniqueConstraint("world_id", "name", name="uq_world_entity_type_name_per_world"),
        Index("ix_world_entity_types_template_id", "template_id"),
        Index("ix_world_entity_types_created_by", "created_by"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(UuidType, ForeignKey("worlds.id"), index=True)
    template_id: Mapped[str | None] = mapped_column(UuidType, ForeignKey("entity_type_templates.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(100))
    type_kind: Mapped[EntityTypeKind] = mapped_column(entity_type_kind_enum, default=EntityTypeKind.CUSTOM)
    custom_color: Mapped[str | None] = mapped_column("color", String(32), nullable=True)
    custom_display_size: Mapped[int | None] = mapped_column("display_size", Integer, nullable=True)
    custom_description: Mapped[str] = mapped_column("description", Text, default="")
    custom_layer_order: Mapped[int] = mapped_column("layer_order", Integer, default=0)
    custom_field_schema_json: Mapped[dict] = mapped_column(
        "field_schema", MutableDict.as_mutable(JsonType), default=dict
    )
    created_by_id: Mapped[str] = mapped_column("created_by", UuidType, ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    world: Mapped["World"] = relationship(back_populates="entity_types")
    template: Mapped["EntityTypeTemplate | None"] = relationship(back_populates="world_entity_types")
    entities: Mapped[list["Entity"]] = relationship(back_populates="entity_type")

    @property
    def description(self) -> str:
        return self.template.description if self.template else self.custom_description

    @property
    def layer_order(self) -> int:
        return 0 if self.template else self.custom_layer_order

    @property
    def color(self) -> str:
        if self.type_kind == EntityTypeKind.PREDEFINED and self.template:
            return self.template.color
        return self.custom_color or "#6F8F7D"

    @property
    def display_size(self) -> int:
        if self.type_kind == EntityTypeKind.PREDEFINED and self.template:
            return self.template.display_size
        return max(16, min(48, self.custom_display_size or 24))

    @property
    def field_schema(self) -> dict:
        if not self.template:
            if self.custom_field_schema_json:
                return self.custom_field_schema_json
            return {
                "name": {
                    "display_name": "Name",
                    "data_type": EntityFieldDataType.TEXT.value,
                    "required": True,
                    "display_order": 0,
                    "options": {"placeholder": "Enter name"},
                },
                "summary": {
                    "display_name": "Summary",
                    "data_type": EntityFieldDataType.TEXT.value,
                    "required": False,
                    "display_order": 1,
                    "options": {"placeholder": "Briefly describe this entity"},
                },
            }
        return {
            field.field_key: {
                "display_name": field.display_name,
                "data_type": field.data_type.value,
                "required": field.required,
                "display_order": field.display_order,
                "options": field.options_json,
            }
            for field in sorted(self.template.fields, key=lambda item: item.display_order)
        }


class Entity(Base):
    __tablename__ = "entities"
    __table_args__ = (
        Index("ix_entities_entity_type_id", "entity_type_id"),
        Index("ix_entities_world_id_entity_type_id", "world_id", "entity_type_id"),
        Index("ix_entities_world_id_name", "world_id", "name"),
        Index("ix_entities_created_by", "created_by"),
        Index("ix_entities_updated_by", "updated_by"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(UuidType, ForeignKey("worlds.id"), index=True)
    entity_type_id: Mapped[str] = mapped_column(UuidType, ForeignKey("world_entity_types.id"))
    name: Mapped[str] = mapped_column(String(255), index=True)
    summary: Mapped[str] = mapped_column(Text, default="")
    attributes_json: Mapped[dict] = mapped_column(MutableDict.as_mutable(JsonType), default=dict)
    current_version_no: Mapped[int] = mapped_column(Integer, default=1)
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False)
    created_by_id: Mapped[str] = mapped_column("created_by", UuidType, ForeignKey("users.id"))
    updated_by_id: Mapped[str] = mapped_column("updated_by", UuidType, ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    world: Mapped["World"] = relationship(back_populates="entities")
    entity_type: Mapped["EntityType"] = relationship(back_populates="entities")
    created_by: Mapped["User"] = relationship(foreign_keys=[created_by_id])
    versions: Mapped[list["EntityVersion"]] = relationship(back_populates="entity", cascade="all, delete-orphan")
    resources: Mapped[list["EntityResource"]] = relationship(
        back_populates="entity",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    @property
    def attributes(self) -> dict:
        return {key: value for key, value in (self.attributes_json or {}).items()
                if key not in {"_body", "_display_image"}}

    @attributes.setter
    def attributes(self, value: dict) -> None:
        body = self.body
        image_state = {key: item for key, item in (self.attributes_json or {}).items() if key == "_display_image"}
        self.attributes_json = dict(value or {})
        self.attributes_json.update(image_state)
        if body:
            self.attributes_json["_body"] = body

    @property
    def display_image(self) -> str | None:
        if "_display_image" in (self.attributes_json or {}):
            return self.attributes_json["_display_image"]
        resources = sorted(self.resources, key=lambda row: (row.display_order, row.created_at, row.id))
        resource = next((row for row in resources if row.is_profile_image), resources[0] if resources else None)
        return resource.resource_url if resource else None

    @property
    def body(self) -> str:
        return (self.attributes_json or {}).get("_body", "")

    @body.setter
    def body(self, value: str) -> None:
        data = dict(self.attributes_json or {})
        if value:
            data["_body"] = value
        else:
            data.pop("_body", None)
        self.attributes_json = data

    @property
    def current_version(self) -> int:
        return self.current_version_no

    @property
    def created_by_name(self) -> str:
        return self.created_by.display_name


class EntityResource(Base):
    __tablename__ = "entity_resources"
    __table_args__ = (
        Index("ix_entity_resources_entity_id_display_order", "entity_id", "display_order"),
        Index("ix_entity_resources_uploaded_by", "uploaded_by"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    entity_id: Mapped[str] = mapped_column(
        UuidType,
        ForeignKey("entities.id", ondelete="CASCADE"),
        index=True,
    )
    resource_url: Mapped[str] = mapped_column(Text)
    title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    caption: Mapped[str | None] = mapped_column(Text, nullable=True)
    original_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    mime_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    file_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    content_bytes: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    is_profile_image: Mapped[bool] = mapped_column(Boolean, default=False)
    display_order: Mapped[int] = mapped_column(Integer, default=0)
    uploaded_by_id: Mapped[str] = mapped_column("uploaded_by", UuidType, ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    entity: Mapped["Entity"] = relationship(back_populates="resources")


class WorldVersion(Base):
    __tablename__ = "world_versions"
    __table_args__ = (
        UniqueConstraint(
            "world_id",
            "version_major",
            "version_minor",
            "version_patch",
            name="uq_world_versions_world_semver",
        ),
        Index("ix_world_versions_world_id_committed_at", "world_id", "committed_at"),
        Index("ix_world_versions_committed_by", "committed_by"),
        Index("ix_world_versions_approved_by", "approved_by"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(UuidType, ForeignKey("worlds.id"), index=True)
    version_major: Mapped[int] = mapped_column(Integer, default=1)
    version_minor: Mapped[int] = mapped_column(Integer, default=0)
    version_patch: Mapped[int] = mapped_column(Integer, default=0)
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text, default="")
    change_level: Mapped[WorldVersionChangeLevel] = mapped_column(world_version_change_level_enum)
    commit_source: Mapped[CommitSource] = mapped_column(commit_source_enum)
    snapshot_json: Mapped[dict] = mapped_column(MutableDict.as_mutable(JsonType), default=dict)
    submitted_by_id: Mapped[str] = mapped_column("submitted_by", UuidType, ForeignKey("users.id"))
    approved_by_id: Mapped[str] = mapped_column("approved_by", UuidType, ForeignKey("users.id"))
    committed_by_id: Mapped[str] = mapped_column("committed_by", UuidType, ForeignKey("users.id"))
    committed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    rollback_target_version_id: Mapped[str | None] = mapped_column(
        UuidType,
        ForeignKey("world_versions.id"),
        nullable=True,
    )

    world: Mapped["World"] = relationship(back_populates="versions")
    changes: Mapped[list["WorldVersionChange"]] = relationship(back_populates="world_version", cascade="all, delete-orphan")
    submitted_by: Mapped["User"] = relationship(foreign_keys=[submitted_by_id])
    approved_by: Mapped["User"] = relationship(foreign_keys=[approved_by_id])
    committed_by: Mapped["User"] = relationship(foreign_keys=[committed_by_id])
    rollback_target_version: Mapped["WorldVersion | None"] = relationship(remote_side=[id])

    @property
    def version_label(self) -> str:
        return f"{self.version_major}.{self.version_minor}.{self.version_patch}"


class WorldVersionChange(Base):
    __tablename__ = "world_version_changes"
    __table_args__ = (
        Index("ix_world_version_changes_world_version_id", "world_version_id"),
        Index("ix_world_version_changes_target", "target_type", "target_id"),
        Index("ix_world_version_changes_entity_version_id", "entity_version_id"),
        Index("ix_world_version_changes_relationship_version_id", "relationship_version_id"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    world_version_id: Mapped[str] = mapped_column(
        UuidType, ForeignKey("world_versions.id", ondelete="CASCADE")
    )
    target_type: Mapped[str] = mapped_column(String(50))
    target_id: Mapped[str] = mapped_column(UuidType)
    target_name: Mapped[str] = mapped_column(String(255), default="")
    action_type: Mapped[ProposalAction] = mapped_column(proposal_action_enum)
    change_level: Mapped[WorldVersionChangeLevel] = mapped_column(world_version_change_level_enum)
    field_path: Mapped[str | None] = mapped_column(String(255), nullable=True)
    before_snapshot_json: Mapped[dict | None] = mapped_column(MutableDict.as_mutable(JsonType), nullable=True)
    after_snapshot_json: Mapped[dict | None] = mapped_column(MutableDict.as_mutable(JsonType), nullable=True)
    entity_version_id: Mapped[str | None] = mapped_column(
        UuidType, ForeignKey("entity_versions.id", ondelete="SET NULL"), nullable=True
    )
    relationship_version_id: Mapped[str | None] = mapped_column(
        UuidType,
        ForeignKey("relationship_versions.id", ondelete="SET NULL"),
        nullable=True,
    )

    world_version: Mapped["WorldVersion"] = relationship(back_populates="changes")


class EntityVersion(Base):
    __tablename__ = "entity_versions"
    __table_args__ = (
        UniqueConstraint("entity_id", "version_no", name="uq_entity_versions_entity_version_no"),
        Index("ix_entity_versions_entity_id_saved_at", "entity_id", "saved_at"),
        Index("ix_entity_versions_approved_proposal_id", "approved_proposal_id"),
        Index("ix_entity_versions_rollback_target", "rollback_target_version_id"),
        Index("ix_entity_versions_saved_by", "saved_by"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    entity_id: Mapped[str] = mapped_column(UuidType, ForeignKey("entities.id"))
    version_no: Mapped[int] = mapped_column(Integer)
    snapshot_json: Mapped[dict] = mapped_column(MutableDict.as_mutable(JsonType), default=dict)
    action_type: Mapped[ProposalAction] = mapped_column(proposal_action_enum)
    commit_source: Mapped[CommitSource] = mapped_column(commit_source_enum)
    approved_proposal_id: Mapped[str | None] = mapped_column(
        UuidType,
        ForeignKey("entity_change_proposals.id"),
        nullable=True,
    )
    rollback_target_version_id: Mapped[str | None] = mapped_column(
        UuidType,
        ForeignKey("entity_versions.id", ondelete="SET NULL"),
        nullable=True,
    )
    saved_by_id: Mapped[str] = mapped_column("saved_by", UuidType, ForeignKey("users.id"))
    saved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    entity: Mapped["Entity"] = relationship(back_populates="versions")
    saved_by: Mapped["User"] = relationship(foreign_keys=[saved_by_id])


class EntityRelationship(Base):
    __tablename__ = "entity_relationships"
    __table_args__ = (
        Index("ix_entity_relationships_source_entity_id", "source_entity_id"),
        Index("ix_entity_relationships_target_entity_id", "target_entity_id"),
        Index(
            "ix_entity_relationships_source_entity_id_target_entity_id",
            "source_entity_id",
            "target_entity_id",
        ),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(UuidType, ForeignKey("worlds.id"), index=True)
    source_entity_id: Mapped[str] = mapped_column(UuidType, ForeignKey("entities.id"))
    target_entity_id: Mapped[str] = mapped_column(UuidType, ForeignKey("entities.id"))
    label: Mapped[str] = mapped_column(String(150))
    description: Mapped[str] = mapped_column(Text, default="")
    current_version_no: Mapped[int] = mapped_column(Integer, default=1)
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False)
    created_by_id: Mapped[str] = mapped_column("created_by", UuidType, ForeignKey("users.id"))
    updated_by_id: Mapped[str] = mapped_column("updated_by", UuidType, ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class RelationshipVersion(Base):
    __tablename__ = "relationship_versions"
    __table_args__ = (
        UniqueConstraint(
            "relationship_id",
            "version_no",
            name="uq_relationship_versions_relationship_version_no",
        ),
        Index("ix_relationship_versions_relationship_id_saved_at", "relationship_id", "saved_at"),
        Index("ix_relationship_versions_approved_proposal_id", "approved_proposal_id"),
        Index("ix_relationship_versions_rollback_target", "rollback_target_version_id"),
        Index("ix_relationship_versions_saved_by", "saved_by"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    relationship_id: Mapped[str] = mapped_column(UuidType, ForeignKey("entity_relationships.id"))
    version_no: Mapped[int] = mapped_column(Integer)
    snapshot_json: Mapped[dict] = mapped_column(MutableDict.as_mutable(JsonType), default=dict)
    action_type: Mapped[ProposalAction] = mapped_column(proposal_action_enum)
    commit_source: Mapped[CommitSource] = mapped_column(commit_source_enum)
    approved_proposal_id: Mapped[str | None] = mapped_column(
        UuidType,
        ForeignKey("relationship_change_proposals.id"),
        nullable=True,
    )
    rollback_target_version_id: Mapped[str | None] = mapped_column(
        UuidType,
        ForeignKey("relationship_versions.id", ondelete="SET NULL"),
        nullable=True,
    )
    saved_by_id: Mapped[str] = mapped_column("saved_by", UuidType, ForeignKey("users.id"))
    saved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    saved_by: Mapped["User"] = relationship(foreign_keys=[saved_by_id])


class EntityChangeProposal(Base):
    __tablename__ = "entity_change_proposals"
    __table_args__ = (
        Index("ix_entity_change_proposals_entity_id", "entity_id"),
        Index("ix_entity_change_proposals_submitted_by", "submitted_by"),
        Index("ix_entity_change_proposals_reviewed_by", "reviewed_by"),
        Index("ix_entity_change_proposals_status", "status"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(UuidType, ForeignKey("worlds.id"), index=True)
    entity_id: Mapped[str | None] = mapped_column(UuidType, ForeignKey("entities.id"), nullable=True)
    submitted_by_id: Mapped[str] = mapped_column("submitted_by", UuidType, ForeignKey("users.id"))
    action_type: Mapped[ProposalAction] = mapped_column(proposal_action_enum)
    base_version_no: Mapped[int | None] = mapped_column(Integer, nullable=True)
    base_snapshot_json: Mapped[dict | None] = mapped_column(MutableDict.as_mutable(JsonType), nullable=True)
    proposed_snapshot_json: Mapped[dict] = mapped_column(MutableDict.as_mutable(JsonType), default=dict)
    resolved_snapshot_json: Mapped[dict | None] = mapped_column(MutableDict.as_mutable(JsonType), nullable=True)
    resolution_base_snapshot_json: Mapped[dict | None] = mapped_column(MutableDict.as_mutable(JsonType), nullable=True)
    resolved_against_version_no: Mapped[int | None] = mapped_column(Integer, nullable=True)
    changed_fields_json: Mapped[list | None] = mapped_column(JSON().with_variant(JSONB, "postgresql"), nullable=True)
    conflicting_fields_json: Mapped[list | None] = mapped_column(JSON().with_variant(JSONB, "postgresql"), nullable=True)
    status: Mapped[ProposalStatus] = mapped_column(proposal_status_enum, default=ProposalStatus.PENDING)
    reviewed_by_id: Mapped[str | None] = mapped_column("reviewed_by", UuidType, ForeignKey("users.id"), nullable=True)
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class RelationshipChangeProposal(Base):
    __tablename__ = "relationship_change_proposals"
    __table_args__ = (
        Index("ix_relationship_change_proposals_relationship_id", "relationship_id"),
        Index("ix_relationship_change_proposals_submitted_by", "submitted_by"),
        Index("ix_relationship_change_proposals_reviewed_by", "reviewed_by"),
        Index("ix_relationship_change_proposals_status", "status"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(UuidType, ForeignKey("worlds.id"), index=True)
    relationship_id: Mapped[str | None] = mapped_column(
        UuidType, ForeignKey("entity_relationships.id"), nullable=True
    )
    submitted_by_id: Mapped[str] = mapped_column("submitted_by", UuidType, ForeignKey("users.id"))
    action_type: Mapped[ProposalAction] = mapped_column(proposal_action_enum)
    base_version_no: Mapped[int | None] = mapped_column(Integer, nullable=True)
    base_snapshot_json: Mapped[dict | None] = mapped_column(MutableDict.as_mutable(JsonType), nullable=True)
    proposed_snapshot_json: Mapped[dict] = mapped_column(MutableDict.as_mutable(JsonType), default=dict)
    resolved_snapshot_json: Mapped[dict | None] = mapped_column(MutableDict.as_mutable(JsonType), nullable=True)
    resolution_base_snapshot_json: Mapped[dict | None] = mapped_column(MutableDict.as_mutable(JsonType), nullable=True)
    resolved_against_version_no: Mapped[int | None] = mapped_column(Integer, nullable=True)
    changed_fields_json: Mapped[list | None] = mapped_column(JSON().with_variant(JSONB, "postgresql"), nullable=True)
    conflicting_fields_json: Mapped[list | None] = mapped_column(JSON().with_variant(JSONB, "postgresql"), nullable=True)
    status: Mapped[ProposalStatus] = mapped_column(proposal_status_enum, default=ProposalStatus.PENDING)
    reviewed_by_id: Mapped[str | None] = mapped_column("reviewed_by", UuidType, ForeignKey("users.id"), nullable=True)
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ForumThread(Base):
    __tablename__ = "forum_threads"
    __table_args__ = (
        Index("ix_forum_threads_created_by", "created_by"),
        Index("ix_forum_threads_world_visibility", "world_id", "visibility"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(UuidType, ForeignKey("worlds.id"), index=True)
    title: Mapped[str] = mapped_column(String(255))
    category: Mapped[str] = mapped_column(String(100), default="General", server_default="General")
    visibility: Mapped[str] = mapped_column(String(10), default="public", server_default="public")
    created_by_id: Mapped[str] = mapped_column("created_by", UuidType, ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    posts: Mapped[list["ForumPost"]] = relationship(back_populates="thread", cascade="all, delete-orphan")


class ForumPost(Base):
    __tablename__ = "forum_posts"
    __table_args__ = (
        Index("ix_forum_posts_thread_id", "thread_id"),
        Index("ix_forum_posts_author_id", "author_id"),
        Index("ix_forum_posts_parent_post_id", "parent_post_id"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    thread_id: Mapped[str] = mapped_column(UuidType, ForeignKey("forum_threads.id"))
    author_id: Mapped[str] = mapped_column(UuidType, ForeignKey("users.id"))
    parent_post_id: Mapped[str | None] = mapped_column(UuidType, ForeignKey("forum_posts.id"), nullable=True)
    content: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    thread: Mapped["ForumThread"] = relationship(back_populates="posts")


class WorldInvitation(Base):
    __tablename__ = "world_invitations"
    __table_args__ = (
        Index("ix_world_invitations_invited_by", "invited_by"),
        Index("ix_world_invitations_status", "status"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(UuidType, ForeignKey("worlds.id"), index=True)
    invited_user_id: Mapped[str] = mapped_column(UuidType, ForeignKey("users.id"), index=True)
    invited_by_id: Mapped[str] = mapped_column("invited_by", UuidType, ForeignKey("users.id"))
    role: Mapped[WorldRole] = mapped_column(member_role_enum)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[InvitationStatus] = mapped_column(invitation_status_enum, default=InvitationStatus.PENDING)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class EditorAccessRequest(Base):
    __tablename__ = "editor_access_requests"
    __table_args__ = (
        Index("ix_editor_access_requests_status", "status"),
        Index("ix_editor_access_requests_world_id_status", "world_id", "status"),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(UuidType, ForeignKey("worlds.id"), index=True)
    requested_by_id: Mapped[str] = mapped_column("requested_by", UuidType, ForeignKey("users.id"), index=True)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[EditorAccessRequestStatus] = mapped_column(
        editor_access_request_status_enum,
        default=EditorAccessRequestStatus.PENDING,
    )
    reviewed_by_id: Mapped[str | None] = mapped_column("reviewed_by", UuidType, ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(UuidType, ForeignKey("users.id"), index=True)
    world_id: Mapped[str | None] = mapped_column(UuidType, ForeignKey("worlds.id"), nullable=True, index=True)
    type: Mapped[str] = mapped_column(String(50))
    title: Mapped[str] = mapped_column(String(255))
    body: Mapped[str] = mapped_column(Text, default="")
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    invitation_id: Mapped[str | None] = mapped_column(UuidType, ForeignKey("world_invitations.id"), nullable=True)
    editor_request_id: Mapped[str | None] = mapped_column(
        UuidType,
        ForeignKey("editor_access_requests.id"),
        nullable=True,
    )
    entity_proposal_id: Mapped[str | None] = mapped_column(
        UuidType,
        ForeignKey("entity_change_proposals.id"),
        nullable=True,
    )
    relationship_proposal_id: Mapped[str | None] = mapped_column(
        UuidType,
        ForeignKey("relationship_change_proposals.id"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AiImageDraft(Base):
    """Image-only drafts; text generation and its review lifecycle stay independent."""
    __tablename__ = "ai_image_drafts"
    __table_args__ = (Index("ix_ai_image_drafts_author_world", "requested_by", "world_id", "created_at"),)

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(UuidType, ForeignKey("worlds.id", ondelete="CASCADE"), index=True)
    entity_id: Mapped[str | None] = mapped_column(UuidType, ForeignKey("entities.id", ondelete="CASCADE"), nullable=True)
    requested_by_id: Mapped[str] = mapped_column("requested_by", UuidType, ForeignKey("users.id"))
    target_kind: Mapped[str] = mapped_column(String(20))
    target_name: Mapped[str] = mapped_column(String(255))
    prompt: Mapped[str] = mapped_column(Text)
    style: Mapped[str] = mapped_column(String(40))
    aspect_ratio: Mapped[str] = mapped_column(String(10))
    status: Mapped[str] = mapped_column(String(20), default="prepared")
    context_snapshot_json: Mapped[dict] = mapped_column(MutableDict.as_mutable(JsonType))
    visual_brief_json: Mapped[dict] = mapped_column(MutableDict.as_mutable(JsonType))
    output_bytes: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True, deferred=True)
    mime_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    adoption_json: Mapped[dict | None] = mapped_column(MutableDict.as_mutable(JsonType), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    generation_started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AiGeneration(Base):
    __tablename__ = "ai_generations"
    __table_args__ = (
        Index("ix_ai_generations_entity_id", "entity_id"),
        Index("ix_ai_generations_requested_by", "requested_by"),
        Index("ix_ai_generations_reviewed_by", "reviewed_by"),
        Index("ix_ai_generations_status", "status"),
        Index(
            "ix_ai_generations_draft_retention",
            "requested_by",
            "world_id",
            "entity_id",
            "generation_type",
            "created_at",
            "id",
            postgresql_where=text("status = 'DRAFT'"),
        ),
    )

    id: Mapped[str] = mapped_column(UuidType, primary_key=True, default=new_id)
    world_id: Mapped[str] = mapped_column(UuidType, ForeignKey("worlds.id"), index=True)
    entity_id: Mapped[str | None] = mapped_column(UuidType, ForeignKey("entities.id"), nullable=True)
    requested_by_id: Mapped[str] = mapped_column("requested_by", UuidType, ForeignKey("users.id"))
    generation_type: Mapped[AiGenerationType] = mapped_column(
        ai_generation_type_enum, default=AiGenerationType.TEXT
    )
    prompt: Mapped[str] = mapped_column(Text)
    context_snapshot_json: Mapped[dict | None] = mapped_column(MutableDict.as_mutable(JsonType), nullable=True)
    output_text: Mapped[str] = mapped_column(Text, default="")
    output_asset_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[AiGenerationStatus] = mapped_column(
        ai_generation_status_enum, default=AiGenerationStatus.DRAFT
    )
    reviewed_by_id: Mapped[str | None] = mapped_column("reviewed_by", UuidType, ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    @property
    def generated_text(self) -> str:
        return self.output_text

    @property
    def accepted(self) -> bool:
        return self.status == AiGenerationStatus.ACCEPTED


DEFAULT_ENTITY_TYPE_TEMPLATES = [
    {
        "key": "character",
        "display_name": "Character",
        "description": "People, creatures, and notable beings in a world.",
        "color": "#B5432E",
        "display_size": 24,
        "fields": [
            ("name", "Name", True, "Enter character name"),
            ("age", "Age", False, "e.g. 32"),
            ("gender", "Gender", False, "e.g. Woman"),
            ("species", "Species", False, "e.g. Human"),
            ("occupation_role", "Occupation / Role", False, "e.g. Ranger"),
            ("summary", "Summary", False, "Briefly describe this character"),
        ],
    },
    {
        "key": "location",
        "display_name": "Location",
        "description": "Places, regions, settlements, and landmarks.",
        "color": "#4C8C5A",
        "display_size": 36,
        "fields": [
            ("name", "Name", True, "Enter location name"),
            ("type", "Type", False, "e.g. Country / City / Building / Natural Area"),
            ("region", "Region", False, "e.g. Northern Realm / North / South / East / West"),
            ("climate", "Climate", False, "e.g. Tropical Monsoon / Arctic"),
            ("terrain", "Terrain", False, "e.g. Mountain / Hill / Plain"),
            ("summary", "Summary", False, "Briefly describe this location"),
        ],
    },
    {
        "key": "faction",
        "display_name": "Faction",
        "description": "Political, cultural, revolutionary, and other aligned groups.",
        "color": "#D98E3C",
        "display_size": 32,
        "fields": [
            ("name", "Name", True, "Enter faction name"),
            ("type", "Type", False, "e.g. Political / Cultural / Revolutionary"),
            ("ideology_values", "Ideology / Values", False, "Describe the faction's beliefs and values"),
            ("goals_agenda", "Goals / Agenda", False, "Describe the faction's goals or agenda"),
            ("status", "Status", False, "e.g. Active / Inactive / Disbanded / Historical"),
            ("summary", "Summary", False, "Briefly describe this faction"),
        ],
    },
    {
        "key": "organisation",
        "display_name": "Organisation",
        "description": "Structured institutions and formal groups.",
        "color": "#3D7EA6",
        "display_size": 28,
        "fields": [
            ("name", "Name", True, "Enter organisation name"),
            ("type", "Type", False, "e.g. Government / Military / Religious / Academic"),
            ("purpose_function", "Purpose / Function", False, "Describe the organisation's purpose"),
            ("structure", "Structure", False, "e.g. Hierarchical / Council-led"),
            ("status", "Status", False, "e.g. Active / Inactive / Disbanded / Historical"),
            ("summary", "Summary", False, "Briefly describe this organisation"),
        ],
    },
]

DEFAULT_WORLD_ENTITY_TYPE_KEYS = {
    "character",
    "location",
    "faction",
    "organisation",
}


def seed_entity_type_templates(db) -> None:
    templates_by_key = {}
    for definition in DEFAULT_ENTITY_TYPE_TEMPLATES:
        template = (
            db.query(EntityTypeTemplate)
            .filter(EntityTypeTemplate.key == definition["key"])
            .first()
        )
        if not template:
            template = EntityTypeTemplate(key=definition["key"], display_name=definition["display_name"])
            db.add(template)
        template.display_name = definition["display_name"]
        template.description = definition["description"]
        template.color = definition["color"]
        template.display_size = definition["display_size"]
        db.flush()
        templates_by_key[definition["key"]] = template

        existing_fields = {field.field_key: field for field in template.fields}
        current_keys = set()
        for display_order, (field_key, display_name, required, placeholder) in enumerate(definition["fields"]):
            current_keys.add(field_key)
            field = existing_fields.get(field_key)
            if not field:
                field = EntityTypeField(template_id=template.id, field_key=field_key)
                db.add(field)
            field.display_name = display_name
            field.data_type = EntityFieldDataType.TEXT
            field.required = required
            field.display_order = display_order
            field.options_json = {"placeholder": placeholder}
        for field_key, field in existing_fields.items():
            if field_key not in current_keys:
                db.delete(field)

    deprecated_templates = (
        db.query(EntityTypeTemplate)
        .filter(EntityTypeTemplate.key.in_({"item", "event"}))
        .all()
    )
    for template in deprecated_templates:
        for world_type in list(template.world_entity_types):
            has_entities = (
                db.query(Entity.id)
                .filter(Entity.entity_type_id == world_type.id)
                .first()
                is not None
            )
            if not has_entities:
                db.delete(world_type)
                continue

            # Preserve existing entity data, but legacy types with no entities
            # must disappear rather than being exposed as apparent custom types.
            world_type.custom_color = world_type.custom_color or template.color
            world_type.custom_display_size = (
                world_type.custom_display_size or template.display_size
            )
            world_type.type_kind = EntityTypeKind.CUSTOM
            world_type.template = None

        db.flush()
        db.delete(template)

    for world in db.query(World).all():
        existing_names = {
            name
            for (name,) in db.query(EntityType.name).filter(EntityType.world_id == world.id).all()
        }
        for definition in DEFAULT_ENTITY_TYPE_TEMPLATES:
            if definition["display_name"] in existing_names:
                continue
            db.add(
                EntityType(
                    world_id=world.id,
                    template_id=templates_by_key[definition["key"]].id,
                    name=definition["display_name"],
                    type_kind=EntityTypeKind.PREDEFINED,
                    created_by_id=world.created_by_id,
                )
            )
    db.commit()
