from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.images import read_uploaded_image, versioned_image_response
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models import (
    Entity,
    EntityChangeProposal,
    EntityRelationship,
    EntityVersion,
    ForumPost,
    ForumThread,
    RelationshipChangeProposal,
    RelationshipVersion,
    User,
    World,
    WorldMember,
    WorldRole,
)
from app.schemas import (
    LocalPasswordResetRequest,
    LoginRequest,
    PasswordChangeRequest,
    Token,
    UserCreate,
    UserProfileRead,
    UserProfileUpdate,
    UserRead,
    UserSearchRead,
)


router = APIRouter()


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    email = payload.email.lower()
    # Only email identifies an account; display names may be shared.
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="Email is already registered")
    user = User(
        email=email,
        username=payload.display_name,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    try:
        db.flush()
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Email is already registered") from exc
    db.refresh(user)
    return user


@router.post("/login", response_model=Token)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password. For this local prototype, enter a new strong password and click Reset local password.",
        )
    return Token(access_token=create_access_token(user.id))


RECENT_ACTIVITY_LIMIT = 8
# The frontend resizes avatars to ~256px before upload, so real uploads are tens of KB.
MAX_AVATAR_BYTES = 1024 * 1024


@router.get("/me", response_model=UserRead)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user


@router.patch("/me", response_model=UserRead)
def update_current_user(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.display_name is not None:
        current_user.username = payload.display_name
    if payload.bio is not None:
        current_user.bio = payload.bio.strip()
    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    payload: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    if verify_password(payload.new_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="New password must be different from the current password")
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()


@router.put("/me/avatar", response_model=UserRead)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    content, mime_type = await read_uploaded_image(file, MAX_AVATAR_BYTES, "Avatars")
    current_user.avatar_bytes = content
    current_user.avatar_mime_type = mime_type
    current_user.avatar_updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(current_user)
    return current_user


@router.delete("/me/avatar", response_model=UserRead)
def delete_avatar(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.avatar_bytes = None
    current_user.avatar_mime_type = None
    current_user.avatar_updated_at = None
    db.commit()
    db.refresh(current_user)
    return current_user


@router.get("/me/avatar")
def read_avatar(current_user: User = Depends(get_current_user)):
    if current_user.avatar_updated_at is None or current_user.avatar_bytes is None:
        raise HTTPException(status_code=404, detail="No avatar uploaded")
    return versioned_image_response(current_user.avatar_bytes, current_user.avatar_mime_type)


@router.get("/me/profile", response_model=UserProfileRead)
def read_current_user_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user.id

    role_counts = dict(
        db.query(WorldMember.role, func.count())
        .filter(WorldMember.user_id == user_id)
        .group_by(WorldMember.role)
        .all()
    )
    owned_worlds = role_counts.get(WorldRole.OWNER, 0)
    collaborations = role_counts.get(WorldRole.CO_OWNER, 0) + role_counts.get(WorldRole.EDITOR, 0)

    def count(column, *criteria) -> int:
        return db.query(func.count(column)).filter(*criteria).scalar() or 0

    # Versions record who committed a change; an approved proposal is saved by its
    # reviewer, so the proposer's share is counted through their proposals instead.
    entity_versions = count(EntityVersion.id, EntityVersion.saved_by_id == user_id)
    relationship_versions = count(RelationshipVersion.id, RelationshipVersion.saved_by_id == user_id)
    proposals = count(EntityChangeProposal.id, EntityChangeProposal.submitted_by_id == user_id) + count(
        RelationshipChangeProposal.id, RelationshipChangeProposal.submitted_by_id == user_id
    )
    forum_posts = count(ForumThread.id, ForumThread.created_by_id == user_id) + count(
        ForumPost.id, ForumPost.author_id == user_id
    )

    return {
        "user": current_user,
        "stats": {
            "owned_worlds": owned_worlds,
            "collaborations": collaborations,
            "contributions": entity_versions + relationship_versions + proposals,
            "forum_posts": forum_posts,
            "proposals": proposals,
        },
        "recent_activity": recent_activity(db, user_id),
    }


def recent_activity(db: Session, user_id: str) -> list[dict]:
    limit = RECENT_ACTIVITY_LIMIT
    items: list[dict] = []

    entity_rows = (
        db.query(EntityVersion.action_type, EntityVersion.saved_at, Entity.name, World.id, World.name)
        .join(Entity, EntityVersion.entity_id == Entity.id)
        .join(World, Entity.world_id == World.id)
        .filter(EntityVersion.saved_by_id == user_id)
        .order_by(EntityVersion.saved_at.desc())
        .limit(limit)
    )
    for action, saved_at, entity_name, world_id, world_name in entity_rows:
        items.append(activity_item("entity", action.value, entity_name, world_id, world_name, saved_at))

    relationship_rows = (
        db.query(
            RelationshipVersion.action_type,
            RelationshipVersion.saved_at,
            EntityRelationship.label,
            World.id,
            World.name,
        )
        .join(EntityRelationship, RelationshipVersion.relationship_id == EntityRelationship.id)
        .join(World, EntityRelationship.world_id == World.id)
        .filter(RelationshipVersion.saved_by_id == user_id)
        .order_by(RelationshipVersion.saved_at.desc())
        .limit(limit)
    )
    for action, saved_at, label, world_id, world_name in relationship_rows:
        items.append(activity_item("relationship", action.value, label, world_id, world_name, saved_at))

    for proposal_model, title_key in ((EntityChangeProposal, "name"), (RelationshipChangeProposal, "label")):
        proposal_rows = (
            db.query(proposal_model, World.id, World.name)
            .join(World, proposal_model.world_id == World.id)
            .filter(proposal_model.submitted_by_id == user_id)
            .order_by(proposal_model.submitted_at.desc())
            .limit(limit)
        )
        for proposal, world_id, world_name in proposal_rows:
            snapshot = proposal.proposed_snapshot_json or proposal.base_snapshot_json or {}
            title = str(snapshot.get(title_key) or "Untitled")
            items.append(
                activity_item("proposal", proposal.action_type.value, title, world_id, world_name, proposal.submitted_at)
            )

    thread_rows = (
        db.query(ForumThread.title, ForumThread.created_at, World.id, World.name)
        .join(World, ForumThread.world_id == World.id)
        .filter(ForumThread.created_by_id == user_id)
        .order_by(ForumThread.created_at.desc())
        .limit(limit)
    )
    for title, created_at, world_id, world_name in thread_rows:
        items.append(activity_item("forum_thread", "create", title, world_id, world_name, created_at))

    post_rows = (
        db.query(ForumThread.title, ForumPost.created_at, World.id, World.name)
        .join(ForumThread, ForumPost.thread_id == ForumThread.id)
        .join(World, ForumThread.world_id == World.id)
        .filter(ForumPost.author_id == user_id)
        .order_by(ForumPost.created_at.desc())
        .limit(limit)
    )
    for title, created_at, world_id, world_name in post_rows:
        items.append(activity_item("forum_post", "create", title, world_id, world_name, created_at))

    items.sort(key=lambda item: item["occurred_at"], reverse=True)
    return items[:limit]


def activity_item(kind: str, action: str, title: str, world_id: str, world_name: str, occurred_at) -> dict:
    return {
        "kind": kind,
        "action": action,
        "title": title,
        "world_id": world_id,
        "world_name": world_name,
        "occurred_at": occurred_at,
    }


@router.post("/local-reset-password", response_model=Token)
def local_reset_password(payload: LocalPasswordResetRequest, db: Session = Depends(get_db)):
    if settings.environment == "production":
        raise HTTPException(status_code=404, detail="Not found")

    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user:
        raise HTTPException(status_code=404, detail="No local account found for this email")
    user.password_hash = hash_password(payload.password)
    db.commit()
    return Token(access_token=create_access_token(user.id))


@router.get("/users/search", response_model=list[UserSearchRead])
def search_users(
    q: str = "",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not q.strip():
        return []
    query = db.query(User).filter(User.id != current_user.id)
    escaped = q.strip().lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    needle = f"%{escaped}%"
    query = query.filter(
        or_(User.email.ilike(needle, escape="\\"), User.username.ilike(needle, escape="\\"))
    )
    users = query.order_by(User.email).limit(20).all()
    return [
        {"id": user.id, "email": user.email, "display_name": user.display_name}
        for user in users
    ]
