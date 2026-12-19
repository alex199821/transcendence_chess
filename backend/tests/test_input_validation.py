"""Input validation tests across the API."""
import pytest

from tests.test_users import add_user, log_in_as

INT32_MAX = 2_147_483_647
INT32_OVER = INT32_MAX + 1
BAD_IDS = [0, -1, INT32_OVER, 99_999_999_999_999_999_999]
BAD_ID_FORMATS = ["abc", "1.5", "0x10", "1e5"]


# ---------- path ids: range (INT32 guard) ----------

@pytest.mark.parametrize("url", [
    template.format(bad_id)
    for template in [
        "/api/users/{}",
        "/api/users/{}/stats",
        "/api/users/{}/achievements",
        "/api/users/{}/games",
    ]
    for bad_id in BAD_IDS
])
def test_user_id_out_of_range_404(client, url):
    r = client.get(url)
    assert r.status_code == 404
    assert r.json()["detail"] == "user_not_found"


@pytest.mark.parametrize("bad_id", BAD_IDS)
def test_game_id_out_of_range_404(client, bad_id):
    r = client.get(f"/api/games/{bad_id}")
    assert r.status_code == 404
    assert r.json()["detail"] == "game_not_found"


def test_user_id_at_int32_max_is_in_range(client):
    r = client.get(f"/api/users/{INT32_MAX}")
    assert r.status_code == 404
    assert r.json()["detail"] == "user_not_found"


# ---------- path ids: format ----------

@pytest.mark.parametrize("url", [
    template.format(bad)
    for template in [
        "/api/users/{}",
        "/api/users/{}/stats",
        "/api/games/{}",
    ]
    for bad in BAD_ID_FORMATS
])
def test_path_id_wrong_format_422(client, url):
    assert client.get(url).status_code == 422


# ---------- search: character allowlist ----------

@pytest.mark.parametrize("search", [
    "", "a", "ab", "abc", "abc123", "test_user", "test-user",
    "UPPERCASE", "12345", "a" * 20, "_-_-_",
])
def test_search_valid_chars(client, search):
    assert client.get("/api/users", params={"search": search}).status_code == 200


@pytest.mark.parametrize("search", [
    "a b", "a!b", "a@b", "a.b", "a/b", "a\\b",
    "a%b", "a&b", "a*b", "a+b", "a\tb", "a\nb",
    "\0", "ä", "日本語",
])
def test_search_invalid_chars(client, search):
    r = client.get("/api/users", params={"search": search})
    assert r.status_code == 422


# ---------- pagination: page bounds ----------

def test_games_page_zero_422(client):
    ann = add_user(client, "ann")
    assert client.get(f"/api/users/{ann}/games?page=0").status_code == 422


def test_games_page_negative_422(client):
    ann = add_user(client, "ann")
    assert client.get(f"/api/users/{ann}/games?page=-1").status_code == 422


def test_games_page_above_ceiling_empty(client):
    ann = add_user(client, "ann")
    r = client.get(f"/api/users/{ann}/games?page=1_000_001")
    assert r.status_code == 200
    assert r.json() == []


def test_games_page_huge_empty(client):
    ann = add_user(client, "ann")
    r = client.get(f"/api/users/{ann}/games?page=999999999999999999999")
    assert r.status_code == 200
    assert r.json() == []


# ---------- friend request body: user_id ----------

@pytest.mark.parametrize("bad_id", BAD_IDS)
def test_friend_request_body_bad_user_id_404(client, bad_id):
    log_in_as(client, "ann")
    r = client.post("/api/friends/requests", json={"user_id": bad_id})
    assert r.status_code == 404
    assert r.json()["detail"] == "user_not_found"


def test_friend_request_body_missing_user_id_422(client):
    log_in_as(client, "ann")
    assert client.post("/api/friends/requests", json={}).status_code == 422


def test_friend_request_body_extra_field_422(client):
    log_in_as(client, "ann")
    r = client.post("/api/friends/requests", json={"user_id": 1, "extra": "nope"})
    assert r.status_code == 422


def test_friend_request_body_wrong_type_422(client):
    log_in_as(client, "ann")
    assert client.post("/api/friends/requests", json={"user_id": "abc"}).status_code == 422


# ---------- friend endpoints: path ids ----------

@pytest.mark.parametrize("bad_id", BAD_IDS)
def test_accept_friend_request_bad_id_404(client, bad_id):
    log_in_as(client, "ann")
    r = client.post(f"/api/friends/requests/{bad_id}/accept")
    assert r.status_code == 404
    assert r.json()["detail"] == "friend_request_not_found"


@pytest.mark.parametrize("bad_id", BAD_IDS)
def test_delete_friend_request_bad_id_404(client, bad_id):
    log_in_as(client, "ann")
    r = client.delete(f"/api/friends/requests/{bad_id}")
    assert r.status_code == 404
    assert r.json()["detail"] == "friend_request_not_found"


@pytest.mark.parametrize("bad_id", BAD_IDS)
def test_remove_friend_bad_id_404(client, bad_id):
    log_in_as(client, "ann")
    r = client.delete(f"/api/friends/{bad_id}")
    assert r.status_code == 404
    assert r.json()["detail"] in ("not_friends", "user_not_found")