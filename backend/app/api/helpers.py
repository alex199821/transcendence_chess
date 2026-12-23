from typing import Annotated

from fastapi import Depends, HTTPException, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.models import User
from app.schemas import Refused, UserMe, UserPublic
from app.security import COOKIE_NAME, read_token
from app.sockets import is_online

DEFAULT_AVATAR = "/avatars/default.jpg"


def to_user_public(user: User) -> UserPublic:
    """What anyone can see about a user."""
    return UserPublic(
        id=user.id,
        display_name=user.display_name,
        avatar_url=user.avatar_path or DEFAULT_AVATAR,
        elo=user.elo,
        online=is_online(user.id),
    )


def to_user_me(user: User) -> UserMe:
    """Turns a database row into what the API sends back."""
    return UserMe(
        id=user.id,
        display_name=user.display_name,
        avatar_url=user.avatar_path or DEFAULT_AVATAR,
        elo=user.elo,
        online=True,
        email=user.email,
        created_at=user.created_at,
    )


def refuse(response: Response, code: str) -> Refused:
    """Say no with a normal 200 answer: {"error": "<code>"} (why not 4xx: see Refused)."""
    response.status_code = status.HTTP_200_OK
    return Refused(error=code)


async def find_current_user(
    request: Request, session: Annotated[AsyncSession, Depends(get_session)]
) -> UserMe | None:
    """Who is making this request? None if nobody is logged in."""
    user_id = read_token(request.cookies.get(COOKIE_NAME))
    user = await session.get(User, user_id) if user_id is not None else None
    return to_user_me(user) if user is not None else None


async def get_current_user(user: Annotated[UserMe | None, Depends(find_current_user)]) -> UserMe:
    """The same, for everything that needs a login: answers 401 if nobody is logged in."""
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "not_logged_in")
    return user
