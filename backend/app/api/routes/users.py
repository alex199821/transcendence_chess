from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.helpers import get_current_user, to_user_public
from app.db import get_session
from app.models import User
from app.schemas import UserMe, UserPublic, UserUpdate

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("")
async def search_users(
    session: Annotated[AsyncSession, Depends(get_session)],
    search: Annotated[str, Query(max_length=20)] = "",
) -> list[UserPublic]:
    users = await session.scalars(
        select(User)
        .where(User.display_name.icontains(search, autoescape=True))
        .order_by(User.display_name)
        .limit(20)
    )
    return [to_user_public(user) for user in users]


@router.patch("/me")
async def update_me(
    body: UserUpdate, user: Annotated[UserMe, Depends(get_current_user)]
) -> UserMe:
    # STUB: real version saves the change (and rejects a display name that is taken)
    return user.model_copy(update=body.model_dump(exclude_none=True))


@router.get("/{user_id}")
async def get_user(
    user_id: int, session: Annotated[AsyncSession, Depends(get_session)]
) -> UserPublic:
    user = await session.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "user_not_found")
    return to_user_public(user)