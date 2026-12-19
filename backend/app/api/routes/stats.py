from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select, union_all
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.helpers import to_user_public
from app.db import get_session
from app.models import Game, RatingPoint as RatingPointModel, User
from app.schemas import Achievement, GameSummary, LeaderboardEntry, RatingPoint, UserStats

router = APIRouter(prefix="/api", tags=["stats"])

LEADERBOARD_SIZE = 20


@router.get("/users/{user_id}/games")
async def match_history(
    user_id: int,
    session: Annotated[AsyncSession, Depends(get_session)],
    page: Annotated[int, Query(ge=1)] = 1,
) -> list[GameSummary]:
    if not (1 <= user_id <= 2_147_483_647):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "user_not_found")
    if page > 1_000:
        return []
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


@router.get("/users/{user_id}/stats")
async def user_stats(
    user_id: int,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> UserStats:
    if not (1 <= user_id <= 2_147_483_647):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "user_not_found")
    user = await session.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "user_not_found")
    win_cond = or_(
        (Game.result == "1-0") & (Game.white_id == user_id),
        (Game.result == "0-1") & (Game.black_id == user_id),
    )
    loss_cond = or_(
        (Game.result == "0-1") & (Game.white_id == user_id),
        (Game.result == "1-0") & (Game.black_id == user_id),
    )
    draw_cond = Game.result == "1/2-1/2"
    wins, losses, draws = (
        await session.execute(
            select(
                func.count().filter(win_cond),
                func.count().filter(loss_cond),
                func.count().filter(draw_cond),
            )
            .select_from(Game)
            .where(
                or_(Game.white_id == user_id, Game.black_id == user_id),
                Game.result.is_not(None),
                Game.termination.is_not(None),
                Game.ended_at.is_not(None),
            )
        )
    ).one()
    history = [
        RatingPoint(date=row.date, elo=row.elo)
        for row in (
            await session.scalars(
                select(RatingPointModel)
                .where(RatingPointModel.user_id == user_id)
                .order_by(RatingPointModel.date.asc())
            )
        ).all()
    ]
    return UserStats(wins=wins, losses=losses, draws=draws, elo=user.elo, rating_history=history)


@router.get("/users/{user_id}/achievements")
async def user_achievements(
    user_id: int,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[Achievement]:
    if not (1 <= user_id <= 2_147_483_647):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "user_not_found")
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
            .order_by(Game.ended_at.asc())
        )
    ).all()

    def won(game: Game) -> bool:
        return (game.white_id == user_id and game.result == "1-0") or (
            game.black_id == user_id and game.result == "0-1"
        )

    first_game_at = rows[0].ended_at if rows else None
    first_win_at = next((g.ended_at for g in rows if won(g)), None)
    checkmate_at = next((g.ended_at for g in rows if won(g) and g.termination == "checkmate"), None)
    ten_games_at = rows[9].ended_at if len(rows) >= 10 else None
    three_in_a_row_at = None
    streak = 0
    for g in rows:
        if won(g):
            streak += 1
            if streak == 3:
                three_in_a_row_at = g.ended_at
                break
        else:
            streak = 0

    return [
        Achievement(code="first_game", name="First game", description="Finish your first game", unlocked_at=first_game_at),
        Achievement(code="first_win", name="First win", description="Win a game", unlocked_at=first_win_at),
        Achievement(code="checkmate", name="Checkmate!", description="Win a game by checkmate", unlocked_at=checkmate_at),
        Achievement(code="ten_games", name="Regular", description="Finish 10 games", unlocked_at=ten_games_at),
        Achievement(code="three_in_a_row", name="Hat trick", description="Win 3 games in a row", unlocked_at=three_in_a_row_at),
    ]


@router.get("/leaderboard")
async def leaderboard(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[LeaderboardEntry]:
    finished = (
        Game.result.is_not(None),
        Game.termination.is_not(None),
        Game.ended_at.is_not(None),
    )
    white_side = select(
        Game.white_id.label("user_id"),
        (Game.result == "1-0").label("win"),
        (Game.result == "0-1").label("loss"),
        (Game.result == "1/2-1/2").label("draw"),
    ).where(*finished)
    black_side = select(
        Game.black_id.label("user_id"),
        (Game.result == "0-1").label("win"),
        (Game.result == "1-0").label("loss"),
        (Game.result == "1/2-1/2").label("draw"),
    ).where(*finished)
    sides = union_all(white_side, black_side).subquery()
    record = (
        select(
            sides.c.user_id,
            func.count().filter(sides.c.win).label("wins"),
            func.count().filter(sides.c.loss).label("losses"),
            func.count().filter(sides.c.draw).label("draws"),
        )
        .group_by(sides.c.user_id)
        .subquery()
    )
    rows = (
        await session.execute(
            select(User, record.c.wins, record.c.losses, record.c.draws)
            .join(record, record.c.user_id == User.id)
            .order_by(User.elo.desc(), record.c.wins.desc(), User.id.asc())
            .limit(LEADERBOARD_SIZE)
        )
    ).all()
    return [
        LeaderboardEntry(
            rank=index,
            user=to_user_public(user),
            wins=wins,
            losses=losses,
            draws=draws,
        )
        for index, (user, wins, losses, draws) in enumerate(rows, start=1)
    ]