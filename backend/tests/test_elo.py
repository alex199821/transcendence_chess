import pytest

from app.sockets import expected_score, k_factor


def test_expected_score_equal_ratings():
    assert expected_score(1200, 1200) == pytest.approx(0.5)


def test_expected_score_favors_higher_rated():
    assert expected_score(1600, 1200) > 0.9
    assert expected_score(1200, 1600) < 0.1


def test_expected_score_symmetric():
    assert expected_score(1400, 1600) == pytest.approx(1 - expected_score(1600, 1400))


def test_k_factor_below_thirty_finished_games():
    assert k_factor(0) == 40
    assert k_factor(29) == 40


def test_k_factor_from_thirty_finished_games():
    assert k_factor(30) == 20
    assert k_factor(31) == 20


def test_draw_between_unequal_ratings_gives_and_takes():
    white_elo, black_elo = 1200, 1800
    score_white = 0.5
    exp_white = expected_score(white_elo, black_elo)
    exp_black = 1 - exp_white
    k = 40
    new_white = round(white_elo + k * (score_white - exp_white))
    new_black = round(black_elo + k * ((1 - score_white) - exp_black))
    assert new_white > white_elo
    assert new_black < black_elo