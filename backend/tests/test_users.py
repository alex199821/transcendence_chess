import asyncio

import pytest

from app.api.helpers import DEFAULT_AVATAR
from app.api.routes import users as users_routes
from app.models import User
from tests.configuration_tests import TestSession
from tests.test_sockets import Tab, new_user, wait_until


def add_user(client, name):
    """Register a user, log out again, and return the new user's id."""
    r = client.post(
        "/api/auth/register",
        json={"email": f"{name}@test.com", "display_name": name, "password": "secret123"},
    )
    client.cookies.clear()
    return r.json()["id"]


def add_many_users(names):
    """Faster than registering: put users straight into the test database."""
    async def add():
        async with TestSession() as session:
            session.add_all(User(email=f"{name}@test.com", display_name=name) for name in names)
            await session.commit()

    asyncio.run(add())


def names(response):
    return [user["display_name"] for user in response.json()]


# ---------- search ----------

def test_search_finds_part_of_the_name_ignoring_case(client):
    for name in ["joanna", "bob", "Annika"]:
        add_user(client, name)
    r = client.get("/api/users", params={"search": "ANN"})
    assert r.status_code == 200
    assert names(r) == ["Annika", "joanna"]  # sorted by name, "bob" left out


def test_empty_search_lists_everyone(client):
    for name in ["carl", "ann", "bob"]:
        add_user(client, name)
    assert names(client.get("/api/users")) == ["ann", "bob", "carl"]


def test_search_returns_at_most_20(client):
    add_many_users(f"user{i:02}" for i in range(25))
    assert len(client.get("/api/users").json()) == 20


def test_underscore_is_a_normal_character(client):
    """In SQL search patterns "_" means "any one character". Here it must only match a real "_"."""
    add_user(client, "a_b")
    add_user(client, "axb")
    assert names(client.get("/api/users", params={"search": "a_b"})) == ["a_b"]


def test_search_text_too_long(client):
    assert client.get("/api/users", params={"search": "x" * 21}).status_code == 422


def test_search_shows_no_private_fields(client):
    add_user(client, "ann")
    user = client.get("/api/users").json()[0]
    assert set(user) == {"id", "display_name", "avatar_url", "elo", "online"}  # no email


# ---------- one user ----------

def test_get_user(client):
    ann_id = add_user(client, "ann")
    r = client.get(f"/api/users/{ann_id}")
    assert r.status_code == 200
    assert r.json() == {
        "id": ann_id,
        "display_name": "ann",
        "avatar_url": DEFAULT_AVATAR,
        "elo": 1200,
        "online": False,
    }


def test_find_user_by_id(client):
    ids = [
        client.post(
            "/api/auth/register",
            json={"email": f"{name}@example.com", "display_name": name, "password": "Passw0rd123"},
        ).json()["id"]
        for name in ("byid_one", "byid_two")
    ]
    r = client.get(f"/api/users?id={ids[0]}")
    assert r.status_code == 200
    assert [user["id"] for user in r.json()] == [ids[0]]
    # id and search together: both must fit
    assert client.get(f"/api/users?id={ids[0]}&search=byid_two").json() == []


def test_find_user_by_id_nobody_is_an_empty_list(client):
    for user_id in (2_000_000_000, 0, -1, 99_999_999_999_999):
        r = client.get(f"/api/users?id={user_id}")
        assert r.status_code == 200
        assert r.json() == []


def test_get_user_not_found(client):
    r = client.get("/api/users/999")
    assert r.status_code == 404
    assert r.json()["detail"] == "user_not_found"


def test_user_id_must_be_a_number(client):
    assert client.get("/api/users/abc").status_code == 422


def test_online_while_connected(client):
    ann = Tab(client, new_user(client, "ann"))
    assert client.get(f"/api/users/{ann.user_id}").json()["online"] is True
    ann.close()
    assert wait_until(lambda: client.get(f"/api/users/{ann.user_id}").json()["online"] is False)


# ---------- change your own profile ----------

def log_in_as(client, name):
    """Register a user and stay logged in as them."""
    client.post(
        "/api/auth/register",
        json={"email": f"{name}@test.com", "display_name": name, "password": "secret123"},
    )


def change_me(client, body):
    return client.patch("/api/users/me", json=body)


def test_change_display_name_is_saved(client):
    log_in_as(client, "ann")
    r = change_me(client, {"display_name": "annie"})
    assert r.status_code == 200
    assert r.json()["display_name"] == "annie"
    assert client.get("/api/auth/me").json()["display_name"] == "annie"  # really saved


def test_change_to_a_taken_name(client):
    add_user(client, "bob")
    log_in_as(client, "ann")
    r = change_me(client, {"display_name": "bob"})
    assert r.status_code == 200  # a 4xx would be a red error in the browser console
    assert r.json() == {"error": "display_name_taken"}
    assert client.get("/api/auth/me").json()["display_name"] == "ann"  # nothing changed


def test_keep_your_own_name(client):
    log_in_as(client, "ann")
    assert change_me(client, {"display_name": "ann"}).status_code == 200


def test_empty_change_changes_nothing(client):
    log_in_as(client, "ann")
    r = change_me(client, {})
    assert r.status_code == 200
    assert r.json()["display_name"] == "ann"


def test_change_needs_login(client):
    r = change_me(client, {"display_name": "annie"})
    assert r.status_code == 401
    assert r.json()["detail"] == "not_logged_in"


def test_change_checks_the_input(client):
    log_in_as(client, "ann")
    assert change_me(client, {"display_name": "x!"}).status_code == 422  # breaks the name rules
    assert change_me(client, {"email": "new@test.com"}).status_code == 422  # can't change other fields


# ---------- avatar upload ----------

PNG = b"\x89PNG\r\n\x1a\n" + b"rest of a png"
JPEG = b"\xff\xd8\xff" + b"rest of a jpeg"


@pytest.fixture
def avatar_dir(tmp_path, monkeypatch):
    """Save uploads in a temporary folder instead of the real avatars volume."""
    monkeypatch.setattr(users_routes, "AVATAR_DIR", tmp_path)
    return tmp_path


def upload(client, data, filename="me.png"):
    return client.post("/api/users/me/avatar", files={"file": (filename, data, "image/png")})


def saved_files(folder):
    return [file.name for file in folder.iterdir()]


def test_upload_png(client, avatar_dir):
    log_in_as(client, "ann")
    r = upload(client, PNG)
    assert r.status_code == 200
    url = r.json()["avatar_url"]
    assert url.startswith(f"/avatars/{r.json()['id']}-") and url.endswith(".png")
    assert (avatar_dir / url.removeprefix("/avatars/")).read_bytes() == PNG  # the file is saved as sent
    assert client.get("/api/auth/me").json()["avatar_url"] == url  # and remembered in the database
    assert client.get(f"/api/users/{r.json()['id']}").json()["avatar_url"] == url  # others see it too


def test_upload_jpeg(client, avatar_dir):
    log_in_as(client, "ann")
    assert upload(client, JPEG, "me.jpg").json()["avatar_url"].endswith(".jpg")


def test_new_upload_replaces_the_old_file(client, avatar_dir):
    log_in_as(client, "ann")
    first = upload(client, PNG).json()["avatar_url"]
    second = upload(client, JPEG, "me.jpg").json()["avatar_url"]
    assert first != second  # a new URL, so browsers don't show the cached old picture
    assert saved_files(avatar_dir) == [second.removeprefix("/avatars/")]  # the old file is deleted


def test_file_name_does_not_decide_the_type(client, avatar_dir):
    """A text file called .png is still a text file."""
    log_in_as(client, "ann")
    for data in (b"<html>hello</html>", b"GIF89a not allowed", b""):
        r = upload(client, data, "fake.png")
        assert r.status_code == 415
        assert r.json()["detail"] == "avatar_wrong_type"
    assert saved_files(avatar_dir) == []
    assert client.get("/api/auth/me").json()["avatar_url"] == DEFAULT_AVATAR


def test_too_large(client, avatar_dir):
    log_in_as(client, "ann")
    r = upload(client, PNG + b"x" * (users_routes.MAX_AVATAR_BYTES - len(PNG) + 1))  # 2 MB + 1 byte
    assert r.status_code == 413
    assert r.json()["detail"] == "avatar_too_large"
    assert saved_files(avatar_dir) == []


def test_exactly_2_mb_is_allowed(client, avatar_dir):
    log_in_as(client, "ann")
    assert upload(client, PNG + b"x" * (users_routes.MAX_AVATAR_BYTES - len(PNG))).status_code == 200


def test_upload_needs_login(client, avatar_dir):
    r = upload(client, PNG)
    assert r.status_code == 401
    assert r.json()["detail"] == "not_logged_in"
    assert saved_files(avatar_dir) == []


def test_upload_without_a_file(client, avatar_dir):
    log_in_as(client, "ann")
    assert client.post("/api/users/me/avatar").status_code == 422
