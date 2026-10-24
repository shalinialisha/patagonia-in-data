import json

import pytest

from pipeline.weather import DAILY_VARIABLES, circular_mean_deg, quantile, summarize_month, wind_rose


def test_circular_mean_wraps_around_north():
    mean, steadiness = circular_mean_deg([350, 10])
    assert min(mean, 360 - mean) == pytest.approx(0, abs=1e-6)
    assert steadiness == pytest.approx(0.985, abs=0.001)


def test_opposite_winds_have_no_steady_direction():
    _, steadiness = circular_mean_deg([90, 270])
    assert steadiness == pytest.approx(0, abs=1e-9)


def test_wind_rose_bins():
    rose = wind_rose([350, 10, 90, 271, 359.9])
    assert rose["N"] == 3 and rose["E"] == 1 and rose["W"] == 1
    assert sum(rose.values()) == 5


def test_quantile_interpolates():
    assert quantile([0, 10], 0.5) == 5
    assert quantile([3, 1, 2], 0.0) == 1 and quantile([3, 1, 2], 1.0) == 3


def test_summarize_real_january(fixture_raw):
    """Trimmed real ERA5 answer: Jan 2017 plus Feb 1, which must be left out."""
    rec = json.loads((fixture_raw / "openmeteo/weather/laguna_de_los_tres_start_era5.json").read_text())
    s = summarize_month(rec["response"], 1)
    assert s["days"] == 31 and s["years"] == ["2017"]
    assert all(v == 0 for v in s["missing_values"].values())
    assert len(s["daily"]) == 31 and s["daily"][-1]["time"] == "2017-01-31"
    g = s["wind_gusts_10m_max_kmh"]
    assert g["min"] <= g["p10"] <= g["median"] <= g["p90"] <= g["max"]
    assert sum(s["dominant_direction_rose"].values()) == 31


def test_gust_days_over_50_is_strict():
    days = ["2020-01-01", "2020-01-02", "2020-01-03"]
    resp = {"daily": {"time": days, **{v: [1.0] * 3 for v in DAILY_VARIABLES}}}
    resp["daily"]["wind_gusts_10m_max"] = [49.9, 50.0, 50.1]
    s = summarize_month(resp, 1)
    assert s["gust_days_over_50kmh"] == 1
    assert s["per_year"]["2020"]["gust_days_over_50kmh"] == 1
