from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import ALGORITHM
from app.db.session import get_db
from app.models import User, World, WorldMember, WorldRole, WorldVisibility


oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if not user_id:
            raise credentials_error
    except JWTError as exc:
        raise credentials_error from exc

    user = db.get(User, user_id)
    if not user:
        raise credentials_error
    return user


def require_world_role(
    world_id: str,
    user_id: str,
    allowed_roles: set[WorldRole],
    db: Session,
) -> WorldMember:
    world = db.get(World, world_id)
    if not world:
        raise HTTPException(status_code=404, detail="World not found")
    if world.visibility == WorldVisibility.PRIVATE.value and world.created_by_id != user_id:
        raise HTTPException(status_code=403, detail="Insufficient world permissions")

    membership = (
        db.query(WorldMember)
        .filter(WorldMember.world_id == world_id, WorldMember.user_id == user_id)
        .first()
    )
    if not membership and WorldRole.VIEWER in allowed_roles:
        public_visibilities = {
            WorldVisibility.PUBLIC_VIEW.value,
            WorldVisibility.PUBLIC_COLLABORATE.value,
            "public",
        }
        if world.visibility in public_visibilities:
            return WorldMember(world_id=world_id, user_id=user_id, role=WorldRole.VIEWER)
    if not membership or membership.role not in allowed_roles:
        raise HTTPException(status_code=403, detail="Insufficient world permissions")
    return membership
