"""Small geometry helpers for latitude/longitude points."""

from __future__ import annotations

import math

EARTH_RADIUS_M = 6_371_008.8  # mean Earth radius

LatLon = tuple[float, float]


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Distance in metres between two points along the Earth's surface."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = phi2 - phi1
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2) ** 2
    return 2 * EARTH_RADIUS_M * math.asin(math.sqrt(a))


def line_length_m(points: list[LatLon]) -> float:
    """Total length in metres of a line given as (lat, lon) points."""
    return sum(haversine_m(*a, *b) for a, b in zip(points, points[1:]))


def resample(points: list[LatLon], spacing_m: float) -> list[tuple[float, float, float]]:
    """Evenly spaced points along a line, as (lat, lon, distance_from_start_m).

    Walks the line and drops a point every `spacing_m` metres, plus the very
    last point so the line still ends where it should. Between two OSM
    points (a few metres to a few hundred apart) we interpolate straight
    across in lat/lon, which is accurate enough at that scale.
    """
    out = [(points[0][0], points[0][1], 0.0)]
    walked = 0.0  # metres from the start to the beginning of this segment
    next_at = spacing_m
    for (lat1, lon1), (lat2, lon2) in zip(points, points[1:]):
        seg = haversine_m(lat1, lon1, lat2, lon2)
        while seg > 0 and next_at <= walked + seg:
            f = (next_at - walked) / seg
            out.append((lat1 + f * (lat2 - lat1), lon1 + f * (lon2 - lon1), next_at))
            next_at += spacing_m
        walked += seg
    # Finish exactly on the last point. If the last sample is already within
    # a centimetre of it (rounding), move that sample instead of adding a twin.
    end = (points[-1][0], points[-1][1], walked)
    if walked - out[-1][2] > 0.01:
        out.append(end)
    elif len(out) > 1:
        out[-1] = end
    return out
