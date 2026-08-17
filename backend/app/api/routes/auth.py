from fastapi import APIRouter, HTTPException, status

from app.core.config import settings
from app.core.security import create_access_token, hash_password, verify_password
from app.schemas import LocalPasswordResetRequest, LoginRequest, Token, UserCreate, UserRead
from app.store.json_store import store


router = APIRouter()


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate):
    try:
        user = store.create_user(
            email=payload.email,
            display_name=payload.display_name,
            password_hash=hash_password(payload.password),
        )
    except ValueError:
        raise HTTPException(status_code=409, detail="Email is already registered")
    return store.user_public(user)


@router.post("/login", response_model=Token)
def login(payload: LoginRequest):
    user = store.find_user_by_email(payload.email)
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password. If this is a local test account and you forgot the password, register a new email or reset backend/data/dev_store.json.",
        )
    return Token(access_token=create_access_token(user["id"]))


@router.post("/local-reset-password", response_model=Token)
def local_reset_password(payload: LocalPasswordResetRequest):
    if settings.environment == "production":
        raise HTTPException(status_code=404, detail="Not found")

    user = store.update_user_password(
        email=payload.email,
        password_hash=hash_password(payload.password),
    )
    if not user:
        raise HTTPException(status_code=404, detail="No local account found for this email")
    return Token(access_token=create_access_token(user["id"]))
