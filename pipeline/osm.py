"""Find trails in OpenStreetMap through the Overpass API.

We ask once per region for every footpath and hiking route in its search
box (plus named places such as lakes, viewpoints and huts), cache the
answer, and do all the searching locally.
"""

from __future__ import annotations

from typing import Any

from pipeline.cache import cached_request

OVERPASS_URL = "https://overpass-api.de/api/interpreter"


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
