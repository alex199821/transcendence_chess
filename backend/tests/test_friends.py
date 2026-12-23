from sqlalchemy import false

from app.api.routes import friends as friends_routes
from app.security import COOKIE_NAME, read_token
from tests.test_sockets import Tab, new_user


def register(client, name):
    """Register a user. Returns (login token, user id)."""
    token = new_user(client, name)
    return token, read_token(token)


def act_as(client, token):
    """From now on, requests are sent as this user."""
    client.cookies.clear()
    client.cookies.set(COOKIE_NAME, token)


def send_request(client, token, to_id):
    act_as(client, token)
    return client.post("/api/friends/requests", json={"user_id": to_id})


def accept(client, token, request_id):
    act_as(client, token)
    return client.post(f"/api/friends/requests/{request_id}/accept")


def delete_request(client, token, request_id):
    act_as(client, token)
    return client.delete(f"/api/friends/requests/{request_id}")


def remove_friend(client, token, user_id):
    act_as(client, token)
    return client.delete(f"/api/friends/{user_id}")


def refused(response, code):
    """The server said no with a normal 200 answer (a 4xx would be a red error in the browser console)."""
    return response.status_code == 200 and response.json() == {"error": code}


def overview(client, token):
    """The friends page of this user, as names: {"friends": [...], "incoming": [...], "outgoing": [...]}."""
    act_as(client, token)
    data = client.get("/api/friends").json()
    return {
        "friends": [user["display_name"] for user in data["friends"]],
        "incoming": [r["from_user"]["display_name"] for r in data["incoming"]],
        "outgoing": [r["to_user"]["display_name"] for r in data["outgoing"]],
    }


NOTHING = {"friends": [], "incoming": [], "outgoing": []}


# ---------- sending a request ----------

def test_send_request_shows_on_both_sides(client):
    ann, ann_id = register(client, "ann")
    bob, bob_id = register(client, "bob")
    r = send_request(client, ann, bob_id)
    assert r.status_code == 201
    assert r.json()["from_user"]["id"] == ann_id
    assert r.json()["to_user"]["id"] == bob_id
    assert "email" not in r.json()["from_user"]
    assert overview(client, ann) == {"friends": [], "incoming": [], "outgoing": ["bob"]}
    assert overview(client, bob) == {"friends": [], "incoming": ["ann"], "outgoing": []}


def test_cannot_add_yourself(client):
    ann, ann_id = register(client, "ann")
    r = send_request(client, ann, ann_id)
    assert r.status_code == 400
    assert r.json()["detail"] == "cannot_add_yourself"


def test_add_unknown_user(client):
    ann, _ = register(client, "ann")
    r = send_request(client, ann, 999)
    assert r.status_code == 404
    assert r.json()["detail"] == "user_not_found"


def test_send_twice(client):
    ann, _ = register(client, "ann")
    bob, bob_id = register(client, "bob")
    send_request(client, ann, bob_id)
    r = send_request(client, ann, bob_id)
    assert refused(r, "friend_request_exists")


def test_other_side_asks_too(client):
    ann, ann_id = register(client, "ann")
    bob, bob_id = register(client, "bob")
    send_request(client, ann, bob_id)
    r = send_request(client, bob, ann_id)  # bob should accept ann's request instead
    assert refused(r, "friend_request_exists")


def test_database_blocks_a_second_row(client, monkeypatch):
    """Two requests at the same moment can both pass the check. Then the database's pair rule must stop one."""
    ann, ann_id = register(client, "ann")
    bob, bob_id = register(client, "bob")
    send_request(client, ann, bob_id)
    monkeypatch.setattr(friends_routes, "between", lambda a, b: false())  # pretend the check found nothing
    r = send_request(client, bob, ann_id)
    assert refused(r, "friend_request_exists")  # not a 500


# ---------- accepting ----------

def test_accept_makes_friends(client):
    ann, ann_id = register(client, "ann")
    bob, bob_id = register(client, "bob")
    request_id = send_request(client, ann, bob_id).json()["id"]
    r = accept(client, bob, request_id)
    assert r.status_code == 200
    assert r.json()["id"] == ann_id  # your new friend
    assert overview(client, ann) == {"friends": ["bob"], "incoming": [], "outgoing": []}
    assert overview(client, bob) == {"friends": ["ann"], "incoming": [], "outgoing": []}


def test_only_the_receiver_can_accept(client):
    ann, _ = register(client, "ann")
    bob, bob_id = register(client, "bob")
    carl, _ = register(client, "carl")
    request_id = send_request(client, ann, bob_id).json()["id"]
    for token in (ann, carl):  # the sender, and a stranger
        r = accept(client, token, request_id)
        assert refused(r, "friend_request_not_found")
    assert overview(client, bob) == {"friends": [], "incoming": ["ann"], "outgoing": []}  # still open


def test_already_friends(client):
    ann, ann_id = register(client, "ann")
    bob, bob_id = register(client, "bob")
    accept(client, bob, send_request(client, ann, bob_id).json()["id"])
    for token, other_id in ((ann, bob_id), (bob, ann_id)):
        r = send_request(client, token, other_id)
        assert refused(r, "already_friends")


# ---------- declining and cancelling ----------

def test_decline(client):
    ann, _ = register(client, "ann")
    bob, bob_id = register(client, "bob")
    request_id = send_request(client, ann, bob_id).json()["id"]
    assert delete_request(client, bob, request_id).status_code == 204
    assert overview(client, ann) == NOTHING
    assert overview(client, bob) == NOTHING


def test_cancel_then_ask_again(client):
    ann, _ = register(client, "ann")
    bob, bob_id = register(client, "bob")
    request_id = send_request(client, ann, bob_id).json()["id"]
    assert delete_request(client, ann, request_id).status_code == 204
    assert send_request(client, ann, bob_id).status_code == 201


def test_stranger_cannot_delete_a_request(client):
    ann, _ = register(client, "ann")
    bob, bob_id = register(client, "bob")
    carl, _ = register(client, "carl")
    request_id = send_request(client, ann, bob_id).json()["id"]
    r = delete_request(client, carl, request_id)
    assert refused(r, "friend_request_not_found")
    assert overview(client, bob)["incoming"] == ["ann"]


def test_friendship_is_not_a_request(client):
    """An accepted request can't be "declined" any more: use remove friend instead."""
    ann, _ = register(client, "ann")
    bob, bob_id = register(client, "bob")
    request_id = send_request(client, ann, bob_id).json()["id"]
    accept(client, bob, request_id)
    assert refused(delete_request(client, bob, request_id), "friend_request_not_found")
    assert refused(accept(client, bob, request_id), "friend_request_not_found")
    assert overview(client, ann)["friends"] == ["bob"]  # still friends


def test_answer_a_cancelled_request(client):
    """Bob's page still shows the request, but ann has cancelled it."""
    ann, _ = register(client, "ann")
    bob, bob_id = register(client, "bob")
    request_id = send_request(client, ann, bob_id).json()["id"]
    delete_request(client, ann, request_id)
    assert refused(accept(client, bob, request_id), "friend_request_not_found")
    assert refused(delete_request(client, bob, request_id), "friend_request_not_found")
    assert overview(client, bob) == NOTHING


# ---------- removing a friend ----------

def test_remove_friend(client):
    ann, ann_id = register(client, "ann")
    bob, bob_id = register(client, "bob")
    accept(client, bob, send_request(client, ann, bob_id).json()["id"])
    assert remove_friend(client, bob, ann_id).status_code == 204  # works for either side
    assert overview(client, ann) == NOTHING
    assert overview(client, bob) == NOTHING
    assert send_request(client, ann, bob_id).status_code == 201  # they can start over


def test_remove_someone_who_is_not_a_friend(client):
    ann, _ = register(client, "ann")
    bob, bob_id = register(client, "bob")
    for _ in range(2):  # first a stranger, then someone with only a pending request
        r = remove_friend(client, ann, bob_id)
        assert refused(r, "not_friends")
        send_request(client, ann, bob_id)


# ---------- online status ----------

def test_friends_show_online_status(client):
    ann, ann_id = register(client, "ann")
    bob, bob_id = register(client, "bob")
    accept(client, bob, send_request(client, ann, bob_id).json()["id"])
    Tab(client, bob)  # bob opens the site
    act_as(client, ann)
    friends = client.get("/api/friends").json()["friends"]
    assert [(f["display_name"], f["online"]) for f in friends] == [("bob", True)]
