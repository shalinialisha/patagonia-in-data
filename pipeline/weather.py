"""Past daily weather from the Open-Meteo Historical Weather API.

This is reanalysis data (a model's best reconstruction of past weather on a
grid several kilometers wide), so it shows regional climate patterns, not
what any one trail felt like on any one day. We pin one model (ERA5) for
every year so the series is consistent; see docs/decisions.md.
"""

from __future__ import annotations

import math
import statistics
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
COMPASS_16 = "N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW".split()


def fetch_daily(
    name: str,
    lat: float,
    lon: float,
    start_date: str,
    end_date: str,
    timezone: str,
    model: str | None = None,
) -> dict[str, Any]:
    """Cached daily weather for one point between two ISO dates (inclusive)."""
    params: dict[str, Any] = {
        "latitude": lat,
        "longitude": lon,
        "start_date": start_date,
        "end_date": end_date,
        "daily": ",".join(DAILY_VARIABLES),
        "timezone": timezone,
        "wind_speed_unit": "kmh",
    }
    if model:
        params["models"] = model
    return cached_request(name, "GET", ARCHIVE_URL, params=params)


# --- summaries --------------------------------------------------------------


def quantile(values: list[float], q: float) -> float:
    """The q-th quantile (0..1) with straight-line interpolation."""
    s = sorted(values)
    pos = q * (len(s) - 1)
    lo = math.floor(pos)
    hi = min(lo + 1, len(s) - 1)
    return s[lo] + (s[hi] - s[lo]) * (pos - lo)


def describe(values: list[float]) -> dict[str, float]:
    return {
        "n": len(values),
        "min": min(values),
        "p10": round(quantile(values, 0.10), 1),
        "median": round(quantile(values, 0.50), 1),
        "mean": round(statistics.fmean(values), 1),
        "p90": round(quantile(values, 0.90), 1),
        "max": max(values),
    }


def circular_mean_deg(degrees: list[float]) -> tuple[float, float]:
    """Average direction of compass bearings, and how consistent they are.

    Bearings wrap around (350° and 10° are 20° apart, not 340°), so we
    average them as arrows: add up unit vectors and see where the sum
    points. The second number (0..1) is the length of the average arrow:
    1 means every day had the same direction, near 0 means all over.
    """
    x = sum(math.sin(math.radians(d)) for d in degrees) / len(degrees)
    y = sum(math.cos(math.radians(d)) for d in degrees) / len(degrees)
    return round(math.degrees(math.atan2(x, y)) % 360, 1), round(math.hypot(x, y), 3)


def wind_rose(degrees: list[float]) -> dict[str, int]:
    """How many days the dominant wind came from each of 16 compass points."""
    counts = {name: 0 for name in COMPASS_16}
    for d in degrees:
        counts[COMPASS_16[round((d % 360) / 22.5) % 16]] += 1
    return counts


def summarize_month(response: dict[str, Any], month: int) -> dict[str, Any]:
    """Summaries of one calendar month across every year in a response."""
    daily = response["daily"]
    rows = [i for i, t in enumerate(daily["time"]) if int(t[5:7]) == month]

    def col(name: str) -> list[float]:
        return [daily[name][i] for i in rows if daily[name][i] is not None]

    missing = {
        name: sum(daily[name][i] is None for i in rows) for name in DAILY_VARIABLES
    }
    gusts = col("wind_gusts_10m_max")
    directions = col("wind_direction_10m_dominant")
    mean_dir, steadiness = circular_mean_deg(directions)

    years = sorted({daily["time"][i][:4] for i in rows})
    per_year = {}
    for y in years:
        idx = [i for i in rows if daily["time"][i].startswith(y)]
        per_year[y] = {
            "gust_median_kmh": round(statistics.median(daily["wind_gusts_10m_max"][i] for i in idx), 1),
            "gust_max_kmh": max(daily["wind_gusts_10m_max"][i] for i in idx),
            "gust_days_over_50kmh": sum(daily["wind_gusts_10m_max"][i] > 50 for i in idx),
            "precip_total_mm": round(sum(daily["precipitation_sum"][i] for i in idx), 1),
            "temp_max_median_c": round(statistics.median(daily["temperature_2m_max"][i] for i in idx), 1),
        }

    return {
        "days": len(rows),
        "years": years,
        "missing_values": missing,
        "temperature_2m_max_c": describe(col("temperature_2m_max")),
        "temperature_2m_min_c": describe(col("temperature_2m_min")),
        "precipitation_sum_mm": describe(col("precipitation_sum")),
        "wet_days_ge_1mm": sum(v >= 1.0 for v in col("precipitation_sum")),
        "wind_speed_10m_max_kmh": describe(col("wind_speed_10m_max")),
        "wind_gusts_10m_max_kmh": describe(gusts),
        # Strictly over 50: ERA5 has days of exactly 50.0, which don't count.
        "gust_days_over_50kmh": sum(g > 50 for g in gusts),
        "gust_days_ge_60kmh": sum(g >= 60 for g in gusts),
        "gust_days_ge_80kmh": sum(g >= 80 for g in gusts),
        "dominant_direction_mean_deg": mean_dir,
        "dominant_direction_steadiness": steadiness,
        "dominant_direction_rose": wind_rose(directions),
        "per_year": per_year,
        # Every day in the month, for posters that draw one mark per day.
        "daily": [
            {name: daily[name][i] for name in ["time", *DAILY_VARIABLES]} for i in rows
        ],
    }
