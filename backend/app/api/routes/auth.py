from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.helpers import find_current_user, refuse, to_user_me
from app.db import get_session
from app.models import User
from app.schemas import Login, Refused, Register, UserMe
from app.security import COOKIE_NAME, TOKEN_LIFETIME, create_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


def set_login_cookie(response: Response, user_id: int) -> None:
    response.set_cookie(
        COOKIE_NAME,
        create_token(user_id),
        max_age=int(TOKEN_LIFETIME.total_seconds()),
        httponly=True,
        secure=True,
        samesite="lax",
    )


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(
    body: Register, response: Response, session: Annotated[AsyncSession, Depends(get_session)]
) -> UserMe | Refused:
    email = body.email.lower()
    taken = await session.scalar(
        select(User).where(or_(User.email == email, User.display_name == body.display_name))
    )
    if taken is not None:
        return refuse(response, "email_taken" if taken.email == email else "display_name_taken")

    user = User(email=email, display_name=body.display_name, password_hash=hash_password(body.password))
    session.add(user)
    try:
        await session.commit()
    except IntegrityError as error:  # someone took the email or name between our check and now
        return refuse(response, "email_taken" if "uq_users_email" in str(error.orig) else "display_name_taken")
    set_login_cookie(response, user.id)
    return to_user_me(user)


@router.post("/login")
async def login(
    body: Login, response: Response, session: Annotated[AsyncSession, Depends(get_session)]
) -> UserMe | Refused:
    user = await session.scalar(select(User).where(User.email == body.email.lower()))
    if (
        user is None
        or user.password_hash is None  # accounts made with "Log in with 42" have no password
        or not verify_password(body.password, user.password_hash)
    ):
        return refuse(response, "wrong_credentials")  # and no login cookie
    set_login_cookie(response, user.id)
    return to_user_me(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, httponly=True, secure=True, samesite="lax")


@router.get("/me")
async def me(user: Annotated[UserMe | None, Depends(find_current_user)]) -> UserMe | None:
    """Who is logged in? "Nobody" (null) is a normal answer here, not an error."""
    return user
