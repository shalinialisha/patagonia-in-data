import pytest

from pipeline.geo import haversine_m, line_length_m, resample


def test_one_degree_of_latitude_is_about_111_km():
    assert haversine_m(-50.0, -73.0, -49.0, -73.0) == pytest.approx(111_195, rel=1e-3)


def test_line_length_adds_segments():
    pts = [(-50.0, -73.0), (-49.5, -73.0), (-49.0, -73.0)]
    assert line_length_m(pts) == pytest.approx(haversine_m(-50.0, -73.0, -49.0, -73.0))


def north_line(meters: float) -> list[tuple[float, float]]:
    """A made-up straight line due north, `meters` long, in two pieces."""
    deg = meters / 111_195.0
    return [(-50.0, -73.0), (-50.0 + deg / 3, -73.0), (-50.0 + deg, -73.0)]


def test_resample_spacing_and_last_point():
    out = resample(north_line(100), 25)
    assert [round(d) for _, _, d in out] == [0, 25, 50, 75, 100]
    assert out[-1][:2] == north_line(100)[-1]


def test_resample_keeps_a_short_last_step():
    out = resample(north_line(110), 25)
    assert [round(d) for _, _, d in out] == [0, 25, 50, 75, 100, 110]


def test_resampled_points_are_really_25_m_apart():
    out = resample(north_line(100), 25)
    gaps = [haversine_m(a[0], a[1], b[0], b[1]) for a, b in zip(out, out[1:])]
    assert gaps == pytest.approx([25] * 4, abs=0.01)
