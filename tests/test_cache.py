import json

import pytest

from pipeline import cache


def write_record(path, request, response):
    path.write_text(json.dumps({"fetched_at": "2026-10-24T00:00:00+00:00", "request": request, "response": response}))


def test_reads_matching_cache_without_network(tmp_path):
    req = {"method": "GET", "url": "https://example.invalid", "params": {"a": 1}, "data": None}
    write_record(tmp_path / "x.json", req, {"ok": 1})
    rec = cache.cached_request("x", "GET", "https://example.invalid", params={"a": 1}, raw_dir=tmp_path)
    assert rec["response"] == {"ok": 1}


def test_missing_cache_is_an_error_offline(tmp_path):
    with pytest.raises(cache.CacheMiss, match="not cached"):
        cache.cached_request("nope", "GET", "https://example.invalid", raw_dir=tmp_path)


def test_cache_made_by_a_different_request_is_not_reused(tmp_path):
    req = {"method": "GET", "url": "https://example.invalid", "params": {"a": 1}, "data": None}
    write_record(tmp_path / "x.json", req, {"ok": 1})
    with pytest.raises(cache.CacheMiss, match="different request"):
        cache.cached_request("x", "GET", "https://example.invalid", params={"a": 2}, raw_dir=tmp_path)
