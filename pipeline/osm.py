"""Find trails in OpenStreetMap and turn each into one ordered line.

We ask Overpass once per region for every footpath and hiking route in its
search box (plus named places such as lakes, viewpoints and huts), cache the
answer, and do everything else locally:

1. pick the candidate ways for a trail (a route relation, a list of ways,
   or every footpath in the region),
2. join them into a network where ways meet at shared points,
3. take the shortest walk through that network from the configured start
   to the configured end. That walk is the trail line.
"""

from __future__ import annotations

import heapq
from typing import Any

from pipeline.cache import cached_request
from pipeline.geo import LatLon, haversine_m

OVERPASS_URL = "https://overpass-api.de/api/interpreter"
FOOTPATH_TYPES = {"path", "footway", "track", "steps", "bridleway"}
MAX_SNAP_M = 50.0  # start/end must lie this close to the network

Graph = dict[LatLon, dict[LatLon, float]]


def build_region_query(search_area: list[float]) -> str:
    """Overpass QL for one region. search_area is [south, west, north, east]."""
    south, west, north, east = search_area
    return f"""[out:json][timeout:120][bbox:{south},{west},{north},{east}];
// 1. Trails: hiking route relations and every kind of footpath, with geometry.
(
  relation["route"="hiking"];
  way["highway"~"^(path|footway|track|steps|bridleway)$"];
)->.trails;
.trails out body geom;
// 2. Places that mark starts and ends: trailheads, viewpoints, huts,
//    named lakes and glaciers, and the town's main avenue.
(
  node["highway"="trailhead"];
  nwr["tourism"]["name"];
  nwr["natural"~"^(water|glacier)$"]["name"];
  way["highway"]["name"~"San Mart"];
)->.places;
.places out tags center;
"""


def fetch_region(region_id: str, search_area: list[float]) -> dict[str, Any]:
    """Fetch (or load from cache) everything Overpass has for one region."""
    return cached_request(
        f"osm/{region_id}",
        "POST",
        OVERPASS_URL,
        data={"data": build_region_query(search_area)},
    )


# --- picking ways ---------------------------------------------------------


def _points(geometry: list[dict[str, float] | None]) -> list[LatLon]:
    return [(p["lat"], p["lon"]) for p in geometry if p]


def footpath_ways(elements: list[dict[str, Any]]) -> dict[int, list[LatLon]]:
    """Every footpath way in a region answer, as {way id: points}."""
    return {
        e["id"]: _points(e["geometry"])
        for e in elements
        if e["type"] == "way"
        and "geometry" in e
        and e.get("tags", {}).get("highway") in FOOTPATH_TYPES
    }


def relation_ways(elements: list[dict[str, Any]], relation_id: int) -> dict[int, list[LatLon]]:
    """The member ways of one route relation, as {way id: points}."""
    for e in elements:
        if e["type"] == "relation" and e["id"] == relation_id:
            return {
                m["ref"]: _points(m["geometry"])
                for m in e["members"]
                if m["type"] == "way" and m.get("geometry")
            }
    raise KeyError(f"relation {relation_id} not in this region's OSM data")


def candidate_ways(elements: list[dict[str, Any]], osm: dict[str, Any]) -> dict[int, list[LatLon]]:
    """The ways one trail may use, following its `osm:` block in the config."""
    if "ways" in osm:
        every = footpath_ways(elements)
        ways = {wid: every[wid] for wid in osm["ways"]}
    elif osm["network"] == "relation":
        ways = relation_ways(elements, osm["relation"])
    elif osm["network"] == "region":
        ways = footpath_ways(elements)
    else:
        raise ValueError(f"unknown network {osm['network']!r}")
    for wid in osm.get("exclude_ways", []):
        ways.pop(wid, None)
    return ways


def ways_near(
    elements: list[dict[str, Any]], center: LatLon, radius_m: float
) -> dict[int, list[LatLon]]:
    """Footpath ways with at least one point within `radius_m` of `center`."""
    return {
        wid: pts
        for wid, pts in footpath_ways(elements).items()
        if any(haversine_m(*center, *p) <= radius_m for p in pts)
    }


# --- network and shortest path --------------------------------------------


def _key(p: LatLon) -> LatLon:
    # OSM stores 7 decimals; ways that share a node share these exact numbers.
    return (round(p[0], 7), round(p[1], 7))


def build_graph(ways: dict[int, list[LatLon]]) -> Graph:
    """Join ways into a network: points are stops, segments are edges in meters."""
    graph: Graph = {}
    for pts in ways.values():
        for a, b in zip(pts, pts[1:]):
            a, b = _key(a), _key(b)
            d = haversine_m(*a, *b)
            graph.setdefault(a, {})[b] = d
            graph.setdefault(b, {})[a] = d
    return graph


def nearest_point(graph: Graph, target: LatLon) -> tuple[LatLon, float]:
    """The network point closest to `target`, and how far away it is."""
    best = min(graph, key=lambda p: haversine_m(*target, *p))
    return best, haversine_m(*target, *best)


def shortest_path(graph: Graph, start: LatLon, end: LatLon) -> list[LatLon]:
    """Shortest walk from start to end through the network (Dijkstra)."""
    dist = {start: 0.0}
    prev: dict[LatLon, LatLon] = {}
    queue = [(0.0, start)]
    while queue:
        d, here = heapq.heappop(queue)
        if here == end:
            break
        if d > dist[here]:
            continue
        for there, step in graph[here].items():
            if d + step < dist.get(there, float("inf")):
                dist[there] = d + step
                prev[there] = here
                heapq.heappush(queue, (d + step, there))
    if end not in dist:
        raise ValueError("start and end aren't connected by these ways")
    path = [end]
    while path[-1] != start:
        path.append(prev[path[-1]])
    return path[::-1]


def trail_line(
    ways: dict[int, list[LatLon]], start: LatLon, end: LatLon
) -> dict[str, Any]:
    """One ordered line from start to end along the given ways.

    Returns the points plus how far the configured start/end were from the
    network, so a bad snap (wrong place, missing path) shows up as an error.
    """
    graph = build_graph(ways)
    s, s_off = nearest_point(graph, start)
    e, e_off = nearest_point(graph, end)
    for label, off in (("start", s_off), ("end", e_off)):
        if off > MAX_SNAP_M:
            raise ValueError(f"{label} is {off:.0f} m from the nearest path (max {MAX_SNAP_M:.0f} m)")
    return {"points": shortest_path(graph, s, e), "start_snap_m": s_off, "end_snap_m": e_off}
