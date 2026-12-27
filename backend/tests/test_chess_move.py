"""Tests for POST /api/chess/move — the stateless rule check used by the local game."""
import pytest

from tests.test_users import log_in_as

START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
PROMO_FEN = "4k3/P7/8/8/8/8/8/4K3 w - - 0 1"
CHECK_FEN = "4k3/8/8/8/8/8/8/R3K3 w Q - 0 1"
MATE_FEN = "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2"
STALE_FEN = "7k/5Q2/5K2/8/8/8/8/8 w - - 0 1"


def move(client, fen, uci):
    return client.post("/api/chess/move", json={"fen": fen, "uci": uci})


def test_requires_login(client):
    r = move(client, START_FEN, "e2e4")
    assert r.status_code == 401
    assert r.json()["detail"] == "not_logged_in"


def test_legal_move(client):
    log_in_as(client, "ann")
    r = move(client, START_FEN, "e2e4")
    assert r.status_code == 200
    data = r.json()
    assert data["turn"] == "black"
    assert data["check"] is False
    assert data["result"] is None
    assert data["termination"] is None
    assert data["fen"].startswith("rnbqkbnr/pppppppp/8/8/4P3/")


def test_illegal_move(client):
    log_in_as(client, "ann")
    r = move(client, START_FEN, "e2e5")
    assert r.status_code == 422
    assert r.json()["detail"] == "illegal_move"


def test_malformed_uci(client):
    log_in_as(client, "ann")
    r = move(client, START_FEN, "zzz")
    assert r.status_code == 422
    assert r.json()["detail"] == "illegal_move"


def test_invalid_fen(client):
    log_in_as(client, "ann")
    r = move(client, "not a position", "e2e4")
    assert r.status_code == 422
    assert r.json()["detail"] == "invalid_fen"


def test_check_flag_true(client):
    log_in_as(client, "ann")
    r = move(client, CHECK_FEN, "a1a8")
    assert r.status_code == 200
    assert r.json()["check"] is True


@pytest.mark.parametrize("letter,piece", [
    ("q", "Q"),
    ("r", "R"),
    ("b", "B"),
    ("n", "N"),
])
def test_promotion_piece(client, letter, piece):
    log_in_as(client, "ann")
    r = move(client, PROMO_FEN, f"a7a8{letter}")
    assert r.status_code == 200
    assert r.json()["fen"].split("/")[0].startswith(piece)


def test_checkmate(client):
    log_in_as(client, "ann")
    r = move(client, MATE_FEN, "d8h4")
    assert r.status_code == 200
    data = r.json()
    assert data["result"] == "0-1"
    assert data["termination"] == "checkmate"
    assert data["check"] is True


def test_stalemate(client):
    log_in_as(client, "ann")
    r = move(client, STALE_FEN, "f6g6")
    assert r.status_code == 200
    data = r.json()
    assert data["result"] == "1/2-1/2"
    assert data["termination"] == "stalemate"
    assert data["check"] is False