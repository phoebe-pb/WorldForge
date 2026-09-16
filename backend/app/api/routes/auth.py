from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models import User
from app.schemas import LocalPasswordResetRequest, LoginRequest, Token, UserCreate, UserRead, UserSearchRead


router = APIRouter()


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    email = payload.email.lower()
    # User.username (which stores display_name) is unique too, so check both
    # up front - otherwise a display-name collision surfaces as the generic
    # IntegrityError below and gets misreported as an email conflict.
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="Email is already registered")
    if db.query(User).filter(User.username == payload.display_name).first():
        raise HTTPException(status_code=409, detail="Display name is already taken")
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


@router.get("/me", response_model=UserRead)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user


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
