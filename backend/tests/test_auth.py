import asyncio
from datetime import UTC, datetime, timedelta

import httpx2
import jwt
import pytest
from sqlalchemy import select

from app.config import settings
from app.main import app
from app.models import User
from tests.configuration_tests import TestSession

NEW_USER = {"email": "alex@test.com", "display_name": "alex", "password": "secret123"}


def load_user(email):
    """Read a user straight from the test database."""
    async def load():
        async with TestSession() as session:
            return await session.scalar(select(User).where(User.email == email))

    return asyncio.run(load())


def register(client, **changes):
    return client.post("/api/auth/register", json={**NEW_USER, **changes})


def login(client, email="alex@test.com", password="secret123"):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def refused(response, code):
    """The server said no with a normal 200 answer (a 4xx would be a red error in the browser console)."""
    return response.status_code == 200 and response.json() == {"error": code} and "set-cookie" not in response.headers


def who_am_i(client):
    """The logged-in user, or None. "Nobody" is a normal answer too (200)."""
    r = client.get("/api/auth/me")
    assert r.status_code == 200
    return r.json()


def use_token(client, token):
    """Throw away the real cookie and send this token instead."""
    client.cookies.clear()
    client.cookies.set("access_token", token)


def make_token(user_id, key=settings.jwt_secret, expires_in=timedelta(days=1)):
    payload = {"sub": str(user_id), "exp": datetime.now(UTC) + expires_in}
    return jwt.encode(payload, key, algorithm="HS256")


# ---------- register ----------

def test_register_returns_new_user(client):
    r = register(client)
    assert r.status_code == 201
    user = r.json()
    assert user["email"] == "alex@test.com"
    assert user["display_name"] == "alex"
    assert user["elo"] == 1200
    assert "password" not in user
    assert "password_hash" not in user


def test_register_logs_you_in(client):
    register(client)
    r = client.get("/api/auth/me")
    assert r.status_code == 200
    assert r.json()["display_name"] == "alex"


def test_login_cookie_is_protected(client):
    cookie = register(client).headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "secure" in cookie
    assert "samesite=lax" in cookie


def test_password_is_stored_as_a_hash(client):
    register(client)
    password_hash = load_user("alex@test.com").password_hash
    assert password_hash != "secret123"
    assert password_hash.startswith("$argon2id$")


def test_email_is_saved_lowercase(client):
    assert register(client, email="Alex@Test.COM").json()["email"] == "alex@test.com"


def test_email_already_taken(client):
    register(client)
    r = register(client, email="ALEX@test.com", display_name="other")
    assert refused(r, "email_taken")


def test_display_name_already_taken(client):
    register(client)
    r = register(client, email="other@test.com")
    assert refused(r, "display_name_taken")


@pytest.mark.parametrize(
    "second, code",
    [
        ({"email": "other@test.com"}, "display_name_taken"),  # same name, different email
        ({"display_name": "other"}, "email_taken"),  # same email, different name
    ],
)
def test_two_sign_ups_at_the_same_moment(client, second, code):
    """Both requests pass the "is it taken?" check before either is saved.
    The database's unique rule must stop the second one: refused with the right code, not a 500."""

    async def send_both():
        transport = httpx2.ASGITransport(app=app)
        async with httpx2.AsyncClient(transport=transport, base_url="https://testserver") as browser:
            return await asyncio.gather(
                browser.post("/api/auth/register", json=NEW_USER),
                browser.post("/api/auth/register", json={**NEW_USER, **second}),
            )

    answers = sorted(asyncio.run(send_both()), key=lambda r: r.status_code)
    assert [r.status_code for r in answers] == [200, 201]
    assert refused(answers[0], code)


@pytest.mark.parametrize(
    "changes",
    [
        {"password": "short1"},  # under 8 characters
        {"password": "onlyletters"},  # no digit
        {"password": "12345678"},  # no letter
        {"display_name": "ab"},  # under 3 characters
        {"display_name": "a b"},  # space not allowed
        {"email": "not-an-email"},
        {"is_admin": True},  # unknown field
    ],
)
def test_register_rejects_bad_input(client, changes):
    assert register(client, **changes).status_code == 422


# ---------- login / logout ----------

def test_login(client):
    register(client)
    client.cookies.clear()
    r = login(client, email="ALEX@test.com")
    assert r.status_code == 200
    assert who_am_i(client)["display_name"] == "alex"


@pytest.mark.parametrize(
    "email, password",
    [
        ("alex@test.com", "wrong1234"),  # wrong password
        ("nobody@test.com", "secret123"),  # no such user
    ],
)
def test_login_fails(client, email, password):
    register(client)
    client.cookies.clear()
    r = login(client, email, password)
    assert refused(r, "wrong_credentials")
    assert who_am_i(client) is None


def test_account_without_password_cannot_log_in(client):
    """Accounts made with "Log in with 42" have no password: password login must not work for them."""
    async def add_user():
        async with TestSession() as session:
            session.add(User(email="intra@test.com", display_name="intra", intra_id=42))
            await session.commit()

    asyncio.run(add_user())
    assert refused(login(client, "intra@test.com", "anything1"), "wrong_credentials")
    assert who_am_i(client) is None


def test_logout(client):
    register(client)
    assert client.post("/api/auth/logout").status_code == 204
    assert who_am_i(client) is None


# ---------- who is logged in ----------

def test_me_without_login(client):
    assert who_am_i(client) is None


def test_garbage_token(client):
    use_token(client, "garbage")
    assert who_am_i(client) is None


def test_token_signed_with_wrong_key(client):
    user_id = register(client).json()["id"]
    use_token(client, make_token(user_id, key="x" * 64))
    assert who_am_i(client) is None


def test_expired_token(client):
    user_id = register(client).json()["id"]
    use_token(client, make_token(user_id, expires_in=timedelta(seconds=-1)))
    assert who_am_i(client) is None


def test_token_for_deleted_user(client):
    use_token(client, make_token(999))
    assert who_am_i(client) is None


def test_other_pages_need_login(client):
    r = client.get("/api/friends")
    assert r.status_code == 401
    assert r.json()["detail"] == "not_logged_in"
