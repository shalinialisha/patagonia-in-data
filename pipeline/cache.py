"""Fetch from a web API once, then reuse the saved copy.

Every response is stored in data/raw/ as JSON with the request that made it
and the time it was fetched, so the posters can cite fetch dates and the
pipeline never asks the same question twice.

If a cached file was made by a *different* request (say the trail line
changed, so the elevation points changed), it is treated as missing.
In offline mode (`set_offline(True)`, used by `cli compute` and by tests)
a missing or stale file is an error instead of a network call.
"""

from __future__ import annotations

import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx

USER_AGENT = "patagonia-in-data/0.1 (personal art project; https://github.com/shalinialisha/patagonia-in-data)"
RAW_DIR = Path(__file__).resolve().parent.parent / "data" / "raw"
PAUSE_AFTER_FETCH_S = 1.0  # be gentle with free APIs
MAX_RETRIES_ON_429 = 3
WAIT_ON_429_S = 65.0  # free-tier limits are per minute

_offline = False


class CacheMiss(RuntimeError):
    """Raised in offline mode when a response isn't cached yet."""


def set_offline(offline: bool) -> None:
    global _offline
    _offline = offline


def cached_request(
    name: str,
    method: str,
    url: str,
    *,
    params: dict[str, Any] | None = None,
    data: dict[str, Any] | None = None,
    raw_dir: Path | None = None,
    timeout: float = 180.0,
    pause_s: float = PAUSE_AFTER_FETCH_S,
) -> dict[str, Any]:
    """Return the cached record for `name`, fetching it only if missing.

    The record looks like:
        {"fetched_at": "...", "request": {...}, "response": <parsed JSON>}
    """
    path = (raw_dir or RAW_DIR) / f"{name}.json"
    # Round-trip through JSON so it compares equal to what we stored.
    request = json.loads(
        json.dumps({"method": method, "url": url, "params": params, "data": data})
    )
    if path.exists():
        record = json.loads(path.read_text())
        if record["request"] == request:
            return record
        reason = "cached for a different request"
    else:
        reason = "not cached"

    if _offline:
        raise CacheMiss(f"{path} {reason}; run `python -m pipeline.cli fetch` first")

    for attempt in range(MAX_RETRIES_ON_429 + 1):
        response = httpx.request(
            method,
            url,
            params=params,
            data=data,
            headers={"User-Agent": USER_AGENT},
            timeout=timeout,
        )
        if response.status_code != 429 or attempt == MAX_RETRIES_ON_429:
            break
        # "Too many requests": wait as long as the server asks, then retry.
        wait = float(response.headers.get("Retry-After", WAIT_ON_429_S))
        print(f"  {name}: rate limited (429), waiting {wait:.0f} s")
        time.sleep(wait)
    response.raise_for_status()

    record = {
        "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "request": request,
        "response": response.json(),
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(record, ensure_ascii=False))
    time.sleep(pause_s)
    return record
