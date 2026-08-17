from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt

from app.core.config import settings
from app.core.security import ALGORITHM
from app.models import WorldRole
from app.store.json_store import store


oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def get_current_user(token: str = Depends(oauth2_scheme)) -> dict:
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

    user = store.find_user_by_id(user_id)
    if not user:
        raise credentials_error
    return user


def require_world_role(
    world_id: str,
    user_id: str,
    allowed_roles: set[WorldRole],
) -> dict:
    membership = store.get_membership(world_id, user_id)
    allowed_values = {role.value for role in allowed_roles}
    if not membership or membership["role"] not in allowed_values:
        raise HTTPException(status_code=403, detail="Insufficient world permissions")
    return membership
