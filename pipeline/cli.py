"""Run the pipeline: python -m pipeline.cli fetch | compute | all | tracks | gpx-check FILE...

fetch      make sure every API response we need is cached in data/raw/
           (only missing ones are requested)
compute    build data/processed/ from the cache alone; never touches the network
all        fetch, then compute
tracks     line up my GPS recordings (data/gpx/, named under each trail's
           `gpx:` key in the config) with the processed trails, into
           data/processed/tracks/; offline
gpx-check  is a recording good enough for the posters? (the dry run before
           the trip, docs/recording.md); prints no coordinates
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

import yaml

from pipeline import cache, daylight, elevation, gpx, osm, weather
from pipeline.geo import haversine_m, line_length_m, resample
from pipeline.profile import moving_average, profile_stats

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "config" / "trails.yaml"
PROCESSED = ROOT / "data" / "processed"
GPX_DIR = ROOT / "data" / "gpx"  # my recordings; git ignores this folder
PHASE0_TOLERANCE_KM = 0.05  # warn if a line drifts from what you confirmed


def load_config(path: Path = CONFIG) -> dict[str, Any]:
    return yaml.safe_load(path.read_text())


# --- trails -----------------------------------------------------------------


def _profiled_segment(
    name: str, ways: dict[int, list], start: list[float], end: list[float], settings: dict[str, Any]
) -> dict[str, Any]:
    """Line, 25 m samples, elevations and stats for one start→end segment."""
    found = osm.trail_line(ways, tuple(start), tuple(end))
    line = found["points"]
    samples = resample(line, settings["resample_m"])
    heights, fetched = elevation.fetch_elevations(name, [(lat, lon) for lat, lon, _ in samples])
    length_m = line_length_m(line)
    # Posters draw this smoothed line; the raw DEM heights stay alongside it.
    smoothed = moving_average(heights, settings["smooth_window"])
    return {
        "length_km": round(length_m / 1000, 3),
        "start_snap_m": round(found["start_snap_m"], 1),
        "end_snap_m": round(found["end_snap_m"], 1),
        "line": [[round(lat, 7), round(lon, 7)] for lat, lon in line],
        # [lat, lon, meters from start, elevation m, smoothed elevation m]
        "samples": [
            [round(lat, 6), round(lon, 6), round(d, 1), h, round(sm, 1)]
            for (lat, lon, d), h, sm in zip(samples, heights, smoothed)
        ],
        "stats": profile_stats(heights, settings["smooth_window"], settings["gain_threshold_m"]),
        "elevation_fetched_at": [min(fetched), max(fetched)],
    }


def build_trail(trail: dict[str, Any], region: dict[str, Any], settings: dict[str, Any]) -> dict[str, Any]:
    record = osm.fetch_region(trail["region"], region["search_area"])
    elements = record["response"]["elements"]
    cfg = trail["osm"]
    out: dict[str, Any] = {
        "id": trail["id"],
        "name": trail["name"],
        "region": trail["region"],
        "region_name": region["name"],
        "park": region["park"],
        "country": region["country"],
        "start": trail["start"],
        "end": trail["end"],
        "profile": trail["profile"],
        "osm_refs": {k: v for k, v in cfg.items() if k not in ("start", "end", "extensions")},
        "official": trail.get("official"),
        "sources": {"osm_fetched_at": record["fetched_at"]},
        "warnings": [],
    }

    if not trail["profile"]:
        # Map-only piece: every walkway near the given point, no elevation.
        center = tuple(cfg["within_m_of"])
        ways = osm.ways_near(elements, center, cfg["within_m"])
        tags = {e["id"]: e.get("tags", {}) for e in elements if e["type"] == "way"}
        out["ways"] = [
            {
                "id": wid,
                "name": tags[wid].get("name"),
                "highway": tags[wid].get("highway"),
                "points": [[round(lat, 7), round(lon, 7)] for lat, lon in pts],
            }
            for wid, pts in sorted(ways.items())
        ]
        out["total_way_km"] = round(sum(line_length_m(p) for p in ways.values()) / 1000, 3)
        # Viewpoints come from the same cached answer as the walkways.
        out["viewpoints"] = osm.viewpoints_near(elements, center, cfg["within_m"])
        if cfg.get("surroundings"):
            # Lake and glacier outlines: a second, small query, cut to the
            # region's search box.
            around = osm.fetch_surroundings(trail["region"], region["search_area"])
            around_elements = around["response"]["elements"]
            out["surroundings"] = {
                "search_area": region["search_area"],
                "outlines": osm.surface_outlines(around_elements),
                "named_waters": osm.named_waters(around_elements),
            }
            out["sources"]["surroundings_fetched_at"] = around["fetched_at"]
        return out

    main = _profiled_segment(
        f"openmeteo/elevation/{trail['id']}",
        osm.candidate_ways(elements, cfg), cfg["start"], cfg["end"], settings,
    )
    out.update(main)
    # Posters print the OSM one-way distance; round trip is simply twice it.
    out["round_trip_km"] = round(2 * main["length_km"], 3)
    if abs(main["length_km"] - cfg["phase0_km"]) > PHASE0_TOLERANCE_KM:
        out["warnings"].append(f"length {main['length_km']} km differs from Phase 0 ({cfg['phase0_km']} km)")

    out["extensions"] = []
    for ext in cfg.get("extensions", []):
        seg = _profiled_segment(
            f"openmeteo/elevation/{trail['id']}__{ext['id']}",
            osm.candidate_ways(elements, ext), ext["start"], ext["end"], settings,
        )
        if abs(seg["length_km"] - ext["phase0_km"]) > PHASE0_TOLERANCE_KM:
            out["warnings"].append(f"{ext['id']} {seg['length_km']} km differs from Phase 0 ({ext['phase0_km']} km)")
        out["extensions"].append({"id": ext["id"], "name": ext["name"], "style": ext["style"], **seg})
    out["sources"]["elevation"] = "Open-Meteo Elevation API (Copernicus DEM GLO-90)"
    return out


# --- weather ----------------------------------------------------------------


def weather_points(config: dict[str, Any]) -> list[dict[str, Any]]:
    """One point per distinct trailhead in regions that have weather."""
    points: dict[tuple[float, float], dict[str, Any]] = {}
    for t in config["trails"]:
        region = config["regions"][t["region"]]
        if not region.get("weather") or not t["profile"]:
            continue
        key = tuple(t["osm"]["start"])
        if key not in points:
            points[key] = {
                "id": t["id"] + "_start",
                "label": t["start"],
                "lat": key[0],
                "lon": key[1],
                "region": t["region"],
                "timezone": region["timezone"],
                "trails": [],
            }
        points[key]["trails"].append(t["id"])
    return list(points.values())


def build_weather(point: dict[str, Any], settings: dict[str, Any]) -> dict[str, Any]:
    w = settings["weather"]
    record = weather.fetch_daily(
        f"openmeteo/weather/{point['id']}_{w['model']}",
        point["lat"], point["lon"], str(w["start"]), str(w["end"]),
        point["timezone"], model=w["model"],
    )
    r = record["response"]
    cell_id = f"{r['latitude']},{r['longitude']}"
    return {
        **point,
        "model": w["model"],
        "cell_id": cell_id,
        "cell_label": w.get("cell_labels", {}).get(cell_id, f"ERA5 cell at {cell_id}"),
        "grid_lat": r["latitude"],
        "grid_lon": r["longitude"],
        "grid_distance_km": round(haversine_m(point["lat"], point["lon"], r["latitude"], r["longitude"]) / 1000, 1),
        "elevation_used_m": r["elevation"],
        "units": r["daily_units"],
        "note": "Reanalysis: regional climate pattern, not a forecast.",
        "fetched_at": record["fetched_at"],
        "month": w["month"],
        **weather.summarize_month(r, w["month"]),
    }


# --- daylight ---------------------------------------------------------------


def build_daylight(config: dict[str, Any]) -> dict[str, Any]:
    s = config["settings"]["daylight"]
    out: dict[str, Any] = {"placeholder_dates": s["placeholder"], "regions": {}}
    for rid, region in config["regions"].items():
        trail = next(t for t in config["trails"] if t["region"] == rid)
        lat, lon = trail["osm"]["start"] if "start" in trail["osm"] else trail["osm"]["within_m_of"]
        tz = region["timezone"]
        days = [daylight.day(lat, lon, d, tz) for d in daylight.date_range(s["start"], s["end"])]
        # Each day on a 24-hour clock; the first one needs the evening before.
        before = daylight.day(lat, lon, s["start"] - dt.timedelta(days=1), tz)
        for prev, today in zip([before, *days], days):
            today["clock"] = daylight.clock_day(prev, today)
        out["regions"][rid] = {
            "name": region["name"],
            "point": [lat, lon],
            "point_from": f"{trail['id']} start",
            "timezone": tz,
            "days": days,
        }
    return out


# --- summary table ------------------------------------------------------------


def summary_markdown(trails: list[dict[str, Any]], weather_out: list[dict[str, Any]]) -> str:
    lines = [
        "# Pipeline summary",
        "",
        f"Generated {dt.date.today().isoformat()} by `python -m pipeline.cli compute`. Distances are one-way along OSM lines.",
        "Gain: raw = every 25 m step; smoothed = 5-point (~100 m) moving average first; threshold = ignore wiggles under 5 m.",
        "",
        "**Gain is for checking only, not for posters.** With a 90 m surface model (tree tops, ice) sampled every 25 m,",
        "cumulative gain mostly measures how we count: the three methods differ by up to nearly 2× on the same line (Grey: 1036 vs 547 m).",
        "Posters print start height, high point and net change, and draw the smoothed profile for the ups and downs.",
        "",
        "| Trail | OSM km | Round trip km | Official km (from) | OSM vs official | Start m | End m | Min–max m | Net m | Gain raw / smoothed / threshold m | Official level m |",
        "|---|---|---|---|---|---|---|---|---|---|---|",
    ]

    def row(name: str, seg: dict[str, Any], off_km: float | None, off_from: str, level: Any) -> str:
        st = seg["stats"]
        diff = "" if off_km is None else f"{(seg['length_km'] - off_km) / off_km:+.0%}"
        rt = f"{2 * seg['length_km']:.2f}"
        return (
            f"| {name} | {seg['length_km']:.2f} | {rt} | {'' if off_km is None else off_km} ({off_from}) | {diff} "
            f"| {st['start_m']:.0f} | {st['end_m']:.0f} | {st['min_m']:.0f}–{st['max_m']:.0f} | {st['net_m']:+.0f} "
            f"| {st['gain_raw_m']:.0f} / {st['gain_smoothed_m']:.0f} / {st['gain_threshold_m']:.0f} | {level or ''} |"
        )

    for t in trails:
        if not t["profile"]:
            continue
        off = t.get("official") or {}
        lines.append(row(t["name"], t, off.get("km_one_way"), off.get("from", ""), off.get("level_m")))
        for ext in t.get("extensions", []):
            # Official Maestri figure is total from town, so compare main + extension.
            combined = {
                "length_km": t["length_km"] + ext["length_km"],
                "stats": {**ext["stats"], "start_m": t["stats"]["start_m"],
                          "min_m": min(t["stats"]["min_m"], ext["stats"]["min_m"]),
                          "max_m": max(t["stats"]["max_m"], ext["stats"]["max_m"]),
                          "net_m": ext["stats"]["end_m"] - t["stats"]["start_m"],
                          **{k: t["stats"][k] + ext["stats"][k] for k in ("gain_raw_m", "gain_smoothed_m", "gain_threshold_m")}},
            }
            lines.append(row(f"{t['name']} + {ext['name']}", combined, off.get("maestri_km_one_way"), off.get("from", ""), off.get("maestri_level_m")))

    for t in trails:
        if not t["profile"]:
            lines += ["", f"{t['name']}: map-only, {len(t['ways'])} walkway ways, {t['total_way_km']:.2f} km of walkway in total."]

    warnings = [f"- {t['name']}: {w}" for t in trails for w in t.get("warnings", [])]
    lines += ["", "## Warnings", "", *(warnings or ["None."])]

    lines += [
        "",
        "## Weather (January, ERA5, regional climate pattern — not a forecast)",
        "",
        "Model estimates for a whole ~25 km grid cell, not measurements on the trail. Wind and rain are",
        "the cell's, so trailheads in the same cell are one row. Days counted over Januaries 2017–2026.",
        "",
        "| ERA5 cell | Trailheads (km to grid point) | Days | Days gust over 50 / ≥60 / ≥80 km/h | Gust median / p90 / max km/h | Wind max median km/h | Wet days ≥1 mm (cell) | Mean dominant direction (steadiness) |",
        "|---|---|---|---|---|---|---|---|",
    ]
    cells: dict[str, list[dict[str, Any]]] = {}
    for w in weather_out:
        cells.setdefault(w["cell_id"], []).append(w)
    for group in cells.values():
        w = group[0]
        g = w["wind_gusts_10m_max_kmh"]
        heads = "; ".join(f"{x['label']} ({x['grid_distance_km']})" for x in group)
        lines.append(
            f"| {w['cell_label']} | {heads} | {w['days']} "
            f"| {w['gust_days_over_50kmh']} / {w['gust_days_ge_60kmh']} / {w['gust_days_ge_80kmh']} "
            f"| {g['median']} / {g['p90']} / {g['max']} | {w['wind_speed_10m_max_kmh']['median']} "
            f"| {w['wet_days_ge_1mm']} | {w['dominant_direction_mean_deg']}° ({w['dominant_direction_steadiness']}) |"
        )
    # Open-Meteo adjusts temperature to each point's own height, so it can
    # differ a little between trailheads in one cell.
    lines += [
        "",
        "Temperature is adjusted to each trailhead's height, so it is listed per trailhead.",
        "",
        "| Trailhead | ERA5 cell | Temp max median °C | Temp min median °C |",
        "|---|---|---|---|",
    ]
    for w in weather_out:
        lines.append(
            f"| {w['label']} | {w['cell_label']} | {w['temperature_2m_max_c']['median']} | {w['temperature_2m_min_c']['median']} |"
        )
    return "\n".join(lines) + "\n"


# --- my GPS tracks (after the trip) -------------------------------------------


def _duration(seconds: float) -> str:
    minutes = round(seconds / 60)
    return f"{minutes // 60} h {minutes % 60:02d} min" if minutes >= 60 else f"{minutes} min"


def build_tracks(config: dict[str, Any], gpx_dir: Path = GPX_DIR, processed: Path = PROCESSED) -> int:
    """One track file per trail whose config names a `gpx:` recording.

    Reads the processed trail (run compute first). Returns how many failed.
    """
    listed = [t for t in config["trails"] if t.get("gpx")]
    if not listed:
        print("No trail in config/trails.yaml names a `gpx:` recording yet (see docs/recording.md).")
        return 0
    failed = 0
    for t in listed:
        if not t["profile"]:
            print(f"{t['id']}: map-only piece; tracks over its walkways aren't drawn yet, skipped")
            continue
        trail = json.loads((processed / "trails" / f"{t['id']}.json").read_text())
        tz = ZoneInfo(config["regions"][t["region"]]["timezone"])
        try:
            out = gpx.track(gpx.read_gpx(gpx_dir / t["gpx"]), trail, tz, t["gpx"])
        except ValueError as e:
            print(f"{t['id']}: {e}")
            failed += 1
            continue
        path = processed / "tracks" / f"{t['id']}.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
        timing = ""
        if out["elapsed_s"] is not None:
            timing = f", moving {_duration(out['moving_s'])} of {_duration(out['elapsed_s'])}, {len(out['stops'])} stops"
        print(
            f"{t['id']} ({out['date']}): {out['out_km']} km out and {out['back_km']} km back along the line, "
            f"reached km {out['farthest_m'] / 1000:.2f} of {out['line_m'] / 1000:.2f}{timing}, "
            f"off the line {out['off_line_m']['median']} m (median)"
        )
        for msg in out["warnings"]:
            print(f"WARNING {t['id']}: {msg}")
    return failed


def print_check(path: Path) -> bool:
    """Print the recording check for one GPX file. True if the pipeline can use it."""
    report = gpx.check_recording(gpx.read_gpx(path))
    facts = report["facts"]
    print(path)
    if facts.get("creator"):
        print(f"  made by: {facts['creator']}")
    if "points" in facts:
        print(f"  {facts['points']} points in {facts['segments']} segment(s), {facts['recorded_km']} km recorded")
    if "start" in facts:
        start, end = facts["start"].astimezone(), facts["end"].astimezone()  # this computer's time zone
        print(
            f"  recorded {start:%Y-%m-%d %H:%M} to {end:%H:%M} ({_duration(facts['elapsed_s'])}), "
            f"moving {_duration(facts['moving_s'])}, {facts['stops']} stops"
        )
    marks = {"ok": "✓", "warn": "!", "fail": "✗"}
    for status, message in report["checks"]:
        print(f"  {marks[status]} {message}")
    statuses = {status for status, _ in report["checks"]}
    if "fail" in statuses:
        print("  → not usable as it is")
    elif "warn" in statuses:
        print("  → usable; fix the ! lines before the trip if you can")
    else:
        print("  → ready for the trip")
    return "fail" not in statuses


# --- main -------------------------------------------------------------------


def build(config: dict[str, Any], write: bool) -> None:
    settings = config["settings"]
    trails = [build_trail(t, config["regions"][t["region"]], settings) for t in config["trails"]]
    weather_out = [build_weather(p, settings) for p in weather_points(config)]
    # Trailheads a few km apart can fall in the same ~25 km ERA5 cell; then
    # their numbers are the same data and a poster shouldn't count them twice.
    for w in weather_out:
        w["shares_grid_with"] = [
            o["id"] for o in weather_out
            if o is not w and (o["grid_lat"], o["grid_lon"]) == (w["grid_lat"], w["grid_lon"])
        ]
    if not write:
        return
    day_out = build_daylight(config)

    def dump(rel: str, obj: Any) -> None:
        path = PROCESSED / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n")

    for t in trails:
        dump(f"trails/{t['id']}.json", t)
    for w in weather_out:
        dump(f"weather/{w['id']}.json", w)
    dump("daylight.json", day_out)
    (PROCESSED / "summary.md").write_text(summary_markdown(trails, weather_out))
    for t in trails:
        for msg in t.get("warnings", []):
            print(f"WARNING {t['id']}: {msg}")
    print(f"wrote {len(trails)} trails, {len(weather_out)} weather points, daylight, summary.md to {PROCESSED}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    for name in ("fetch", "compute", "all", "tracks"):
        commands.add_parser(name)
    commands.add_parser("gpx-check").add_argument("files", nargs="+", type=Path)
    args = parser.parse_args()
    if args.command == "gpx-check":
        usable = [print_check(f) for f in args.files]
        sys.exit(0 if all(usable) else 1)
    config = load_config()
    if args.command == "tracks":
        sys.exit(1 if build_tracks(config) else 0)
    if args.command in ("fetch", "all"):
        cache.set_offline(False)
        build(config, write=False)
    if args.command in ("compute", "all"):
        cache.set_offline(True)
        build(config, write=True)


if __name__ == "__main__":
    main()
