from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, String, Text, false, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    display_name: Mapped[str] = mapped_column(String(20), unique=True)
    password_hash: Mapped[str | None] = mapped_column(String(255))
    avatar_path: Mapped[str | None] = mapped_column(String(255))
    elo: Mapped[int] = mapped_column(server_default="1200")
    intra_id: Mapped[int | None] = mapped_column(unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    
    
class Game(Base):
    __tablename__ = "games"

    id: Mapped[int] = mapped_column(primary_key=True)
    white_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    black_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    result: Mapped[str | None] = mapped_column(String(7))  # "1-0", "0-1", "1/2-1/2"; None while playing
    termination: Mapped[str | None] = mapped_column(String(30))  # "checkmate", "resignation", ...
    pgn: Mapped[str] = mapped_column(Text, server_default="")  # all the moves
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    
class Friendship(Base):
    """A friend request. Once accepted, the two users are friends."""

    __tablename__ = "friendships"

    id: Mapped[int] = mapped_column(primary_key=True)
    from_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)  # who asked
    to_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)  # who was asked
    accepted: Mapped[bool] = mapped_column(server_default=false())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

class RatingPoint(Base):
    __tablename__ = "rating_points"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    game_id: Mapped[int] = mapped_column(ForeignKey("games.id"), index=True)
    elo: Mapped[int] = mapped_column()
    date: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

# One row per pair of users, whoever asked: (3, 7) and (7, 3) both count as (3, 7).
Index(
    "uq_friendships_pair",
    func.least(Friendship.from_id, Friendship.to_id),
    func.greatest(Friendship.from_id, Friendship.to_id),
    unique=True,
)