"""Fetch from a web API once, then reuse the saved copy.

Every response is stored in data/raw/ as JSON with the request that made it
and the time it was fetched, so the posters can cite fetch dates and the
pipeline never asks the same question twice.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx

USER_AGENT = "patagonia-in-data/0.1 (personal art project)"
RAW_DIR = Path(__file__).resolve().parent.parent / "data" / "raw"


def cached_request(
    name: str,
    method: str,
    url: str,
    *,
    params: dict[str, Any] | None = None,
    data: dict[str, Any] | None = None,
    raw_dir: Path = RAW_DIR,
    timeout: float = 180.0,
) -> dict[str, Any]:
    """Return the cached record for `name`, fetching it only if missing.

    The record looks like:
        {"fetched_at": "...", "request": {...}, "response": <parsed JSON>}
    """
    path = raw_dir / f"{name}.json"
    if path.exists():
        return json.loads(path.read_text())

    response = httpx.request(
        method,
        url,
        params=params,
        data=data,
        headers={"User-Agent": USER_AGENT},
        timeout=timeout,
    )
    response.raise_for_status()

    record = {
        "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "request": {"method": method, "url": url, "params": params, "data": data},
        "response": response.json(),
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(record, ensure_ascii=False))
    return record
