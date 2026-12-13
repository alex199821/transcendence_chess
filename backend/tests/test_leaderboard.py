from tests.test_stats import BASE, add_game, add_unfinished_game, add_user, set_elo


def elos(client):
    return [entry["user"]["elo"] for entry in client.get("/api/leaderboard").json()]


def ids(client):
    return [entry["user"]["id"] for entry in client.get("/api/leaderboard").json()]


def test_leaderboard_empty(client):
    assert client.get("/api/leaderboard").json() == []


def test_leaderboard_excludes_users_without_finished_games(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_unfinished_game(ann, bob)
    assert client.get("/api/leaderboard").json() == []


def test_leaderboard_one_game_shows_both_players(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_game(ann, bob, "1-0")
    by_id = {e["user"]["id"]: e for e in client.get("/api/leaderboard").json()}
    assert set(by_id) == {ann, bob}
    assert by_id[ann]["rank"] == 1
    assert (by_id[ann]["wins"], by_id[ann]["losses"], by_id[ann]["draws"]) == (1, 0, 0)
    assert by_id[bob]["rank"] == 2
    assert (by_id[bob]["wins"], by_id[bob]["losses"], by_id[bob]["draws"]) == (0, 1, 0)


def test_leaderboard_sorted_by_elo(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    carl = add_user(client, "carl")
    add_game(ann, bob, "1-0")
    add_game(bob, carl, "1-0")
    set_elo(ann, 1100)
    set_elo(bob, 1300)
    set_elo(carl, 1200)
    assert ids(client) == [bob, carl, ann]
    assert [e["rank"] for e in client.get("/api/leaderboard").json()] == [1, 2, 3]


def test_leaderboard_tiebreak_by_wins(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    carl = add_user(client, "carl")
    add_game(ann, bob, "1-0")
    add_game(ann, carl, "1-0")
    add_game(bob, carl, "1-0")
    add_game(carl, bob, "1/2-1/2")
    set_elo(ann, 1300)
    set_elo(bob, 1300)
    set_elo(carl, 1300)
    assert ids(client) == [ann, bob, carl]


def test_leaderboard_tiebreak_by_id(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    carl = add_user(client, "carl")
    add_game(ann, bob, "1-0")
    add_game(bob, carl, "1-0")
    add_game(carl, ann, "1-0")
    set_elo(ann, 1300)
    set_elo(bob, 1300)
    set_elo(carl, 1300)
    assert ids(client) == sorted([ann, bob, carl])


def test_leaderboard_counts_from_both_sides(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_game(ann, bob, "0-1")
    add_game(bob, ann, "1-0")
    add_game(ann, bob, "1/2-1/2")
    by_id = {e["user"]["id"]: e for e in client.get("/api/leaderboard").json()}
    assert (by_id[bob]["wins"], by_id[bob]["losses"], by_id[bob]["draws"]) == (2, 0, 1)
    assert (by_id[ann]["wins"], by_id[ann]["losses"], by_id[ann]["draws"]) == (0, 2, 1)


def test_leaderboard_limit_20(client):
    ids_created = [add_user(client, f"user{i:02}") for i in range(25)]
    dummy = add_user(client, "dummy")
    for user_id in ids_created:
        add_game(user_id, dummy, "1-0")
    entries = client.get("/api/leaderboard").json()
    assert len(entries) == 20
    assert [e["rank"] for e in entries] == list(range(1, 21))


def test_leaderboard_uses_current_elo(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_game(ann, bob, "1-0")
    set_elo(ann, 1450)
    entry = next(e for e in client.get("/api/leaderboard").json() if e["user"]["id"] == ann)
    assert entry["user"]["elo"] == 1450


def test_leaderboard_hides_unfinished_games(client):
    ann = add_user(client, "ann")
    bob = add_user(client, "bob")
    add_game(ann, bob, "1-0", ended_at=BASE)
    add_unfinished_game(ann, bob)
    entry = next(e for e in client.get("/api/leaderboard").json() if e["user"]["id"] == ann)
    assert (entry["wins"], entry["losses"], entry["draws"]) == (1, 0, 0)