from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.helpers import get_current_user, to_user_public
from app.db import get_session
from app.models import Friendship, User
from app.schemas import FriendRequest, FriendsOverview, NewFriendRequest, UserMe, UserPublic

router = APIRouter(prefix="/api/friends", tags=["friends"])


def between(a: int, b: int):
    """The row for these two users, whoever asked (there is at most one)."""
    return or_(
        and_(Friendship.from_id == a, Friendship.to_id == b),
        and_(Friendship.from_id == b, Friendship.to_id == a),
    )


def to_friend_request(row: Friendship, users: dict[int, User]) -> FriendRequest:
    return FriendRequest(
        id=row.id,
        from_user=to_user_public(users[row.from_id]),
        to_user=to_user_public(users[row.to_id]),
        created_at=row.created_at,
    )


@router.get("")
async def get_friends(
    me: Annotated[UserMe, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> FriendsOverview:
    rows = (
        await session.scalars(
            select(Friendship)
            .where(or_(Friendship.from_id == me.id, Friendship.to_id == me.id))
            .order_by(Friendship.created_at)
        )
    ).all()
    user_ids = [row.from_id for row in rows] + [row.to_id for row in rows]
    users = {user.id: user for user in await session.scalars(select(User).where(User.id.in_(user_ids)))}
    return FriendsOverview(
        friends=[
            to_user_public(users[row.to_id if row.from_id == me.id else row.from_id])
            for row in rows
            if row.accepted
        ],
        incoming=[to_friend_request(row, users) for row in rows if not row.accepted and row.to_id == me.id],
        outgoing=[to_friend_request(row, users) for row in rows if not row.accepted and row.from_id == me.id],
    )


@router.post("/requests", status_code=status.HTTP_201_CREATED)
async def send_friend_request(
    body: NewFriendRequest,
    me: Annotated[UserMe, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> FriendRequest:
    if not (1 <= body.user_id <= 2_147_483_647):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "user_not_found")
    if body.user_id == me.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "cannot_add_yourself")
    target = await session.get(User, body.user_id)
    if target is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "user_not_found")
    existing = await session.scalar(select(Friendship).where(between(me.id, target.id)))
    if existing is not None:
        code = "already_friends" if existing.accepted else "friend_request_exists"
        raise HTTPException(status.HTTP_409_CONFLICT, code)

    row = Friendship(from_id=me.id, to_id=target.id)
    session.add(row)
    try:
        await session.commit()
    except IntegrityError:  # the same pair was saved a moment ago (double click, or both asked at once)
        raise HTTPException(status.HTTP_409_CONFLICT, "friend_request_exists")
    sender = await session.get(User, me.id)
    return to_friend_request(row, {me.id: sender, target.id: target})


@router.post("/requests/{request_id}/accept")
async def accept_friend_request(
    request_id: int,
    me: Annotated[UserMe, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> UserPublic:
    """Accept a request someone sent you. Returns your new friend."""
    if not (1 <= request_id <= 2_147_483_647):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "friend_request_not_found")
    row = await session.get(Friendship, request_id)
    if row is None or row.to_id != me.id or row.accepted:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "friend_request_not_found")
    row.accepted = True
    await session.commit()
    return to_user_public(await session.get(User, row.from_id))


@router.delete("/requests/{request_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_friend_request(
    request_id: int,
    me: Annotated[UserMe, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> None:
    """Decline a request you got, or cancel one you sent."""
    if not (1 <= request_id <= 2_147_483_647):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "friend_request_not_found")
    row = await session.get(Friendship, request_id)
    if row is None or me.id not in (row.from_id, row.to_id) or row.accepted:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "friend_request_not_found")
    await session.delete(row)
    await session.commit()


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_friend(
    user_id: int,
    me: Annotated[UserMe, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> None:
    if not (1 <= user_id <= 2_147_483_647):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "user_not_found")
    row = await session.scalar(select(Friendship).where(between(me.id, user_id), Friendship.accepted))
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "not_friends")
    await session.delete(row)
    await session.commit()