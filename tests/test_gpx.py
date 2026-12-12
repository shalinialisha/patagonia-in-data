"""GPS recordings lined up with a planned line, fully offline.

Every line and walk here is made up, like north_line in test_geo.py:
straight or zigzag lines near 50°S, walked at a steady 1 m/s, with a
made-up DEM that climbs 10%. None of it is drawn on a poster.
"""

import datetime as dt
import math
from zoneinfo import ZoneInfo

import pytest

from pipeline.geo import haversine_m
from pipeline.gpx import CORRIDOR_M, PlannedLine, check_recording, parse_gpx, track

LAT0, LON0 = -50.0, -73.0
M_PER_DEG_LAT = 111_195.08  # one degree of latitude with the mean Earth radius
M_PER_DEG_LON = M_PER_DEG_LAT * math.cos(math.radians(LAT0))
T0 = dt.datetime(2027, 1, 5, 12, 0, tzinfo=dt.UTC)  # 09:00 in El Chaltén
TZ = ZoneInfo("America/Argentina/Rio_Gallegos")


def at(north_m: float, east_m: float = 0.0) -> tuple[float, float]:
    """The spot north_m north and east_m east of (LAT0, LON0)."""
    return LAT0 + north_m / M_PER_DEG_LAT, LON0 + east_m / M_PER_DEG_LON


def dem(m: float) -> float:
    return 400 + 0.1 * m


def gpx(points, ns: str = "http://www.topografix.com/GPX/1/1") -> str:
    """A GPX file with one track segment; points are (lat, lon, ele, seconds after T0)."""
    rows = []
    for lat, lon, ele, s in points:
        ele_xml = f"<ele>{ele}</ele>" if ele is not None else ""
        when = (T0 + dt.timedelta(seconds=s)).isoformat().replace("+00:00", "Z") if s is not None else None
        time_xml = f"<time>{when}</time>" if when else ""
        rows.append(f'<trkpt lat="{lat}" lon="{lon}">{ele_xml}{time_xml}</trkpt>')
    return f'<gpx version="1.1" creator="test" xmlns="{ns}"><trk><trkseg>{"".join(rows)}</trkseg></trk></gpx>'


def straight_trail(length_m: int, extension_m: int = 0) -> dict:
    """A processed trail due north: a point and a DEM sample every 100 m."""

    def piece(m0: int, m1: int):
        marks = range(m0, m1 + 1, 100)
        line = [list(at(m)) for m in marks]
        samples = [[*at(m), float(m - m0), dem(m), dem(m)] for m in marks]
        return line, samples

    line, samples = piece(0, length_m)
    trail = {"id": "test", "name": "Test trail", "line": line, "samples": samples, "extensions": []}
    if extension_m:
        ext_line, ext_samples = piece(length_m, length_m + extension_m)
        trail["extensions"].append({"name": "Viewpoint (optional)", "line": ext_line, "samples": ext_samples})
    return trail


def walk(stops: list[float], start_s: int = 0, east_m: float = 0.0, ele_offset: float = 0.0):
    """Walk due north through each of `stops` (meters) in turn at 1 m/s, a point every 10 s."""
    pts, t = [], start_s
    for a, b in zip(stops, stops[1:]):
        step = 10 if b > a else -10
        for m in range(round(a), round(b), step):
            pts.append((*at(m, east_m), dem(m) + ele_offset, t))
            t += 10
    pts.append((*at(stops[-1], east_m), dem(stops[-1]) + ele_offset, t))
    return pts


# --- reading and checking ------------------------------------------------------


def test_reads_points_times_and_segments_from_gpx_1_1_and_1_0():
    text = """<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="TestApp 2.0" xmlns="http://www.topografix.com/GPX/1/1">
  <trk><name>walk</name>
    <trkseg>
      <trkpt lat="-50.0" lon="-73.0"><ele>401.5</ele><time>2027-01-05T12:00:00Z</time></trkpt>
      <trkpt lat="-50.0001" lon="-73.0"><time>2027-01-05T12:00:01.500Z</time></trkpt>
    </trkseg>
    <trkseg>
      <trkpt lat="-50.0002" lon="-73.0"><ele>403</ele><time>2027-01-05T09:00:05-03:00</time></trkpt>
    </trkseg>
  </trk>
</gpx>"""
    rec = parse_gpx(text)
    assert rec.creator == "TestApp 2.0"
    assert [p.segment for p in rec.points] == [0, 0, 1]
    assert [p.ele for p in rec.points] == [401.5, None, 403.0]
    # Every time comes out in UTC, whatever zone the file wrote it in.
    assert [p.time for p in rec.points] == [T0, T0 + dt.timedelta(seconds=1.5), T0 + dt.timedelta(seconds=5)]
    gpx_1_0 = text.replace("GPX/1/1", "GPX/1/0").replace('version="1.1"', 'version="1.0"')
    assert parse_gpx(gpx_1_0).points == rec.points


def test_a_planned_route_is_not_a_recording():
    text = (
        '<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">'
        '<rte><rtept lat="-50" lon="-73"/><rtept lat="-50.01" lon="-73"/></rte></gpx>'
    )
    checks = check_recording(parse_gpx(text))["checks"]
    assert len(checks) == 1 and checks[0][0] == "fail"
    assert "2 route points" in checks[0][1]


def test_check_flags_a_gap_while_moving_and_a_jump():
    pts = walk([0, 600])
    pts.append((*at(905), dem(905), 905))  # 5 minutes without a point while walking 305 m
    pts.append((*at(1905), dem(1905), 915))  # 1 km in 10 s
    checks = check_recording(parse_gpx(gpx(pts)))["checks"]
    assert "fail" not in {s for s, _ in checks}
    warnings = [m for s, m in checks if s == "warn"]
    assert len(warnings) == 2
    assert warnings[0].startswith("1 gaps while moving (longest 5 min over 305 m)")
    assert warnings[1].startswith("1 jumps over 50 m faster than 20 km/h")


def test_a_recording_without_times_fails_the_check():
    pts = walk([0, 100])
    pts[3] = (*pts[3][:3], None)
    checks = check_recording(parse_gpx(gpx(pts)))["checks"]
    assert ("fail", "1 of 11 points have no time, so pace can't be worked out") in checks


# --- lining up with the planned line ----------------------------------------------


def test_the_walk_from_where_i_slept_is_cut_off():
    lodging = at(0, 300)  # 300 m east of the trailhead
    approach = [(*at(0, e), 400, 10 * i) for i, e in enumerate(range(300, 0, -10))]
    hike = walk([0, 1000, 0], start_s=300)
    t = hike[-1][3]
    leave = [(*at(0, e), 400, t + 10 * i) for i, e in enumerate(range(10, 310, 10), start=1)]
    out = track(parse_gpx(gpx(approach + hike + leave)), straight_trail(3000), TZ, "test.gpx")

    assert max(p[4] for p in out["points"]) <= CORRIDOR_M
    assert min(haversine_m(p[0], p[1], *lodging) for p in out["points"]) >= 300 - CORRIDOR_M
    assert out["farthest_m"] == pytest.approx(1000, abs=0.5)
    assert out["reached"] == {"Test trail": False}


def test_switchbacks_keep_each_point_on_its_own_leg():
    # Three legs 20 m apart, joined at alternate ends: east, north, west, north, east.
    corners = [(0, 0), (0, 200), (20, 200), (20, 0), (40, 0), (40, 200)]  # (north, east) in m
    line = [list(at(n, e)) for n, e in corners]
    flat_dem = [[*line[0], 0.0, 400.0, 400.0], [*line[-1], 640.0, 400.0, 400.0]]
    trail = {"id": "zigzag", "name": "Zigzag", "line": line, "samples": flat_dem, "extensions": []}
    # Walking east along the first leg; from 30 m on, GPS error puts me 12 m
    # north of it, only 8 m from the second leg.
    pts = [(*at(min(12, 0.4 * e), e), 400, e) for e in range(0, 195, 5)]
    planned = PlannedLine([tuple(p) for p in line])
    assert planned.nearest(*planned.flat(*at(12, 100)))[0] == pytest.approx(320, abs=0.5)  # the wrong leg

    out = track(parse_gpx(gpx(pts)), trail, TZ, "test.gpx")
    assert max(p[3] for p in out["points"]) <= 200  # still on the first leg
    assert out["points"][-1][4] == pytest.approx(12, abs=0.1)


def test_pace_per_km_leaves_out_stops_on_the_way_out_and_back():
    out_leg = walk([0, 1500])
    lunch = [(*at(1500, 2 * (k % 2)), dem(1500), 1510 + 10 * k) for k in range(59)]  # 10 min, GPS wandering
    rest = walk([1500, 3000, 0], start_s=2100)
    out = track(parse_gpx(gpx(out_leg + lunch + rest)), straight_trail(3000), TZ, "test.gpx")

    assert out["date"] == "2027-01-05" and out["start_local"] == "2027-01-05T09:00:00-03:00"
    assert out["reached"] == {"Test trail": True}
    [stop] = out["stops"]
    # A stop's time includes the last few steps into it (within 25 m).
    assert stop["leg"] == "out" and stop["minutes"] == pytest.approx(10, abs=0.5)
    assert stop["along_m"] == pytest.approx(1500, abs=25)
    going, coming = out["pace"]["out"], out["pace"]["back"]
    assert [(b["from_m"], b["to_m"]) for b in going] == [(0, 1000), (1000, 2000), (2000, 3000)]
    assert [(b["from_m"], b["to_m"]) for b in coming] == [(0, 1000), (1000, 2000), (2000, 3000)]
    assert [b["elapsed_s"] for b in going] == [1000, 1600, 1000]
    assert [b["moving_s"] for b in going] == pytest.approx([1000, 1000, 1000], abs=25)
    assert [b["moving_s"] for b in coming] == [1000, 1000, 1000]
    assert going[0]["min_per_km"] == pytest.approx(16.7)
    assert out["elapsed_s"] - out["moving_s"] == pytest.approx(600, abs=25)
    assert (out["out_km"], out["back_km"]) == pytest.approx((3.0, 3.0), abs=0.01)


def test_phone_elevation_is_compared_with_the_dem_line():
    out = track(parse_gpx(gpx(walk([0, 2000], ele_offset=8))), straight_trail(3000), TZ, "test.gpx")
    assert out["phone_vs_dem_m"]["median"] == pytest.approx(8)
    assert out["points"][0][5] == pytest.approx(408)


def test_an_extension_continues_the_line():
    trail = straight_trail(1000, extension_m=500)
    out = track(parse_gpx(gpx(walk([0, 1200, 0]))), trail, TZ, "test.gpx")
    assert out["line_m"] == pytest.approx(1500, abs=1)
    assert out["farthest_m"] == pytest.approx(1200, abs=0.5)
    assert out["reached"] == {"Test trail": True, "Viewpoint (optional)": False}


def test_a_recording_elsewhere_is_refused():
    far_away = [(*at(50_000), 10, 10 * i) for i in range(5)]
    with pytest.raises(ValueError, match="never comes within 50 m"):
        track(parse_gpx(gpx(far_away)), straight_trail(3000), TZ, "test.gpx")
