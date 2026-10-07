from datetime import datetime, timezone
from urllib.parse import quote
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import exists, func, or_
from sqlalchemy.orm import Session, aliased

from app.api.deps import get_current_user, get_optional_current_user, require_world_role
from app.db.session import get_db
from app.core.images import versioned_image_response
from app.models import ForumPost, ForumThread, User, WorldRole
from app.schemas import (
    ForumPostCreate,
    ForumPostRead,
    ForumThreadCreate,
    ForumThreadRead,
    ForumThreadSummaryRead,
)


router = APIRouter()
THREAD_CREATOR_ROLES = set(WorldRole)


def thread_or_404(thread_id: str, db: Session) -> ForumThread:
    thread = db.get(ForumThread, thread_id)
    if not thread:
        raise HTTPException(status_code=404, detail="Forum thread not found")
    return thread


def require_thread_access(thread: ForumThread, user_id: str | None, db: Session) -> None:
    membership = require_world_role(thread.world_id, user_id, set(WorldRole), db)
    if thread.visibility == "private" and membership.role == WorldRole.VIEWER:
        raise HTTPException(status_code=403, detail="Private discussion access is restricted")


def forum_avatar_url(thread_id: str, author_id: str, updated_at: datetime | None) -> str | None:
    if updated_at is None:
        return None
    return f"/forums/threads/{thread_id}/authors/{author_id}/avatar?v={quote(updated_at.isoformat())}"


@router.get("/threads/{thread_id}/authors/{author_id}/avatar")
def read_author_avatar(
    thread_id: str,
    author_id: str,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    thread = thread_or_404(thread_id, db)
    require_thread_access(thread, current_user.id if current_user else None, db)
    is_author = db.query(ForumPost.id).filter(
        ForumPost.thread_id == thread.id, ForumPost.author_id == author_id
    ).first()
    author = db.get(User, author_id) if is_author else None
    if author is None or author.avatar_bytes is None or author.avatar_updated_at is None:
        raise HTTPException(status_code=404, detail="No avatar available")
    return versioned_image_response(author.avatar_bytes, author.avatar_mime_type)


def serialize_thread_summary(thread: ForumThread, author_name: str, post_count: int, avatar_updated_at: datetime | None = None) -> dict:
    return {
        "id": thread.id,
        "world_id": thread.world_id,
        "title": thread.title,
        "category": thread.category,
        "visibility": thread.visibility,
        "author_id": thread.created_by_id,
        "author_name": author_name,
        "author_avatar_url": forum_avatar_url(thread.id, thread.created_by_id, avatar_updated_at),
        "created_at": thread.created_at,
        "updated_at": thread.updated_at,
        "reply_count": max(post_count - 1, 0),
    }


@router.get("/threads", response_model=list[ForumThreadSummaryRead])
def list_threads(
    world_id: str,
    q: str = Query(default="", max_length=255),
    visibility: Literal["all", "public", "private"] = "all",
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    membership = require_world_role(world_id, current_user.id if current_user else None, set(WorldRole), db)
    if membership.role == WorldRole.VIEWER:
        if visibility == "private":
            raise HTTPException(status_code=403, detail="Private discussion access is restricted")
        visibility = "public"
    query = (
        db.query(ForumThread, User.username, func.count(ForumPost.id), User.avatar_updated_at)
        .join(User, User.id == ForumThread.created_by_id)
        .outerjoin(ForumPost, ForumPost.thread_id == ForumThread.id)
        .filter(ForumThread.world_id == world_id)
    )
    if visibility != "all":
        query = query.filter(ForumThread.visibility == visibility)
    search = q.strip()
    if search:
        pattern = f"%{search}%"
        matching_post_row = aliased(ForumPost)
        matching_post = exists().where(
            matching_post_row.thread_id == ForumThread.id,
            matching_post_row.content.ilike(pattern),
        ).correlate(ForumThread)
        query = query.filter(
            or_(ForumThread.title.ilike(pattern), ForumThread.category.ilike(pattern), matching_post)
        )
    rows = (
        query.group_by(ForumThread.id, User.username, User.avatar_updated_at)
        .order_by(ForumThread.updated_at.desc(), ForumThread.created_at.desc())
        .all()
    )
    return [serialize_thread_summary(thread, author_name, post_count, avatar_updated_at) for thread, author_name, post_count, avatar_updated_at in rows]


@router.post("/threads", response_model=ForumThreadRead, status_code=status.HTTP_201_CREATED)
def create_thread(
    payload: ForumThreadCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    membership = require_world_role(payload.world_id, current_user.id, THREAD_CREATOR_ROLES, db)
    visibility = "public" if membership.role == WorldRole.VIEWER else payload.visibility
    thread = ForumThread(
        world_id=payload.world_id,
        title=payload.title,
        category=payload.category,
        visibility=visibility,
        created_by_id=current_user.id,
    )
    db.add(thread)
    db.flush()
    first_post = ForumPost(
        thread_id=thread.id,
        author_id=current_user.id,
        content=payload.content,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )
    db.add(first_post)
    db.commit()
    db.refresh(thread)
    db.refresh(first_post)
    summary = serialize_thread_summary(thread, current_user.display_name, 1, current_user.avatar_updated_at)
    return {
        **summary,
        "posts": [{
            "id": first_post.id,
            "thread_id": thread.id,
            "content": first_post.content,
            "parent_post_id": first_post.parent_post_id,
            "author_id": current_user.id,
            "author_name": current_user.display_name,
            "author_avatar_url": forum_avatar_url(thread.id, current_user.id, current_user.avatar_updated_at),
            "created_at": first_post.created_at,
            "updated_at": first_post.updated_at,
        }],
    }


@router.get("/threads/{thread_id}", response_model=ForumThreadRead)
def get_thread(
    thread_id: str,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    thread = thread_or_404(thread_id, db)
    require_thread_access(thread, current_user.id if current_user else None, db)
    author = db.get(User, thread.created_by_id)
    rows = (
        db.query(ForumPost, User.username, User.avatar_updated_at)
        .join(User, User.id == ForumPost.author_id)
        .filter(ForumPost.thread_id == thread.id)
        .order_by(ForumPost.created_at.asc(), ForumPost.id.asc())
        .all()
    )
    posts = [{
        "id": post.id,
        "thread_id": post.thread_id,
        "content": post.content,
        "parent_post_id": post.parent_post_id,
        "author_id": post.author_id,
        "author_name": author_name,
        "author_avatar_url": forum_avatar_url(thread.id, post.author_id, avatar_updated_at),
        "created_at": post.created_at,
        "updated_at": post.updated_at,
    } for post, author_name, avatar_updated_at in rows]
    return {
        **serialize_thread_summary(thread, author.display_name if author else "Unknown user", len(posts), author.avatar_updated_at if author else None),
        "posts": posts,
    }


@router.post("/threads/{thread_id}/posts", response_model=ForumPostRead, status_code=status.HTTP_201_CREATED)
def create_post(
    thread_id: str,
    payload: ForumPostCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    thread = thread_or_404(thread_id, db)
    require_thread_access(thread, current_user.id, db)
    if payload.parent_post_id is not None:
        parent = db.get(ForumPost, payload.parent_post_id)
        if parent is None or parent.thread_id != thread.id:
            raise HTTPException(status_code=404, detail="Parent reply not found in this discussion")
    posted_at = datetime.now(timezone.utc)
    post = ForumPost(
        thread_id=thread.id,
        author_id=current_user.id,
        content=payload.content,
        parent_post_id=payload.parent_post_id,
        created_at=posted_at,
        updated_at=posted_at,
    )
    thread.updated_at = posted_at
    db.add(post)
    db.commit()
    db.refresh(post)
    return {
        "id": post.id,
        "thread_id": post.thread_id,
        "content": post.content,
        "parent_post_id": post.parent_post_id,
        "author_id": post.author_id,
        "author_name": current_user.display_name,
        "author_avatar_url": forum_avatar_url(thread.id, current_user.id, current_user.avatar_updated_at),
        "created_at": post.created_at,
        "updated_at": post.updated_at,
    }
