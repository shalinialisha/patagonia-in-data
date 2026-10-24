import datetime as dt

from pipeline.daylight import day

CHALTEN = (-49.3211079, -72.8945368, "America/Argentina/Rio_Gallegos")
PAINE = (-50.96518, -72.86348, "America/Punta_Arenas")


def t(s: str) -> dt.datetime:
    return dt.datetime.fromisoformat(s)


def test_times_are_in_utc_minus_3():
    d = day(*CHALTEN[:2], dt.date(2027, 1, 15), CHALTEN[2])
    assert d["sunrise"].endswith("-03:00") and d["civil_dusk"].endswith("-03:00")


def test_events_happen_in_order():
    d = day(*CHALTEN[:2], dt.date(2027, 1, 15), CHALTEN[2])
    order = ["astronomical_dawn", "nautical_dawn", "civil_dawn", "sunrise", "solar_noon",
             "sunset", "civil_dusk", "nautical_dusk", "astronomical_dusk"]
    times = [t(d[k]) for k in order]
    assert times == sorted(times)


def test_new_years_night_never_gets_fully_dark_at_el_chalten():
    d = day(*CHALTEN[:2], dt.date(2027, 1, 1), CHALTEN[2])
    assert d["astronomical_twilight_all_night"] is True
    assert d["astronomical_dusk"] is None and d["sun_lowest_deg_tonight"] > -18
    assert d["nautical_twilight_all_night"] is False


def test_dusk_after_midnight_belongs_to_the_evening_before():
    # On Jan 31 astronomical dusk is right around midnight; it must still be
    # found, and it belongs to Jan 31's evening.
    d = day(*CHALTEN[:2], dt.date(2027, 1, 31), CHALTEN[2])
    dusk = t(d["astronomical_dusk"])
    assert d["astronomical_twilight_all_night"] is False
    assert t(d["solar_noon"]) < dusk < t(d["solar_noon"]) + dt.timedelta(hours=12)


def test_torres_del_paine_mid_january_still_all_night():
    d = day(*PAINE[:2], dt.date(2027, 1, 10), PAINE[2])
    assert d["astronomical_twilight_all_night"] is True


def test_daylight_hours_match_sunrise_sunset():
    d = day(*PAINE[:2], dt.date(2027, 1, 10), PAINE[2])
    hours = (t(d["sunset"]) - t(d["sunrise"])).total_seconds() / 3600
    assert abs(hours - d["daylight_hours"]) < 1 / 60
    assert 15 < d["daylight_hours"] < 17
