import asyncio
import json
import time

import chess
import pytest
from sqlalchemy.exc import IntegrityError

from app import sockets
from app.live_games import queue, running_games
from app.models import Game
from app.security import COOKIE_NAME, create_token, read_token
from tests.configuration_tests import TestSession

SOCKET_URL = "/socket.io/?EIO=4&transport=polling"


class Tab:
    """One browser tab connected to Socket.IO.

    It uses Socket.IO's "polling" mode (plain HTTP requests), so our normal test client can do it.
    Messages look like in the browser console: "40" = connected, "44" = refused, '42["event", data]'.
    """

    def __init__(self, client, token):
        self.client = client
        self.user_id = read_token(token)
        self.headers = {"Cookie": f"{COOKIE_NAME}={token}"} if token else {}
        sid = json.loads(client.get(SOCKET_URL, headers=self.headers).text[1:])["sid"]
        self.url = f"{SOCKET_URL}&sid={sid}"
        self.send("40")
        # One reply can hold several messages, separated by \x1e, and "player_status" news can come
        # before the answer to "40". Keep everything that is not the answer for receive().
        self.inbox = []
        while True:
            packets = self.read().split("\x1e")
            answers = [p for p in packets if p.startswith(("40", "44"))]  # connected / refused
            self.inbox += [p for p in packets if p not in answers]
            if answers:
                self.answer = answers[0]
                break

    def send(self, packet):
        self.client.post(self.url, content=packet, headers=self.headers)

    def read(self):
        """Wait for the next message from the server."""
        return self.client.get(self.url, headers=self.headers).text

    def emit(self, event, *data):
        self.send("42" + json.dumps([event, *data]))

    def receive(self, wanted=lambda event: event[0] != "player_status"):
        """Wait for the next event we want. Returns (name, data).

        By default it skips "player_status" (someone came online or left): everyone gets those,
        and most tests are about something else.
        """
        while True:
            if not self.inbox:
                self.inbox = self.read().split("\x1e")
            message = json.loads(self.inbox.pop(0)[2:])  # ["event"] or ["event", data]
            event = message[0], (message[1] if len(message) > 1 else None)
            if wanted(event):
                return event

    def close(self):
        self.send("41")


def new_user(client, name):
    """Register a user and return their login token."""
    client.post("/api/auth/register", json={"email": f"{name}@test.com", "display_name": name, "password": "secret123"})
    token = client.cookies.get(COOKIE_NAME)
    client.cookies.clear()  # each Tab sends its own cookie
    return token


def wait_until(check):
    """Socket events run in the background: give the server up to 2 s to finish."""
    deadline = time.time() + 2
    while time.time() < deadline:
        if check():
            return True
        time.sleep(0.01)
    return False


def start_game(client):
    """Pair two new players. Returns (white tab, black tab)."""
    ann, bob = Tab(client, new_user(client, "ann")), Tab(client, new_user(client, "bob"))
    ann.emit("find_game")
    assert wait_until(lambda: queue == [ann.user_id])
    bob.emit("find_game")
    _, game = ann.receive()
    bob.receive()
    return (ann, bob) if game["white"]["id"] == ann.user_id else (bob, ann)


def load_game(game_id):
    async def load():
        async with TestSession() as session:
            return await session.get(Game, game_id)

    return asyncio.run(load())


# ---------- connecting ----------

@pytest.mark.parametrize("token", [None, "garbage", create_token(999)])  # 999 = no such user
def test_connect_needs_login(client, token):
    answer = Tab(client, token).answer
    assert answer.startswith("44")  # refused
    assert json.loads(answer[2:]) == {"message": "not_logged_in"}


def test_logged_in_user_connects_and_is_online(client):
    tab = Tab(client, new_user(client, "ann"))
    assert tab.answer.startswith("40")
    assert sockets.is_online(tab.user_id)


def test_online_until_the_last_tab_closes(client):
    token = new_user(client, "ann")
    tab1, tab2 = Tab(client, token), Tab(client, token)
    tab1.close()
    assert wait_until(lambda: len(sockets.connections[tab1.user_id]) == 1)
    assert sockets.is_online(tab1.user_id)
    tab2.close()
    assert wait_until(lambda: not sockets.is_online(tab1.user_id))


# ---------- everyone sees who is online ----------

def news_about(listener, user_tab):
    """The next "player_status" that `listener` gets about `user_tab`'s user."""
    _, data = listener.receive(lambda event: event[0] == "player_status" and event[1]["user_id"] == user_tab.user_id)
    return data["online"]


def test_everyone_sees_you_come_online_and_leave(client):
    ann = Tab(client, new_user(client, "ann"))
    bob = Tab(client, new_user(client, "bob"))  # not ann's friend: ann still hears it
    assert news_about(ann, bob) is True
    bob.close()  # logging out closes the socket too
    assert news_about(ann, bob) is False


def test_only_the_first_and_last_tab_count(client):
    ann = Tab(client, new_user(client, "ann"))
    bob_token = new_user(client, "bob")
    bob1 = Tab(client, bob_token)
    assert news_about(ann, bob1) is True
    bob2 = Tab(client, bob_token)  # a second tab: nothing new for ann
    bob1.close()  # one tab left: bob is still online
    assert wait_until(lambda: len(sockets.connections[bob1.user_id]) == 1)
    bob2.close()
    # had the second tab or the first close sent something, ann would get that "True" first
    assert news_about(ann, bob1) is False


# ---------- matchmaking ----------

def test_two_players_get_paired(client):
    ann, bob = Tab(client, new_user(client, "ann")), Tab(client, new_user(client, "bob"))
    ann.emit("find_game")
    assert wait_until(lambda: queue == [ann.user_id])
    bob.emit("find_game")

    event, game = ann.receive()
    assert event == "game_started"
    assert bob.receive() == (event, game)
    assert {game["white"]["id"], game["black"]["id"]} == {ann.user_id, bob.user_id}
    assert queue == []

    row = load_game(game["game_id"])  # saved in the database, not finished yet
    assert (row.white_id, row.black_id) == (game["white"]["id"], game["black"]["id"])
    assert row.result is None
    assert row.pgn == ""


def test_pressing_play_twice_is_ignored(client):
    ann = Tab(client, new_user(client, "ann"))
    ann.emit("find_game")
    ann.emit("find_game")
    assert wait_until(lambda: queue == [ann.user_id])
    time.sleep(0.1)
    assert queue == [ann.user_id]


def test_player_in_a_game_cannot_queue(client):
    white, _ = start_game(client)
    white.emit("find_game")
    time.sleep(0.1)
    assert queue == []


def test_cancel_search(client):
    ann = Tab(client, new_user(client, "ann"))
    ann.emit("find_game")
    assert wait_until(lambda: queue == [ann.user_id])
    ann.emit("cancel_search")
    assert wait_until(lambda: queue == [])


def test_leaving_the_site_leaves_the_queue(client):
    ann = Tab(client, new_user(client, "ann"))
    ann.emit("find_game")
    assert wait_until(lambda: queue == [ann.user_id])
    ann.close()
    assert wait_until(lambda: queue == [])


# ---------- moves ----------

def test_move_is_sent_to_both_players(client):
    white, black = start_game(client)
    white.emit("move", "e2e4")
    event, state = white.receive()
    assert event == "game_state"
    assert black.receive() == (event, state)
    assert state["turn"] == "black"
    assert state["last_move"] == "e2e4"
    assert state["fen"].startswith("rnbqkbnr/pppppppp/8/8/4P3/")


def test_not_your_turn(client):
    _, black = start_game(client)
    black.emit("move", "e7e5")
    assert black.receive() == ("move_rejected", {"reason": "not_your_turn"})


@pytest.mark.parametrize("bad", ["e2e5", "zzz", 123, None])
def test_illegal_move(client, bad):
    white, _ = start_game(client)
    white.emit("move", bad)
    assert white.receive() == ("move_rejected", {"reason": "illegal_move"})


def test_move_when_not_in_a_game(client):
    cat = Tab(client, new_user(client, "cat"))
    cat.emit("move", "e2e4")
    assert cat.receive() == ("move_rejected", {"reason": "not_in_game"})


# ---------- game endings ----------

def play(white, black, moves):
    """Play these moves in turn (white first) and read both players' answers."""
    for i, uci in enumerate(moves):
        (white if i % 2 == 0 else black).emit("move", uci)
        white.receive()
        black.receive()


def test_checkmate_ends_the_game(client):
    white, black = start_game(client)
    play(white, black, ["f2f3", "e7e5", "g2g4"])
    black.emit("move", "d8h4")  # checkmate

    event, over = white.receive()
    assert event == "game_over"
    assert black.receive() == (event, over)
    assert over["result"] == "0-1"
    assert over["termination"] == "checkmate"
    assert over["winner_id"] == black.user_id
    assert over["last_move"] == "d8h4"

    row = load_game(over["game_id"])  # saved in the database
    assert row.result == "0-1"
    assert row.termination == "checkmate"
    assert row.pgn == "1. f3 e5 2. g4 Qh4# 0-1"
    assert row.ended_at is not None

    white.emit("move", "a2a3")
    assert white.receive() == ("move_rejected", {"reason": "not_in_game"})


def test_a_whole_real_game(client):
    """The Opera Game (Morphy, 1858): captures, checks, castling, and a checkmate at the end."""
    opera_game = (
        "e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 "
        "Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#"
    )
    board = chess.Board()  # only used to turn "Nf3" into "g1f3", the format our server wants
    moves = [board.push_san(san).uci() for san in opera_game.split()]

    white, black = start_game(client)
    play(white, black, moves[:-1])
    white.emit("move", moves[-1])  # Rd8#
    event, over = black.receive()
    assert event == "game_over"
    assert (over["result"], over["termination"], over["winner_id"]) == ("1-0", "checkmate", white.user_id)
    assert load_game(over["game_id"]).pgn.endswith("16. Qb8+ Nxb8 17. Rd8# 1-0")


def test_threefold_repetition_is_a_draw(client):
    white, black = start_game(client)
    moves = ["g1f3", "g8f6", "f3g1", "f6g8"] * 2
    play(white, black, moves[:-1])
    black.emit("move", moves[-1])
    event, over = white.receive()
    assert event == "game_over"
    assert (over["result"], over["termination"], over["winner_id"]) == ("1/2-1/2", "threefold_repetition", None)


def test_resign(client):
    white, black = start_game(client)
    white.emit("resign")
    event, over = black.receive()
    assert event == "game_over"
    assert white.receive() == (event, over)
    assert (over["result"], over["termination"], over["winner_id"]) == ("0-1", "resignation", black.user_id)
    assert load_game(over["game_id"]).pgn == "0-1"


def test_after_the_game_you_can_play_again(client):
    white, black = start_game(client)
    white.emit("resign")
    white.receive()
    black.receive()
    white.emit("find_game")
    assert wait_until(lambda: queue == [white.user_id])


# ---------- leaving and coming back ----------

@pytest.fixture
def short_timer(monkeypatch):
    """60 s is too long for a test: give players 0.3 s to come back."""
    monkeypatch.setattr(sockets, "RECONNECT_SECONDS", 0.3)
    monkeypatch.setattr(sockets, "GAME_PAGE_GRACE_SECONDS", 0.1)


def test_not_coming_back_loses(client, short_timer):
    white, black = start_game(client)
    white.close()  # white closes the last tab
    assert black.receive() == ("opponent_left", {"seconds": 0.3})

    event, over = black.receive()  # 0.3 s later
    assert event == "game_over"
    assert (over["result"], over["termination"], over["winner_id"]) == ("0-1", "abandoned", black.user_id)
    assert load_game(over["game_id"]).termination == "abandoned"


def test_coming_back_in_time_continues_the_game(client, short_timer):
    white, black = start_game(client)
    play(white, black, ["e2e4"])
    white.close()
    assert black.receive()[0] == "opponent_left"

    white = Tab(client, create_token(white.user_id))  # white opens the site again
    white.emit("open_game_page")  # ... and the game page
    assert black.receive() == ("opponent_back", {})
    white.emit("rejoin_game")
    event, game = white.receive()
    assert event == "game_resumed"
    assert game["last_move"] == "e2e4"
    assert game["turn"] == "black"
    assert game["white"]["id"] == white.user_id

    time.sleep(0.5)  # longer than the timer: the game must still be running
    assert len(running_games) == 1
    black.emit("move", "e7e5")  # and the game goes on
    assert white.receive()[0] == "game_state"
    assert black.receive()[0] == "game_state"


def test_a_second_tab_closing_does_not_count_as_leaving(client, short_timer):
    white, black = start_game(client)
    white.emit("open_game_page")
    second_tab = Tab(client, create_token(white.user_id))
    second_tab.close()
    time.sleep(0.5)
    assert sockets.leave_timers == {}
    assert len(running_games) == 1


def test_leaving_the_game_page_counts_as_leaving(client, short_timer):
    white, black = start_game(client)
    white.emit("open_game_page")
    white.emit("close_game_page")  # white goes to the lobby, the site stays open
    assert black.receive() == ("opponent_left", {"seconds": 0.3})
    event, over = black.receive()  # 0.3 s later
    assert event == "game_over"
    assert (over["result"], over["termination"]) == ("0-1", "abandoned")


def test_coming_back_to_the_game_page_in_time(client, short_timer):
    white, black = start_game(client)
    white.emit("open_game_page")
    white.emit("close_game_page")
    assert black.receive()[0] == "opponent_left"
    white.emit("open_game_page")  # back from the lobby
    assert black.receive() == ("opponent_back", {})
    time.sleep(0.5)
    assert len(running_games) == 1


def test_coming_back_while_the_opponent_is_gone(client, monkeypatch):
    monkeypatch.setattr(sockets, "GAME_PAGE_GRACE_SECONDS", 0)
    white, black = start_game(client)
    black.emit("open_game_page")
    black.emit("close_game_page")  # black goes to the lobby: gone, but still online
    assert white.receive() == ("opponent_left", {"seconds": 60})
    sockets.leave_deadlines[black.user_id] -= 20  # 20 s later...
    white.emit("rejoin_game")  # ... white opens the game page again
    assert white.receive()[0] == "game_resumed"
    assert white.receive() == ("opponent_left", {"seconds": 40})


def test_reloading_the_game_page_is_not_leaving(client, short_timer):
    white, black = start_game(client)
    white.emit("open_game_page")
    white.emit("close_game_page")
    white.emit("open_game_page")  # opened again within the grace time
    time.sleep(0.3)
    assert sockets.leave_timers == {}
    assert len(running_games) == 1


def test_game_page_in_another_tab_still_counts(client, short_timer):
    white, black = start_game(client)
    game_tab = Tab(client, create_token(white.user_id))
    game_tab.emit("open_game_page")
    white.emit("open_game_page")
    white.emit("close_game_page")  # one tab goes to the lobby, the other still shows the game
    time.sleep(0.3)
    assert sockets.leave_timers == {}


def test_game_ending_stops_the_timer(client, short_timer):
    white, black = start_game(client)
    white.close()
    black.receive()  # opponent_left
    black.emit("resign")  # black gives up while white is gone
    event, over = black.receive()
    assert (over["result"], over["termination"]) == ("1-0", "resignation")
    assert sockets.leave_timers == {}


# ---------- spectators ----------

def test_spectator_sees_the_board_every_move_and_the_end(client):
    white, black = start_game(client)
    game_id = next(iter(running_games))
    cat = Tab(client, new_user(client, "cat"))
    cat.emit("watch_game", game_id)
    event, game = cat.receive()
    assert event == "watching"
    assert game["fen"] == chess.STARTING_FEN
    assert (game["white"]["id"], game["black"]["id"]) == (white.user_id, black.user_id)

    play(white, black, ["e2e4"])
    event, state = cat.receive()
    assert (event, state["last_move"]) == ("game_state", "e2e4")

    black.emit("resign")
    event, over = cat.receive()
    assert (event, over["termination"]) == ("game_over", "resignation")


@pytest.mark.parametrize("game_id", [999, "1", None])
def test_cannot_watch_a_game_that_is_not_running(client, game_id):
    start_game(client)  # game 1 is running, but "1" is text, not a number
    cat = Tab(client, new_user(client, "cat"))
    cat.emit("watch_game", game_id)
    assert cat.receive() == ("watch_rejected", {"reason": "game_not_live"})


def test_stop_watching(client):
    start_game(client)
    game_id = next(iter(running_games))
    cat = Tab(client, new_user(client, "cat"))
    cat.emit("watch_game", game_id)
    cat.receive()
    assert sockets.spectator_count(game_id) == 1
    cat.emit("stop_watching", game_id)
    assert wait_until(lambda: sockets.spectator_count(game_id) == 0)


def test_lobby_hears_when_games_start_and_end(client):
    cat = Tab(client, new_user(client, "cat"))
    cat.emit("join_lobby")
    assert wait_until(lambda: len(list(sockets.sio.manager.get_participants("/", "lobby"))) == 1)

    white, _ = start_game(client)
    assert cat.receive() == ("live_games_changed", None)
    white.emit("resign")
    assert cat.receive() == ("live_games_changed", None)


def test_live_games_list(client):
    assert client.get("/api/games/live").json() == []

    white, black = start_game(client)
    play(white, black, ["e2e4"])
    game_id = next(iter(running_games))
    cat = Tab(client, new_user(client, "cat"))
    cat.emit("watch_game", game_id)
    cat.receive()

    [game] = client.get("/api/games/live").json()
    assert game["id"] == game_id
    assert (game["white"]["id"], game["black"]["id"]) == (white.user_id, black.user_id)
    assert game["white"]["online"] is True
    assert game["move_count"] == 1
    assert game["spectators"] == 1

    white.emit("resign")
    white.receive()
    assert client.get("/api/games/live").json() == []


# ---------- games table ----------

def test_game_needs_real_players(client):
    async def save():
        async with TestSession() as session:
            session.add(Game(white_id=998, black_id=999))  # no such users
            await session.commit()

    with pytest.raises(IntegrityError):
        asyncio.run(save())
