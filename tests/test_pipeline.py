"""End to end for one trail at a time, from trimmed real API answers, fully offline."""

import pytest

from pipeline.cli import build_trail, load_config


def test_laguna_de_los_tres_end_to_end(fixture_raw):
    config = load_config()
    trail = next(t for t in config["trails"] if t["id"] == "laguna_de_los_tres")
    out = build_trail(trail, config["regions"]["el_chalten"], config["settings"])

    assert out["warnings"] == []
    assert out["length_km"] == pytest.approx(11.10, abs=0.01)
    assert out["round_trip_km"] == pytest.approx(2 * out["length_km"])
    # 25 m samples along 11.1 km: 0, 25, ..., 11100, plus the true end.
    assert len(out["samples"]) == 446
    assert out["samples"][0][2] == 0 and out["samples"][-1][2] == pytest.approx(out["length_km"] * 1000, abs=0.5)
    # Heights come straight from the cached Open-Meteo answers.
    assert out["stats"]["start_m"] == 401 and out["stats"]["end_m"] == 1170
    st = out["stats"]
    assert st["gain_smoothed_m"] <= st["gain_threshold_m"] <= st["gain_raw_m"]
    assert out["official"]["km_one_way"] == 10
    # Each sample also carries the smoothed height the posters draw;
    # smoothing keeps both ends where the DEM put them.
    assert all(len(s) == 5 for s in out["samples"])
    assert out["samples"][0][4] == 401 and out["samples"][-1][4] == 1170
    assert out["samples"][st["max_index"]][3] == st["max_m"]
    # The smoothed high point is the top of the drawn line.
    assert out["samples"][st["max_smoothed_index"]][4] == st["max_smoothed_m"]
    assert st["max_smoothed_m"] == max(s[4] for s in out["samples"]) <= st["max_m"]


def test_perito_moreno_map_end_to_end(fixture_raw):
    """Everything the companion poster draws: walkways, viewpoints, shore, ice front."""
    config = load_config()
    trail = next(t for t in config["trails"] if t["id"] == "perito_moreno")
    out = build_trail(trail, config["regions"]["el_calafate"], config["settings"])

    assert len(out["ways"]) == 106
    assert out["total_way_km"] == pytest.approx(5.036, abs=0.001)
    # Named viewpoints within 1 km of Segundo Balcón. Velo De Novia, 3.7 km
    # away across the lake, is in the same OSM answer but not on this map.
    assert [v["name"] for v in out["viewpoints"]] == [
        "Segundo Balcón", "Primer Balcón", "Balcón norte", "Balcón Inferior",
        "Mirador 1", "Mirador 2", "Mirador 3",
    ]
    s = out["surroundings"]
    # The ice front: the two ways shared by Lago Argentino and the glacier.
    assert {o["way"] for o in s["outlines"] if o["natural"] == ["glacier", "water"]} == {395905358, 818153220}
    assert all(len(line) >= 2 for o in s["outlines"] for line in o["lines"])
    assert [w["name"] for w in s["named_waters"]] == ["Canal de los Témpanos", "Brazo Rico"]
    assert out["sources"]["surroundings_fetched_at"].startswith("2026-11-13")
