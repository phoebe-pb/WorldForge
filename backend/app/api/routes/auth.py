from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models import User, World, WorldMember, WorldRole, WorldVisibility
from app.schemas import LocalPasswordResetRequest, LoginRequest, Token, UserCreate, UserRead


router = APIRouter()


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    user = User(
        email=payload.email.lower(),
        username=payload.display_name,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    try:
        db.flush()
        public_worlds = db.query(World).filter(World.visibility == WorldVisibility.PUBLIC.value).all()
        for world in public_worlds:
            db.add(WorldMember(world_id=world.id, user_id=user.id, role=WorldRole.VIEWER))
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
