from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api import fake
from app.api.helpers import to_user_public
from app.db import get_session
from app.models import Game, User
from app.schemas import Achievement, GameSummary, LeaderboardEntry, UserStats

router = APIRouter(prefix="/api", tags=["stats"])


# Stop with 404 if there's no user with this id (used by the endpoints below).
def check_user_exists(user_id: int) -> None:
    if not any(u.id == user_id for u in fake.USERS):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")


# A player's finished games, newest first, 20 per page: /api/users/1/games?page=2
@router.get("/users/{user_id}/games")
async def match_history(
    user_id: int,
    session: Annotated[AsyncSession, Depends(get_session)],
    page: Annotated[int, Query(ge=1)] = 1,
) -> list[GameSummary]:
    if await session.get(User, user_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "user_not_found")
    rows = (
        await session.scalars(
            select(Game)
            .where(
                or_(Game.white_id == user_id, Game.black_id == user_id),
                Game.result.is_not(None),
                Game.termination.is_not(None),
                Game.ended_at.is_not(None),
            )
            .order_by(Game.ended_at.desc())
            .offset((page - 1) * 20)
            .limit(20)
        )
    ).all()
    if not rows:
        return []
    player_ids = {row.white_id for row in rows} | {row.black_id for row in rows}
    users = {user.id: user for user in await session.scalars(select(User).where(User.id.in_(player_ids)))}
    return [
        GameSummary(
            id=row.id,
            white=to_user_public(users[row.white_id]),
            black=to_user_public(users[row.black_id]),
            result=row.result,
            termination=row.termination,
            ended_at=row.ended_at,
        )
        for row in rows
    ]


# A player's wins, losses, draws, rating and rating history.
@router.get("/users/{user_id}/stats")
async def user_stats(user_id: int) -> UserStats:
    check_user_exists(user_id)
    # STUB: real version counts this player's games in the database
    return fake.STATS


# All achievements, with the date each one was unlocked (None = still locked).
@router.get("/users/{user_id}/achievements")
async def user_achievements(user_id: int) -> list[Achievement]:
    check_user_exists(user_id)
    # STUB: real version loads this player's unlocked achievements from the database
    return fake.ACHIEVEMENTS


# The best players, highest rating first.
@router.get("/leaderboard")
async def leaderboard() -> list[LeaderboardEntry]:
    # STUB: real version sorts all players by rating
    return fake.LEADERBOARD