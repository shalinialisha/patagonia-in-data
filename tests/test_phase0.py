"""Offline tests: nothing here touches the network."""

import json

import pytest

from pipeline import cache
from pipeline.geo import haversine_m, line_length_m
from pipeline.osm import build_region_query


def test_one_degree_of_latitude_is_about_111_km():
    assert haversine_m(-50.0, -73.0, -49.0, -73.0) == pytest.approx(111_195, rel=1e-3)


def test_line_length_adds_segments():
    pts = [(-50.0, -73.0), (-49.5, -73.0), (-49.0, -73.0)]
    assert line_length_m(pts) == pytest.approx(haversine_m(-50.0, -73.0, -49.0, -73.0))


def test_query_uses_south_west_north_east():
    q = build_region_query([-51.1, -73.3, -50.9, -72.8])
    assert "[bbox:-51.1,-73.3,-50.9,-72.8]" in q


def test_cached_request_reads_cache_without_network(tmp_path, monkeypatch):
    record = {"fetched_at": "2026-10-24T00:00:00+00:00", "request": {}, "response": {"ok": 1}}
    (tmp_path / "x.json").write_text(json.dumps(record))

    def no_network(*args, **kwargs):
        raise AssertionError("tried to hit the network")

    monkeypatch.setattr(cache.httpx, "request", no_network)
    assert cache.cached_request("x", "GET", "https://example.invalid", raw_dir=tmp_path) == record
