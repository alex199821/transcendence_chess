import asyncio
from datetime import UTC, datetime, timedelta

from app.models import Game, RatingPoint, User
from tests.configuration_tests import TestSession
from tests.test_users import add_user

BASE = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)


def add_game(white_id, black_id, result, termination="resignation", ended_at=None):
    ended_at = ended_at or BASE

    async def insert():
        async with TestSession() as session:
            session.add(Game(
                white_id=white_id, black_id=black_id,
                result=result, termination=termination, ended_at=ended_at,
            ))
            await session.commit()

    asyncio.run(insert())


def add_unfinished_game(white_id, black_id):
    async def insert():
        async with TestSession() as session:
            session.add(Game(white_id=white_id, black_id=black_id))
            await session.commit()

    asyncio.run(insert())


def add_rating(user_id, game_id, elo, date=None):
    date = date or BASE

    async def insert():
        async with TestSession() as session:
            session.add(RatingPoint(user_id=user_id, game_id=game_id, elo=elo, date=date))
            await session.commit()

    asyncio.run(insert())


def set_elo(user_id, elo):
    async def update():
        async with TestSession() as session:
            user = await session.get(User, user_id)
            user.elo = elo
            await session.commit()

    asyncio.run(update())


def add_ann_game(ann_id, bob_id, outcome, termination="resignation", day=0):
    result = {"win": "1-0", "loss": "0-1", "draw": "1/2-1/2"}[outcome]
    add_game(ann_id, bob_id, result, termination, ended_at=BASE + timedelta(days=day))


def achievements_by_code(client, user_id):
    return {a["code"]: a for a in client.get(f"/api/users/{user_id}/achievements").json()}


# ---------- match_history ----------

def test_match_history_empty(client):
    ann = add_user(client, "ann")
    r = client.get(f"/api/users/{ann}/games")
    assert r.status_code == 200
    assert r.json() == []


def test_match_history_unknown_user(client):
    r = client.get("/api/users/999/games")
    assert r.status_code == 404
    assert r.json()["detail"] == "user_not_found"


def test_match_history_newest_first(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "win", day=0)
    add_ann_game(ann, bob, "loss", day=1)
    add_ann_game(ann, bob, "draw", day=2)
    games = client.get(f"/api/users/{ann}/games").json()
    assert [g["ended_at"][:10] for g in games] == ["2026-01-03", "2026-01-02", "2026-01-01"]


def test_match_history_seen_from_both_sides(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "win")
    assert len(client.get(f"/api/users/{ann}/games").json()) == 1
    assert len(client.get(f"/api/users/{bob}/games").json()) == 1


def test_match_history_hides_unfinished_games(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_unfinished_game(ann, bob)
    assert client.get(f"/api/users/{ann}/games").json() == []


def test_match_history_pagination(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    for day in range(25):
        add_ann_game(ann, bob, "win", day=day)
    assert len(client.get(f"/api/users/{ann}/games?page=1").json()) == 20
    assert len(client.get(f"/api/users/{ann}/games?page=2").json()) == 5
    assert client.get(f"/api/users/{ann}/games?page=3").json() == []


def test_match_history_page_must_be_positive(client):
    ann = add_user(client, "ann")
    assert client.get(f"/api/users/{ann}/games?page=0").status_code == 422


def test_match_history_contains_players(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "win", termination="checkmate")
    g = client.get(f"/api/users/{ann}/games").json()[0]
    assert (g["white"]["id"], g["black"]["id"]) == (ann, bob)
    assert (g["result"], g["termination"]) == ("1-0", "checkmate")


# ---------- user_stats ----------

def test_stats_empty(client):
    ann = add_user(client, "ann")
    r = client.get(f"/api/users/{ann}/stats")
    assert r.status_code == 200
    assert r.json() == {"wins": 0, "losses": 0, "draws": 0, "elo": 1200, "rating_history": []}


def test_stats_unknown_user(client):
    r = client.get("/api/users/999/stats")
    assert r.status_code == 404
    assert r.json()["detail"] == "user_not_found"


def test_stats_win_as_white(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_game(ann, bob, "1-0")
    stats = client.get(f"/api/users/{ann}/stats").json()
    assert (stats["wins"], stats["losses"], stats["draws"]) == (1, 0, 0)


def test_stats_win_as_black(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_game(bob, ann, "0-1")
    stats = client.get(f"/api/users/{ann}/stats").json()
    assert (stats["wins"], stats["losses"], stats["draws"]) == (1, 0, 0)


def test_stats_losses_both_ways(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_game(ann, bob, "0-1")
    add_game(bob, ann, "1-0")
    stats = client.get(f"/api/users/{ann}/stats").json()
    assert (stats["wins"], stats["losses"], stats["draws"]) == (0, 2, 0)


def test_stats_draws(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_game(ann, bob, "1/2-1/2")
    add_game(bob, ann, "1/2-1/2")
    stats = client.get(f"/api/users/{ann}/stats").json()
    assert (stats["wins"], stats["losses"], stats["draws"]) == (0, 0, 2)


def test_stats_mixed_record(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "win", day=0)
    add_game(bob, ann, "0-1", ended_at=BASE + timedelta(days=1))
    add_ann_game(ann, bob, "loss", day=2)
    add_ann_game(ann, bob, "draw", day=3)
    add_game(bob, ann, "1/2-1/2", ended_at=BASE + timedelta(days=4))
    stats = client.get(f"/api/users/{ann}/stats").json()
    assert (stats["wins"], stats["losses"], stats["draws"]) == (2, 1, 2)


def test_stats_elo_comes_from_user_row(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "win")
    set_elo(ann, 1250)
    assert client.get(f"/api/users/{ann}/stats").json()["elo"] == 1250


def test_stats_rating_history_ascending(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "win", day=0)
    add_ann_game(ann, bob, "win", day=1)
    add_ann_game(ann, bob, "win", day=2)
    games = client.get(f"/api/users/{ann}/games").json()  # newest first
    add_rating(ann, games[0]["id"], 1216, date=BASE + timedelta(days=2))
    add_rating(ann, games[1]["id"], 1208, date=BASE + timedelta(days=1))
    add_rating(ann, games[2]["id"], 1204, date=BASE + timedelta(days=0))
    history = client.get(f"/api/users/{ann}/stats").json()["rating_history"]
    assert [p["elo"] for p in history] == [1204, 1208, 1216]


def test_stats_rating_history_only_this_user(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "win", day=0)
    add_ann_game(ann, bob, "loss", day=1)
    games = client.get(f"/api/users/{ann}/games").json()
    add_rating(ann, games[0]["id"], 1204, date=BASE)
    add_rating(bob, games[0]["id"], 1300, date=BASE)  # bob's rating, same game
    history = client.get(f"/api/users/{ann}/stats").json()["rating_history"]
    assert [p["elo"] for p in history] == [1204]


# ---------- user_achievements ----------

def test_achievements_unknown_user(client):
    r = client.get("/api/users/999/achievements")
    assert r.status_code == 404
    assert r.json()["detail"] == "user_not_found"


def test_achievements_codes_and_shape(client):
    ann = add_user(client, "ann")
    achievements = client.get(f"/api/users/{ann}/achievements").json()
    assert [a["code"] for a in achievements] == [
        "first_game", "first_win", "checkmate", "ten_games", "three_in_a_row"
    ]
    for a in achievements:
        assert a["name"] and a["description"]
        assert a["unlocked_at"] is None  # no games yet


def test_achievements_none_unlocked_without_games(client):
    ann = add_user(client, "ann")
    achievements = client.get(f"/api/users/{ann}/achievements").json()
    assert all(a["unlocked_at"] is None for a in achievements)


def test_achievements_first_game_after_a_loss(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "loss", day=0)
    by = achievements_by_code(client, ann)
    assert by["first_game"]["unlocked_at"][:10] == "2026-01-01"
    assert by["first_win"]["unlocked_at"] is None
    assert by["checkmate"]["unlocked_at"] is None
    assert by["ten_games"]["unlocked_at"] is None
    assert by["three_in_a_row"]["unlocked_at"] is None


def test_achievements_first_win(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "loss", day=0)
    add_ann_game(ann, bob, "win", day=1)
    by = achievements_by_code(client, ann)
    assert by["first_game"]["unlocked_at"][:10] == "2026-01-01"
    assert by["first_win"]["unlocked_at"][:10] == "2026-01-02"
    assert by["checkmate"]["unlocked_at"] is None


def test_achievements_win_by_checkmate(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "win", termination="resignation", day=0)
    add_ann_game(ann, bob, "win", termination="checkmate", day=1)
    by = achievements_by_code(client, ann)
    assert by["first_win"]["unlocked_at"][:10] == "2026-01-01"
    assert by["checkmate"]["unlocked_at"][:10] == "2026-01-02"


def test_achievements_losing_by_checkmate_does_not_unlock_it(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    # ann is white, black won by checkmate -> ann lost
    add_game(ann, bob, "0-1", termination="checkmate", ended_at=BASE)
    by = achievements_by_code(client, ann)
    assert by["first_game"]["unlocked_at"] is not None
    assert by["first_win"]["unlocked_at"] is None
    assert by["checkmate"]["unlocked_at"] is None


def test_achievements_checkmate_unlocks_when_ann_is_black(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    # ann is black, black won by checkmate -> ann won
    add_game(bob, ann, "0-1", termination="checkmate", ended_at=BASE)
    by = achievements_by_code(client, ann)
    assert by["checkmate"]["unlocked_at"] is not None


def test_achievements_ten_games(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    for day in range(9):
        add_ann_game(ann, bob, "loss", day=day)
    assert achievements_by_code(client, ann)["ten_games"]["unlocked_at"] is None
    add_ann_game(ann, bob, "loss", day=9)
    assert achievements_by_code(client, ann)["ten_games"]["unlocked_at"][:10] == "2026-01-10"


def test_achievements_three_in_a_row(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "win", day=0)
    add_ann_game(ann, bob, "win", day=1)
    assert achievements_by_code(client, ann)["three_in_a_row"]["unlocked_at"] is None
    add_ann_game(ann, bob, "win", day=2)
    assert achievements_by_code(client, ann)["three_in_a_row"]["unlocked_at"][:10] == "2026-01-03"


def test_achievements_streak_broken_by_loss(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "win", day=0)
    add_ann_game(ann, bob, "win", day=1)
    add_ann_game(ann, bob, "loss", day=2)
    add_ann_game(ann, bob, "win", day=3)
    add_ann_game(ann, bob, "win", day=4)
    assert achievements_by_code(client, ann)["three_in_a_row"]["unlocked_at"] is None
    add_ann_game(ann, bob, "win", day=5)
    assert achievements_by_code(client, ann)["three_in_a_row"]["unlocked_at"][:10] == "2026-01-06"


def test_achievements_streak_broken_by_draw(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "win", day=0)
    add_ann_game(ann, bob, "draw", day=1)
    add_ann_game(ann, bob, "win", day=2)
    add_ann_game(ann, bob, "win", day=3)
    assert achievements_by_code(client, ann)["three_in_a_row"]["unlocked_at"] is None
    add_ann_game(ann, bob, "win", day=4)
    assert achievements_by_code(client, ann)["three_in_a_row"]["unlocked_at"][:10] == "2026-01-05"


def test_achievements_first_occurrence_is_used(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_ann_game(ann, bob, "win", day=0)
    add_ann_game(ann, bob, "win", day=1)
    add_ann_game(ann, bob, "loss", day=2)
    add_ann_game(ann, bob, "win", day=3)  # second 3-streak, ends day 3 only if 0,1,2 were all wins
    by = achievements_by_code(client, ann)
    # first_win should stay day 0, not move to day 3
    assert by["first_win"]["unlocked_at"][:10] == "2026-01-01"