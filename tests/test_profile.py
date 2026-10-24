import pytest

from pipeline.profile import moving_average, profile_stats, raw_gain_loss, threshold_gain_loss

# Made-up profile: small 3 m wiggles, then one real 10 m hill.
WIGGLY = [0, 3, 0, 3, 0, 10, 0]


def test_raw_counts_every_wiggle():
    assert raw_gain_loss(WIGGLY) == (16, 16)


def test_threshold_ignores_small_wiggles():
    assert threshold_gain_loss(WIGGLY, 5) == (10, 10)


def test_moving_average_keeps_ends_and_flattens_middle():
    out = moving_average([0, 3, 0, 3, 0], 3)
    assert out[0] == 0 and out[-1] == 0
    assert out[1:4] == pytest.approx([1, 2, 1])


def test_moving_average_needs_odd_window():
    with pytest.raises(ValueError):
        moving_average([1, 2, 3], 4)


def test_steady_climb_is_the_same_every_way():
    heights = [100 + 10 * i for i in range(20)]
    st = profile_stats(heights, smooth_window=5, threshold_m=5)
    assert st["gain_raw_m"] == st["gain_smoothed_m"] == st["gain_threshold_m"] == 190
    assert st["net_m"] == 190 and st["loss_raw_m"] == 0


def test_high_point_is_the_first_highest_sample():
    st = profile_stats([5, 9, 7, 9, 1], smooth_window=3, threshold_m=5)
    assert st["max_m"] == 9 and st["max_index"] == 1
