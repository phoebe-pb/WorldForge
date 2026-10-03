from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import ALGORITHM
from app.db.session import get_db
from app.models import User, World, WorldMember, WorldRole, WorldVisibility


oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def get_optional_current_user(
    request: Request,
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not token:
        # No Authorization header means guest browsing. An explicitly supplied
        # but empty Bearer credential is still malformed and must be rejected.
        if request.headers.get("Authorization") is not None:
            raise credentials_error
        return None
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


def get_current_user(
    current_user: User | None = Depends(get_optional_current_user),
) -> User:
    if not current_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return current_user


def require_world_role(
    world_id: str,
    user_id: str | None,
    allowed_roles: set[WorldRole],
    db: Session,
) -> WorldMember:
    world = db.get(World, world_id)
    if not world:
        raise HTTPException(status_code=404, detail="World not found")
    public_visibilities = {
        WorldVisibility.PUBLIC_VIEW.value,
        WorldVisibility.PUBLIC_COLLABORATE.value,
        "public",
    }
    if not user_id and world.visibility not in public_visibilities:
        raise HTTPException(status_code=401, detail="Register or log in to access this world")
    membership = None
    if user_id:
        membership = (
            db.query(WorldMember)
            .filter(WorldMember.world_id == world_id, WorldMember.user_id == user_id)
            .first()
        )
    if world.visibility == WorldVisibility.PRIVATE.value and not membership:
        raise HTTPException(status_code=403, detail="Insufficient world permissions")
    if not membership and WorldRole.VIEWER in allowed_roles:
        if world.visibility in public_visibilities:
            # This transient membership is an authorization result only; it is
            # never persisted. Guests and signed-in public visitors are viewers.
            return WorldMember(world_id=world_id, user_id=user_id or "guest", role=WorldRole.VIEWER)
    if not membership or membership.role not in allowed_roles:
        raise HTTPException(status_code=403, detail="Insufficient world permissions")
    return membership
