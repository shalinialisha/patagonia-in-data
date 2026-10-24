"""Shared test setup. Nothing in the test suite touches the network."""

from pathlib import Path

import pytest

from pipeline import cache

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    """Every test runs offline: a cache miss is an error, never a request."""
    def refuse(*args, **kwargs):
        raise AssertionError("a test tried to hit the network")

    monkeypatch.setattr(cache.httpx, "request", refuse)
    cache.set_offline(True)
    yield
    cache.set_offline(False)


@pytest.fixture
def fixture_raw(monkeypatch):
    """Point the cache at tests/fixtures/raw (trimmed real API answers)."""
    monkeypatch.setattr(cache, "RAW_DIR", FIXTURES / "raw")
    return FIXTURES / "raw"
