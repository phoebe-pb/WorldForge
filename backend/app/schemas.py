from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.models import (
    EditorAccessRequestStatus,
    InvitationStatus,
    ProposalAction,
    ProposalStatus,
    WorldRole,
    WorldVersionChangeLevel,
    WorldVisibility,
)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserCreate(BaseModel):
    email: EmailStr
    display_name: str
    password: str = Field(min_length=8)

    @field_validator("password")
    @classmethod
    def password_must_be_strong(cls, value: str) -> str:
        if len(value) < 8:
            raise ValueError("Password must be at least 8 characters long")
        if not any(char.islower() for char in value):
            raise ValueError("Password must include a lowercase letter")
        if not any(char.isupper() for char in value):
            raise ValueError("Password must include an uppercase letter")
        if not any(char.isdigit() for char in value):
            raise ValueError("Password must include a number")
        return value


class UserRead(BaseModel):
    id: str
    email: EmailStr
    display_name: str
    bio: str = ""
    created_at: datetime | None = None
    # None when the user has no avatar; changes whenever a new one is uploaded.
    avatar_updated_at: datetime | None = None

    model_config = {"from_attributes": True}


class UserProfileUpdate(BaseModel):
    display_name: str | None = Field(default=None, max_length=100)
    bio: str | None = Field(default=None, max_length=1000)

    @field_validator("display_name")
    @classmethod
    def display_name_must_not_be_blank(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("Display name cannot be empty")
        return value


class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8)

    @field_validator("new_password")
    @classmethod
    def password_must_be_strong(cls, value: str) -> str:
        return UserCreate.password_must_be_strong(value)


class UserActivityRead(BaseModel):
    kind: Literal["entity", "relationship", "proposal", "forum_thread", "forum_post"]
    action: str
    title: str
    world_id: str
    world_name: str
    occurred_at: datetime


class UserProfileStatsRead(BaseModel):
    owned_worlds: int
    collaborations: int
    contributions: int
    forum_posts: int
    proposals: int


class UserProfileRead(BaseModel):
    user: UserRead
    stats: UserProfileStatsRead
    recent_activity: list[UserActivityRead]


class UserSearchRead(BaseModel):
    id: str
    email: EmailStr
    display_name: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class LocalPasswordResetRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)

    @field_validator("password")
    @classmethod
    def password_must_be_strong(cls, value: str) -> str:
        return UserCreate.password_must_be_strong(value)


class WorldCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: str = Field(min_length=1)
    cover_page_image_url: str | None = None
    visibility: WorldVisibility = WorldVisibility.PRIVATE
    viewer_emails: list[EmailStr] = Field(default_factory=list)
    editor_emails: list[EmailStr] = Field(default_factory=list)
    co_owner_emails: list[EmailStr] = Field(default_factory=list)

    @field_validator("name")
    @classmethod
    def name_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("World name is required")
        return value

    @field_validator("description")
    @classmethod
    def description_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("World description is required")
        return value


class WorldAccessUpdate(BaseModel):
    visibility: WorldVisibility
    viewer_emails: list[EmailStr] = Field(default_factory=list)
    editor_emails: list[EmailStr] = Field(default_factory=list)
    co_owner_emails: list[EmailStr] = Field(default_factory=list)


class WorldDescriptionUpdate(BaseModel):
    description: str = Field(max_length=10000)


class WorldUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10000)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("World name is required")
        return WorldCreate.name_must_not_be_blank(value)

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("World description cannot be null")
        return value.strip()


class WorldRead(BaseModel):
    id: str
    name: str
    description: str
    cover_page_image_url: str | None = None
    # None when the world has no uploaded cover; changes on every upload.
    cover_image_updated_at: datetime | None = None
    visibility: WorldVisibility = WorldVisibility.PRIVATE
    created_at: datetime
    updated_at: datetime
    role: WorldRole | None = None
    is_member: bool = True

    model_config = {"from_attributes": True}


class WorldListResponse(BaseModel):
    worlds: list[WorldRead]
    total_world_count: int
    owned_world_count: int
    collaborator_count: int


class WorldVersionChangeRead(BaseModel):
    id: str
    target_type: str
    target_id: str
    target_name: str
    action_type: str
    change_level: WorldVersionChangeLevel
    field_path: str | None = None
    before_snapshot: dict | None = None
    after_snapshot: dict | None = None


class WorldVersionRead(BaseModel):
    id: str
    world_id: str
    version_label: str
    version_major: int
    version_minor: int
    version_patch: int
    title: str
    description: str
    change_level: WorldVersionChangeLevel
    commit_source: str
    submitted_by_name: str
    approved_by_name: str
    committed_by_name: str
    committed_at: datetime
    rollback_target_version_id: str | None = None
    changes: list[WorldVersionChangeRead] = Field(default_factory=list)


class PendingInvitationRead(BaseModel):
    id: str
    email: EmailStr
    role: WorldRole
    status: InvitationStatus
    created_at: datetime

    model_config = {"from_attributes": True}


class WorldMemberRead(BaseModel):
    email: EmailStr
    role: WorldRole


class WorldAccessRead(BaseModel):
    visibility: WorldVisibility
    members: list[WorldMemberRead] = Field(default_factory=list)
    viewer_emails: list[EmailStr]
    editor_emails: list[EmailStr]
    co_owner_emails: list[EmailStr]
    pending_invitations: list[PendingInvitationRead] = Field(default_factory=list)
    invitations: list[PendingInvitationRead] = Field(default_factory=list)


class EditorAccessRequestRead(BaseModel):
    id: str
    world_id: str
    world_name: str
    requested_by_email: EmailStr
    status: EditorAccessRequestStatus
    created_at: datetime


class EditorAccessRequestReview(BaseModel):
    decision: EditorAccessRequestStatus

    @field_validator("decision")
    @classmethod
    def decision_must_be_final(cls, value: EditorAccessRequestStatus) -> EditorAccessRequestStatus:
        if value not in {EditorAccessRequestStatus.APPROVED, EditorAccessRequestStatus.REJECTED}:
            raise ValueError("Decision must be approved or rejected")
        return value


class InvitationResponse(BaseModel):
    decision: InvitationStatus

    @field_validator("decision")
    @classmethod
    def decision_must_be_final(cls, value: InvitationStatus) -> InvitationStatus:
        if value not in {InvitationStatus.ACCEPTED, InvitationStatus.REJECTED}:
            raise ValueError("Decision must be accepted or rejected")
        return value


class NotificationRead(BaseModel):
    id: str
    type: str
    title: str
    body: str
    is_read: bool
    world_id: str | None = None
    invitation_id: str | None = None
    editor_request_id: str | None = None
    entity_proposal_id: str | None = None
    relationship_proposal_id: str | None = None
    created_at: datetime
    proposal_status: ProposalStatus | None = None
    proposal_action: str | None = None
    proposal_target_type: str | None = None
    proposal_target_name: str | None = None
    invitation_status: InvitationStatus | None = None
    invitation_role: WorldRole | None = None
    inviter_name: str | None = None
    request_status: EditorAccessRequestStatus | None = None
    requester_name: str | None = None
    requester_avatar_url: str | None = None
    requester_email: EmailStr | None = None
    requester_joined_at: datetime | None = None
    requester_world_count: int | None = None
    requester_collaboration_count: int | None = None
    request_message: str | None = None
    world_name: str | None = None


class ProposalReview(BaseModel):
    decision: ProposalStatus

    @field_validator("decision")
    @classmethod
    def decision_must_be_final(cls, value: ProposalStatus) -> ProposalStatus:
        if value not in {ProposalStatus.APPROVED, ProposalStatus.REJECTED}:
            raise ValueError("Decision must be approved or rejected")
        return value


class ProposalResolve(BaseModel):
    resolved_snapshot: dict = Field(default_factory=dict)


class EntityTypeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = ""
    layer_order: int = 0
    field_schema: dict = Field(default_factory=dict)
    color: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    display_size: int = Field(default=24, ge=16, le=48)

    @field_validator("name")
    @classmethod
    def name_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Entity type name is required")
        return value


class EntityTypeRead(BaseModel):
    id: str
    world_id: str
    name: str
    type_kind: str
    description: str
    layer_order: int
    field_schema: dict
    color: str
    display_size: int

    model_config = {"from_attributes": True}


class EntityCreate(BaseModel):
    copy_source_entity_id: str | None = None
    world_id: str
    entity_type_id: str
    name: str = Field(min_length=1, max_length=255)
    summary: str = ""
    body: str = ""
    attributes: dict = Field(default_factory=dict)

    @field_validator("name")
    @classmethod
    def name_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Entity name is required")
        return value


class EntityUpdate(BaseModel):
    entity_type_id: str
    name: str = Field(min_length=1, max_length=255)
    summary: str = ""
    body: str = ""
    attributes: dict = Field(default_factory=dict)

    @field_validator("name")
    @classmethod
    def name_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Entity name is required")
        return value


class EntityRelationshipIntent(BaseModel):
    related_entity_id: str
    label: str = Field(min_length=1, max_length=150)
    direction: Literal["outgoing", "incoming"] = "outgoing"

    @field_validator("label")
    @classmethod
    def normalize_label(cls, value: str) -> str:
        normalized = " ".join(value.split())
        if not normalized:
            raise ValueError("Relationship label is required")
        return normalized


class EntityProposalCreate(BaseModel):
    copy_source_entity_id: str | None = None
    world_id: str
    entity_id: str | None = None
    entity_type_id: str
    name: str = Field(min_length=1, max_length=255)
    summary: str = ""
    body: str = ""
    attributes: dict = Field(default_factory=dict)
    relationship: EntityRelationshipIntent | None = None
    action_type: ProposalAction = ProposalAction.UPDATE
    rollback_target_version_id: str | None = None

    @field_validator("name")
    @classmethod
    def name_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Entity name is required")
        return value

    @field_validator("action_type")
    @classmethod
    def action_must_be_entity_change(cls, value: ProposalAction) -> ProposalAction:
        if value not in {ProposalAction.CREATE, ProposalAction.UPDATE, ProposalAction.DELETE, ProposalAction.ROLLBACK}:
            raise ValueError("Action must be create, update, delete, or rollback")
        return value


class EntityProposalRead(BaseModel):
    id: str
    world_id: str
    target_type: str = "entity"
    entity_id: str | None = None
    entity_name: str
    relationship_id: str | None = None
    relationship_label: str | None = None
    target_name: str | None = None
    submitted_by_name: str
    action_type: str
    base_version_no: int | None = None
    base_snapshot: dict
    current_snapshot: dict | None = None
    proposed_snapshot: dict
    resolved_snapshot: dict | None = None
    resolved_against_version_no: int | None = None
    changed_fields: list[str] = Field(default_factory=list)
    conflicting_fields: list[str] = Field(default_factory=list)
    status: str
    reviewed_by_name: str | None = None
    submitted_at: datetime
    reviewed_at: datetime | None = None


class EntityRead(BaseModel):
    id: str
    world_id: str
    entity_type_id: str
    display_image: str | None = None
    name: str
    summary: str
    body: str
    attributes: dict
    current_version: int
    is_deleted: bool = False
    created_by_name: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class EntityResourceRead(BaseModel):
    id: str
    entity_id: str
    resource_url: str
    title: str | None = None
    caption: str | None = None
    original_filename: str | None = None
    mime_type: str | None = None
    file_size: int | None = None
    is_profile_image: bool
    display_order: int
    created_at: datetime

    model_config = {"from_attributes": True}


class EntityVersionRead(BaseModel):
    id: str
    entity_id: str
    version_no: int
    snapshot: dict
    action_type: str
    commit_source: str
    rollback_target_version_id: str | None = None
    saved_by_name: str
    saved_at: datetime


class RelationshipVersionRead(BaseModel):
    id: str
    relationship_id: str
    version_no: int
    snapshot: dict
    action_type: str
    commit_source: str
    rollback_target_version_id: str | None = None
    saved_by_name: str
    saved_at: datetime


class RelationshipCreate(BaseModel):
    world_id: str
    source_entity_id: str
    target_entity_id: str
    label: str = Field(min_length=1, max_length=150)
    description: str = ""

    @field_validator("label")
    @classmethod
    def normalize_label(cls, value: str) -> str:
        normalized = " ".join(value.split())
        if not normalized:
            raise ValueError("Relationship label is required")
        return normalized


class RelationshipUpdate(BaseModel):
    source_entity_id: str | None = None
    target_entity_id: str | None = None
    label: str | None = Field(default=None, min_length=1, max_length=150)
    description: str | None = None

    @field_validator("label")
    @classmethod
    def normalize_label(cls, value: str | None) -> str | None:
        if value is None:
            return value
        normalized = " ".join(value.split())
        if not normalized:
            raise ValueError("Relationship label is required")
        return normalized


class RelationshipProposalCreate(BaseModel):
    world_id: str
    relationship_id: str | None = None
    source_entity_id: str
    target_entity_id: str
    label: str = Field(min_length=1, max_length=150)
    description: str = ""
    action_type: ProposalAction = ProposalAction.UPDATE

    @field_validator("label")
    @classmethod
    def normalize_label(cls, value: str) -> str:
        return RelationshipCreate.normalize_label(value)

    @field_validator("action_type")
    @classmethod
    def action_must_be_relationship_change(cls, value: ProposalAction) -> ProposalAction:
        if value not in {ProposalAction.CREATE, ProposalAction.UPDATE, ProposalAction.DELETE, ProposalAction.ROLLBACK}:
            raise ValueError("Action must be create, update, delete, or rollback")
        return value


class RelationshipRead(BaseModel):
    id: str
    world_id: str
    source_entity_id: str
    target_entity_id: str
    label: str
    description: str
    current_version: int
    is_deleted: bool = False
    created_at: datetime
    updated_at: datetime


class GraphNodeRead(BaseModel):
    id: str
    name: str
    summary: str
    entity_type_id: str
    entity_type_name: str
    color: str
    display_size: int


class GraphEdgeRead(BaseModel):
    id: str
    source_entity_id: str
    target_entity_id: str
    label: str
    description: str


class GraphRead(BaseModel):
    world_id: str
    nodes: list[GraphNodeRead]
    edges: list[GraphEdgeRead]


class ForumThreadCreate(BaseModel):
    world_id: str
    title: str = Field(min_length=1, max_length=255)
    category: str = Field(default="General", min_length=1, max_length=100)
    visibility: Literal["public", "private"] = "public"
    content: str = Field(min_length=1, max_length=10000)

    @field_validator("title", "category", "content")
    @classmethod
    def forum_text_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Forum fields cannot be blank")
        return value


class ForumPostCreate(BaseModel):
    parent_post_id: str | None = Field(
        default=None,
        min_length=36,
        max_length=36,
        pattern=r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$",
    )
    content: str = Field(min_length=1, max_length=10000)

    @field_validator("content")
    @classmethod
    def content_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Reply cannot be blank")
        return value


class ForumPostRead(BaseModel):
    parent_post_id: str | None = None
    id: str
    thread_id: str
    content: str
    author_id: str
    author_name: str
    author_avatar_url: str | None = None
    created_at: datetime
    updated_at: datetime


class ForumThreadSummaryRead(BaseModel):
    id: str
    world_id: str
    title: str
    category: str
    visibility: Literal["public", "private"]
    author_id: str
    author_name: str
    author_avatar_url: str | None = None
    created_at: datetime
    updated_at: datetime
    reply_count: int


class ForumThreadRead(ForumThreadSummaryRead):
    posts: list[ForumPostRead]


class WorldWorkspaceRead(BaseModel):
    entity_types: list[EntityTypeRead]
    entities: list[EntityRead]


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
