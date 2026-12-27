"""Tests for GET /api/games/{id} — the finished-game detail endpoint."""
import asyncio
from datetime import UTC, datetime

from app.models import Game
from tests.configuration_tests import TestSession
from tests.test_users import add_user


def add_finished_game(white_id, black_id, result="1-0", termination="resignation", pgn="1. e4 1-0"):
    async def insert():
        async with TestSession() as session:
            game = Game(
                white_id=white_id,
                black_id=black_id,
                result=result,
                termination=termination,
                pgn=pgn,
                ended_at=datetime.now(UTC),
            )
            session.add(game)
            await session.commit()
            return game.id

    return asyncio.run(insert())


def add_running_game(white_id, black_id):
    async def insert():
        async with TestSession() as session:
            game = Game(white_id=white_id, black_id=black_id)
            session.add(game)
            await session.commit()
            return game.id

    return asyncio.run(insert())


def test_finished_game_detail(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    gid = add_finished_game(ann, bob)
    r = client.get(f"/api/games/{gid}")
    assert r.status_code == 200
    data = r.json()
    assert data["id"] == gid
    assert data["white"]["id"] == ann
    assert data["black"]["id"] == bob
    assert data["result"] == "1-0"
    assert data["termination"] == "resignation"
    assert data["pgn"] == "1. e4 1-0"
    assert "started_at" in data
    assert "ended_at" in data


def test_running_game_404(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    gid = add_running_game(ann, bob)
    r = client.get(f"/api/games/{gid}")
    assert r.status_code == 404
    assert r.json()["detail"] == "game_not_found"


def test_missing_game_404(client):
    r = client.get("/api/games/9999")
    assert r.status_code == 404
    assert r.json()["detail"] == "game_not_found"


def test_game_id_too_large_404(client):
    r = client.get("/api/games/99999999999")
    assert r.status_code == 404
    assert r.json()["detail"] == "game_not_found"