"""Ground height for lists of points from the Open-Meteo Elevation API.

The API uses the Copernicus DEM GLO-90 (90 m grid) and accepts up to 100
points per request, so longer lists are sent in batches.
"""

from __future__ import annotations

from pipeline.cache import cached_request

ELEVATION_URL = "https://api.open-meteo.com/v1/elevation"
MAX_POINTS_PER_REQUEST = 100
# The free tier counts each point toward a per-minute limit, so we space
# out full batches: 100 points every 10 s is about 600 points a minute.
PAUSE_BETWEEN_BATCHES_S = 10.0


def fetch_elevations(
    name: str, points: list[tuple[float, float]]
) -> tuple[list[float], list[str]]:
    """Elevation in metres for each (lat, lon) point, cached under `name`.

    Also returns when each batch was fetched, for the posters' credit line.
    """
    heights: list[float] = []
    fetched: list[str] = []
    for start in range(0, len(points), MAX_POINTS_PER_REQUEST):
        batch = points[start : start + MAX_POINTS_PER_REQUEST]
        record = cached_request(
            f"{name}_{start // MAX_POINTS_PER_REQUEST:03d}",
            "GET",
            ELEVATION_URL,
            params={
                "latitude": ",".join(f"{lat:.6f}" for lat, _ in batch),
                "longitude": ",".join(f"{lon:.6f}" for _, lon in batch),
            },
            pause_s=PAUSE_BETWEEN_BATCHES_S,
        )
        heights.extend(record["response"]["elevation"])
        fetched.append(record["fetched_at"])
    return heights, fetched
