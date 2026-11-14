"""Sunrise, sunset and twilight for each day, computed with `astral`.

Twilight is how far the sun is below the horizon:
civil 0–6°, nautical 6–12°, astronomical 12–18°. Around 49–51°S in
summer the sun barely dips 18° below the horizon at midnight, and on some
nights it never does. Then astronomical twilight never ends and the night
is never fully dark. We record that as `null` times plus a flag instead of
pretending there is a time.

What each field means for one calendar day D:
- `*_dawn`: the morning of D (null if the night before never got that dark)
- `*_dusk`: the evening of D. In summer this can be after midnight, so the
  timestamp may carry the next date; it still belongs to D's evening.
- `*_twilight_all_night`: the night after D never gets that dark.

How twilight is found: between solar noon and solar midnight the sun only
goes down, so we check its height at solar midnight (the lowest point).
If it's not low enough, that twilight lasts all night. Otherwise we find
the moment it crosses the angle by halving the time window again and
again (bisection). Mornings work the same way in reverse.
"""

from __future__ import annotations

import datetime as dt
from typing import Any
from zoneinfo import ZoneInfo

from astral import Observer
from astral.sun import elevation, midnight, noon, sunrise, sunset

DEPRESSIONS = {"civil": 6.0, "nautical": 12.0, "astronomical": 18.0}


def _hhmm(t: dt.datetime | None) -> str | None:
    return None if t is None else t.isoformat(timespec="minutes")


def _height(obs: Observer, t: dt.datetime) -> float:
    """Sun's height above the horizon in degrees (no refraction: we only
    compare against twilight angles, where refraction doesn't matter)."""
    return elevation(obs, t, with_refraction=False)


def _crossing(obs: Observer, a: dt.datetime, b: dt.datetime, angle: float) -> dt.datetime | None:
    """When the sun's height crosses `angle` between a and b, if it does.

    The sun must move one way only between a and b (always rising or
    always setting) for this to be right; noon→midnight and midnight→noon
    both qualify.
    """
    ha, hb = _height(obs, a) - angle, _height(obs, b) - angle
    if ha == 0:
        return a
    if (ha > 0) == (hb > 0):
        return None  # never crosses: stays above (or below) the angle
    for _ in range(40):  # 12 h / 2**40 is far below a second
        mid = a + (b - a) / 2
        hm = _height(obs, mid) - angle
        if (hm > 0) == (ha > 0):
            a, ha = mid, hm
        else:
            b = mid
    return a + (b - a) / 2


def _solar_midnight_near(obs: Observer, guess: dt.datetime, tz: ZoneInfo) -> dt.datetime:
    """astral's exact solar midnight closest to `guess` (noon ± 12 h).

    astral gives the solar midnight that falls on a calendar date; usually
    that's the one we want, but near local midnight it can be a day off, so
    we keep our ±12 h guess if astral's answer isn't within an hour of it.
    """
    exact = midnight(obs, date=guess.date(), tzinfo=tz)
    return exact if abs(exact - guess) < dt.timedelta(hours=1) else guess


def _try(fn, *args, **kwargs) -> dt.datetime | None:
    """astral raises ValueError when the sun never rises or never sets."""
    try:
        return fn(*args, **kwargs)
    except ValueError:
        return None


def day(lat: float, lon: float, date: dt.date, timezone: str) -> dict[str, Any]:
    """Every sun time for one date and place, in local time (ISO strings)."""
    tz = ZoneInfo(timezone)
    obs = Observer(latitude=lat, longitude=lon)
    midday = noon(obs, date=date, tzinfo=tz)
    # Solar midnight before and after this noon: the sun's lowest points.
    night_before = _solar_midnight_near(obs, midday - dt.timedelta(hours=12), tz)
    night_after = _solar_midnight_near(obs, midday + dt.timedelta(hours=12), tz)

    rise = _try(sunrise, obs, date=date, tzinfo=tz)
    set_ = _try(sunset, obs, date=date, tzinfo=tz)
    out: dict[str, Any] = {
        "date": date.isoformat(),
        "sunrise": _hhmm(rise),
        "solar_noon": _hhmm(midday),
        "sunset": _hhmm(set_),
        "daylight_hours": None if rise is None or set_ is None
        else round((set_ - rise).total_seconds() / 3600, 3),
        "sun_lowest_deg_tonight": round(_height(obs, night_after), 2),
    }
    for name, depression in DEPRESSIONS.items():
        dawn_t = _crossing(obs, night_before, midday, -depression)
        dusk_t = _crossing(obs, midday, night_after, -depression)
        out[f"{name}_dawn"] = _hhmm(dawn_t)
        out[f"{name}_dusk"] = _hhmm(dusk_t)
        # No dusk tonight = the sun never gets this far below the horizon,
        # so this kind of twilight lasts all night.
        out[f"{name}_twilight_all_night"] = dusk_t is None
    return out


def date_range(start: dt.date, end: dt.date) -> list[dt.date]:
    return [start + dt.timedelta(days=i) for i in range((end - start).days + 1)]


# --- one calendar day on a 24-hour clock ---------------------------------------

# Where the sun can be, darkest to lightest.
STATES = ("night", "astronomical", "nautical", "civil", "day")
# The state each event leads into.
AFTER = {
    "astronomical_dawn": "astronomical",
    "nautical_dawn": "nautical",
    "civil_dawn": "civil",
    "sunrise": "day",
    "sunset": "civil",
    "civil_dusk": "nautical",
    "nautical_dusk": "astronomical",
    "astronomical_dusk": "night",
}
EVENING = ("sunset", "civil_dusk", "nautical_dusk", "astronomical_dusk")


def clock_day(day_before: dict[str, Any], today: dict[str, Any]) -> list[dict[str, Any]]:
    """The sun's state through one calendar day, midnight to midnight, local clock time.

    `day_before` and `today` are `day()` results for consecutive dates.
    Returns pieces {"from_min", "to_min", "state"} in minutes after midnight
    that cover the whole day. Just after midnight the sky is still in the
    previous evening's twilight or night, so the day before's dusks that fall
    after midnight count too; today's dusks after midnight belong to tomorrow.
    """
    offset = today["solar_noon"][-6:]  # "-03:00": both regions keep UTC-3 all year
    start = dt.datetime.fromisoformat(f"{today['date']}T00:00{offset}")
    end = start + dt.timedelta(days=1)
    at = dt.datetime.fromisoformat

    # The state at midnight: whatever the day before's last evening event led into.
    before = [(at(day_before[k]), k) for k in EVENING if day_before[k] and at(day_before[k]) < start]
    if not before:
        raise ValueError(f"the sun didn't set before midnight on {day_before['date']}")
    state = AFTER[max(before)[1]]

    events = [(at(day_before[k]), k) for k in EVENING if day_before[k] and at(day_before[k]) >= start]
    events += [(at(today[k]), k) for k in AFTER if today[k] and start <= at(today[k]) < end]
    pieces: list[dict[str, Any]] = []
    t0 = start
    for t, k in sorted(events):
        new = AFTER[k]
        # Every event moves the sky one step lighter or darker, never two.
        if abs(STATES.index(new) - STATES.index(state)) != 1:
            raise ValueError(f"{k} at {t.isoformat()} jumps from {state} to {new}")
        if t > t0:
            pieces.append(_piece(start, t0, t, state))
        state, t0 = new, t
    pieces.append(_piece(start, t0, end, state))
    return pieces


def _piece(start: dt.datetime, a: dt.datetime, b: dt.datetime, state: str) -> dict[str, Any]:
    minutes = lambda t: round((t - start).total_seconds() / 60, 1)  # noqa: E731
    return {"from_min": minutes(a), "to_min": minutes(b), "state": state}
