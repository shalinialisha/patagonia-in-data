import json

import pytest

from pipeline import osm
from pipeline.geo import line_length_m


def test_query_uses_south_west_north_east():
    q = osm.build_region_query([-51.1, -73.3, -50.9, -72.8])
    assert "[bbox:-51.1,-73.3,-50.9,-72.8]" in q


# A made-up network: A→B→C is short; A→D→C is a long detour.
A, B, C, D = (-50.0, -73.0), (-50.0, -72.999), (-50.0, -72.998), (-49.99, -72.999)
TOY = {1: [A, B], 2: [B, C], 3: [A, D], 4: [D, C]}


def test_shortest_path_takes_the_short_branch():
    line = osm.trail_line(TOY, A, C)["points"]
    assert line == [A, B, C]


def test_excluding_a_way_forces_the_detour():
    ways = {k: v for k, v in TOY.items() if k != 2}
    assert osm.trail_line(ways, A, C)["points"] == [A, D, C]


def test_start_far_from_any_path_is_an_error():
    with pytest.raises(ValueError, match="start is"):
        osm.trail_line(TOY, (-50.01, -73.0), C)  # ~1.1 km away


def test_disconnected_ways_are_an_error():
    with pytest.raises(ValueError, match="aren't connected"):
        osm.trail_line({1: [A, B], 4: [D, C]}, A, C)


def test_laguna_de_los_tres_from_real_osm(fixture_raw):
    """Regression: the confirmed line (via Laguna Capri) is still 11.10 km."""
    elements = json.loads((fixture_raw / "osm/el_chalten.json").read_text())["response"]["elements"]
    cfg = {"network": "relation", "relation": 4485261, "exclude_ways": [650838008]}
    found = osm.trail_line(
        osm.candidate_ways(elements, cfg),
        (-49.3211079, -72.8945368),
        (-49.2817203, -72.9866297),
    )
    assert line_length_m(found["points"]) / 1000 == pytest.approx(11.10, abs=0.01)
    assert found["start_snap_m"] < 1 and found["end_snap_m"] < 1


def test_capri_bypass_is_shorter_only_if_allowed(fixture_raw):
    """With the bypass excluded, the line must pass the Capri campsite."""
    elements = json.loads((fixture_raw / "osm/el_chalten.json").read_text())["response"]["elements"]
    cfg = {"network": "relation", "relation": 4485261, "exclude_ways": [650838008]}
    pts = osm.trail_line(osm.candidate_ways(elements, cfg), (-49.3211079, -72.8945368), (-49.2817203, -72.9866297))["points"]
    capri_camp = (-49.30307, -72.92920)  # OSM node 5298100987
    from pipeline.geo import haversine_m
    assert min(haversine_m(*capri_camp, *p) for p in pts) < 20


def test_cut_outlines_split_at_gaps_and_shared_ways_mark_the_ice_front():
    """Overpass sends null for outline points outside the box. Joining across
    a gap would draw a straight line where the shore never goes. A way in
    both a lake and a glacier is the ice front, listed once with both kinds."""
    def p(lat, lon):
        return {"lat": lat, "lon": lon}

    cut = [p(0, 0), p(0, 1), None, None, p(1, 1), p(1, 2), None, p(2, 2)]
    front = [p(5, 5), p(5, 6)]
    elements = [
        {"type": "relation", "id": 1, "tags": {"natural": "water", "name": "Lake"},
         "members": [{"type": "way", "ref": 10, "role": "outer", "geometry": cut},
                     {"type": "way", "ref": 11, "role": "outer", "geometry": front}]},
        {"type": "relation", "id": 2, "tags": {"natural": "glacier", "name": "Glacier"},
         "members": [{"type": "way", "ref": 11, "role": "outer", "geometry": front}]},
    ]
    out = {o["way"]: o for o in osm.surface_outlines(elements)}
    # Two pieces; the lone point after the last gap can't make a line.
    assert out[10]["lines"] == [[[0, 0], [0, 1]], [[1, 1], [1, 2]]]
    assert out[10]["natural"] == ["water"]
    assert out[11]["natural"] == ["glacier", "water"]
    assert out[11]["names"] == ["Glacier", "Lake"]
