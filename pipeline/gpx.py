"""My phone's GPS recordings (GPX files), lined up with the planned trail lines.

After the trip, each hike's recording goes in data/gpx/ (git ignores that
folder: a recording can show where I stayed) and its file name goes under
the trail's `gpx:` key in config/trails.yaml. `python -m pipeline.cli
tracks` then writes data/processed/tracks/<trail>.json. Before the trip,
`python -m pipeline.cli gpx-check <file>` tests a recording from the app
I'll use (docs/recording.md).

What happens to a recording:

1. Read. Every recorded point (<trkpt>): latitude, longitude, the phone's
   elevation and the time. GPX times are UTC.
2. Match. For each point, the closest spot on the planned OSM line: how far
   along the trail that is (meters from the start) and how far off the line
   I was. Each match starts from the previous one and only looks a short way
   forward or back, so on switchbacks a point isn't pulled onto the leg
   above or below just because GPS error put it closer to that one.
3. Clip. Keep only the stretch from the first point within CORRIDOR_M of
   the line to the last one. The walk between where I slept and the
   trailhead is cut off here, so it never reaches processed data.
4. Stops. Anywhere I stayed within STOP_RADIUS_M for STOP_MIN_S or longer.
   Moving time is the time minus the stops.
5. Legs and pace. Out = from the start of the clip to the farthest point
   along the line; back = the rest. Pace is minutes per km for each km of
   the planned line, so it lines up with the elevation profile.
"""

from __future__ import annotations

import bisect
import datetime as dt
import math
import statistics
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

from pipeline.geo import EARTH_RADIUS_M, LatLon, haversine_m, line_length_m

CORRIDOR_M = 50  # this close to the planned line counts as on the trail
STOP_RADIUS_M = 25  # staying within this many meters of one spot...
# ✏️ TRY THIS: how long I must stay put before it counts as a stop. At 60,
# photo stops count too, so moving time drops and the pace gets quicker.
STOP_MIN_S = 120
MATCH_SLACK_M = 25  # extra search room along the line; spots there pay for the extra meters
JUMP_M = 50  # a match this much closer elsewhere on the line wins anyway
NEAR_BOX_M = 2000  # points this far outside the line's box are never matched
THIN_M = 10  # keep a point every ~10 m for drawing (0.15 mm at 1:65,000)
MIN_BIN_M = 250  # no pace for less than this much of a km
SHORT_TAIL_M = 500  # a last piece of the line shorter than this joins the km before it

# The recording check (gpx-check), for the dry run before the trip.
MAX_SPACING_M = 25  # the pipeline samples trails every 25 m; coarser looks jagged
GAP_S = 60  # no point for this long...
GAP_MOVED_M = 100  # ...while I moved this far: the app stopped recording
JUMP_KMH = 20  # faster than this on foot is a GPS glitch (or a ride)...
JUMP_MIN_M = 50  # ...if it covers this much; smaller wobbles are ordinary GPS noise


# --- reading GPX -----------------------------------------------------------------


@dataclass(frozen=True)
class TrackPoint:
    lat: float
    lon: float
    ele: float | None  # the phone's elevation in m (GPS or barometer; the file doesn't say)
    time: dt.datetime | None  # UTC
    segment: int  # which <trkseg>; a new one usually means the recording was paused


@dataclass(frozen=True)
class Recording:
    creator: str | None  # the app that wrote the file (the GPX `creator`)
    points: list[TrackPoint]  # recorded points, in file order
    route_points: int  # <rtept>: a planned route without times, not a recording
    waypoints: int  # <wpt>: single marked places


def _name(tag: str) -> str:
    """An XML tag without its namespace (GPX 1.0 and 1.1 use different ones)."""
    return tag.rsplit("}", 1)[-1]


def _child_text(el: ET.Element, name: str) -> str | None:
    for child in el:
        if _name(child.tag) == name and child.text and child.text.strip():
            return child.text.strip()
    return None


def _utc(text: str) -> dt.datetime:
    """A GPX time as UTC. GPX times are UTC, so one without a zone is too."""
    t = dt.datetime.fromisoformat(text)
    return t.replace(tzinfo=dt.UTC) if t.tzinfo is None else t.astimezone(dt.UTC)


def parse_gpx(data: str | bytes) -> Recording:
    root = ET.fromstring(data)
    if _name(root.tag) != "gpx":
        raise ValueError(f"not a GPX file (it starts with <{_name(root.tag)}>)")
    points: list[TrackPoint] = []
    route_points = waypoints = 0
    segment = -1
    # iter() walks the file in order, so each <trkseg> comes before its points.
    for el in root.iter():
        kind = _name(el.tag)
        if kind == "trkseg":
            segment += 1
        elif kind == "trkpt":
            ele, time = _child_text(el, "ele"), _child_text(el, "time")
            points.append(
                TrackPoint(
                    lat=float(el.attrib["lat"]),
                    lon=float(el.attrib["lon"]),
                    ele=float(ele) if ele is not None else None,
                    time=_utc(time) if time is not None else None,
                    segment=max(segment, 0),
                )
            )
        elif kind == "rtept":
            route_points += 1
        elif kind == "wpt":
            waypoints += 1
    return Recording(root.get("creator"), points, route_points, waypoints)


def read_gpx(path: Path) -> Recording:
    return parse_gpx(path.read_bytes())


# --- the recording check (dry run) -------------------------------------------------


def find_stops(points: list[TrackPoint]) -> list[tuple[int, int]]:
    """(first, last) point of every stop: STOP_MIN_S or more within STOP_RADIUS_M.

    From each point, look ahead while the points stay within the radius of
    it. If that lasts long enough, it's a stop, and the search carries on
    after it. A stop's time includes the last few steps into it (up to
    STOP_RADIUS_M of walking). Points need times.
    """
    stops = []
    i = 0
    while i < len(points) - 1:
        j = i
        while j + 1 < len(points) and haversine_m(
            points[i].lat, points[i].lon, points[j + 1].lat, points[j + 1].lon
        ) <= STOP_RADIUS_M:
            j += 1
        if (points[j].time - points[i].time).total_seconds() >= STOP_MIN_S:
            stops.append((i, j))
            i = j + 1
        else:
            i += 1
    return stops


def check_recording(rec: Recording) -> dict[str, Any]:
    """Is this recording good enough for the posters?

    Returns {"facts": {...}, "checks": [(status, message), ...]}. Status is
    "ok", "warn" (worth fixing before the trip) or "fail" (the pipeline
    can't use it). Never reports coordinates: the output may end up in logs
    or chats, and a test walk usually starts at home.
    """
    pts = rec.points
    checks: list[tuple[str, str]] = []
    if not pts:
        found = []
        if rec.route_points:
            found.append(f"{rec.route_points} route points")
        if rec.waypoints:
            found.append(f"{rec.waypoints} waypoints")
        only = f" (only {' and '.join(found)})" if found else ""
        checks.append(
            ("fail", f"no recorded track{only}: a route is a plan without times; export the recorded activity")
        )
        return {"facts": {"creator": rec.creator}, "checks": checks}

    steps = [haversine_m(a.lat, a.lon, b.lat, b.lon) for a, b in zip(pts, pts[1:])]
    timed = all(p.time is not None for p in pts)
    facts: dict[str, Any] = {
        "creator": rec.creator,
        "points": len(pts),
        "segments": len({p.segment for p in pts}),
        "recorded_km": round(sum(steps) / 1000, 2),  # every step added up, GPS wobble included
    }

    if timed:
        checks.append(("ok", "every point has a time"))
        facts["start"], facts["end"] = pts[0].time, pts[-1].time
        stops = find_stops(pts)
        stopped = sum((pts[j].time - pts[i].time).total_seconds() for i, j in stops)
        facts["elapsed_s"] = (pts[-1].time - pts[0].time).total_seconds()
        facts["moving_s"] = facts["elapsed_s"] - stopped
        facts["stops"] = len(stops)
    else:
        missing = sum(p.time is None for p in pts)
        checks.append(("fail", f"{missing} of {len(pts)} points have no time, so pace can't be worked out"))

    heights = [p.ele for p in pts if p.ele is not None]
    if len(heights) == len(pts):
        checks.append(("ok", f"every point has an elevation from the phone ({min(heights):.0f}–{max(heights):.0f} m)"))
    else:
        checks.append(
            (
                "warn",
                f"{len(pts) - len(heights)} of {len(pts)} points have no elevation; posters take heights from "
                "the DEM, so only the phone-vs-DEM comparison is lost",
            )
        )

    if steps:
        spacing = statistics.median(steps)
        every = ""
        if timed:
            secs = statistics.median((b.time - a.time).total_seconds() for a, b in zip(pts, pts[1:]))
            every = f" / {secs:g} s"
        if spacing <= MAX_SPACING_M:
            checks.append(("ok", f"a point every {spacing:.1f} m{every} (median)"))
        else:
            checks.append(
                (
                    "warn",
                    f"a point only every {spacing:.0f} m{every} (median): over {MAX_SPACING_M} m the line looks "
                    "jagged; look for a higher recording rate in the app",
                )
            )

    if timed and steps:
        seconds = [(b.time - a.time).total_seconds() for a, b in zip(pts, pts[1:])]
        backwards = sum(s < 0 for s in seconds)
        if backwards:
            checks.append(("warn", f"the time goes backwards {backwards} times"))
        gaps = [(s, d) for s, d in zip(seconds, steps) if s > GAP_S and d > GAP_MOVED_M]
        if gaps:
            s, d = max(gaps)
            checks.append(
                (
                    "warn",
                    f"{len(gaps)} gaps while moving (longest {s / 60:.0f} min over {d:.0f} m): the app stopped "
                    "recording while I walked; check its location permission and battery saving",
                )
            )
        else:
            checks.append(("ok", "no gaps while moving"))
        jumps = sum(d > JUMP_MIN_M and s > 0 and d / s * 3.6 > JUMP_KMH for s, d in zip(seconds, steps))
        if jumps:
            checks.append(
                ("warn", f"{jumps} jumps over {JUMP_MIN_M} m faster than {JUMP_KMH} km/h (GPS glitches, or a ride)")
            )
        else:
            checks.append(("ok", f"no jumps over {JUMP_MIN_M} m faster than {JUMP_KMH} km/h"))
    return {"facts": facts, "checks": checks}


# --- lining a recording up with a planned trail --------------------------------------


class PlannedLine:
    """A planned trail line on a flat local map, for "where along it is this point?".

    Over a few km a flat map is accurate enough: x is meters east, y meters
    north, with degrees of longitude shrunk by cos(latitude), the same
    projection as the Line poster. Distances along the line are added up
    with the haversine formula, like the 25 m samples, so the km agree.
    """

    def __init__(self, points: list[tuple[float, float]]):
        if len(points) < 2:
            raise ValueError("a line needs at least two points")
        self.lat0 = sum(lat for lat, _ in points) / len(points)
        self.lon0 = sum(lon for _, lon in points) / len(points)
        self.ky = math.radians(1) * EARTH_RADIUS_M
        self.kx = self.ky * math.cos(math.radians(self.lat0))
        self.xy = [self.flat(lat, lon) for lat, lon in points]
        self.cum = [0.0]  # meters from the start to each point
        for a, b in zip(points, points[1:]):
            self.cum.append(self.cum[-1] + haversine_m(*a, *b))
        self.length_m = self.cum[-1]
        xs, ys = [x for x, _ in self.xy], [y for _, y in self.xy]
        self.box = (min(xs), min(ys), max(xs), max(ys))

    def flat(self, lat: float, lon: float) -> tuple[float, float]:
        return (lon - self.lon0) * self.kx, (lat - self.lat0) * self.ky

    def near_box(self, x: float, y: float, margin_m: float) -> bool:
        x0, y0, x1, y1 = self.box
        return x0 - margin_m <= x <= x1 + margin_m and y0 - margin_m <= y <= y1 + margin_m

    def nearest(
        self, x: float, y: float, lo: float | None = None, hi: float | None = None,
        prev: float | None = None, allowed: float = 0.0,
    ) -> tuple[float, float]:
        """(meters along the line, meters off it) of the best spot on it.

        With lo and hi, only the stretch from lo to hi meters along is
        searched. Without prev, the best spot is simply the closest. With
        prev (meters along of the previous match), a spot also pays for
        lying farther along the line from it than `allowed`: each meter too
        far counts like a meter off the line.
        """
        first, stop = 0, len(self.xy) - 1  # segment i runs from point i to i + 1
        if lo is not None and hi is not None:
            first = max(0, bisect.bisect_left(self.cum, lo) - 1)
            stop = min(stop, bisect.bisect_right(self.cum, hi))
        best, best_score = (0.0, math.inf), math.inf
        for i in range(first, stop):
            (ax, ay), (bx, by) = self.xy[i], self.xy[i + 1]
            dx, dy = bx - ax, by - ay
            seg2 = dx * dx + dy * dy
            # How far along this segment the closest spot is, from 0 to 1.
            t = 0.0 if seg2 == 0 else min(1.0, max(0.0, ((x - ax) * dx + (y - ay) * dy) / seg2))
            off = math.hypot(x - (ax + t * dx), y - (ay + t * dy))
            along = self.cum[i] + t * (self.cum[i + 1] - self.cum[i])
            score = off if prev is None else off + max(0.0, abs(along - prev) - allowed)
            if score < best_score:
                best, best_score = (along, off), score
        return best


def match(line: PlannedLine, points: list[TrackPoint]) -> list[tuple[float, float]]:
    """(meters along, meters off) for each point, matched in order.

    Between two fixes I can't have moved along the trail much farther than
    the straight step between them: allow 3 times the step (a trail can wind
    between two fixes). A spot farther along than that pays for every extra
    meter, so on switchbacks a point stays on its own leg even when GPS
    error puts it closer to the next one. Only that stretch, plus
    MATCH_SLACK_M, is searched. If the best spot there is over JUMP_M off
    and another part of the line is JUMP_M closer, that part wins (after a
    long gap in the recording, or a detour).
    """
    out = []
    prev: tuple[float, float, float] | None = None  # x, y, along of the previous point
    for p in points:
        x, y = line.flat(p.lat, p.lon)
        if prev is None:
            along, off = line.nearest(x, y)
        else:
            allowed = 3 * math.hypot(x - prev[0], y - prev[1])
            reach = allowed + MATCH_SLACK_M
            along, off = line.nearest(
                x, y, max(0.0, prev[2] - reach), min(line.length_m, prev[2] + reach), prev[2], allowed
            )
            if off > JUMP_M:
                far_along, far_off = line.nearest(x, y)
                if far_off + JUMP_M < off:
                    along, off = far_along, far_off
        out.append((along, off))
        prev = (x, y, along)
    return out


def planned(trail: dict[str, Any]) -> tuple[list[LatLon], list[tuple[float, float]], list[tuple[str, float]], list[str]]:
    """A processed trail's line with its extensions joined on.

    Returns the points, the DEM heights along it as (meters along, smoothed
    m), each end as (name, meters along), and warnings. An extension (the
    Maestri viewpoint) starts where the trail ends, so the line runs on
    through it, as the Range poster's km axis does.
    """
    points = [(lat, lon) for lat, lon in trail["line"]]
    dem = [(s[2], s[4]) for s in trail["samples"]]
    ends = [(trail["name"], line_length_m(points))]
    warnings = []
    for ext in trail.get("extensions", []):
        ext_points = [(lat, lon) for lat, lon in ext["line"]]
        if haversine_m(*points[-1], *ext_points[0]) > 1:
            warnings.append(f"{ext['name']} doesn't start where the trail ends; left out")
            continue
        offset = ends[-1][1]
        points += ext_points[1:]
        dem += [(offset + s[2], s[4]) for s in ext["samples"][1:]]
        ends.append((ext["name"], offset + line_length_m(ext_points)))
    return points, dem, ends, warnings


def _crossing_time(times: list[float], progress: list[float], target: float) -> float:
    """When progress first reaches target, between the two points around it."""
    for i, p in enumerate(progress):
        if p >= target:
            if i == 0:
                return times[0]
            f = (target - progress[i - 1]) / (p - progress[i - 1])
            return times[i - 1] + f * (times[i] - times[i - 1])
    return times[-1]


def pace_by_km(
    times: list[float], along: list[float], stops: list[tuple[float, float]], line_m: float, forward: bool
) -> list[dict[str, Any]]:
    """Time and pace for each km of the planned line covered by one leg.

    times: seconds since the start; along: meters along the line; stops:
    (from, to) seconds. On the way back, meters along shrink, so progress is
    counted from the far end. Each km's time runs from when I first reached
    its start to when I first reached its end; moving time leaves out stops.
    """
    if len(times) < 2:
        return []
    progress = along if forward else [line_m - a for a in along]
    p_first, p_far = progress[0], max(progress)
    marks = [1000.0 * k for k in range(int(line_m // 1000) + 1)]
    # A short last piece joins the km before it, so the profile gets no thin
    # sliver whose pace is mostly GPS noise.
    if len(marks) > 1 and line_m - marks[-1] < SHORT_TAIL_M:
        marks.pop()
    marks.append(line_m)
    out = []
    for b0, b1 in zip(marks, marks[1:]):
        lo, hi = (b0, b1) if forward else (line_m - b1, line_m - b0)
        lo, hi = max(lo, p_first), min(hi, p_far)
        if hi - lo < MIN_BIN_M:
            continue
        t0, t1 = _crossing_time(times, progress, lo), _crossing_time(times, progress, hi)
        stopped = sum(max(0.0, min(t1, s1) - max(t0, s0)) for s0, s1 in stops)
        moving = t1 - t0 - stopped
        from_m, to_m = (lo, hi) if forward else (line_m - hi, line_m - lo)
        out.append(
            {
                "from_m": round(from_m, 1),
                "to_m": round(to_m, 1),
                "elapsed_s": round(t1 - t0),
                "moving_s": round(moving),
                "min_per_km": round(moving / 60 / ((hi - lo) / 1000), 1),
            }
        )
    return out


def _interpolate(xs: list[float], ys: list[float], x: float) -> float:
    i = bisect.bisect_left(xs, x)
    if i <= 0:
        return ys[0]
    if i >= len(xs):
        return ys[-1]
    f = (x - xs[i - 1]) / (xs[i] - xs[i - 1]) if xs[i] > xs[i - 1] else 0.0
    return ys[i - 1] + f * (ys[i] - ys[i - 1])


def _spread(values: list[float]) -> dict[str, float]:
    p90 = statistics.quantiles(values, n=10)[-1] if len(values) > 1 else values[0]
    return {"median": round(statistics.median(values), 1), "p90": round(p90, 1), "max": round(max(values), 1)}


def track(rec: Recording, trail: dict[str, Any], tz: ZoneInfo, gpx_name: str) -> dict[str, Any]:
    """Everything the posters need from one recording of one processed trail."""
    points, dem, ends, warnings = planned(trail)
    line = PlannedLine(points)

    # Only points around the line's box are worth matching (a recording that
    # never comes near, say a test walk at home, stops here).
    near = [i for i, p in enumerate(rec.points) if line.near_box(*line.flat(p.lat, p.lon), NEAR_BOX_M)]
    span = rec.points[near[0] : near[-1] + 1] if near else []
    matches = match(line, span)
    on = [i for i, (_, off) in enumerate(matches) if off <= CORRIDOR_M]
    if not on:
        raise ValueError(f"the recording never comes within {CORRIDOR_M} m of the planned line")
    kept, matches = span[on[0] : on[-1] + 1], matches[on[0] : on[-1] + 1]
    along = [a for a, _ in matches]
    off = [o for _, o in matches]
    turn = along.index(max(along))  # the farthest point along the line

    out: dict[str, Any] = {
        "trail_id": trail["id"],
        "gpx_file": gpx_name,
        "gpx_creator": rec.creator,
        "timezone": tz.key,
        "line_m": round(line.length_m, 1),
        "farthest_m": round(along[turn], 1),
        # Km along the line out to the farthest point, and back from it to
        # where the recording leaves the line. Adding up every step instead
        # would count GPS wobble as walking.
        "out_km": round((along[turn] - along[0]) / 1000, 2),
        "back_km": round((along[turn] - along[-1]) / 1000, 2),
        "reached": {name: along[turn] >= at - CORRIDOR_M for name, at in ends},
        "off_line_m": _spread(off),
    }

    if all(p.time is not None for p in kept):
        times = [(p.time - kept[0].time).total_seconds() for p in kept]
        if any(b < a for a, b in zip(times, times[1:])):
            warnings.append("the time goes backwards in places, so pace may be off")
        if times[-1] > 24 * 3600:
            warnings.append("the recording on this trail spans more than a day: is it one hike?")
        stops = find_stops(kept)
        spans = [(times[i], times[j]) for i, j in stops]
        out.update(
            {
                "date": kept[0].time.astimezone(tz).date().isoformat(),
                "start_local": kept[0].time.astimezone(tz).isoformat(timespec="seconds"),
                "end_local": kept[-1].time.astimezone(tz).isoformat(timespec="seconds"),
                "elapsed_s": round(times[-1]),
                "moving_s": round(times[-1] - sum(b - a for a, b in spans)),
                "stops": [
                    {
                        "along_m": round(along[i], 1),
                        "start_local": kept[i].time.astimezone(tz).isoformat(timespec="minutes"),
                        "minutes": round((times[j] - times[i]) / 60, 1),
                        "leg": "out" if i < turn else "back",
                    }
                    for i, j in stops
                ],
                "pace": {
                    "out": pace_by_km(times[: turn + 1], along[: turn + 1], spans, line.length_m, forward=True),
                    "back": pace_by_km(times[turn:], along[turn:], spans, line.length_m, forward=False),
                },
            }
        )
    else:
        times = None
        warnings.append("some points have no time: no pace, stops or dates")
        out.update(
            {
                "date": None,
                "start_local": None,
                "end_local": None,
                "elapsed_s": None,
                "moving_s": None,
                "stops": [],
                "pace": {"out": [], "back": []},
            }
        )

    # My phone's elevation next to the DEM line the posters draw.
    dem_m, dem_h = [m for m, _ in dem], [h for _, h in dem]
    diffs = [
        p.ele - _interpolate(dem_m, dem_h, a)
        for p, a, o in zip(kept, along, off)
        if p.ele is not None and o <= CORRIDOR_M
    ]
    out["phone_vs_dem_m"] = (
        {
            "points": len(diffs),
            "median": round(statistics.median(diffs), 1),
            "median_abs": round(statistics.median(abs(d) for d in diffs), 1),
        }
        if diffs
        else None
    )

    # Thin the track for drawing: a point every THIN_M meters walked.
    keep = [0]
    for i in range(1, len(kept)):
        if haversine_m(kept[keep[-1]].lat, kept[keep[-1]].lon, kept[i].lat, kept[i].lon) >= THIN_M:
            keep.append(i)
    if keep[-1] != len(kept) - 1:
        keep.append(len(kept) - 1)
    # [lat, lon, seconds since start, meters along the line, meters off it, phone elevation m]
    out["points"] = [
        [
            round(kept[i].lat, 6),
            round(kept[i].lon, 6),
            round(times[i]) if times else None,
            round(along[i], 1),
            round(off[i], 1),
            round(kept[i].ele, 1) if kept[i].ele is not None else None,
        ]
        for i in keep
    ]
    out["warnings"] = warnings
    return out
