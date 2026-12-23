from typing import Annotated
import secrets
import re
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError

from app.api.helpers import get_current_user, refuse, to_user_me, to_user_public
from app.db import get_session
from app.models import User
from app.schemas import Refused, UserMe, UserPublic, UserUpdate

router = APIRouter(prefix="/api/users", tags=["users"])

AVATAR_DIR = Path("/data/avatars")  # the "avatars" Docker volume; nginx serves it at /avatars/
MAX_AVATAR_BYTES = 2 * 1024 * 1024  # 2 MB

def image_extension(data: bytes) -> str | None:
    """"png" or "jpg", read from the file's first bytes. None for anything else."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    return None

@router.get("")
async def search_users(
    session: Annotated[AsyncSession, Depends(get_session)],
    search: Annotated[str, Query(max_length=20)] = "",
    user_id: Annotated[int | None, Query(alias="id")] = None,
) -> list[UserPublic]:
    """Players by name (?search=ann) or by id (?id=7). Nobody found = an empty list, not a 404."""
    if not re.compile(r"[A-Za-z0-9_-]*").fullmatch(search):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "invalid_search")
    query = select(User).where(User.display_name.icontains(search, autoescape=True))
    if user_id is not None:
        if not (1 <= user_id <= 2_147_483_647):  # doesn't fit in the database's id column
            return []
        query = query.where(User.id == user_id)
    users = await session.scalars(query.order_by(User.display_name).limit(20))
    return [to_user_public(user) for user in users]


@router.patch("/me")
async def update_me(
    body: UserUpdate,
    response: Response,
    me: Annotated[UserMe, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> UserMe | Refused:
    user = await session.get(User, me.id)
    if body.display_name is not None:
        user.display_name = body.display_name
    try:
        await session.commit()
    except IntegrityError:  # display_name is unique: someone else already has it
        return refuse(response, "display_name_taken")
    return to_user_me(user)

@router.post("/me/avatar")
async def upload_avatar(
    file: UploadFile,
    me: Annotated[UserMe, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> UserMe:
    data = await file.read(MAX_AVATAR_BYTES + 1)  # one byte more, to notice a file that is too big
    if len(data) > MAX_AVATAR_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "avatar_too_large")
    extension = image_extension(data)
    if extension is None:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "avatar_wrong_type")

    # A new name every time, so browsers don't keep showing the old picture from their cache
    name = f"{me.id}-{secrets.token_hex(8)}.{extension}"
    (AVATAR_DIR / name).write_bytes(data)

    user = await session.get(User, me.id)
    old_path = user.avatar_path
    user.avatar_path = f"/avatars/{name}"
    await session.commit()
    if old_path is not None:
        (AVATAR_DIR / Path(old_path).name).unlink(missing_ok=True)  # delete the previous picture
    return to_user_me(user)

@router.get("/{user_id}")
async def get_user(
    user_id: int, session: Annotated[AsyncSession, Depends(get_session)]
) -> UserPublic:
    if not (1 <= user_id <= 2_147_483_647):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "user_not_found")
    user = await session.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "user_not_found")
    return to_user_public(user)
