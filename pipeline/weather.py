"""Past daily weather from the Open-Meteo Historical Weather API.

This is reanalysis data (a model's best reconstruction of past weather on a
grid several kilometres wide), so it shows regional climate patterns, not
what any one trail felt like on any one day.
"""

from __future__ import annotations

from typing import Any

from pipeline.cache import cached_request

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
DAILY_VARIABLES = [
    "temperature_2m_max",
    "temperature_2m_min",
    "precipitation_sum",
    "wind_speed_10m_max",
    "wind_gusts_10m_max",
    "wind_direction_10m_dominant",
]


def fetch_daily(
    name: str,
    lat: float,
    lon: float,
    start_date: str,
    end_date: str,
    timezone: str,
) -> dict[str, Any]:
    """Cached daily weather for one point between two ISO dates (inclusive)."""
    return cached_request(
        name,
        "GET",
        ARCHIVE_URL,
        params={
            "latitude": lat,
            "longitude": lon,
            "start_date": start_date,
            "end_date": end_date,
            "daily": ",".join(DAILY_VARIABLES),
            "timezone": timezone,
            "wind_speed_unit": "kmh",
        },
    )
